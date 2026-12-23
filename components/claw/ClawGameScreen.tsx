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
  MUSIC_GAIN_RUSH_HOUR,
  MUSIC_GAIN_SETUP,
  SINGLE_SOUND_EFFECTS,
  SKIP_SOUNDS,
  playSound,
} from '../../constants';
import { buildClawRounds, type ClawPreparedRound } from './clawWords';
import { BossIcon, ClawItemIcon, TrophyIcon, type ClawItemKind } from './ClawIcons';
import {
  CLAW_COLORS,
  CLAW_ROUND_SECONDS,
  CLAW_SENSITIVITY_MAX,
  CLAW_SENSITIVITY_MIN,
  CLAW_SENSITIVITY_STEP,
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
const GRAB_MS = 460;
/**
 * Normalized rail speed at 100% sensitivity: one full sweep takes roughly a second.
 * Sensitivity in settings scales this from 0.5× (slow, precise) to 2× (fast glide).
 */
const CLAW_BASE_SPEED = 0.9;
/** Vertical distance from a rail to the closed claw tip, in px. */
const CLAW_TIP_OFFSET = 66;
/**
 * Exponential response rates (1/s). High enough that the claw answers a press or a
 * release within a couple of frames, which hides most of the network hop on the projector.
 */
const CLAW_ACCEL_RATE = 22;
const CLAW_FRICTION_RATE = 19;
const CLAW_REVERSE_RATE = 46;
const HIT_SCORE = 100;
const MISS_SCORE = -30;
/** Cả hai gắp trúng bong bóng đúng trong cùng khung hình: draw, mỗi người +50. */
const ROUND_DRAW_SCORE = 50;
const DIAMOND_SCORE = 500;
const SHIELD_BONUS = 20;
/** Combo bonus per consecutive correct grab, capped so a runaway streak stays rare. */
const COMBO_STEP = 20;
const COMBO_MAX = 5;
/** Speed bonus when the right word is caught early in the round. */
const SPEED_BONUS_HIGH = 50;
const SPEED_BONUS_MID = 25;
const SPEED_BONUS_HIGH_FRAC = 0.68;
const SPEED_BONUS_MID_FRAC = 0.42;
const FREEZE_MS = 3500;
const FREEZE_MOTION = 0.14;
const STUN_MS = 1400;
const REVERSE_MS = 4000;
/** A boss appears after every this many normal rounds. */
const BOSS_EVERY = 5;
const BOSS_COPY_COUNT = 3;
const BOSS_HP = 10;
const BOSS_HIT_SCORE = 100;
/** Cả hai gắp trúng cùng khung hình: draw, boss mất 2 HP, mỗi người +50 điểm. */
const BOSS_DRAW_DAMAGE = 2;
const BOSS_DRAW_SCORE = 50;
const BOSS_BONUS_TOP = 100;
const BOSS_BONUS_OTHER = 50;
/** While transparent the other player cannot damage the boss. */
const BOSS_LOCK_MS = 800;
/** A boss fight gets at least this long, even if the round timer is set shorter. */
const BOSS_MIN_MS = 30000;

type Phase = 'boot' | 'lobby' | 'playing' | 'ended' | 'error';

type BubbleKind = 'word' | ClawItemKind;

interface Bubble {
  id: string;
  kind: BubbleKind;
  text: string;
  correct: boolean;
  /** Centre in pixels inside the playfield. */
  x: number;
  y: number;
  /** Capsule size so the word always fits on a single line. */
  width: number;
  height: number;
  fontSize: number;
  vx: number;
  /** Upward speed as a fraction of the playfield height per second. */
  riseFactor: number;
  popped: boolean;
}

type ClawFlash = 'hit' | 'miss' | 'wrong' | 'blocked';

interface ClawState {
  /** Normalized position along the rail. */
  x: number;
  /** Normalized speed, eased from the held direction so the arm never snaps. */
  vel: number;
  grabStart: number;
  seenGrab: number;
  /** Raw direction already applied, so an input change can be caught up once. */
  seenRawDir: -1 | 0 | 1;
  hitThisGrab: boolean;
  flash: ClawFlash | null;
  flashUntil: number;
}

interface PlayerFx {
  shield: boolean;
  double: boolean;
  stunUntil: number;
  reverseUntil: number;
  combo: number;
}

const emptyPlayerFx = (): PlayerFx => ({
  shield: false,
  double: false,
  stunUntil: 0,
  reverseUntil: 0,
  combo: 0,
});

/** One of the three boss copies hovering mid-field, each holding a word sign. */
interface BossCopy {
  id: string;
  word: string;
  correct: boolean;
  /** Normalized home position inside the field (0..1); the copy drifts around it. */
  homeX: number;
  homeY: number;
  /** Current centre in pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Sign board size and boss creature size, recomputed on every resize. */
  signWidth: number;
  signHeight: number;
  bossSize: number;
  fontSize: number;
  phase: number;
}

interface BossState {
  hp: number;
  maxHp: number;
  damage: { p1: number; p2: number };
}

interface BossLogic extends BossState {
  /** Wall-clock until the boss turns solid again; while locked it is transparent. */
  lockUntil: number;
}

interface SpecialSpawn {
  kind: ClawItemKind;
  /** Milliseconds after the round started. */
  delayMs: number;
}

/** One slot on the round timeline: a normal bubble round or a boss fight. */
interface RoundSlot {
  mode: 'normal' | 'boss';
  prepared: ClawPreparedRound;
}

type BurstKind = 'hit' | 'wrong' | 'blocked' | 'item' | 'miss' | 'diamond';

interface Burst {
  id: number;
  kind: BurstKind;
  x: number;
  y: number;
  text?: string;
}

interface Banner {
  tone: 'good' | 'bad' | 'neutral';
  text: string;
  detail?: string;
}

/**
 * Tỉ lệ xuất hiện vật phẩm đặc biệt. Kim cương để trọng số thấp (~12%) để +500 điểm
 * vẫn là món hời hiếm, còn khiên nhiều hơn cho người chơi có lưới an toàn.
 */
const SPECIAL_TABLE: { kind: ClawItemKind; weight: number }[] = [
  { kind: 'shield', weight: 26 },
  { kind: 'diamond', weight: 12 },
  { kind: 'freeze', weight: 14 },
  { kind: 'double', weight: 18 },
  { kind: 'stun', weight: 10 },
  { kind: 'reverse', weight: 10 },
];

const pickSpecialKind = (exclude: ClawItemKind[] = []): ClawItemKind => {
  const pool = SPECIAL_TABLE.filter((item) => !exclude.includes(item.kind));
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * total;
  for (const item of pool) {
    roll -= item.weight;
    if (roll <= 0) return item.kind;
  }
  return pool[0]?.kind ?? 'shield';
};

/** Lên lịch vật phẩm cho một vòng: vòng 1 dạy khiên + kim cương, các vòng sau ngẫu nhiên. */
const makeRoundSpecials = (roundIndex: number, roundMs: number): SpecialSpawn[] => {
  if (roundIndex === 1) {
    return [
      { kind: 'shield', delayMs: Math.min(1600, roundMs * 0.18) },
      { kind: 'diamond', delayMs: Math.min(4300, roundMs * 0.5) },
    ];
  }
  const first = pickSpecialKind();
  const list: SpecialSpawn[] = [{ kind: first, delayMs: 1200 + Math.random() * 900 }];
  if (Math.random() < 0.7) {
    list.push({ kind: pickSpecialKind([first]), delayMs: 3900 + Math.random() * 1800 });
  }
  return list;
};

/** Sau mỗi BOSS_EVERY vòng thường (5 vòng) chèn một vòng boss: 1-5 thường, 6 boss, … */
const buildRoundSlots = (prepared: ClawPreparedRound[]): RoundSlot[] =>
  prepared.map((round, index) => ({
    mode: (index + 1) % (BOSS_EVERY + 1) === 0 ? 'boss' : 'normal',
    prepared: round,
  }));

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const otherPlayer = (player: ClawPlayerId): ClawPlayerId => (player === 'p1' ? 'p2' : 'p1');

/** Phân thân boss chọn 1 từ đúng + 2 từ nhiễu, xáo trộn vị trí. */
const makeBossCopies = (
  options: ClawPreparedRound['options'],
  correctId: string,
): BossCopy[] => {
  const correct = options.find((option) => option.id === correctId);
  if (!correct) return [];
  const decoys = options
    .filter((option) => option.id !== correctId)
    .sort(() => Math.random() - 0.5)
    .slice(0, BOSS_COPY_COUNT - 1);
  const entries = [
    { text: correct.text, correct: true },
    ...decoys.map((option) => ({ text: option.text, correct: false })),
  ].sort(() => Math.random() - 0.5);
  const homes: { x: number; y: number }[] = [
    { x: 0.22, y: 0.52 },
    { x: 0.5, y: 0.46 },
    { x: 0.78, y: 0.54 },
  ];
  return entries.map((entry, index) => ({
    id: `boss-${index}`,
    word: entry.text,
    correct: entry.correct,
    homeX: homes[index]?.x ?? 0.5,
    homeY: homes[index]?.y ?? 0.5,
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    signWidth: 0,
    signHeight: 0,
    bossSize: 0,
    fontSize: 0,
    phase: Math.random() * Math.PI * 2,
  }));
};

const fitBossCopy = (copy: BossCopy, fieldWidth: number, fieldHeight: number) => {
  const minDim = Math.min(fieldWidth, fieldHeight);
  const bossSize = clamp(minDim * 0.105, 56, 104);
  let fontSize = clamp(minDim * 0.052, 18, 34);
  const maxSignWidth = Math.max(120, fieldWidth * 0.27);
  for (let pass = 0; pass < 2; pass += 1) {
    const needed = copy.word.length * fontSize * 0.62 + fontSize * 1.8;
    if (needed <= maxSignWidth) break;
    fontSize = Math.max(14, fontSize * (maxSignWidth / needed));
  }
  const signWidth = Math.min(
    maxSignWidth,
    Math.max(fontSize * 4.2, copy.word.length * fontSize * 0.62 + fontSize * 1.8),
  );
  const signHeight = clamp(fontSize * 2.3, 44, 76);
  copy.bossSize = bossSize;
  copy.fontSize = fontSize;
  copy.signWidth = signWidth;
  copy.signHeight = signHeight;
  copy.width = Math.max(signWidth, bossSize);
  copy.height = bossSize + signHeight - 10;
  const minX = copy.width / 2 + 10;
  const maxX = Math.max(minX, fieldWidth - copy.width / 2 - 10);
  const minY = copy.height / 2 + 10;
  const maxY = Math.max(minY, fieldHeight - copy.height / 2 - 10);
  copy.x = clamp(copy.homeX * fieldWidth, minX, maxX);
  copy.y = clamp(copy.homeY * fieldHeight, minY, maxY);
};

const normalizeDir = (value: number | undefined): -1 | 0 | 1 =>
  value === undefined || Number.isNaN(value) ? 0 : value < 0 ? -1 : value > 0 ? 1 : 0;

/**
 * How far the host is willing to rewind input after a network hop. Phones and the
 * projector may drift a little, so anything outside this window is treated as clock
 * skew and ignored instead of teleporting the claw.
 */
const INPUT_LEAD_LIMIT_MS = 260;

/**
 * Sizes a bubble from its word so the label stays on ONE line at a projector-friendly
 * font size: short words become round bubbles, long words stretch into glossy capsules.
 */
const measureBubble = (text: string, fieldWidth: number, fieldHeight: number) => {
  const minDim = Math.min(fieldWidth, fieldHeight);
  const maxWidth = Math.max(140, fieldWidth * 0.36);
  const charWidth = 0.62;
  let fontSize = clamp(minDim * 0.062, 22, 44);
  // Shrink only as much as needed to respect the width cap; never wrap.
  for (let pass = 0; pass < 2; pass += 1) {
    const needed = text.length * fontSize * charWidth + fontSize * 1.5;
    if (needed <= maxWidth) break;
    fontSize = Math.max(17, fontSize * (maxWidth / needed));
  }
  const textWidth = text.length * fontSize * charWidth;
  const height = clamp(fontSize * 2.35, 66, 132);
  const width = Math.min(maxWidth, Math.max(height, textWidth + fontSize * 1.5));
  return { width, height, fontSize };
};

const makeBubbles = (
  options: ClawPreparedRound['options'],
  correctId: string,
  fieldWidth: number,
  fieldHeight: number,
): Bubble[] => {
  const placed: Bubble[] = [];
  const pad = 12;

  for (const option of options) {
    const metrics = measureBubble(option.text, fieldWidth, fieldHeight);
    const minX = metrics.width / 2 + pad;
    const maxX = Math.max(minX, fieldWidth - metrics.width / 2 - pad);
    const minY = metrics.height / 2 + pad;
    const maxY = Math.max(minY, fieldHeight - metrics.height / 2 - pad);
    let x = fieldWidth / 2;
    let y = minY + ((maxY - minY) * (placed.length + 0.5)) / options.length;
    for (let attempt = 0; attempt < 140; attempt += 1) {
      const candidateX = minX + Math.random() * (maxX - minX);
      const candidateY = minY + Math.random() * (maxY - minY);
      const clash = placed.some(
        (bubble) =>
          Math.abs(bubble.x - candidateX) < (bubble.width + metrics.width) / 2 + 14 &&
          Math.abs(bubble.y - candidateY) < (bubble.height + metrics.height) / 2 + 14,
      );
      if (!clash) {
        x = candidateX;
        y = candidateY;
        break;
      }
    }
    placed.push({
      id: option.id,
      kind: 'word',
      text: option.text,
      correct: option.id === correctId,
      x,
      y,
      width: metrics.width,
      height: metrics.height,
      fontSize: metrics.fontSize,
      vx: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 14),
      // Each bubble rises at its own pace so the four drift apart naturally.
      riseFactor: 0.035 + Math.random() * 0.025,
      popped: false,
    });
  }

  return placed;
};

