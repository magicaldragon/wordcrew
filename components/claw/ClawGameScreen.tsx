/**
 * Claw Words — the projector screen.
 *
 * One Vietnamese meaning, four floating English words, two claws. Player 1 rides the top
 * rail and reaches down, Player 2 rides the bottom rail and reaches up. Phones only send
 * a held direction and a grab tap (see services/clawRooms.ts); everything the audience
 * watches — bubble drift, claw sweep, scoring — runs here at 60fps.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useT } from '../../i18n/useT';
import { Icon } from '../Icon';
import { CORRECT_SOUNDS, SINGLE_SOUND_EFFECTS, SKIP_SOUNDS, playSound } from '../../constants';
import { buildClawRounds, type ClawPreparedRound } from './clawWords';
import {
  CLAW_PLAYERS,
  CLAW_ROUNDS,
  clawAvailable,
  createClawRoom,
  deleteClawRoom,
  patchClawRoom,
  subscribeClawInputs,
  type ClawInput,
  type ClawPlayerId,
  type ClawRoom,
  type ClawRound,
} from '../../services/clawRooms';

const ROUND_MS = 22000;
/** How long the answer stays on screen before the next round starts. */
const REVEAL_MS = 2800;
const GRAB_MS = 640;
/** Normalized rail speed: a full sweep takes a little under two seconds. */
const CLAW_SPEED = 0.62;
const HIT_SCORE = 100;
const MISS_SCORE = -30;

const PLAYER_COLOR: Record<ClawPlayerId, string> = { p1: '#2563eb', p2: '#ea580c' };
const PLAYER_TINT: Record<ClawPlayerId, string> = { p1: '#dbeafe', p2: '#ffedd5' };

type Phase = 'boot' | 'lobby' | 'playing' | 'ended' | 'error';

interface Bubble {
  id: string;
  text: string;
  correct: boolean;
  /** Centre in pixels inside the playfield. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  popped: boolean;
}

interface ClawState {
  /** Normalized position along the rail. */
  x: number;
  grabStart: number;
  seenGrab: number;
  hitThisGrab: boolean;
}

