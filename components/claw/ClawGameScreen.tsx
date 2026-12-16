/**
 * Claw Words — the projector screen.
 *
 * One Vietnamese meaning, four floating English words, two claws. Player 1 rides the top
 * rail and reaches down, Player 2 rides the bottom rail and reaches up. Phones only send
 * a held direction and a grab tap (see services/clawRooms.ts); everything the audience
 * watches — bubble drift, claw sweep, scoring — runs here at 60fps.
 *
 * Game parameters (round time, total play time, volumes, player colours) live in
 * clawSettings.ts and are edited in the lobby before the round starts.
 */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useT } from '../../i18n/useT';
import { Icon } from '../Icon';
import { BackgroundMusicPlayer } from '../BackgroundMusicPlayer';
import {
  CORRECT_SOUNDS,
  GAME_MUSIC_URL,
  MUSIC_GAIN_GAME,
  MUSIC_GAIN_SETUP,
  SINGLE_SOUND_EFFECTS,
  SKIP_SOUNDS,
  playSound,
} from '../../constants';
import { buildClawRounds, type ClawPreparedRound } from './clawWords';
import {
  CLAW_COLORS,
  CLAW_ROUND_SECONDS,
  CLAW_TOTAL_MINUTES_MAX,
  CLAW_TOTAL_MINUTES_MIN,
  DEFAULT_CLAW_SETTINGS,
  formatClock,
  loadClawSettings,
  plannedRoundCount,
  saveClawSettings,
  type ClawSettings,
} from './clawSettings';
import {
  CLAW_PLAYERS,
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

/** How long the answer stays on screen before the next round starts. */
const REVEAL_MS = 2600;
const GRAB_MS = 640;
/** Normalized rail speed: a full sweep takes roughly 1.3 seconds. */
const CLAW_MAX_SPEED = 0.78;
/** How quickly the claw reaches full speed after the finger goes down. */
const CLAW_ACCEL = 7.5;
/** How quickly it settles when the finger lifts — high enough to feel precise. */
const CLAW_FRICTION = 12;
const HIT_SCORE = 100;
const MISS_SCORE = -30;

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
  /** Normalized speed, eased from the held direction so the arm never snaps. */
  vel: number;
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

const fieldLabel = 'text-[0.65rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)]';

const chipClass = (active: boolean) =>
  `rounded-[var(--r-md)] border px-1 py-1.5 text-xs font-semibold tabular-nums transition ${
    active
      ? 'border-[var(--wa-6)] bg-[var(--wa-2)] text-[var(--wa-11)]'
      : 'border-[var(--wn-4)] text-[var(--wn-10)] hover:border-[var(--wa-4)] hover:bg-[var(--wn-2)]'
  }`;

interface ClawSettingsPanelProps {
  settings: ClawSettings;
  onChange: (patch: Partial<ClawSettings>) => void;
  onReset: () => void;
}

/** The settings card the teacher sees while the room waits for the two phones. */
const ClawSettingsPanel: React.FC<ClawSettingsPanelProps> = ({ settings, onChange, onReset }) => {
  const t = useT('claw');

  const volumeRow = (key: 'musicVolume' | 'sfxVolume', label: string) => (
    <div>
      <div className="flex items-baseline justify-between">
        <span className={fieldLabel}>{label}</span>
        <span className="text-sm font-bold tabular-nums text-[var(--wn-12)]">{settings[key]}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={settings[key]}
        onChange={(event) => onChange({ [key]: Number(event.target.value) })}
        aria-label={label}
        className="mt-2 w-full cursor-pointer"
        style={{ accentColor: 'var(--wa-9)' }}
      />
    </div>
  );

  return (
    <section className="wc-card flex flex-col gap-5 p-5" aria-label={t.settings.title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--wn-12)]">{t.settings.title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--wn-9)]">{t.settings.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="shrink-0 text-[0.7rem] font-semibold text-[var(--wn-9)] underline underline-offset-2 transition hover:text-[var(--wn-11)]"
        >
          {t.settings.reset}
        </button>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <span className={fieldLabel}>{t.settings.roundTime}</span>
          <span className="text-sm font-bold tabular-nums text-[var(--wn-12)]">
            {t.settings.seconds(settings.roundSeconds)}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {CLAW_ROUND_SECONDS.map((seconds) => (
            <button
              key={seconds}
              type="button"
              aria-pressed={settings.roundSeconds === seconds}
              onClick={() => onChange({ roundSeconds: seconds })}
              className={chipClass(settings.roundSeconds === seconds)}
            >
              {seconds}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-baseline justify-between">
          <span className={fieldLabel}>{t.settings.totalTime}</span>
          <span className="text-sm font-bold tabular-nums text-[var(--wn-12)]">
            {t.settings.minutes(settings.totalSeconds / 60)}
          </span>
        </div>
        <input
          type="range"
          min={CLAW_TOTAL_MINUTES_MIN}
          max={CLAW_TOTAL_MINUTES_MAX}
          step={1}
          value={settings.totalSeconds / 60}
          onChange={(event) => onChange({ totalSeconds: Number(event.target.value) * 60 })}
          aria-label={t.settings.totalTime}
          className="mt-2 w-full cursor-pointer"
          style={{ accentColor: 'var(--wa-9)' }}
        />
        <div className="flex justify-between text-[0.65rem] tabular-nums text-[var(--wn-8)]">
          <span>{CLAW_TOTAL_MINUTES_MIN}′</span>
          <span>{CLAW_TOTAL_MINUTES_MAX}′</span>
        </div>
      </div>

      <div className="grid gap-4">
        {volumeRow('musicVolume', t.settings.music)}
        {volumeRow('sfxVolume', t.settings.sfx)}
      </div>

      <div>
        <span className={fieldLabel}>{t.settings.colors}</span>
        <div className="mt-2 flex flex-col gap-2">
          {CLAW_PLAYERS.map((player) => {
            const value = player === 'p1' ? settings.p1Color : settings.p2Color;
            return (
              <div key={player} className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-xs font-semibold" style={{ color: value }}>
                  {player === 'p1' ? t.host.player1 : t.host.player2}
                </span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {CLAW_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-pressed={value === color}
                      aria-label={color}
                      onClick={() => onChange(player === 'p1' ? { p1Color: color } : { p2Color: color })}
                      className={`h-5 w-5 rounded-full border-2 transition ${
                        value === color
                          ? 'scale-110 border-[var(--wn-12)]'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ background: color }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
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
  const [settings, setSettings] = useState<ClawSettings>(() => loadClawSettings());

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sfxRef = useRef(settings.sfxVolume / 100);
  sfxRef.current = settings.sfxVolume / 100;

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
  /** Wall-clock end of the whole game; set when the teacher presses Start. */
  const gameEndsAtRef = useRef(0);
  /** Length of one round in ms, frozen at Start so a settings change cannot move it. */
  const roundMsRef = useRef(settings.roundSeconds * 1000);
  const fieldRef = useRef<HTMLDivElement | null>(null);
  /** Playfield size the current bubble layout was measured against. */
  const fieldSizeRef = useRef({ width: 0, height: 0 });
  const bubbleEls = useRef<Record<string, HTMLDivElement | null>>({});
  const bubbleStateRef = useRef<Bubble[]>([]);
  const clawEls = useRef<Partial<Record<ClawPlayerId, HTMLDivElement | null>>>({});
  const armEls = useRef<Partial<Record<ClawPlayerId, HTMLDivElement | null>>>({});
  const clawsRef = useRef<Record<ClawPlayerId, ClawState>>({
    p1: { x: 0.18, vel: 0, grabStart: 0, seenGrab: 0, hitThisGrab: false },
    p2: { x: 0.82, vel: 0, grabStart: 0, seenGrab: 0, hitThisGrab: false },
  });

  const applyPatch = useCallback((patch: Partial<ClawRoom>) => {
    if (!codeRef.current) return;
    void patchClawRoom(codeRef.current, patch).catch(() => setOffline(true));
  }, []);

  const playerName = (player: ClawPlayerId) =>
    player === 'p1' ? t.host.player1 : t.host.player2;

  const playerColor = (player: ClawPlayerId) =>
    player === 'p1' ? settings.p1Color : settings.p2Color;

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

  const updateSettings = (patch: Partial<ClawSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveClawSettings(next);
      return next;
    });
  };

  const resetSettings = () => {
    setSettings({ ...DEFAULT_CLAW_SETTINGS });
    saveClawSettings(DEFAULT_CLAW_SETTINGS);
  };

  // The game screen works in portrait and landscape alike — never stay locked to one.
  useEffect(() => {
    try {
      screen.orientation?.unlock?.();
    } catch {
      /* Orientation locking needs fullscreen; nothing to unlock otherwise. */
    }
  }, []);

  // ── Room lifecycle ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!clawAvailable()) {
      setErrorText(t.host.firebaseMissing);
      setPhase('error');
      return;
    }
    const initial = settingsRef.current;
    let alive = true;
    setPhase('boot');
    createClawRoom(plannedRoundCount(initial), {
      p1: initial.p1Color,
      p2: initial.p2Color,
    })
      .then((created) => {
        if (!alive) {
          void deleteClawRoom(created);
          return;
        }
        codeRef.current = created;
        setCode(created);
        roundsRef.current = buildClawRounds(plannedRoundCount(initial));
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

  // Mirror who is connected (and the chosen colours) into the room document so the phones
  // can confirm their spot and paint themselves in the right colour.
  useEffect(() => {
    if (phase !== 'lobby') return;
    const p1 = Boolean(inputs.p1);
    const p2 = Boolean(inputs.p2);
    if (joinedRef.current.p1 === p1 && joinedRef.current.p2 === p2) return;
    joinedRef.current = { p1, p2 };
    applyPatch({ joined: { p1, p2 } });
  }, [inputs, phase, applyPatch]);

  useEffect(() => {
    if (phase !== 'lobby') return;
    applyPatch({
      colors: { p1: settings.p1Color, p2: settings.p2Color },
      totalRounds: plannedRoundCount(settings),
    });
  }, [phase, settings, applyPatch]);

  // ── Round control ─────────────────────────────────────────────────────────
  const beginRound = (index: number) => {
    const prepared = roundsRef.current[index - 1];
    if (!prepared) {
      setPhase('ended');
      return;
    }
    const now = Date.now();
    const deadline = Math.min(now + roundMsRef.current, gameEndsAtRef.current || Number.MAX_SAFE_INTEGER);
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
      deadline,
      result: 'none',
      answer: '',
    };
    roundRef.current = nextRound;
    setRound(nextRound);
    setClock(now);
    clawsRef.current = {
      p1: { x: clawsRef.current.p1.x, vel: 0, grabStart: 0, seenGrab: inputsRef.current.p1?.grabSeq ?? 0, hitThisGrab: false },
      p2: { x: clawsRef.current.p2.x, vel: 0, grabStart: 0, seenGrab: inputsRef.current.p2?.grabSeq ?? 0, hitThisGrab: false },
    };
    applyPatch({ status: 'playing', roundIndex: index, round: nextRound, scores: scoresRef.current, winner: '' });
  };

  const finishGame = () => {
    const finalScores = scoresRef.current;
    const winner: ClawRoom['winner'] =
      finalScores.p1 === finalScores.p2 ? 'tie' : finalScores.p1 > finalScores.p2 ? 'p1' : 'p2';
    applyPatch({ status: 'ended', winner, scores: finalScores });
    setPhase('ended');
    // "Times up" belongs to the final whistle only — a lost round uses the skip cue.
    playSound(SINGLE_SOUND_EFFECTS.TIMES_UP_WORD, sfxRef.current);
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
      playSound(SKIP_SOUNDS, sfxRef.current);
    } else {
      showBanner({ tone: 'good', text: t.host.correct(playerName(result)) });
      playSound(CORRECT_SOUNDS, sfxRef.current);
    }
  };

  const advanceRound = () => {
    const current = roundRef.current;
    if (!current) return;
    const outOfTime = gameEndsAtRef.current > 0 && Date.now() >= gameEndsAtRef.current;
    if (outOfTime || current.index >= roundsRef.current.length) {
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
    playSound(SKIP_SOUNDS, sfxRef.current);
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
    const active = settingsRef.current;
    const rounds = buildClawRounds(plannedRoundCount(active));
    if (rounds.length === 0) {
      setErrorText(t.host.noRounds);
      setPhase('error');
      return;
    }
    roundsRef.current = rounds;
    roundMsRef.current = active.roundSeconds * 1000;
    gameEndsAtRef.current = Date.now() + active.totalSeconds * 1000;
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    setOffline(false);
    playSound(SINGLE_SOUND_EFFECTS.START_GAME_SOUND, sfxRef.current);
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

  // ── Bubble layout for each round, reused whenever the playfield resizes ───
  const layoutField = useCallback((fresh: boolean) => {
    const field = fieldRef.current;
    if (!field) return;
    const width = field.clientWidth || 900;
    const height = field.clientHeight || 520;
    const prev = fieldSizeRef.current;
    const size = Math.max(54, Math.min(132, Math.min(width, height) * 0.17));
    const current = roundRef.current;

    if (fresh || bubbleStateRef.current.length === 0 || prev.width === 0) {
      if (!current) {
        bubbleStateRef.current = [];
        setBubbles([]);
        return;
      }
      const layout = makeBubbles(current.options, correctIdRef.current, size, width, height);
      bubbleStateRef.current = layout;
      setBubbles(layout);
    } else {
      // Same round, different viewport (phone rotated, window resized): rescale the
      // existing positions instead of re-rolling so the words stay where players saw them.
      const sx = prev.width > 0 ? width / prev.width : 1;
      const sy = prev.height > 0 ? height / prev.height : 1;
      const minX = size / 2 + 6;
      const maxX = Math.max(minX, width - size / 2 - 6);
      const minY = size / 2 + 26;
      const maxY = Math.max(minY, height - size / 2 - 26);
      for (const bubble of bubbleStateRef.current) {
        bubble.size = size;
        bubble.x = clamp(bubble.x * sx, minX, maxX);
        bubble.y = clamp(bubble.y * sy, minY, maxY);
        const el = bubbleEls.current[bubble.id];
        if (el) {
          el.style.width = `${size}px`;
          el.style.height = `${size}px`;
          el.style.transform = `translate3d(${bubble.x - size / 2}px, ${
            bubble.y - size / 2
          }px, 0)`;
        }
      }
      setBubbles(bubbleStateRef.current.map((bubble) => ({ ...bubble })));
    }

    fieldSizeRef.current = { width, height };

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
  }, []);

  useLayoutEffect(() => {
    if (phase !== 'playing' || !round) {
      bubbleStateRef.current = [];
      fieldSizeRef.current = { width: 0, height: 0 };
      setBubbles([]);
      return;
    }
    layoutField(true);
  }, [phase, round?.index, layoutField]);

  // Free portrait/landscape rotation: refit bubbles and claws on every field resize.
  useEffect(() => {
    if (phase !== 'playing') return;
    const field = fieldRef.current;
    if (!field || typeof ResizeObserver === 'undefined') return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const width = field.clientWidth;
        const height = field.clientHeight;
        if (
          width === fieldSizeRef.current.width &&
          height === fieldSizeRef.current.height
        ) {
          return;
        }
        layoutField(false);
      });
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(field);
    window.addEventListener('orientationchange', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('orientationchange', schedule);
    };
  }, [phase, layoutField]);

  // ── Clock: round deadline, total play time and the pause between rounds ───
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

          // Ease toward the held direction instead of snapping to full speed: the claw
          // glides away and coasts to a stop, which reads far smoother on a projector
          // than a hard start/stop driven by a network-lagged button press.
          // A reversal gets extra grip so flipping left→right still feels immediate
          // instead of the claw drifting through a long brake.
          const targetVel = dir * CLAW_MAX_SPEED;
          const reversing = dir !== 0 && claw.vel !== 0 && Math.sign(claw.vel) !== dir;
          const rate = dir === 0 ? CLAW_FRICTION : reversing ? CLAW_ACCEL * 2.6 : CLAW_ACCEL;
          claw.vel += (targetVel - claw.vel) * Math.min(1, rate * dt);
          if (Math.abs(claw.vel) < 0.001) claw.vel = 0;
          claw.x = clamp(claw.x + claw.vel * dt, 0.04, 0.96);
          if (claw.x <= 0.04 || claw.x >= 0.96) claw.vel = 0;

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
              // The arm now reaches the opposite rail — a full-height sweep, so a claw
              // sitting anywhere on its rail can pick a bubble near the other side.
              // Smoothstep instead of sin: the arm eases out of the rail, peaks in the
              // middle and settles before retracting, with no velocity jump at either end.
              const p = clamp(progress, 0, 1);
              const eased = p * p * (3 - 2 * p);
              extension = eased * Math.max(0, height - 64);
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

  // One loop for the whole session; rolling a file per render would restart it constantly.
  const musicUrl = useMemo(
    () => GAME_MUSIC_URL[Math.floor(Math.random() * GAME_MUSIC_URL.length)],
    [],
  );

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
    scores.p1 === scores.p2
      ? t.host.tie
      : t.host.winner(scores.p1 > scores.p2 ? t.host.player1 : t.host.player2);

  const secondsLeft = round ? Math.max(0, Math.ceil((round.deadline - clock) / 1000)) : 0;
  const timePct = round && round.deadline > round.startedAt
    ? clamp(((round.deadline - clock) / (round.deadline - round.startedAt)) * 100, 0, 100)
    : 0;
  const totalLeftMs = gameEndsAtRef.current > 0 ? Math.max(0, gameEndsAtRef.current - clock) : 0;

  const renderScoreBox = (player: ClawPlayerId) => (
    <div
      className="flex min-w-[64px] flex-col items-center justify-center rounded-[var(--r-md)] border-2 px-2 py-1 sm:min-w-[92px] sm:px-3 sm:py-1.5"
      style={{ borderColor: playerColor(player), background: `${playerColor(player)}14` }}
    >
      <span
        className="text-[0.58rem] font-bold uppercase tracking-[0.1em] sm:text-[0.62rem] sm:tracking-[0.12em]"
        style={{ color: playerColor(player) }}
      >
        {player === 'p1' ? t.host.player1 : t.host.player2}
      </span>
      <span
        className="text-lg font-extrabold tabular-nums leading-tight sm:text-xl"
        style={{ color: playerColor(player) }}
      >
        {scores[player]}
      </span>
    </div>
  );

  const renderClaw = (player: ClawPlayerId) => {
    const color = playerColor(player);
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
      <div className="wc-theme wc-viewport flex w-full flex-col items-center justify-center gap-4 bg-[var(--page-bg)] px-6 text-center text-[var(--wn-12)]">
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
      <div className="wc-theme wc-viewport w-full overflow-y-auto bg-[var(--page-bg)] text-[var(--wn-12)]">
        <BackgroundMusicPlayer
          volume={(settings.musicVolume / 100) * MUSIC_GAIN_SETUP}
          musicUrl={musicUrl}
          loop
        />
        <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:py-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--wa-5)] bg-[var(--wa-2)] px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-[var(--wa-11)]">
                <span className="wc-live-dot" />
                {t.host.liveBadge}
              </span>
              <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{t.host.title}</h1>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-[var(--wn-10)]">
                {t.host.subtitle}
              </p>
            </div>
            <div className="rounded-[var(--r-md)] border border-[var(--wn-4)] bg-[var(--card-bg)] px-4 py-2 text-right">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)]">
                {t.host.roomCode}
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-[0.3em]">{code}</p>
            </div>
          </header>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {CLAW_PLAYERS.map((player) => {
                  const joined = Boolean(inputs[player]);
                  const color = playerColor(player);
                  return (
                    <div key={player} className="wc-card flex flex-col items-center gap-3 p-4">
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-bold" style={{ color }}>
                          {playerName(player)}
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
                        className="w-full max-w-[220px] rounded-[var(--r-md)] border-2 bg-white p-2 [&_svg]:h-auto [&_svg]:w-full"
                        style={{ borderColor: color }}
                        // The QR library emits a self-contained SVG string.
                        dangerouslySetInnerHTML={{ __html: qrSvgs ? qrSvgs[player] : '' }}
                      />
                      <p className="text-center text-[0.7rem] leading-snug text-[var(--wn-9)]">
                        {t.host.scanHint}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="wc-card flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[var(--wn-12)]">{t.host.lobbyTitle}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--wn-9)]">{t.host.lobbyBody}</p>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[var(--wn-9)]">
                    {connectedCount}/2
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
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
            </div>

            <ClawSettingsPanel
              settings={settings}
              onChange={updateSettings}
              onReset={resetSettings}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--wn-9)]">
            {shareWarning && <span className="font-semibold text-rose-700">{shareWarningText}</span>}
            {offline && <span className="font-semibold text-rose-700">{t.host.createFailed}</span>}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    return (
      <div className="wc-theme wc-viewport flex w-full flex-col items-center justify-center gap-5 bg-[var(--page-bg)] px-6 text-center text-[var(--wn-12)]">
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
    <div className="wc-theme wc-viewport flex w-full flex-col overflow-hidden bg-[var(--page-bg)] text-[var(--wn-12)]">
      <BackgroundMusicPlayer
        volume={(settings.musicVolume / 100) * MUSIC_GAIN_GAME}
        musicUrl={musicUrl}
        loop
      />

      {/* Top HUD — meaning on the left, one score box per player, exactly like the sketch. */}
      <div className="flex items-stretch gap-2 px-3 pt-3 sm:gap-3 sm:px-4">
        <div className="wc-card flex min-w-0 flex-1 flex-col justify-center px-3 py-1.5 sm:px-5 sm:py-2">
          <span className="text-[0.55rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)] sm:text-[0.6rem] sm:tracking-[0.18em]">
            {t.host.meaningLabel}
          </span>
          <p className="truncate text-lg font-extrabold leading-tight sm:text-2xl md:text-3xl">
            {round?.meaning}
          </p>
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
          {round ? t.host.roundOnly(round.index) : ''}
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
        <span className="shrink-0 rounded-full border border-[var(--wn-4)] px-2.5 py-0.5 text-[0.68rem] font-semibold tabular-nums text-[var(--wn-10)]">
          {t.host.totalLeft(formatClock(totalLeftMs))}
        </span>
      </div>

      {/* Top rail — tinted in Player 1's colour so the two sides read instantly. */}
      <div
        className="mx-3 mt-1 h-1.5 rounded-full sm:mx-4"
        style={{ background: playerColor('p1'), opacity: 0.85 }}
      />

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

      {/* Bottom rail — Player 2's colour. */}
      <div
        className="mx-3 h-1.5 rounded-full sm:mx-4"
        style={{ background: playerColor('p2'), opacity: 0.85 }}
      />

      <div className="flex items-center justify-between gap-3 px-3 py-2 text-[0.68rem] text-[var(--wn-9)] sm:px-4">
        <span className="truncate">{t.host.hint}</span>
        <span className="shrink-0 font-semibold tracking-[0.22em] text-[var(--wn-10)]">{code}</span>
      </div>
    </div>
  );
};