/** Tạo bong bóng vật phẩm đặc biệt, tránh chồng lên các bong bóng đang có. */
const makeSpecialBubble = (
  kind: ClawItemKind,
  id: string,
  fieldWidth: number,
  fieldHeight: number,
  existing: Bubble[],
): Bubble => {
  const minDim = Math.min(fieldWidth, fieldHeight);
  const size = clamp(minDim * 0.1, 64, 112);
  const pad = 14;
  const minX = size / 2 + pad;
  const maxX = Math.max(minX, fieldWidth - size / 2 - pad);
  const minY = size / 2 + pad;
  const maxY = Math.max(minY, fieldHeight - size / 2 - pad);
  let x = fieldWidth / 2;
  let y = minY + (maxY - minY) * 0.5;
  for (let attempt = 0; attempt < 140; attempt += 1) {
    const candidateX = minX + Math.random() * (maxX - minX);
    const candidateY = minY + Math.random() * (maxY - minY);
    const clash = existing.some(
      (bubble) =>
        !bubble.popped &&
        Math.abs(bubble.x - candidateX) < (bubble.width + size) / 2 + 16 &&
        Math.abs(bubble.y - candidateY) < (bubble.height + size) / 2 + 16,
    );
    if (!clash) {
      x = candidateX;
      y = candidateY;
      break;
    }
  }
  return {
    id,
    kind,
    text: '',
    correct: false,
    x,
    y,
    width: size,
    height: size,
    fontSize: clamp(size * 0.15, 11, 18),
    vx: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 14),
    riseFactor: 0.028 + Math.random() * 0.016,
    popped: false,
  };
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
        <div className="flex items-baseline justify-between">
          <span className={fieldLabel}>{t.settings.sensitivity}</span>
          <span className="text-sm font-bold tabular-nums text-[var(--wn-12)]">
            {settings.sensitivity}%
          </span>
        </div>
        <input
          type="range"
          min={CLAW_SENSITIVITY_MIN}
          max={CLAW_SENSITIVITY_MAX}
          step={CLAW_SENSITIVITY_STEP}
          value={settings.sensitivity}
          onChange={(event) => onChange({ sensitivity: Number(event.target.value) })}
          aria-label={t.settings.sensitivity}
          className="mt-2 w-full cursor-pointer"
          style={{ accentColor: 'var(--wa-9)' }}
        />
        <div className="mt-1 flex justify-between text-[0.65rem] font-semibold text-[var(--wn-8)]">
          <span>{t.settings.slower}</span>
          <span>{t.settings.faster}</span>
        </div>
        <p className="mt-1.5 text-[0.68rem] leading-relaxed text-[var(--wn-9)]">
          {t.settings.sensitivityHint}
        </p>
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
  const [fx, setFx] = useState<Record<ClawPlayerId, PlayerFx>>({
    p1: emptyPlayerFx(),
    p2: emptyPlayerFx(),
  });
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [frozen, setFrozen] = useState(false);
  const [bossCopies, setBossCopies] = useState<BossCopy[]>([]);
  const [bossView, setBossView] = useState<{ hp: number; maxHp: number } | null>(null);
  const [rushTrack, setRushTrack] = useState<string | null>(null);
  const [settings, setSettings] = useState<ClawSettings>(() => loadClawSettings());
  /** `?clawDebug=1` shows a small FPS / input-latency readout in the footer. */
  const clawDebug = useMemo(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('clawDebug') === '1',
    [],
  );

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sfxRef = useRef(settings.sfxVolume / 100);
  sfxRef.current = settings.sfxVolume / 100;

  const codeRef = useRef('');
  const roundsRef = useRef<ClawPreparedRound[]>([]);
  const slotsRef = useRef<RoundSlot[]>([]);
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
  const tankRef = useRef<HTMLDivElement | null>(null);
  /** Playfield size the current bubble layout was measured against. */
  const fieldSizeRef = useRef({ width: 0, height: 0 });
  const bubbleEls = useRef<Record<string, HTMLDivElement | null>>({});
  const bubbleStateRef = useRef<Bubble[]>([]);
  const clawEls = useRef<Partial<Record<ClawPlayerId, HTMLDivElement | null>>>({});
  const armEls = useRef<Partial<Record<ClawPlayerId, HTMLSpanElement | null>>>({});
  /** Hiệu ứng đang chạy của từng người chơi — nguồn sự thật cho cả rAF lẫn HUD. */
  const fxRef = useRef<Record<ClawPlayerId, PlayerFx>>({
    p1: emptyPlayerFx(),
    p2: emptyPlayerFx(),
  });
  const freezeUntilRef = useRef(0);
  const specialQueueRef = useRef<SpecialSpawn[]>([]);
  const specialSeqRef = useRef(0);
  const burstSeqRef = useRef(0);
  /** Boss đang đánh (null ở vòng thường). */
  const bossRef = useRef<BossLogic | null>(null);
  const bossCopiesRef = useRef<BossCopy[]>([]);
  const bossElRef = useRef<HTMLDivElement | null>(null);
  const bossCopyEls = useRef<Record<string, HTMLDivElement | null>>({});
  const timerFillRef = useRef<HTMLSpanElement | null>(null);
  const secondsElRef = useRef<HTMLSpanElement | null>(null);
  const totalElRef = useRef<HTMLSpanElement | null>(null);
  const debugRef = useRef<HTMLSpanElement | null>(null);
  // Formatter kept in a ref so the 60fps loop can repaint the total clock without
  // depending on a fresh translation object every render.
  const totalLeftTextRef = useRef<(ms: number) => string>(() => '');
  totalLeftTextRef.current = (ms) => t.host.totalLeft(formatClock(ms));
  const clawsRef = useRef<Record<ClawPlayerId, ClawState>>({
    p1: { x: 0.18, vel: 0, grabStart: 0, seenGrab: 0, seenRawDir: 0, hitThisGrab: false, flash: null, flashUntil: 0 },
    p2: { x: 0.82, vel: 0, grabStart: 0, seenGrab: 0, seenRawDir: 0, hitThisGrab: false, flash: null, flashUntil: 0 },
  });
  /** Last measured phone → host input latency, for the ?clawDebug=1 readout. */
  const inputLatencyRef = useRef<number | null>(null);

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

  const updatePlayerFx = useCallback(
    (player: ClawPlayerId, updater: (current: PlayerFx) => PlayerFx) => {
      const next = { ...fxRef.current, [player]: updater(fxRef.current[player]) };
      fxRef.current = next;
      setFx(next);
    },
    [],
  );

  /** Đặt lịch xoá một hiệu ứng tạm thời; bỏ qua nếu hiệu ứng đã bị thay thế. */
  const scheduleFxClear = useCallback(
    (player: ClawPlayerId, key: 'stunUntil' | 'reverseUntil', until: number) => {
      window.setTimeout(() => {
        if (fxRef.current[player][key] !== until) return;
        updatePlayerFx(player, (current) => ({ ...current, [key]: 0 }));
      }, Math.max(0, until - Date.now()) + 40);
    },
    [updatePlayerFx],
  );

  const triggerClawFlash = useCallback((player: ClawPlayerId, flash: ClawFlash, ms = 420) => {
    const claw = clawsRef.current[player];
    claw.flash = flash;
    claw.flashUntil = performance.now() + ms;
  }, []);

  const spawnBurst = useCallback((kind: BurstKind, x: number, y: number, text?: string) => {
    burstSeqRef.current += 1;
    const id = burstSeqRef.current;
    setBursts((list) => [...list, { id, kind, x, y, text }]);
    window.setTimeout(() => {
      setBursts((list) => list.filter((item) => item.id !== id));
    }, 950);
  }, []);

  const shakeScreen = useCallback((strength = 1) => {
    const tank = tankRef.current;
    if (!tank) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    tank.animate(
      [
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        { transform: `translate3d(${(-7 * strength).toFixed(1)}px, ${(3 * strength).toFixed(1)}px, 0) rotate(${(-0.35 * strength).toFixed(2)}deg)` },
        { transform: `translate3d(${(6 * strength).toFixed(1)}px, ${(-3 * strength).toFixed(1)}px, 0) rotate(${(0.3 * strength).toFixed(2)}deg)` },
        { transform: `translate3d(${(-3 * strength).toFixed(1)}px, ${(1.5 * strength).toFixed(1)}px, 0)` },
        { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
      ],
      { duration: 320, easing: 'ease-out' },
    );
  }, []);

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
    const slot = slotsRef.current[index - 1];
    if (!slot) {
      setPhase('ended');
      return;
    }
    const prepared = slot.prepared;
    const isBoss = slot.mode === 'boss';
    const now = Date.now();
    const duration = isBoss ? Math.max(roundMsRef.current, BOSS_MIN_MS) : roundMsRef.current;
    const deadline = Math.min(now + duration, gameEndsAtRef.current || Number.MAX_SAFE_INTEGER);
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
      ...(isBoss ? { mode: 'boss' as const, bossHp: BOSS_HP, bossMaxHp: BOSS_HP } : {}),
    };
    roundRef.current = nextRound;
    setRound(nextRound);
    specialQueueRef.current = isBoss ? [] : makeRoundSpecials(index, roundMsRef.current);
    if (isBoss) {
      bossRef.current = { hp: BOSS_HP, maxHp: BOSS_HP, damage: { p1: 0, p2: 0 }, lockUntil: 0 };
      bossCopiesRef.current = [];
      setBossCopies([]);
      setBossView({ hp: BOSS_HP, maxHp: BOSS_HP });
      const tracks = SINGLE_SOUND_EFFECTS.RUSH_HOUR_MUSIC_LOOP;
      setRushTrack(tracks[Math.floor(Math.random() * tracks.length)] ?? null);
      playSound(CORRECT_SOUNDS, sfxRef.current);
      showBanner(
        { tone: 'bad', text: t.host.bossStart, detail: t.host.bossStartDetail },
        1900,
      );
    } else {
      bossRef.current = null;
      bossCopiesRef.current = [];
      setBossCopies([]);
      setBossView(null);
      setRushTrack(null);
    }
    freezeUntilRef.current = 0;
    setFrozen(false);
    clawsRef.current = {
      p1: {
        x: clawsRef.current.p1.x,
        vel: 0,
        grabStart: 0,
        seenGrab: inputsRef.current.p1?.grabSeq ?? 0,
        seenRawDir: normalizeDir(inputsRef.current.p1?.dir),
        hitThisGrab: false,
        flash: null,
        flashUntil: 0,
      },
      p2: {
        x: clawsRef.current.p2.x,
        vel: 0,
        grabStart: 0,
        seenGrab: inputsRef.current.p2?.grabSeq ?? 0,
        seenRawDir: normalizeDir(inputsRef.current.p2?.dir),
        hitThisGrab: false,
        flash: null,
        flashUntil: 0,
      },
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

  const finishRound = (result: 'timeout' | ClawPlayerId, bannerOverride?: Banner) => {
    if (solvedRef.current || !roundRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    revealUntilRef.current = Date.now() + REVEAL_MS;

    const answer = answerRef.current;
    const revealed: ClawRound = { ...roundRef.current, result, answer };
    roundRef.current = revealed;
    setRound(revealed);
    applyPatch({ round: revealed, scores: scoresRef.current });

    if (bannerOverride) {
      showBanner(bannerOverride);
    } else if (result === 'timeout') {
      if (fxRef.current.p1.combo > 0) updatePlayerFx('p1', (cur) => ({ ...cur, combo: 0 }));
      if (fxRef.current.p2.combo > 0) updatePlayerFx('p2', (cur) => ({ ...cur, combo: 0 }));
      showBanner({ tone: 'neutral', text: t.host.timeout(answer) });
    } else {
      showBanner({ tone: 'good', text: t.host.correct(playerName(result), HIT_SCORE) });
    }
    playSound(result === 'timeout' ? SKIP_SOUNDS : CORRECT_SOUNDS, sfxRef.current);
  };

  const advanceRound = () => {
    const current = roundRef.current;
    if (!current) return;
    const outOfTime = gameEndsAtRef.current > 0 && Date.now() >= gameEndsAtRef.current;
    if (outOfTime || current.index >= slotsRef.current.length) {
      finishGame();
      return;
    }
    beginRound(current.index + 1);
  };

  /** Kết thúc màn boss: trao +100 cho người gây nhiều damage hơn, +50 cho người còn lại. */
  const finishBoss = (defeated: boolean) => {
    const boss = bossRef.current;
    const current = roundRef.current;
    if (!boss || !current || current.mode !== 'boss' || solvedRef.current) return;
    solvedRef.current = true;
    setSolved(true);
    revealUntilRef.current = Date.now() + REVEAL_MS + 800;
    boss.lockUntil = 0;

    const { p1, p2 } = boss.damage;
    const b1 = p1 > p2 ? BOSS_BONUS_TOP : BOSS_BONUS_OTHER;
    const b2 = p2 > p1 ? BOSS_BONUS_TOP : BOSS_BONUS_OTHER;
    scoresRef.current = {
      p1: scoresRef.current.p1 + b1,
      p2: scoresRef.current.p2 + b2,
    };
    setScores(scoresRef.current);

    const result: ClawRound['result'] = p1 === p2 ? 'timeout' : p1 > p2 ? 'p1' : 'p2';
    const revealed: ClawRound = {
      ...current,
      result,
      answer: answerRef.current,
      bossHp: Math.max(0, boss.hp),
    };
    roundRef.current = revealed;
    setRound(revealed);
    applyPatch({ round: revealed, scores: scoresRef.current });

    showBanner({
      tone: defeated ? 'good' : 'bad',
      text: defeated ? t.host.bossDefeated : t.host.bossEscaped,
      detail: t.host.bossBonusDetail(playerName('p1'), b1, playerName('p2'), b2),
    });
    playSound(defeated ? CORRECT_SOUNDS : SKIP_SOUNDS, sfxRef.current);
  };

  const resolveItem = (player: ClawPlayerId, bubble: Bubble, now: number) => {
    const kind = bubble.kind as ClawItemKind;
    const other = otherPlayer(player);
    const name = playerName(player);
    const otherName = playerName(other);

    switch (kind) {
      case 'diamond': {
        scoresRef.current = {
          ...scoresRef.current,
          [player]: scoresRef.current[player] + DIAMOND_SCORE,
        };
        setScores(scoresRef.current);
        applyPatch({ scores: scoresRef.current });
        triggerClawFlash(player, 'hit', 520);
        spawnBurst('diamond', bubble.x, bubble.y, `+${DIAMOND_SCORE}`);
        shakeScreen(0.5);
        showBanner({ tone: 'good', text: t.host.itemDiamond(name) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        return;
      }
      case 'shield': {
        updatePlayerFx(player, (cur) => ({ ...cur, shield: true }));
        scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + SHIELD_BONUS };
        setScores(scoresRef.current);
        applyPatch({ scores: scoresRef.current });
        triggerClawFlash(player, 'hit');
        spawnBurst('item', bubble.x, bubble.y, `+${SHIELD_BONUS}`);
        showBanner({ tone: 'neutral', text: t.host.itemShield(name) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        return;
      }
      case 'freeze': {
        const until = now + FREEZE_MS;
        freezeUntilRef.current = until;
        setFrozen(true);
        window.setTimeout(() => {
          if (freezeUntilRef.current !== until) return;
          freezeUntilRef.current = 0;
          setFrozen(false);
        }, FREEZE_MS + 60);
        triggerClawFlash(player, 'hit');
        spawnBurst('item', bubble.x, bubble.y);
        showBanner({ tone: 'neutral', text: t.host.itemFreeze(name) }, 1500);
        playSound(SINGLE_SOUND_EFFECTS.POWERUP_TIME_FREEZE ?? CORRECT_SOUNDS, sfxRef.current);
        return;
      }
      case 'double': {
        updatePlayerFx(player, (cur) => ({ ...cur, double: true }));
        triggerClawFlash(player, 'hit');
        spawnBurst('item', bubble.x, bubble.y, '×2');
        showBanner({ tone: 'neutral', text: t.host.itemDouble(name) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        return;
      }
      case 'stun': {
        const until = now + STUN_MS;
        updatePlayerFx(other, (cur) => ({ ...cur, stunUntil: until }));
        scheduleFxClear(other, 'stunUntil', until);
        triggerClawFlash(player, 'hit');
        triggerClawFlash(other, 'wrong');
        spawnBurst('item', bubble.x, bubble.y);
        const size = fieldSizeRef.current;
        spawnBurst(
          'wrong',
          clawsRef.current[other].x * (size.width || 900),
          other === 'p1' ? 90 : (size.height || 520) - 90,
          t.host.badgeStun,
        );
        shakeScreen(0.7);
        showBanner({ tone: 'neutral', text: t.host.itemStun(name, otherName) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        return;
      }
      case 'reverse': {
        const until = now + REVERSE_MS;
        updatePlayerFx(other, (cur) => ({ ...cur, reverseUntil: until }));
        scheduleFxClear(other, 'reverseUntil', until);
        triggerClawFlash(player, 'hit');
        spawnBurst('item', bubble.x, bubble.y);
        showBanner({ tone: 'neutral', text: t.host.itemReverse(name, otherName) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        return;
      }
    }
  };

  const resolveGrab = (player: ClawPlayerId, bubble: Bubble) => {
    if (solvedRef.current) return;
    const now = Date.now();
    if (bubble.kind !== 'word') {
      resolveItem(player, bubble, now);
      return;
    }
    const currentFx = fxRef.current[player];

    if (bubble.correct) {
      const combo = currentFx.combo + 1;
      const comboBonus = Math.min(Math.max(0, combo - 1), COMBO_MAX) * COMBO_STEP;
      let speedBonus = 0;
      const currentRound = roundRef.current;
      if (currentRound) {
        const span = currentRound.deadline - currentRound.startedAt;
        const remaining = span > 0 ? clamp((currentRound.deadline - now) / span, 0, 1) : 0;
        if (remaining >= SPEED_BONUS_HIGH_FRAC) speedBonus = SPEED_BONUS_HIGH;
        else if (remaining >= SPEED_BONUS_MID_FRAC) speedBonus = SPEED_BONUS_MID;
      }
      const doubled = currentFx.double;
      const points = (HIT_SCORE + comboBonus + speedBonus) * (doubled ? 2 : 1);

      updatePlayerFx(player, (cur) => ({ ...cur, combo, double: false }));
      const other = otherPlayer(player);
      if (fxRef.current[other].combo > 0) {
        updatePlayerFx(other, (cur) => ({ ...cur, combo: 0 }));
      }
      scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + points };
      setScores(scoresRef.current);
      triggerClawFlash(player, 'hit');
      spawnBurst('hit', bubble.x, bubble.y, `+${points}`);

      const parts: string[] = [];
      if (comboBonus > 0) parts.push(t.host.comboTag(combo, comboBonus));
      if (speedBonus > 0) parts.push(t.host.speedTag(speedBonus));
      if (doubled) parts.push(t.host.doubleTag);
      finishRound(player, {
        tone: 'good',
        text: t.host.correct(playerName(player), points),
        detail: parts.length > 0 ? parts.join(' · ') : undefined,
      });
      return;
    }

    // Từ nhiễu: khiên đỡ một lần, nếu không thì trừ điểm và đứt combo.
    if (currentFx.shield) {
      updatePlayerFx(player, (cur) => ({ ...cur, shield: false }));
      triggerClawFlash(player, 'blocked');
      spawnBurst('blocked', bubble.x, bubble.y, t.host.badgeShield);
      showBanner({ tone: 'neutral', text: t.host.shieldBlocked(playerName(player)) }, 1500);
      playSound(CORRECT_SOUNDS, sfxRef.current);
      return;
    }
    if (currentFx.combo > 0) {
      updatePlayerFx(player, (cur) => ({ ...cur, combo: 0 }));
    }
    triggerClawFlash(player, 'wrong');
    spawnBurst('wrong', bubble.x, bubble.y, `${MISS_SCORE}`);
    shakeScreen(0.7);
    scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + MISS_SCORE };
    setScores(scoresRef.current);
    applyPatch({ scores: scoresRef.current });
    showBanner({ tone: 'bad', text: t.host.wrong(playerName(player)) }, 1500);
    playSound(SKIP_SOUNDS, sfxRef.current);
  };

  /** Xử lý các cú gắp trúng phân thân boss trong cùng một khung hình. */
  const resolveBossHits = (
    hits: { player: ClawPlayerId; copy: BossCopy }[],
    wallNow: number,
  ) => {
    const boss = bossRef.current;
    const current = roundRef.current;
    if (!boss || !current || current.mode !== 'boss' || solvedRef.current || hits.length === 0) return;

    const wrongHits = hits.filter((hit) => !hit.copy.correct);
    const correctHits = hits.filter((hit) => hit.copy.correct);

    for (const hit of wrongHits) {
      const { player, copy } = hit;
      if (fxRef.current[player].shield) {
        updatePlayerFx(player, (cur) => ({ ...cur, shield: false }));
        triggerClawFlash(player, 'blocked');
        spawnBurst('blocked', copy.x, copy.y, t.host.badgeShield);
        showBanner({ tone: 'neutral', text: t.host.shieldBlocked(playerName(player)) }, 1500);
        playSound(CORRECT_SOUNDS, sfxRef.current);
        continue;
      }
      if (fxRef.current[player].combo > 0) {
        updatePlayerFx(player, (cur) => ({ ...cur, combo: 0 }));
      }
      triggerClawFlash(player, 'wrong');
      spawnBurst('wrong', copy.x, copy.y, `${MISS_SCORE}`);
      scoresRef.current = { ...scoresRef.current, [player]: scoresRef.current[player] + MISS_SCORE };
      setScores(scoresRef.current);
      applyPatch({ scores: scoresRef.current });
      showBanner({ tone: 'bad', text: t.host.wrong(playerName(player)) }, 1500);
      playSound(SKIP_SOUNDS, sfxRef.current);
    }

    if (correctHits.length === 0) return;

    const playBossHitFx = () => {
      const bossEl = bossElRef.current;
      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!bossEl || reduceMotion) return;
      bossEl.animate(
        [
          { filter: 'brightness(2.2) drop-shadow(0 0 24px #f87171)' },
          { filter: 'brightness(1)' },
        ],
        { duration: 300, easing: 'ease-out' },
      );
      bossEl.animate(
        [
          { transform: 'translate3d(-8px, 2px, 0) rotate(-0.8deg)' },
          { transform: 'translate3d(7px, -2px, 0) rotate(0.7deg)' },
          { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
        ],
        { duration: 320, easing: 'ease-out' },
      );
    };

    const players = new Set(correctHits.map((hit) => hit.player));
    if (players.size >= 2) {
      // Cả hai gắp trúng cùng một khung hình: DRAW — boss mất 2 HP, mỗi người +50 điểm.
      boss.hp = Math.max(0, boss.hp - BOSS_DRAW_DAMAGE);
      scoresRef.current = {
        p1: scoresRef.current.p1 + BOSS_DRAW_SCORE,
        p2: scoresRef.current.p2 + BOSS_DRAW_SCORE,
      };
      setScores(scoresRef.current);
      for (const player of CLAW_PLAYERS) {
        boss.damage[player] += 1;
        triggerClawFlash(player, 'blocked');
        const hit = correctHits.find((entry) => entry.player === player);
        if (hit) {
          spawnBurst('blocked', hit.copy.x, hit.copy.y, `-${BOSS_DRAW_DAMAGE} HP · +${BOSS_DRAW_SCORE}`);
        }
      }
      boss.lockUntil = wallNow + BOSS_LOCK_MS;
      setBossView({ hp: boss.hp, maxHp: boss.maxHp });
      shakeScreen(0.6);
      playBossHitFx();
      playSound(SKIP_SOUNDS, sfxRef.current);
      showBanner({ tone: 'neutral', text: t.host.bossDraw }, 1400);

      const updatedRound: ClawRound = { ...current, bossHp: boss.hp };
      roundRef.current = updatedRound;
      setRound(updatedRound);
      if (boss.hp <= 0) {
        finishBossRef.current(true);
        return;
      }
      applyPatch({ round: updatedRound, scores: scoresRef.current });
      return;
    }

    const { player, copy } = correctHits[0];
    boss.hp = Math.max(0, boss.hp - 1);
    boss.damage[player] += 1;
    boss.lockUntil = wallNow + BOSS_LOCK_MS;

    scoresRef.current = {
      ...scoresRef.current,
      [player]: scoresRef.current[player] + BOSS_HIT_SCORE,
    };
    setScores(scoresRef.current);
    setBossView({ hp: boss.hp, maxHp: boss.maxHp });
    triggerClawFlash(player, 'hit', 520);
    spawnBurst('hit', copy.x, copy.y, `+${BOSS_HIT_SCORE}`);
    shakeScreen(0.45);

    const updatedRound: ClawRound = { ...current, bossHp: boss.hp };
    roundRef.current = updatedRound;
    setRound(updatedRound);

    playBossHitFx();

    if (boss.hp <= 0) {
      finishBossRef.current(true);
      return;
    }
    applyPatch({ round: updatedRound, scores: scoresRef.current });
    showBanner({ tone: 'good', text: t.host.bossHit(playerName(player)) }, 1200);
    playSound(CORRECT_SOUNDS, sfxRef.current);
  };

  /** Xử lý các cú gắp trúng bong bóng trong cùng một khung hình (phát hiện draw). */
  const resolveNormalHits = (hits: { player: ClawPlayerId; bubble: Bubble }[]) => {
    if (hits.length === 0) return;
    const correctHits = hits.filter((hit) => hit.bubble.kind === 'word' && hit.bubble.correct);
    const correctPlayers = new Set(correctHits.map((hit) => hit.player));
    if (correctPlayers.size >= 2) {
      // Cả hai cùng khung hình gắp trúng bong bóng đúng: DRAW — mỗi người +50, không tính thắng vòng.
      const target = correctHits[0].bubble;
      if (!target.popped) popBubble(target);
      scoresRef.current = {
        p1: scoresRef.current.p1 + ROUND_DRAW_SCORE,
        p2: scoresRef.current.p2 + ROUND_DRAW_SCORE,
      };
      setScores(scoresRef.current);
      for (const player of CLAW_PLAYERS) {
        triggerClawFlash(player, 'blocked');
        spawnBurst('blocked', target.x, target.y, `+${ROUND_DRAW_SCORE}`);
      }
      finishRound('timeout', { tone: 'neutral', text: t.host.roundDraw });
      return;
    }
    for (const hit of hits) {
      if (solvedRef.current) break;
      if (hit.bubble.popped) continue;
      if (hit.bubble.kind === 'word') popBubble(hit.bubble);
      resolveGrab(hit.player, hit.bubble);
    }
  };

  const normalHitRef = useRef(resolveNormalHits);
  normalHitRef.current = resolveNormalHits;
  const bossHitRef = useRef(resolveBossHits);
  bossHitRef.current = resolveBossHits;
  const finishRef = useRef(finishRound);
  finishRef.current = finishRound;
  const finishBossRef = useRef(finishBoss);
  finishBossRef.current = finishBoss;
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
    slotsRef.current = buildRoundSlots(rounds);
    roundMsRef.current = active.roundSeconds * 1000;
    gameEndsAtRef.current = Date.now() + active.totalSeconds * 1000;
    setScores({ p1: 0, p2: 0 });
    scoresRef.current = { p1: 0, p2: 0 };
    const freshFx: Record<ClawPlayerId, PlayerFx> = { p1: emptyPlayerFx(), p2: emptyPlayerFx() };
    fxRef.current = freshFx;
    setFx(freshFx);
    freezeUntilRef.current = 0;
    setFrozen(false);
    setBursts([]);
    specialSeqRef.current = 0;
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
    const current = roundRef.current;

    if (current?.mode === 'boss') {
      bubbleStateRef.current = [];
      setBubbles([]);
      let copies = bossCopiesRef.current;
      if (fresh || copies.length === 0) {
        copies = makeBossCopies(current.options, correctIdRef.current);
        bossCopiesRef.current = copies;
      }
      for (const copy of copies) fitBossCopy(copy, width, height);
      setBossCopies(copies.map((copy) => ({ ...copy })));
    } else if (fresh || bubbleStateRef.current.length === 0 || prev.width === 0) {
      bossCopiesRef.current = [];
      setBossCopies([]);
      if (!current) {
        bubbleStateRef.current = [];
        setBubbles([]);
        return;
      }
      const layout = makeBubbles(current.options, correctIdRef.current, width, height);
      bubbleStateRef.current = layout;
      setBubbles(layout);
    } else {
      bossCopiesRef.current = [];
      setBossCopies([]);
      // Same round, different viewport (phone rotated, window resized): rescale the
      // existing positions instead of re-rolling so the words stay where players saw them.
      const sx = prev.width > 0 ? width / prev.width : 1;
      const sy = prev.height > 0 ? height / prev.height : 1;
      for (const bubble of bubbleStateRef.current) {
        // Bong bóng vật phẩm có kích thước tròn cố định theo bể, không đo theo chữ.
        const metrics =
          bubble.kind === 'word'
            ? measureBubble(bubble.text, width, height)
            : (() => {
                const size = clamp(Math.min(width, height) * 0.1, 64, 112);
                return { width: size, height: size, fontSize: clamp(size * 0.15, 11, 18) };
              })();
        bubble.width = metrics.width;
        bubble.height = metrics.height;
        bubble.fontSize = metrics.fontSize;
        const minX = metrics.width / 2 + 12;
        const maxX = Math.max(minX, width - metrics.width / 2 - 12);
        const minY = metrics.height / 2 + 12;
        const maxY = Math.max(minY, height - metrics.height / 2 - 12);
        bubble.x = clamp(bubble.x * sx, minX, maxX);
        bubble.y = clamp(bubble.y * sy, minY, maxY);
        const el = bubbleEls.current[bubble.id];
        if (el) {
          el.style.width = `${metrics.width}px`;
          el.style.height = `${metrics.height}px`;
          el.style.fontSize = `${metrics.fontSize}px`;
          el.style.transform = `translate3d(${bubble.x - metrics.width / 2}px, ${
            bubble.y - metrics.height / 2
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
      bossCopiesRef.current = [];
      setBossCopies([]);
      setBossView(null);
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
  // The ticking readout is painted from the 60fps loop (see step) with direct DOM writes,
  // so the React tree no longer re-renders five times a second during play.
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const now = Date.now();
      const current = roundRef.current;
      if (!current) return;
      if (!solvedRef.current && now >= current.deadline) {
        if (current.mode === 'boss') finishBossRef.current(false);
        else finishRef.current('timeout');
      }
      if (solvedRef.current && revealUntilRef.current > 0 && now >= revealUntilRef.current) {
        revealUntilRef.current = 0;
        advanceRef.current();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase]);

  // ── Pause the deadlines while the teacher's tab is hidden ────────────────
  useEffect(() => {
    if (phase !== 'playing') return;
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      if (!hiddenAt) return;
      const away = Date.now() - hiddenAt;
      hiddenAt = 0;
      if (away <= 0) return;
      gameEndsAtRef.current += away;
      if (revealUntilRef.current > 0) revealUntilRef.current += away;
      const current = roundRef.current;
      if (current) {
        const shifted: ClawRound = {
          ...current,
          startedAt: current.startedAt + away,
          deadline: current.deadline + away,
        };
        roundRef.current = shifted;
        setRound(shifted);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // ── 60fps shell: claw sweep, bubble drift, grab collisions, live clock ────
  useEffect(() => {
    if (phase !== 'playing') return;
    let frame = 0;
    let last = performance.now();
    // Last values written to the DOM per claw. Skipping identical writes keeps the
    // projector off layout/style recalc while a claw is parked on the rail.
    const lastTransform: Record<ClawPlayerId, string> = { p1: '', p2: '' };
    const lastOpen: Record<ClawPlayerId, number> = { p1: -1, p2: -1 };
    const lastExtension: Record<ClawPlayerId, number> = { p1: -1, p2: -1 };
    const lastFlash: Record<ClawPlayerId, string> = { p1: '', p2: '' };
    const lastDebuff: Record<ClawPlayerId, string> = { p1: '', p2: '' };
    let lastBossLocked = '';
    // Same idea for the ticking HUD: paint it straight into the DOM, only on change.
    let lastFillPct = -1;
    let lastLow = false;
    let lastSecondsText = '';
    let lastTotalText = '';
    let debugFrames = 0;
    let debugWindowStart = last;

    const updateClockDom = () => {
      const current = roundRef.current;
      if (!current) return;
      const wall = Date.now();
      const secondsLeft = Math.max(0, Math.ceil((current.deadline - wall) / 1000));
      const span = current.deadline - current.startedAt;
      const pct = span > 0 ? clamp(((current.deadline - wall) / span) * 100, 0, 100) : 0;
      const fill = timerFillRef.current;
      if (fill && Math.abs(pct - lastFillPct) > 0.05) {
        lastFillPct = pct;
        fill.style.width = `${pct.toFixed(2)}%`;
      }
      const low = secondsLeft <= 5;
      if (low !== lastLow) {
        lastLow = low;
        if (fill) {
          fill.style.background = low
            ? 'linear-gradient(90deg, #fb7185, #ef4444)'
            : 'linear-gradient(90deg, #5eead4, #7dd3fc)';
          fill.style.boxShadow = low
            ? '0 0 16px rgba(248, 113, 113, 0.7)'
            : '0 0 16px rgba(94, 234, 212, 0.55)';
        }
        if (secondsElRef.current) {
          secondsElRef.current.style.color = low ? '#fca5a5' : '#eafcff';
        }
      }
      const secondsText = solvedRef.current ? '—' : `${secondsLeft}s`;
      if (secondsElRef.current && secondsText !== lastSecondsText) {
        lastSecondsText = secondsText;
        secondsElRef.current.textContent = secondsText;
      }
      const totalMs = gameEndsAtRef.current > 0 ? Math.max(0, gameEndsAtRef.current - wall) : 0;
      const totalText =
        gameEndsAtRef.current > 0 ? totalLeftTextRef.current(totalMs) : '';
      if (totalElRef.current && totalText !== lastTotalText) {
        lastTotalText = totalText;
        totalElRef.current.textContent = totalText;
      }
    };

    const step = (now: number) => {
      const field = fieldRef.current;
      if (field) {
        const width = field.clientWidth;
        const height = field.clientHeight;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        updateClockDom();

        const wallNow = Date.now();
        const frozenNow = freezeUntilRef.current > wallNow;
        const motion = frozenNow ? FREEZE_MOTION : 1;
        const bubbles = bubbleStateRef.current;
        // Các cú gắp trúng phân thân boss trong khung hình này, gom lại để phát hiện draw.
        const bossHits: { player: ClawPlayerId; copy: BossCopy }[] = [];
        // Tương tự cho bong bóng thường: gom cả hai người trong cùng khung hình.
        const normalHits: { player: ClawPlayerId; bubble: Bubble }[] = [];

        // Vật phẩm đặc biệt nổi lên theo lịch của vòng hiện tại (màn boss không có bong bóng).
        const liveRound = roundRef.current;
        if (
          liveRound &&
          liveRound.mode !== 'boss' &&
          !solvedRef.current &&
          specialQueueRef.current.length > 0
        ) {
          const nextSpecial = specialQueueRef.current[0];
          if (wallNow - liveRound.startedAt >= nextSpecial.delayMs) {
            specialQueueRef.current.shift();
            specialSeqRef.current += 1;
            const special = makeSpecialBubble(
              nextSpecial.kind,
              `item-${liveRound.index}-${specialSeqRef.current}`,
              width,
              height,
              bubbles,
            );
            bubbles.push(special);
            // Cùng tham chiếu với vòng rAF: render đọc vị trí hiện tại, không nhảy cóc.
            setBubbles([...bubbles]);
          }
        }

        for (const bubble of bubbles) {
          if (bubble.popped) continue;
          bubble.x += bubble.vx * dt * motion;
          bubble.y -= bubble.riseFactor * height * dt * motion;
          const halfW = bubble.width / 2;
          const halfH = bubble.height / 2;
          const minX = halfW + 10;
          const maxX = Math.max(minX, width - halfW - 10);
          if (bubble.x < minX) {
            bubble.x = minX;
            bubble.vx = Math.abs(bubble.vx);
          } else if (bubble.x > maxX) {
            bubble.x = maxX;
            bubble.vx = -Math.abs(bubble.vx);
          }
          // Rời khỏi mặt trên thì nổi lại từ đáy để vòng bay lặp liền mạch,
          // không bao giờ kẹt hay nảy dội ở dòng thứ hai.
          if (bubble.y + halfH < 0) {
            bubble.y = height + halfH + 6 + Math.random() * height * 0.08;
            bubble.x = minX + Math.random() * Math.max(0, maxX - minX);
          }
        }

        // Boss: 3 phân thân lơ lửng giữa map và nhấp nháy trạng thái trong suốt khi bị khoá.
        const liveBoss = liveRound?.mode === 'boss' ? bossRef.current : null;
        if (liveBoss && bossCopiesRef.current.length > 0) {
          const locked = liveBoss.lockUntil > wallNow;
          const bossEl = bossElRef.current;
          if (bossEl) {
            const lockKey = locked ? '1' : '0';
            if (lockKey !== lastBossLocked) {
              lastBossLocked = lockKey;
              bossEl.dataset.locked = lockKey;
            }
          }
          const driftMotion = locked ? 0.4 : 1;
          for (const copy of bossCopiesRef.current) {
            const homeX = copy.homeX * width;
            const homeY = copy.homeY * height;
            const driftX = Math.cos(now * 0.0011 + copy.phase) * width * 0.028;
            const driftY = Math.sin(now * 0.0015 + copy.phase * 1.6) * height * 0.045;
            const minX = copy.width / 2 + 10;
            const maxX = Math.max(minX, width - copy.width / 2 - 10);
            const minY = copy.height / 2 + 10;
            const maxY = Math.max(minY, height - copy.height / 2 - 10);
            copy.x = clamp(homeX + driftX * motion * driftMotion, minX, maxX);
            copy.y = clamp(homeY + driftY * motion * driftMotion, minY, maxY);
            const el = bossCopyEls.current[copy.id];
            if (el) {
              el.style.transform = `translate3d(${copy.x - copy.width / 2}px, ${
                copy.y - copy.height / 2
              }px, 0)`;
            }
          }
        }

        // Đẩy nhẹ các bong bóng chồng nhau theo phương ngang để chữ không bị đè.
        for (let i = 0; i < bubbles.length; i += 1) {
          const a = bubbles[i];
          if (a.popped) continue;
          for (let j = i + 1; j < bubbles.length; j += 1) {
            const b = bubbles[j];
            if (b.popped) continue;
            const gap = 10;
            const overlapX = a.width / 2 + b.width / 2 + gap - Math.abs(a.x - b.x);
            if (overlapX <= 0) continue;
            const overlapY = a.height / 2 + b.height / 2 + gap - Math.abs(a.y - b.y);
            if (overlapY <= 0) continue;
            const sign = a.x <= b.x ? -1 : 1;
            const push = overlapX / 2 + 0.5;
            const aMin = a.width / 2 + 10;
            const aMax = Math.max(aMin, width - a.width / 2 - 10);
            const bMin = b.width / 2 + 10;
            const bMax = Math.max(bMin, width - b.width / 2 - 10);
            a.x = clamp(a.x + sign * push, aMin, aMax);
            b.x = clamp(b.x - sign * push, bMin, bMax);
          }
        }

        for (const bubble of bubbles) {
          if (bubble.popped) continue;
          const el = bubbleEls.current[bubble.id];
          if (el) {
            const halfW = bubble.width / 2;
            const halfH = bubble.height / 2;
            el.style.transform = `translate3d(${bubble.x - halfW}px, ${bubble.y - halfH}px, 0)`;
          }
        }

        for (const player of CLAW_PLAYERS) {
          const claw = clawsRef.current[player];
          const input = inputsRef.current[player];
          const rawDir = normalizeDir(input?.dir);
          const playerFx = fxRef.current[player];
          const isStunned = playerFx.stunUntil > wallNow;
          const isReversed = playerFx.reverseUntil > wallNow;
          // Choáng khoá tay cầm; đảo chiều lật hướng điều khiển.
          const dir: -1 | 0 | 1 = isStunned
            ? 0
            : isReversed
              ? ((-rawDir) as -1 | 0 | 1)
              : rawDir;
          const sensitivity = clamp(settingsRef.current.sensitivity / 100, 0.5, 2);
          const baseSpeed = CLAW_BASE_SPEED * sensitivity;

          // A direction change carried a phone timestamp: if the message spent time in
          // the network, credit that travel once so the arm lands where the player
          // already expects it. The window guard ignores clock skew between devices.
          if (dir !== claw.seenRawDir) {
            claw.seenRawDir = dir;
            const wall = Date.now();
            const sentAt = input?.dirAt ?? 0;
            const rawLatency = sentAt > 0 ? wall - sentAt : -1;
            if (rawLatency >= 0 && rawLatency < 2000) inputLatencyRef.current = rawLatency;
            const leadMs = rawLatency > 0 ? Math.min(rawLatency, INPUT_LEAD_LIMIT_MS) : 0;
            if (dir !== 0 && leadMs > 0) {
              claw.x = clamp(claw.x + dir * baseSpeed * (leadMs / 1000) * 0.7, 0.04, 0.96);
              if (claw.vel === 0 || Math.sign(claw.vel) !== dir) claw.vel = dir * baseSpeed * 0.5;
            }
          }

          const targetVel = dir * baseSpeed;
          const reversing = dir !== 0 && claw.vel !== 0 && Math.sign(claw.vel) !== dir;
          const rate =
            dir === 0 ? CLAW_FRICTION_RATE : reversing ? CLAW_REVERSE_RATE : CLAW_ACCEL_RATE;
          claw.vel += (targetVel - claw.vel) * (1 - Math.exp(-rate * dt));
          if (Math.abs(claw.vel) < 0.002) claw.vel = 0;
          claw.x = clamp(claw.x + claw.vel * dt, 0.04, 0.96);
          if (claw.x <= 0.04 || claw.x >= 0.96) claw.vel = 0;

          const seq = input?.grabSeq ?? 0;
          if (seq > claw.seenGrab) {
            claw.seenGrab = seq;
            if (!solvedRef.current && claw.grabStart === 0 && !isStunned) {
              const wall = Date.now();
              const sentAt = input?.grabAt ?? 0;
              const rawLatency = sentAt > 0 ? wall - sentAt : -1;
              if (rawLatency >= 0 && rawLatency < 2000) inputLatencyRef.current = rawLatency;
              const leadMs = rawLatency > 0 ? Math.min(rawLatency, INPUT_LEAD_LIMIT_MS) : 0;
              // Start the grab clock in the past so the arm is already part-way out the
              // instant the tap reaches the projector.
              claw.grabStart = now - leadMs;
              claw.hitThisGrab = false;
            }
          }

          let extension = 0;
          let openDeg = 8;
          if (claw.grabStart > 0) {
            const progress = (now - claw.grabStart) / GRAB_MS;
            if (progress >= 1) {
              claw.grabStart = 0;
              claw.hitThisGrab = false;
            } else {
              const p = clamp(progress, 0, 1);
              const eased = p * p * (3 - 2 * p);
              extension = eased * Math.max(0, height - CLAW_TIP_OFFSET * 2);
              // Càng mở rộng lúc thả xuống rồi khép lại khi chạm đáy.
              openDeg =
                p < 0.45 ? (p / 0.45) * 26 : Math.max(0, 1 - (p - 0.45) / 0.55) * 26;
              if (!claw.hitThisGrab && !solvedRef.current) {
                const tipX = claw.x * width;
                const tipY =
                  player === 'p1'
                    ? CLAW_TIP_OFFSET + extension
                    : height - CLAW_TIP_OFFSET - extension;
                // Only the claw head catches words; the long bare arm passes through.
                // A 56px window around the tip covers the head + prongs, so a rising
                // bubble is caught reliably without letting arm-far-from-tip count.
                const headSpan = 56;
                const segMinY =
                  player === 'p1' ? Math.max(0, tipY - headSpan) : clamp(tipY, 0, height);
                const segMaxY =
                  player === 'p1' ? clamp(tipY, 0, height) : Math.min(height, tipY + headSpan);
                if (liveRound?.mode === 'boss') {
                  const liveBoss = bossRef.current;
                  const locked = liveBoss ? liveBoss.lockUntil > wallNow : false;
                  for (const copy of bossCopiesRef.current) {
                    const closestY = clamp(copy.y, segMinY, segMaxY);
                    const nx = (copy.x - tipX) / (copy.width / 2 + 8);
                    const ny = (closestY - copy.y) / (copy.height / 2 + 8);
                    if (nx * nx + ny * ny <= 1) {
                      claw.hitThisGrab = true;
                      if (locked) {
                        // Boss đang trong suốt: người kia không gắp được.
                        triggerClawFlash(player, 'blocked');
                        spawnBurst('blocked', copy.x, copy.y);
                      } else {
                        bossHits.push({ player, copy });
                      }
                      break;
                    }
                  }
                } else {
                  for (const bubble of bubbleStateRef.current) {
                    if (bubble.popped) continue;
                    const closestY = clamp(bubble.y, segMinY, segMaxY);
                    const nx = (bubble.x - tipX) / (bubble.width / 2 + 8);
                    const ny = (closestY - bubble.y) / (bubble.height / 2 + 8);
                    if (nx * nx + ny * ny <= 1) {
                      claw.hitThisGrab = true;
                      normalHits.push({ player, bubble });
                      break;
                    }
                  }
                }
              }
            }
          }

          if (claw.flash && now >= claw.flashUntil) claw.flash = null;

          const root = clawEls.current[player];
          if (root) {
            const transform =
              player === 'p1'
                ? `translate3d(${claw.x * width}px, 0, 0)`
                : `translate3d(${claw.x * width}px, ${height}px, 0)`;
            if (transform !== lastTransform[player]) {
              lastTransform[player] = transform;
              root.style.transform = transform;
            }
            if (Math.abs(openDeg - lastOpen[player]) > 0.25) {
              lastOpen[player] = openDeg;
              root.style.setProperty('--claw-open', `${openDeg.toFixed(1)}deg`);
            }
            const flashKey = claw.flash ?? '';
            if (flashKey !== lastFlash[player]) {
              lastFlash[player] = flashKey;
              if (flashKey) root.dataset.flash = flashKey;
              else delete root.dataset.flash;
            }
            const debuffKey = isStunned ? 'stun' : isReversed ? 'reverse' : '';
            if (debuffKey !== lastDebuff[player]) {
              lastDebuff[player] = debuffKey;
              if (debuffKey) root.dataset.debuff = debuffKey;
              else delete root.dataset.debuff;
            }
          }
          const arm = armEls.current[player];
          if (arm && Math.abs(extension - lastExtension[player]) > 0.5) {
            lastExtension[player] = extension;
            arm.style.height = `${extension.toFixed(1)}px`;
          }
        }

        if (bossHits.length > 0) bossHitRef.current(bossHits, wallNow);
        if (normalHits.length > 0) normalHitRef.current(normalHits);
      }
      if (clawDebug) {
        debugFrames += 1;
        if (now - debugWindowStart >= 500) {
          const fps = Math.round((debugFrames * 1000) / (now - debugWindowStart));
          debugFrames = 0;
          debugWindowStart = now;
          const el = debugRef.current;
          if (el) {
            const latency = inputLatencyRef.current;
            el.textContent = `FPS ${fps}${
              latency !== null ? ` · input ${Math.round(latency)}ms` : ''
            }`;
          }
        }
      }
      frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [phase, clawDebug]);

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
  const isBossRound = round?.mode === 'boss';
  const bossMusicActive = phase === 'playing' && isBossRound;
  const activeMusicUrl = bossMusicActive && rushTrack ? rushTrack : musicUrl;
  const activeMusicGain = bossMusicActive ? MUSIC_GAIN_RUSH_HOUR : MUSIC_GAIN_GAME;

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

  const renderScoreBox = (player: ClawPlayerId) => {
    const color = playerColor(player);
    const playerFx = fx[player];
    const wall = Date.now();
    const badges: React.ReactNode[] = [];
    if (playerFx.combo > 1) {
      badges.push(
        <span key="combo" className="wc-arena-badge wc-arena-badge-combo">
          {t.host.badgeCombo(playerFx.combo)}
        </span>,
      );
    }
    if (playerFx.double) {
      badges.push(
        <span key="double" className="wc-arena-badge wc-arena-badge-double">
          <ClawItemIcon kind="double" size={14} />
          {t.host.badgeDouble}
        </span>,
      );
    }
    if (playerFx.shield) {
      badges.push(
        <span key="shield" className="wc-arena-badge wc-arena-badge-shield">
          <ClawItemIcon kind="shield" size={14} />
          {t.host.badgeShield}
        </span>,
      );
    }
    if (playerFx.stunUntil > wall) {
      badges.push(
        <span key="stun" className="wc-arena-badge wc-arena-badge-stun">
          <ClawItemIcon kind="stun" size={14} />
          {t.host.badgeStun}
        </span>,
      );
    }
    if (playerFx.reverseUntil > wall) {
      badges.push(
        <span key="reverse" className="wc-arena-badge wc-arena-badge-reverse">
          <ClawItemIcon kind="reverse" size={14} />
          {t.host.badgeReverse}
        </span>,
      );
    }
    return (
      <div
        className="wc-arena-score"
        style={{
          borderColor: color,
          background: `linear-gradient(180deg, ${color}33 0%, rgba(5, 18, 26, 0.92) 72%)`,
          boxShadow: `0 0 26px ${color}55, inset 0 1px 0 rgba(255,255,255,0.14)`,
        }}
      >
        <span className="wc-arena-score-label" style={{ color }}>
          {player === 'p1' ? t.host.player1 : t.host.player2}
        </span>
        <span
          className="wc-arena-score-value"
          style={{ color: '#ffffff', textShadow: `0 0 18px ${color}` }}
        >
          {scores[player]}
        </span>
        {badges.length > 0 && <div className="wc-arena-badges">{badges}</div>}
      </div>
    );
  };

  const renderClaw = (player: ClawPlayerId) => {
    const color = playerColor(player);
    const label = player === 'p1' ? 'P1' : 'P2';
    const playerFx = fx[player];
    return (
      <div
        key={player}
        ref={(el) => {
          clawEls.current[player] = el;
        }}
        className={`wc-arena-claw wc-arena-claw-${player} pointer-events-none absolute left-0 top-0 z-20`}
        style={{ '--claw-color': color } as React.CSSProperties}
        data-shield={playerFx.shield ? '1' : undefined}
        data-double={playerFx.double ? '1' : undefined}
      >
        <div className="wc-arena-claw-rig">
          <span className="wc-arena-claw-tag">{label}</span>
          <span
            ref={(el) => {
              armEls.current[player] = el;
            }}
            className="wc-arena-claw-arm"
            style={{ height: 0 }}
          />
          <svg className="wc-arena-claw-head" viewBox="0 0 48 48" aria-hidden="true">
            <circle className="wc-arena-claw-joint" cx="24" cy="7" r="5" />
            <path className="wc-arena-claw-prong wc-arena-claw-prong-l" d="M18 10 C9 18 6 31 13 43" />
            <path className="wc-arena-claw-prong wc-arena-claw-prong-r" d="M30 10 C39 18 42 31 35 43" />
          </svg>
        </div>
      </div>
    );
  };

  if (phase === 'boot' || phase === 'error') {
    return (
      <div className="wc-theme wc-arena wc-viewport flex w-full flex-col items-center justify-center gap-4 px-6 text-center text-[var(--wn-12)]">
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
      <div className="wc-theme wc-arena wc-viewport w-full overflow-y-auto text-[var(--wn-12)]">
        <BackgroundMusicPlayer
          volume={(settings.musicVolume / 100) * MUSIC_GAIN_SETUP}
          musicUrl={musicUrl}
          loop
        />
        <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 lg:py-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="wc-claw-live">
                <span className="wc-live-dot" />
                {t.host.liveBadge}
              </span>
              <h1 className="wc-arena-title mt-3">{t.host.title}</h1>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-[var(--wn-10)]">
                {t.host.subtitle}
              </p>
            </div>
            <div className="wc-arena-roomcode">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-[var(--wn-9)]">
                {t.host.roomCode}
              </p>
              <p className="mt-0.5 text-2xl font-extrabold tracking-[0.3em] text-[#aef7e8]">
                {code}
              </p>
            </div>
          </header>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {CLAW_PLAYERS.map((player) => {
                  const joined = Boolean(inputs[player]);
                  const color = playerColor(player);
                  return (
                    <div
                      key={player}
                      className="wc-card flex flex-col items-center gap-3 p-4"
                      style={{
                        borderColor: `${color}66`,
                        boxShadow: `0 16px 40px rgba(0,0,0,0.4), 0 0 28px ${color}26`,
                      }}
                    >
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
                        style={{ borderColor: color, boxShadow: `0 0 22px ${color}55` }}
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
                    className="wc-btn wc-btn-claw"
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

              <div className="wc-card flex flex-col gap-3 p-5">
                <div>
                  <p className="text-sm font-bold text-[var(--wn-12)]">{t.items.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--wn-9)]">{t.items.hint}</p>
                </div>
                <ul className="wc-arena-legend">
                  {(
                    [
                      ['diamond', t.items.diamond],
                      ['shield', t.items.shield],
                      ['freeze', t.items.freeze],
                      ['double', t.items.double],
                      ['stun', t.items.stun],
                      ['reverse', t.items.reverse],
                    ] as [ClawItemKind, string][]
                  ).map(([kind, label]) => (
                    <li key={kind} className={`wc-arena-legend-item wc-arena-legend-${kind}`}>
                      <ClawItemIcon kind={kind} size={34} />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <ClawSettingsPanel
              settings={settings}
              onChange={updateSettings}
              onReset={resetSettings}
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--wn-9)]">
            {shareWarning && <span className="font-semibold text-rose-300">{shareWarningText}</span>}
            {offline && <span className="font-semibold text-rose-300">{t.host.createFailed}</span>}
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'ended') {
    return (
      <div className="wc-theme wc-arena wc-viewport flex w-full flex-col items-center justify-center gap-5 px-6 text-center text-[var(--wn-12)]">
        <span className="wc-arena-trophy" aria-hidden="true">
          <TrophyIcon size={104} />
        </span>
        <h1 className="wc-arena-title text-4xl">{t.host.finalTitle}</h1>
        <div className="flex items-stretch gap-4">
          {renderScoreBox('p1')}
          {renderScoreBox('p2')}
        </div>
        <p
          className="text-2xl font-extrabold"
          style={{ color: '#f6c56b', textShadow: '0 0 28px rgba(246,197,107,0.45)' }}
        >
          {winnerLabel}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" className="wc-btn wc-btn-claw" onClick={startGame}>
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
    <div className="wc-theme wc-arena wc-viewport flex w-full flex-col overflow-hidden text-[var(--wn-12)]">
      <BackgroundMusicPlayer
        volume={(settings.musicVolume / 100) * activeMusicGain}
        musicUrl={activeMusicUrl}
        loop
      />

      {/* Top HUD — the meaning dominates the screen; scores sit in glowing cards. */}
      <div className="wc-arena-hud">
        {renderScoreBox('p1')}
        <div className="wc-arena-meaning">
          <span className="wc-arena-meaning-label">{t.host.meaningLabel}</span>
          <p key={round?.index ?? 0} className="wc-arena-meaning-text">
            {round?.meaning}
          </p>
        </div>
        {renderScoreBox('p2')}
        <button
          type="button"
          className="wc-arena-close"
          onClick={handleExit}
          aria-label={t.host.closeRoom}
          title={t.host.closeRoom}
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      {/* Round + clock strip. */}
      <div className="wc-arena-status">
        <span className="wc-arena-round">
          {round
            ? isBossRound
              ? t.host.bossRound(round.index)
              : t.host.roundOnly(round.index)
            : ''}
        </span>
        <div className="wc-arena-timer">
          <span ref={timerFillRef} className="wc-arena-timer-fill" />
        </div>
        <span ref={secondsElRef} className="wc-arena-seconds">
          —
        </span>
        <span ref={totalElRef} className="wc-arena-total" />
      </div>

      {/* The glass tank: rails, rising bubbles and the two claws. */}
      <div
        ref={tankRef}
        className={`wc-arena-tank${frozen ? ' wc-arena-tank-frozen' : ''}${
          isBossRound ? ' wc-arena-tank-boss' : ''
        }`}
      >
        <div
          className="wc-arena-rail wc-arena-rail-p1"
          style={{
            background: `linear-gradient(90deg, transparent 2%, ${playerColor('p1')} 22%, #ffffff 50%, ${playerColor('p1')} 78%, transparent 98%)`,
            boxShadow: `0 0 16px ${playerColor('p1')}`,
          }}
        />
        <div ref={fieldRef} className="wc-arena-field">
          {bubbles.map((bubble) => {
            const isItem = bubble.kind !== 'word';
            return (
              <div
                key={`${round?.index ?? 0}-${bubble.id}`}
                ref={(el) => {
                  bubbleEls.current[bubble.id] = el;
                }}
                className={`wc-arena-bubble${
                  isItem ? ` wc-arena-bubble-item wc-arena-bubble-${bubble.kind}` : ''
                }`}
                style={{
                  width: bubble.width,
                  height: bubble.height,
                  fontSize: bubble.fontSize,
                  transform: `translate3d(${bubble.x - bubble.width / 2}px, ${
                    bubble.y - bubble.height / 2
                  }px, 0)`,
                }}
              >
                {isItem ? (
                  <ClawItemIcon
                    kind={bubble.kind as ClawItemKind}
                    className="wc-arena-item-icon"
                  />
                ) : (
                  <span className="wc-arena-bubble-text">{bubble.text}</span>
                )}
              </div>
            );
          })}

          {isBossRound && bossView && (
            <div className="wc-arena-boss-hud">
              <span className="wc-arena-boss-tag">{t.host.bossTag}</span>
              <span className="wc-arena-boss-pips" aria-hidden="true">
                {Array.from({ length: bossView.maxHp }).map((_, index) => (
                  <i
                    key={index}
                    className="wc-arena-boss-pip"
                    data-on={index < bossView.hp ? '1' : '0'}
                  />
                ))}
              </span>
              <span className="wc-arena-boss-hp-text">
                {t.host.bossHp(bossView.hp, bossView.maxHp)}
              </span>
            </div>
          )}

          {isBossRound && bossCopies.length > 0 && (
            <div ref={bossElRef} className="wc-arena-boss" data-locked="0">
              {bossCopies.map((copy) => (
                <div
                  key={`${round?.index ?? 0}-${copy.id}`}
                  ref={(el) => {
                    bossCopyEls.current[copy.id] = el;
                  }}
                  className="wc-arena-boss-copy"
                  style={{
                    width: copy.width,
                    height: copy.height,
                    transform: `translate3d(${copy.x - copy.width / 2}px, ${
                      copy.y - copy.height / 2
                    }px, 0)`,
                  }}
                >
                  <BossIcon className="wc-arena-boss-icon" size={copy.bossSize} />
                  <div
                    className="wc-arena-boss-sign"
                    style={{
                      width: copy.signWidth,
                      height: copy.signHeight,
                      fontSize: copy.fontSize,
                    }}
                  >
                    <span>{copy.word}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {CLAW_PLAYERS.map(renderClaw)}

          {bursts.map((burst) => (
            <span
              key={burst.id}
              className={`wc-arena-burst wc-arena-burst-${burst.kind}`}
              style={{ left: burst.x, top: burst.y }}
              aria-hidden="true"
            >
              {burst.text}
            </span>
          ))}

          {frozen && (
            <div className="wc-arena-frozen" aria-hidden="true">
              <Icon name="snowflake" size={30} />
              <span>{t.host.frozen}</span>
            </div>
          )}

          {banner && (
            <div className="wc-arena-banner-wrap">
              <div className={`wc-arena-banner wc-arena-banner-${banner.tone}`}>
                <p>{banner.text}</p>
                {banner.detail && (
                  <p className="wc-arena-banner-detail">{banner.detail}</p>
                )}
                {solved && round?.answer && (
                  <p className="wc-arena-banner-answer">
                    {t.host.answerLabel}: <strong>{round.answer}</strong>
                  </p>
                )}
              </div>
            </div>
          )}

          {solved && (
            <span className="wc-arena-roundover">{t.host.roundOver}</span>
          )}
        </div>
        <div
          className="wc-arena-rail wc-arena-rail-p2"
          style={{
            background: `linear-gradient(90deg, transparent 2%, ${playerColor('p2')} 22%, #ffffff 50%, ${playerColor('p2')} 78%, transparent 98%)`,
            boxShadow: `0 0 16px ${playerColor('p2')}`,
          }}
        />
      </div>

      <div className="wc-arena-foot">
        <span className="truncate">{t.host.hint}</span>
        {clawDebug && (
          <span ref={debugRef} className="wc-arena-debug" aria-hidden="true" />
        )}
        <span className="wc-arena-code">{code}</span>
      </div>
    </div>
  );
};