interface Banner {
  tone: 'good' | 'bad' | 'neutral';
  text: string;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const makeBubbles = (
  options: ClawPreparedRound['options'],
  correctId: string,
  size: number,
  width: number,
  height: number,
): Bubble[] => {
  const placed: Bubble[] = [];
  const radius = size / 2 + 8;
  const minX = radius + 6;
  const maxX = Math.max(minX, width - radius - 6);
  const minY = radius + 30;
  const maxY = Math.max(minY, height - radius - 30);

  for (const option of options) {
    let x = width / 2;
    let y = height / 2;
    for (let attempt = 0; attempt < 90; attempt += 1) {
      const candidateX = minX + Math.random() * (maxX - minX);
      const candidateY = minY + Math.random() * (maxY - minY);
      const clash = placed.some(
        (bubble) => Math.hypot(bubble.x - candidateX, (bubble.y - candidateY) * 0.85) < size * 1.02,
      );
      if (!clash) {
        x = candidateX;
        y = candidateY;
        break;
      }
    }
    const speed = 14 + Math.random() * 16;
    const angle = Math.random() * Math.PI * 2;
    placed.push({
      id: option.id,
      text: option.text,
      correct: option.id === correctId,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed * 0.7,
      size,
      popped: false,
    });
  }

  return placed;
};

interface ClawGameScreenProps {
  onExit: () => void;
}

export const ClawGameScreen: React.FC<ClawGameScreenProps> = ({ onExit }) => {
  const t = useT('claw');

  const [phase, setPhase] = useState<Phase>('boot');
  const [errorText, setErrorText] = useState('');
  const [code, setCode] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [inputs, setInputs] = useState<Partial<Record<ClawPlayerId, ClawInput>>>({});
  const [round, setRound] = useState<ClawRound | null>(null);
  const [solved, setSolved] = useState(false);
  const [scores, setScores] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [clock, setClock] = useState(() => Date.now());

  const codeRef = useRef('');
  const roundsRef = useRef<ClawPreparedRound[]>([]);
  const roundRef = useRef<ClawRound | null>(null);
  const answerRef = useRef('');
  const correctIdRef = useRef('');
  const solvedRef = useRef(false);
  const revealUntilRef = useRef(0);
  const bannerSeqRef = useRef(0);
  const scoresRef = useRef<{ p1: number; p2: number }>({ p1: 0, p2: 0 });
  const inputsRef = useRef<Partial<Record<ClawPlayerId, ClawInput>>>({});
  const joinedRef = useRef({ p1: false, p2: false });
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const bubbleEls = useRef<Record<string, HTMLDivElement | null>>({});
  const bubbleStateRef = useRef<Bubble[]>([]);
  const clawEls = useRef<Partial<Record<ClawPlayerId, HTMLDivElement | null>>>({});
  const armEls = useRef<Partial<Record<ClawPlayerId, HTMLDivElement | null>>>({});
  const clawsRef = useRef<Record<ClawPlayerId, ClawState>>({
    p1: { x: 0.18, grabStart: 0, seenGrab: 0, hitThisGrab: false },
    p2: { x: 0.82, grabStart: 0, seenGrab: 0, hitThisGrab: false },
  });

  const applyPatch = useCallback((patch: Partial<ClawRoom>) => {
    if (!codeRef.current) return;
    void patchClawRoom(codeRef.current, patch).catch(() => setOffline(true));
  }, []);

  const playerName = (player: ClawPlayerId) =>
    player === 'p1' ? t.host.player1 : t.host.player2;

  const showBanner = (next: Banner, autoHideMs?: number) => {
    bannerSeqRef.current += 1;
    const seq = bannerSeqRef.current;
    setBanner(next);
    if (autoHideMs) {
      window.setTimeout(() => {
        if (bannerSeqRef.current === seq) setBanner(null);
      }, autoHideMs);
    }
  };

  // ── Room lifecycle ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!clawAvailable()) {
      setErrorText(t.host.firebaseMissing);
      setPhase('error');
      return;
    }
    let alive = true;
    setPhase('boot');
    createClawRoom(CLAW_ROUNDS)
      .then((created) => {
        if (!alive) {
          void deleteClawRoom(created);
          return;
        }
        codeRef.current = created;
        setCode(created);
        roundsRef.current = buildClawRounds(CLAW_ROUNDS);
        if (roundsRef.current.length === 0) {
          setErrorText(t.host.noRounds);
          setPhase('error');
          return;
        }
        setPhase('lobby');
      })
      .catch(() => {
        if (!alive) return;
        setErrorText(t.host.createFailed);
        setPhase('error');
      });

