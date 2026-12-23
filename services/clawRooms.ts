/**
 * Live rooms for the dual-player "Claw Words" game.
 *
 * The projector (host) owns the round and the scores; the two phones are nothing but
 * controllers. They meet in one Firestore document per room:
 *
 *   clawRooms/{code}                 room state, written by the host only
 *   clawRooms/{code}/inputs/{1|2}    one document per phone (direction + grab counter)
 *
 * A phone writes its held direction (one write on press, one on release) and bumps
 * `grabSeq` when the grab button is tapped. The host listens to both input documents,
 * drives the claws locally at 60fps and only writes back on round/score changes, so the
 * network never sits in the animation path.
 *
 * Rooms are public by design: a six-character code is the only thing needed to join,
 * exactly like the board game being played in the same classroom.
 */

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type ClawPlayerId = 'p1' | 'p2';

export const CLAW_PLAYERS: readonly ClawPlayerId[] = ['p1', 'p2'];
export const CLAW_ROUNDS = 10;

export interface ClawOption {
  id: string;
  text: string;
}

export type ClawRoundMode = 'normal' | 'boss';

export interface ClawRound {
  /** 1-based round number shown on the HUD. */
  index: number;
  /** Vietnamese meaning the players are hunting for. */
  meaning: string;
  options: ClawOption[];
  startedAt: number;
  deadline: number;
  result: 'none' | ClawPlayerId | 'timeout';
  /** The right English word, filled in only when the round is revealed. */
  answer: string;
  /** `boss` rounds have no bubbles — three boss copies hold word signs instead. */
  mode?: ClawRoundMode;
  /** Remaining boss HP; only present while a boss is being fought. */
  bossHp?: number;
  bossMaxHp?: number;
}

export interface ClawScores {
  p1: number;
  p2: number;
}

/** Màu hai cần gắp do giáo viên chọn trong phần cài đặt của phòng. */
export interface ClawColors {
  p1: string;
  p2: string;
}

export interface ClawRoom {
  code: string;
  status: 'lobby' | 'playing' | 'ended';
  createdAt: number;
  updatedAt: number;
  roundIndex: number;
  totalRounds: number;
  scores: ClawScores;
  joined: { p1: boolean; p2: boolean };
  colors: ClawColors;
  round: ClawRound | null;
  winner: '' | ClawPlayerId | 'tie';
}

export interface ClawInput {
  dir: number;
  grabSeq: number;
  joinedAt: number;
  updatedAt: number;
  /** Phone clock when `dir` last changed; lets the host catch up after the network hop. */
  dirAt?: number;
  /** Phone clock when the grab was tapped. */
  grabAt?: number;
}

const COLLECTION = 'clawRooms';
// Same unambiguous alphabet as class codes: no I, O, 0 or 1.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const clawAvailable = (): boolean => db !== null;

const randomCode = (): string => {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');
};

export const normalizeClawCode = (code: string): string => code.trim().toUpperCase();

const roomRef = (code: string) => {
  if (!db) throw new Error('Firebase is not configured');
  return doc(db, COLLECTION, normalizeClawCode(code));
};

const inputRef = (code: string, player: ClawPlayerId) => {
  if (!db) throw new Error('Firebase is not configured');
  // Document ids stay short and dumb: inputs/1 and inputs/2.
  return doc(db, COLLECTION, normalizeClawCode(code), 'inputs', player === 'p1' ? '1' : '2');
};

const initialRoom = (code: string, totalRounds: number, colors: ClawColors): ClawRoom => {
  const now = Date.now();
  return {
    code,
    status: 'lobby',
    createdAt: now,
    updatedAt: now,
    roundIndex: 0,
    totalRounds,
    scores: { p1: 0, p2: 0 },
    joined: { p1: false, p2: false },
    colors,
    round: null,
    winner: '',
  };
};

/** Creates a room and returns its code. Retries on the (very unlikely) code collision. */
export const createClawRoom = async (totalRounds: number, colors: ClawColors): Promise<string> => {
  if (!db) throw new Error('Firebase is not configured');
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomCode();
    const ref = doc(db, COLLECTION, code);
    const snapshot = await getDoc(ref);
    if (snapshot.exists()) continue;
    await setDoc(ref, initialRoom(code, totalRounds, colors));
    return code;
  }
  throw new Error('Could not allocate a room code');
};

/** Merge-writes the fields the host changed; listeners on the phones pick it up live. */
export const patchClawRoom = async (code: string, patch: Partial<ClawRoom>): Promise<void> => {
  await setDoc(roomRef(code), { ...patch, updatedAt: Date.now() }, { merge: true });
};

/** Closes a room: the phones see the document vanish and can leave their waiting screen. */
export const deleteClawRoom = async (code: string): Promise<void> => {
  if (!db) return;
  const normalized = normalizeClawCode(code);
  await Promise.allSettled([
    deleteDoc(doc(db, COLLECTION, normalized, 'inputs', '1')),
    deleteDoc(doc(db, COLLECTION, normalized, 'inputs', '2')),
    deleteDoc(doc(db, COLLECTION, normalized)),
  ]);
};

export const subscribeClawRoom = (
  code: string,
  onRoom: (room: ClawRoom | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe => {
  if (!db) return () => undefined;
  return onSnapshot(
    doc(db, COLLECTION, normalizeClawCode(code)),
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snapshot.data() as ClawRoom);
    },
    (error) => onError?.(error),
  );
};

/** Live view of both input documents, keyed by player. Missing players are absent. */
export const subscribeClawInputs = (
  code: string,
  onInputs: (inputs: Partial<Record<ClawPlayerId, ClawInput>>) => void,
  onError?: (error: Error) => void,
): Unsubscribe => {
  if (!db) return () => undefined;
  return onSnapshot(
    collection(db, COLLECTION, normalizeClawCode(code), 'inputs'),
    (snapshot) => {
      const next: Partial<Record<ClawPlayerId, ClawInput>> = {};
      snapshot.forEach((item) => {
        if (item.id === '1') next.p1 = item.data() as ClawInput;
        if (item.id === '2') next.p2 = item.data() as ClawInput;
      });
      onInputs(next);
    },
    (error) => onError?.(error),
  );
};

/** Marks a phone as present. Every later write carries the same `joinedAt`. */
export const joinClawRoom = async (
  code: string,
  player: ClawPlayerId,
  joinedAt: number,
): Promise<void> => {
  await setDoc(
    inputRef(code, player),
    { dir: 0, dirAt: 0, grabSeq: 0, grabAt: 0, joinedAt, updatedAt: Date.now() },
    { merge: true },
  );
};

/** Held direction: -1 left, 1 right, 0 released. */
export const setClawDirection = async (
  code: string,
  player: ClawPlayerId,
  dir: -1 | 0 | 1,
  joinedAt: number,
): Promise<void> => {
  const now = Date.now();
  await setDoc(
    inputRef(code, player),
    { dir, dirAt: now, joinedAt, updatedAt: now },
    { merge: true },
  );
};

/** Atomic tap: the host watches the counter and fires exactly one grab per increment. */
export const pressClawGrab = async (
  code: string,
  player: ClawPlayerId,
  joinedAt: number,
): Promise<void> => {
  const now = Date.now();
  await setDoc(
    inputRef(code, player),
    { grabSeq: increment(1), grabAt: now, joinedAt, updatedAt: now },
    { merge: true },
  );
};