    return () => {
      alive = false;
      if (codeRef.current) {
        void deleteClawRoom(codeRef.current);
        codeRef.current = '';
      }
    };
    // Copy only ever fires once per mount; the language cannot change mid-game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!code) return;
    return subscribeClawInputs(
      code,
      (next) => {
        inputsRef.current = next;
        setInputs(next);
      },
      () => setOffline(true),
    );
  }, [code]);

  // Mirror who is connected into the room document so the phones can confirm their spot.
  useEffect(() => {
    if (phase !== 'lobby') return;
    const p1 = Boolean(inputs.p1);
    const p2 = Boolean(inputs.p2);
    if (joinedRef.current.p1 === p1 && joinedRef.current.p2 === p2) return;
    joinedRef.current = { p1, p2 };
    applyPatch({ joined: { p1, p2 } });
  }, [inputs, phase, applyPatch]);

  // ── Round control ─────────────────────────────────────────────────────────
  const beginRound = (index: number) => {
    const prepared = roundsRef.current[index - 1];
    if (!prepared) {
      setPhase('ended');
      return;
    }
    const now = Date.now();
    answerRef.current = prepared.answer;
    correctIdRef.current = prepared.correctId;
    solvedRef.current = false;
    revealUntilRef.current = 0;
    setSolved(false);
    setBanner(null);
    bannerSeqRef.current += 1;

    const nextRound: ClawRound = {
      index,
      meaning: prepared.meaning,
      options: prepared.options.map((option) => ({ ...option })),
      startedAt: now,
      deadline: now + ROUND_MS,
      result: 'none',
      answer: '',
    };
    roundRef.current = nextRound;
    setRound(nextRound);
    setClock(now);
    clawsRef.current = {
      p1: { x: 0.18, grabStart: 0, seenGrab: inputsRef.current.p1?.grabSeq ?? 0, hitThisGrab: false },
      p2: { x: 0.82, grabStart: 0, seenGrab: inputsRef.current.p2?.grabSeq ?? 0, hitThisGrab: false },
    };
    applyPatch({ status: 'playing', roundIndex: index, round: nextRound, scores: scoresRef.current, winner: '' });
  };

  const finishGame = () => {
    const finalScores = scoresRef.current;
    const winner: ClawRoom['winner'] =
      finalScores.p1 === finalScores.p2 ? 'tie' : finalScores.p1 > finalScores.p2 ? 'p1' : 'p2';
    applyPatch({ status: 'ended', winner, scores: finalScores });
    setPhase('ended');
    playSound(SINGLE_SOUND_EFFECTS.GAME_OVER);
  };

  const finishRound = (result: 'timeout' | ClawPlayerId) => {
    if (solvedRef.current || !roundRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    revealUntilRef.current = Date.now() + REVEAL_MS;

    const answer = answerRef.current;
    const revealed: ClawRound = { ...roundRef.current, result, answer };
    roundRef.current = revealed;
    setRound(revealed);
    applyPatch({ round: revealed, scores: scoresRef.current });
    setClock(Date.now());

    if (result === 'timeout') {
      showBanner({ tone: 'neutral', text: t.host.timeout(answer) });
      playSound(SINGLE_SOUND_EFFECTS.TIMES_UP_WORD);
    } else {
      showBanner({ tone: 'good', text: t.host.correct(playerName(result)) });
      playSound(CORRECT_SOUNDS);
    }
  };

  const advanceRound = () => {
    const current = roundRef.current;
    if (!current) return;
    if (current.index >= roundsRef.current.length) {
      finishGame();
      return;
    }
    beginRound(current.index + 1);
  };

  const resolveGrab = (player: ClawPlayerId, bubble: Bubble) => {
    if (solvedRef.current) return;
    if (bubble.correct) {
      scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + HIT_SCORE };
      setScores(scoresRef.current);
      finishRound(player);
      return;
    }
    scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + MISS_SCORE };
    setScores(scoresRef.current);
    applyPatch({ scores: scoresRef.current });
    showBanner({ tone: 'bad', text: t.host.wrong(playerName(player)) }, 1500);
    playSound(SKIP_SOUNDS);
  };

  const resolveRef = useRef(resolveGrab);
  resolveRef.current = resolveGrab;
  const finishRef = useRef(finishRound);
  finishRef.current = finishRound;
  const advanceRef = useRef(advanceRound);
  advanceRef.current = advanceRound;

  const popBubble = (bubble: Bubble) => {
    bubble.popped = true;
    const el = bubbleEls.current[bubble.id];
    if (!el) return;
    const base = el.style.transform;
    el.animate(
      [
        { transform: base, opacity: 1, offset: 0 },
        { transform: `${base} scale(1.22)`, opacity: 0.55, offset: 0.55 },
        { transform: `${base} scale(0.2)`, opacity: 0, offset: 1 },
      ],
      { duration: 240, easing: 'ease-out', fill: 'forwards' },
    );
    window.setTimeout(() => {
      el.style.display = 'none';
    }, 240);
  };

  const startGame = () => {
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setOffline(false);
    playSound(SINGLE_SOUND_EFFECTS.START_GAME_SOUND);
    setPhase('playing');
    beginRound(1);
  };

  const handleExit = () => {
    if (codeRef.current) {
      void deleteClawRoom(codeRef.current);
      codeRef.current = '';
    }
    onExit();
  };

  // ── Bubble layout for each round ──────────────────────────────────────────
  useLayoutEffect(() => {
    if (phase !== 'playing' || !round) {
      bubbleStateRef.current = [];
      setBubbles([]);
      return;
    }
    const field = fieldRef.current;
    const width = field?.clientWidth || 900;
    const height = field?.clientHeight || 520;
    const size = Math.max(62, Math.min(132, Math.min(width, height) * 0.17));
    const layout = makeBubbles(round.options, correctIdRef.current, size, width, height);
    bubbleStateRef.current = layout;
    setBubbles(layout);

    for (const player of CLAW_PLAYERS) {
      const claw = clawsRef.current[player];
      const root = clawEls.current[player];
      if (root) {
        root.style.transform =
          player === 'p1'
            ? `translate3d(${claw.x * width}px, 0, 0)`
            : `translate3d(${claw.x * width}px, ${height}px, 0)`;
      }
      const arm = armEls.current[player];
      if (arm) arm.style.height = '0px';
    }
  }, [phase, round?.index]);

  // ── Clock: deadline and the pause between rounds ──────────────────────────
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setClock(now);
      const current = roundRef.current;
      if (!current) return;
      if (!solvedRef.current && now >= current.deadline) {
        finishRef.current('timeout');
      }
      if (solvedRef.current && revealUntilRef.current > 0 && now >= revealUntilRef.current) {
        revealUntilRef.current = 0;
        advanceRef.current();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase]);

  // ── 60fps shell: claw sweep, bubble drift, grab collisions ────────────────
  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    let last = performance.now();

    const step = (now: number) => {
      const field = fieldRef.current;
      if (field) {
        const width = field.clientWidth;
        const height = field.clientHeight;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;

        for (const bubble of bubbleStateRef.current) {
          if (bubble.popped) continue;
          bubble.x += bubble.vx * dt;
          bubble.y += bubble.vy * dt;
          const minX = bubble.size / 2 + 6;
          const maxX = width - bubble.size / 2 - 6;
          const minY = bubble.size / 2 + 26;
          const maxY = height - bubble.size / 2 - 26;
          if (bubble.x < minX) {
            bubble.x = minX;
            bubble.vx = Math.abs(bubble.vx);
          } else if (bubble.x > maxX) {
            bubble.x = maxX;
            bubble.vx = -Math.abs(bubble.vx);
          }
          if (bubble.y < minY) {
            bubble.y = minY;
            bubble.vy = Math.abs(bubble.vy);
          } else if (bubble.y > maxY) {
            bubble.y = maxY;
            bubble.vy = -Math.abs(bubble.vy);
          }
          const el = bubbleEls.current[bubble.id];
          if (el) {
            el.style.transform = `translate3d(${bubble.x - bubble.size / 2}px, ${
              bubble.y - bubble.size / 2
            }px, 0)`;
          }
        }

        for (const player of CLAW_PLAYERS) {
          const claw = clawsRef.current[player];
          const input = inputsRef.current[player];
          const dir = clamp(input?.dir ?? 0, -1, 1);
          claw.x = clamp(claw.x + dir * CLAW_SPEED * dt, 0.06, 0.94);

          const seq = input?.grabSeq ?? 0;
          if (seq > claw.seenGrab) {
            claw.seenGrab = seq;
            if (!solvedRef.current && claw.grabStart === 0) {
              claw.grabStart = now;
              claw.hitThisGrab = false;
            }
          }

          let extension = 0;
          if (claw.grabStart > 0) {
            const progress = (now - claw.grabStart) / GRAB_MS;
            if (progress >= 1) {
              claw.grabStart = 0;
              claw.hitThisGrab = false;
            } else {
              extension = Math.sin(Math.PI * Math.min(1, Math.max(0, progress))) * (height * 0.5 - 30);
              if (!claw.hitThisGrab && !solvedRef.current) {
                const tipX = claw.x * width;
                const tipY = player === 'p1' ? 30 + extension : height - 30 - extension;
                for (const bubble of bubbleStateRef.current) {
                  if (bubble.popped) continue;
                  if (Math.hypot(bubble.x - tipX, bubble.y - tipY) < bubble.size / 2 + 8) {
                    claw.hitThisGrab = true;
                    popBubble(bubble);
                    resolveRef.current(player, bubble);
                    break;
                  }
                }
              }
            }
          }

          const root = clawEls.current[player];
          if (root) {
            root.style.transform =
              player === 'p1'
                ? `translate3d(${claw.x * width}px, 0, 0)`
                : `translate3d(${claw.x * width}px, ${height}px, 0)`;
          }
          const arm = armEls.current[player];
          if (arm) arm.style.height = `${extension}px`;
        }
      }
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // ── QR codes ──────────────────────────────────────────────────────────────
  const joinBase = useMemo(() => {
    if (!code) return '';
    return `${window.location.origin}${window.location.pathname}`;
  }, [code]);

  const qrSvgs = useMemo(() => {
    if (!code) return null;
    const build = (player: 1 | 2) => {
      const qr = qrcode(0, 'M');
      qr.addData(`${joinBase}?claw=${code}&p=${player}`);
      qr.make();
      return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    };
    return { p1: build(1), p2: build(2) };
  }, [code, joinBase]);

  const shareWarning =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' ||
      ['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname));
  const shareWarningText =
    typeof window !== 'undefined' && window.location.protocol === 'file:'
      ? t.host.unreachable
      : t.host.localhostHint;

  const connectedCount = Number(Boolean(inputs.p1)) + Number(Boolean(inputs.p2));
  const winnerLabel =
    scores.p1 === scores.p2 ? t.host.tie : t.host.winner(scores.p1 > scores.p2 ? t.host.player1 : t.host.player2);

  const secondsLeft = round ? Math.max(0, Math.ceil((round.deadline - clock) / 1000)) : 0;
  const timePct = round && round.deadline > round.startedAt
    ? clamp(((round.deadline - clock) / (round.deadline - round.startedAt)) * 100, 0, 100)
    : 0;

  const renderScoreBox = (player: ClawPlayerId) => (
    <div
      className="flex min-w-[92px] flex-col items-center justify-center rounded-[var(--r-md)] border-2 px-3 py-1.5"
      style={{ borderColor: PLAYER_COLOR[player], background: PLAYER_TINT[player] }}
    >
      <span className="text-[0.62rem] font-bold uppercase tracking-[0.12em]" style={{ color: PLAYER_COLOR[player] }}>
        {player === 'p1' ? t.host.player1 : t.host.player2}
      </span>
      <span className="text-xl font-extrabold tabular-nums leading-tight" style={{ color: PLAYER_COLOR[player] }}>
        {scores[player]}
      </span>
    </div>
  );

  const renderClaw = (player: ClawPlayerId) => {
    const color = PLAYER_COLOR[player];
    const label = player === 'p1' ? 'P1' : 'P2';
    return (
      <div
        key={player}
        ref={(el) => {
          clawEls.current[player] = el;
        }}
        className="pointer-events-none absolute left-0 top-0 z-20 will-change-transform"
      >
        <div className={`flex flex-col items-center ${player === 'p1' ? '-translate-x-1/2' : '-translate-x-1/2 -translate-y-full'}`}>
          {player === 'p1' ? (
            <>
              <div
                className="flex h-6 w-16 items-center justify-center rounded-md text-[0.62rem] font-extrabold text-white shadow"
                style={{ background: color }}
              >
                {label}
              </div>
              <div
                ref={(el) => {
                  armEls.current[player] = el;
                }}
                className="w-1.5"
                style={{ height: 0, background: color }}
              />
              <div
                className="h-0 w-0 border-x-[11px] border-t-[16px] border-x-transparent"
                style={{ borderTopColor: color }}
              />
            </>
          ) : (
            <>
              <div
                className="h-0 w-0 border-b-[16px] border-x-[11px] border-x-transparent"
                style={{ borderBottomColor: color }}
              />
              <div
                ref={(el) => {
                  armEls.current[player] = el;
                }}
                className="w-1.5"
                style={{ height: 0, background: color }}
              />
              <div
                className="flex h-6 w-16 items-center justify-center rounded-md text-[0.62rem] font-extrabold text-white shadow"
                style={{ background: color }}
              >
                {label}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  if (phase === 'boot' || phase === 'error') {
    return (
      <div className="wc-theme flex h-screen w-full flex-col items-center justify-center gap-4 bg-[var(--page-bg)] px-6 text-center text-[var(--wn-12)]">
        <span className="flex h-14 w-14 items-center justify-center rounded-[var(--r-lg)] bg-[var(--wa-2)] text-[var(--wa-11)]">
          <Icon name="gamepad" size={26} />
        </span>
        <p className="max-w-md text-sm leading-relaxed text-[var(--wn-10)]">
          {phase === 'boot' ? t.host.connecting : errorText}
        </p>
        <button type="button" className="wc-btn wc-btn-secondary" onClick={handleExit}>
          {t.host.exit}
        </button>
      </div>
    );
  }

  if (phase === 'lobby') {
    return (
      <div className="wc-theme flex h-screen w-full flex-col items-center justify-center overflow-y-auto bg-[var(--page-bg)] px-4 py-6 text-[var(--wn-12)]">
        <header className="max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--wa-5)] bg-[var(--wa-2)] px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[var(--wa-11)]">
            <span className="wc-live-dot" />
            {t.host.liveBadge}
          </span>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{t.host.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--wn-10)]">{t.host.subtitle}</p>
          <p className="mt-3 text-sm font-semibold text-[var(--wn-12)]">{t.host.lobbyTitle}</p>
          <p className="text-xs leading-relaxed text-[var(--wn-9)]">{t.host.lobbyBody}</p>
        </header>

        <div className="mt-5 grid w-full max-w-3xl gap-4 sm:grid-cols-2">
          {(['p1', 'p2'] as ClawPlayerId[]).map((player) => {
            const joined = Boolean(inputs[player]);
            const color = PLAYER_COLOR[player];
            return (
              <div key={player} className="wc-card flex flex-col items-center gap-3 p-4">
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold" style={{ color }}>
                    {player === 'p1' ? t.host.player1 : t.host.player2}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold ${
                      joined ? 'bg-[var(--wa-2)] text-[var(--wa-11)]' : 'bg-[var(--wn-3)] text-[var(--wn-9)]'
                    }`}
                  >
                    {joined ? t.host.joined : t.host.waiting}
                  </span>
                </div>
                <div
                  className="w-[min(46vw,220px)] rounded-[var(--r-md)] border-2 bg-white p-2 [&_svg]:h-auto [&_svg]:w-full"
                  style={{ borderColor: color }}
                  // The QR library emits a self-contained SVG string.
                  dangerouslySetInnerHTML={{ __html: qrSvgs ? qrSvgs[player] : '' }}
                />
                <p className="text-center text-[0.7rem] leading-snug text-[var(--wn-9)]">{t.host.scanHint}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-[var(--wn-9)]">
          <span>
            {t.host.roomCode}: <b className="tracking-[0.3em] text-[var(--wn-12)]">{code}</b>
          </span>
          {shareWarning && <span className="font-semibold text-rose-700">{shareWarningText}</span>}
          {offline && <span className="font-semibold text-rose-700">{t.host.createFailed}</span>}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            className="wc-btn wc-btn-primary"
            disabled={connectedCount === 0}
            onClick={startGame}
          >
            <Icon name="play" size={16} />
            {connectedCount === 0 ? t.host.startWaiting : t.host.start}
          </button>
          <button type="button" className="wc-btn wc-btn-secondary" onClick={handleExit}>
            {t.host.closeRoom}
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    return (
      <div className="wc-theme flex h-screen w-full flex-col items-center justify-center gap-5 bg-[var(--page-bg)] px-6 text-center text-[var(--wn-12)]">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--wa-2)] text-3xl" aria-hidden="true">
          🏆
        </span>
        <h1 className="text-3xl font-bold">{t.host.finalTitle}</h1>
        <div className="flex items-stretch gap-3">
          {renderScoreBox('p1')}
          {renderScoreBox('p2')}
        </div>
        <p className="text-xl font-bold text-[var(--wa-11)]">{winnerLabel}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="wc-btn wc-btn-primary" onClick={startGame}>
            <Icon name="rotate" size={16} />
            {t.host.again}
          </button>
          <button type="button" className="wc-btn wc-btn-secondary" onClick={handleExit}>
            {t.host.exit}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wc-theme flex h-screen w-full flex-col overflow-hidden bg-[var(--page-bg)] text-[var(--wn-12)]">
      {/* Top HUD — meaning on the left, one score box per player, exactly like the sketch. */}
      <div className="flex items-stretch gap-2 px-3 pt-3 sm:gap-3 sm:px-4">
        <div className="wc-card flex min-w-0 flex-1 flex-col justify-center px-4 py-2 sm:px-5">
          <span className="text-[0.6rem] font-bold uppercase tracking-[0.18em] text-[var(--wn-9)]">
            {t.host.meaningLabel}
          </span>
          <p className="truncate text-2xl font-extrabold leading-tight sm:text-3xl">{round?.meaning}</p>
        </div>
        {renderScoreBox('p1')}
        {renderScoreBox('p2')}
        <button
          type="button"
          className="wc-icon-btn self-center"
          onClick={handleExit}
          aria-label={t.host.closeRoom}
          title={t.host.closeRoom}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {/* Round + clock strip. */}
      <div className="mt-2 flex items-center gap-3 px-3 sm:px-4">
        <span className="shrink-0 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[var(--wn-9)]">
          {round ? t.host.roundLabel(round.index, roundsRef.current.length) : ''}
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--wn-3)]">
          <span
            className="block h-full rounded-full transition-[width] duration-200 ease-linear"
            style={{
              width: `${timePct}%`,
              background: secondsLeft <= 5 ? '#dc2626' : 'var(--wa-8)',
            }}
          />
        </div>
        <span
          className="w-9 shrink-0 text-right text-sm font-bold tabular-nums"
          style={{ color: secondsLeft <= 5 ? '#dc2626' : 'var(--wn-10)' }}
        >
          {solved ? '—' : `${secondsLeft}s`}
        </span>
      </div>

      {/* Top rail. */}
      <div className="mx-3 mt-1 h-1.5 rounded-full bg-[#f97316] sm:mx-4" />

      {/* Playfield. */}
      <div ref={fieldRef} className="relative mx-3 my-1 min-h-0 flex-1 overflow-hidden sm:mx-4">
        {bubbles.map((bubble) => (
          <div
            key={`${round?.index ?? 0}-${bubble.id}`}
            ref={(el) => {
              bubbleEls.current[bubble.id] = el;
            }}
            className="absolute left-0 top-0 z-10 flex items-center justify-center rounded-full border-[5px] border-[#9f1239] bg-[#fff8f4] shadow-[0_10px_26px_rgba(159,18,57,0.2)] will-change-transform"
            style={{
              width: bubble.size,
              height: bubble.size,
              transform: `translate3d(${bubble.x - bubble.size / 2}px, ${
                bubble.y - bubble.size / 2
              }px, 0)`,
            }}
          >
            <span className="max-w-[86%] break-words text-center text-sm font-extrabold leading-tight text-[#9f1239] sm:text-base">
              {bubble.text}
            </span>
          </div>
        ))}

        {CLAW_PLAYERS.map(renderClaw)}

        {banner && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-2">
            <div
              className={`max-w-lg rounded-[var(--r-lg)] border px-4 py-2 text-center text-sm font-bold shadow-[var(--elev-3)] ${
                banner.tone === 'good'
                  ? 'border-[var(--wa-5)] bg-[var(--wa-2)] text-[var(--wa-11)]'
                  : banner.tone === 'bad'
                    ? 'border-rose-300 bg-rose-50 text-rose-700'
                    : 'border-[var(--wn-4)] bg-[var(--wn-2)] text-[var(--wn-11)]'
              }`}
            >
              <p>{banner.text}</p>
              {solved && round?.answer && (
                <p className="mt-0.5 text-xs font-semibold opacity-80">
                  {t.host.answerLabel}: {round.answer}
                </p>
              )}
            </div>
          </div>
        )}

        {solved && (
          <div className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex justify-center">
            <span className="rounded-full bg-[var(--wn-12)] px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[var(--page-bg)]">
              {t.host.roundOver}
            </span>
          </div>
        )}
      </div>

      {/* Bottom rail. */}
      <div className="mx-3 h-1.5 rounded-full bg-[#f97316] sm:mx-4" />

      <div className="flex items-center justify-between gap-3 px-3 py-2 text-[0.68rem] text-[var(--wn-9)] sm:px-4">
        <span className="truncate">{t.host.hint}</span>
        <span className="shrink-0 font-semibold tracking-[0.22em] text-[var(--wn-10)]">{code}</span>
      </div>
    </div>
  );
};
