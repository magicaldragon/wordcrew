
import React, { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { Dashboard } from './components/Dashboard';
import { AuthDialog } from './components/AuthDialog';
import { PurchaseDialog } from './components/PurchaseDialog';
import { useAuth } from './contexts/AuthContext';
import { DAILY_TRACK, markDailyDone, type SoloTrack, type SoloRunResult, type SoloStyle } from './services/solo';
import {
  buildDeckTest,
  buildLevelSession,
  buildRetrySession,
  reshuffleSession,
  type TeacherAnswer,
  type TeacherDeck,
  type TeacherLevelId,
  type TeacherSession,
  type TeacherTestMode,
} from './services/teacherDeck';
import { localDateId } from './services/periods';
import type { ClassAssignment } from './services/classes';
import { normalizeClawCode, type ClawPlayerId } from './services/clawRooms';
import { DEFAULT_TEAM_B_COLOR, resolveTeamColor } from './services/teamColors';
import { trackText } from './i18n/tracks';
import { BackgroundMusicPlayer } from './components/BackgroundMusicPlayer';
import { FeedbackHost, toast } from './components/Feedback';
import { Icon } from './components/Icon';
import { useT } from './i18n/useT';

// The portal dashboard is the entry point, so it ships in the initial bundle.
// Every game-side screen is loaded on first navigation instead — the setup wizard
// and the two play screens are the bulk of the app and most sessions never open them.
const LandingScreen = lazy(() => import('./components/LandingScreen').then((m) => ({ default: m.LandingScreen })));
const SetupScreen = lazy(() => import('./components/SetupScreen').then((m) => ({ default: m.SetupScreen })));
const InstructionScreen = lazy(() => import('./components/InstructionScreen').then((m) => ({ default: m.InstructionScreen })));
const GameScreen = lazy(() => import('./components/GameScreen').then((m) => ({ default: m.GameScreen })));
const ResultsScreen = lazy(() => import('./components/ResultsScreen').then((m) => ({ default: m.ResultsScreen })));
const SoloGameScreen = lazy(() => import('./components/SoloGameScreen').then((m) => ({ default: m.SoloGameScreen })));
const SoloResultsScreen = lazy(() => import('./components/SoloResultsScreen').then((m) => ({ default: m.SoloResultsScreen })));
// Teacher Mode is its own flow — setup, test, report — and never posts to a board, so it
// has no reason to sit in the initial bundle either.
const TeacherSetupScreen = lazy(() => import('./components/TeacherSetupScreen').then((m) => ({ default: m.TeacherSetupScreen })));
const FlashcardReviewScreen = lazy(() => import('./components/FlashcardReviewScreen').then((m) => ({ default: m.FlashcardReviewScreen })));
const TeacherTestScreen = lazy(() => import('./components/TeacherTestScreen').then((m) => ({ default: m.TeacherTestScreen })));
const TeacherReportScreen = lazy(() => import('./components/TeacherReportScreen').then((m) => ({ default: m.TeacherReportScreen })));
// Homework runs are opened from the My Class shelf and only by students, so the whole
// runner (it pulls in the vocabulary engine) stays out of the entry chunk.
const ClassWorkScreen = lazy(() =>
  import('./components/ClassWorkScreen').then((m) => ({ default: m.ClassWorkScreen })),
);
// Tool 2 lives on the tool shelf and pulls in the DOCX parser and exporter, so it loads
// only when a teacher actually opens it.
const ExamMixerScreen = lazy(() =>
  import('./components/exam/ExamMixerScreen').then((m) => ({ default: m.ExamMixerScreen })),
);
// The live two-phone claw game: the host screen loads for the projector, the controller
// loads on a phone that arrived through a QR link. Neither belongs in the entry chunk.
const ClawGameScreen = lazy(() =>
  import('./components/claw/ClawGameScreen').then((m) => ({ default: m.ClawGameScreen })),
);
const ClawController = lazy(() =>
  import('./components/claw/ClawController').then((m) => ({ default: m.ClawController })),
);

/** Neutral placeholder shown for the instant a split screen chunk is still loading. */
const ScreenFallback: React.FC = () => {
  const t = useT('common');
  return (
    <div className="flex h-full min-h-[12rem] w-full items-center justify-center" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--hairline-strong)] border-t-electric-blue" />
      <span className="sr-only">{t.loading}</span>
    </div>
  );
};

/**
 * Rolls the setup bed out of its three tracks. The track already playing is excluded
 * whenever the pool allows it, so a rotation never plays the same file twice in a row.
 */
const pickSetupTrack = (current: string | null): string | null => {
  const pool =
    BACKGROUND_MUSIC_URL.length > 1
      ? BACKGROUND_MUSIC_URL.filter((url) => url !== current)
      : BACKGROUND_MUSIC_URL;
  return pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
};
import { GamePhase, GameSettings, CustomSoundFile, GameMode } from './types';
import { 
    playSound, SINGLE_SOUND_EFFECTS, DEFAULT_MUSIC_VOLUME, CORRECT_SOUNDS, 
    SKIP_SOUNDS, BACKGROUND_MUSIC_URL, GAME_MUSIC_URL, DEFAULT_EFFECTS_VOLUME,
    MUSIC_GAIN_SETUP, MUSIC_GAIN_GAME, MUSIC_GAIN_RUSH_HOUR, RUSH_HOUR_BOOST_MS,
    readUnlockFlag, writeUnlockFlag, clearUnlockFlag,
    readDemoRounds, incrementDemoRounds,
    BILLING_ENABLED
} from './constants';
import { isMajorUpgrade, fetchRemoteVersion, readDismissedUpdateVersion, writeDismissedUpdateVersion } from './version';
import { verifyLicenseKey, verifyAccessCode, fetchPricing, fetchEntitlement, formatPrice, activeAccessUntil, type EntitlementItem, type UnlockOutcome } from './services/payments';
import { recordRound } from './services/progress';
import { recordDailyCompletion, type DailyCompletionOutcome } from './services/dailyHabit';

interface GameEndDetails {
  baseScore?: number; 
  timeBonus?: number;
  finalScore?: number;
  teamAScore?: number;
  teamBScore?: number;
}

/**
 * The name shown on the public solo board. A Google display name is used as-is; an
 * account without one falls back to the email's local part, never the address itself,
 * because anyone can read the board. Capped at 40 characters to match the Firestore
 * rule — a longer name would be rejected there and the score would be silently dropped.
 */
const leaderboardName = (displayName: string | null, email: string | null): string | null => {
  const raw = (displayName || email?.split('@')[0] || '').trim();
  return raw.slice(0, 40) || null;
};

// Custom hook to get the previous value of a prop or state
function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined); // Changed: Explicitly pass undefined
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref.current;
}

const App: React.FC = () => {
  // Copy for the frame around every screen: banner, exit and full-screen controls,
  // update notices. The screens below own their own namespaces.
  const shellCopy = useT('shell');
  const dashboardCopy = useT('dashboard');
  const gameCopy = useT('game');
  const teacherCopy = useT('teacher');

  const [gamePhase, setGamePhase] = useState<GamePhase>(GamePhase.SETUP);
  const [gameSettings, setGameSettings] = useState<GameSettings | null>(null);
  const [gameEndDetails, setGameEndDetails] = useState<GameEndDetails | null>(null);
  const [isAppRushHourActive, setIsAppRushHourActive] = useState<boolean>(false); 
  
  const [musicVolume, setMusicVolume] = useState<number>(() => {
    const storedVolume = localStorage.getItem('musicVolume');
    const numVolume = storedVolume ? parseFloat(storedVolume) : DEFAULT_MUSIC_VOLUME;
    return !isNaN(numVolume) && numVolume >= 0 && numVolume <=1 ? numVolume : DEFAULT_MUSIC_VOLUME;
  });

  const [effectsVolume, setEffectsVolume] = useState<number>(() => {
    const storedVolume = localStorage.getItem('effectsVolume');
    const numVolume = storedVolume ? parseFloat(storedVolume) : DEFAULT_EFFECTS_VOLUME;
    return !isNaN(numVolume) && numVolume >= 0 && numVolume <=1 ? numVolume : DEFAULT_EFFECTS_VOLUME;
  });

  const [customBackgroundMusic, setCustomBackgroundMusic] = useState<CustomSoundFile | null>(null);
  const [customGameMusic, setCustomGameMusic] = useState<CustomSoundFile | null>(null);
  const [customCorrectSounds, setCustomCorrectSounds] = useState<CustomSoundFile[]>([]);
  const [customSkipSounds, setCustomSkipSounds] = useState<CustomSoundFile[]>([]);
  const [customStartGameSound, setCustomStartGameSound] = useState<CustomSoundFile | null>(null);
  const [customPlayAgainSound, setCustomPlayAgainSound] = useState<CustomSoundFile | null>(null);
  const [customTimesUpSound, setCustomTimesUpSound] = useState<CustomSoundFile | null>(null);
  const [customGameOverSound, setCustomGameOverSound] = useState<CustomSoundFile | null>(null);
  const [customCountdownGoSound, setCustomCountdownGoSound] = useState<CustomSoundFile | null>(null);
  const [customPowerupCollectedSound, setCustomPowerupCollectedSound] = useState<CustomSoundFile | null>(null);
  const [customPowerupTimeFreezeSound, setCustomPowerupTimeFreezeSound] = useState<CustomSoundFile | null>(null);
  const [customPowerupSkipFreebieUsedSound, setCustomPowerupSkipFreebieUsedSound] = useState<CustomSoundFile | null>(null);
  const [customRushHourActivationSound, setCustomRushHourActivationSound] = useState<CustomSoundFile | null>(null);
  const [customRushHourMusicLoop, setCustomRushHourMusicLoop] = useState<CustomSoundFile | null>(null); 
  
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);
  const [activeMusicUrl, setActiveMusicUrl] = useState<string | null>(null);
  const [activeMusicOverride, setActiveMusicOverride] = useState<string | null>(null); 
  const initialLoadDone = useRef(false);
  // Custom sounds are base64 audio stored in localStorage; warn once per session when the
  // (small) quota is full, otherwise the upload would silently vanish on the next reload.
  const storageWarningShown = useRef(false);

  // The portal dashboard is the app's home; the game is one destination inside it.
  const [view, setView] = useState<'dashboard' | 'game' | 'solo' | 'teacher' | 'exam' | 'claw'>('dashboard');
  // A phone that opened the QR link becomes a controller for that room — it never sees
  // the dashboard, so this route takes precedence over the view machine.
  const [clawController, setClawController] = useState<{ code: string; player: ClawPlayerId } | null>(null);
  // Landing (marketing) screen shown when entering a game, before its setup shell.
  const [showLanding, setShowLanding] = useState<boolean>(true);
  // Mode the player picked on the landing screen; pre-selected in SetupScreen.
  const [initialGameMode, setInitialGameMode] = useState<GameMode | 'solo'>(GameMode.NORMAL);
  // Single source of truth for the demo/full state. Mirrored to localStorage so a
  // classroom machine stays unlocked between sessions.
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => readUnlockFlag());
  // Demo rounds played on this device, used to escalate the results-screen nudge.
  const [demoRounds, setDemoRounds] = useState<number>(() => readDemoRounds());
  // Quoted once for every CTA (dashboard + game landing).
  const [priceLabel, setPriceLabel] = useState<string | null>(null);
  // Purchases owned by the signed-in account, surfaced on the Account tab.
  const [entitlements, setEntitlements] = useState<EntitlementItem[]>([]);

  // == Solo mode state ==
  // Solo is a self-contained single-player flow (the player is the guesser), so it keeps
  // its own phase machine rather than borrowing the pass-and-play GamePhase/GameMode.
  const [soloPhase, setSoloPhase] = useState<'playing' | 'results' | null>(null);
  const [soloTrack, setSoloTrack] = useState<SoloTrack | null>(null);
  // Chosen on the Mode step and frozen for the run, so "Play again" replays the same skill.
  const [soloStyle, setSoloStyle] = useState<SoloStyle>('meaning');
  const [soloResult, setSoloResult] = useState<SoloRunResult | null>(null);
  // Bumped on each new run so the endless game screen remounts with a fresh word source.
  const [soloRunId, setSoloRunId] = useState(0);
  // Set while the current run is Today's Challenge: the day id seeds the word order and
  // is the period the score is posted under. Null for an ordinary track run.
  const [soloDailyDateId, setSoloDailyDateId] = useState<string | null>(null);
  // What the daily run just did to the streak (freezes spent, badge reached). Kept beside
  // the result so the screen can explain a freeze instead of silently consuming it.
  const [dailyOutcome, setDailyOutcome] = useState<DailyCompletionOutcome | null>(null);

  // == Teacher Mode state ==
  // Teacher Mode is a classroom check, not a scored run: one session of level-locked (or
  // deck) words, one set of answers, one report. Nothing is posted to a leaderboard and
  // nothing is written to the player's Memory Anchors.
  const [teacherSession, setTeacherSession] = useState<TeacherSession | null>(null);
  const [teacherAnswers, setTeacherAnswers] = useState<TeacherAnswer[] | null>(null);
  // A deck opens on its flashcards first: study the words, then take the test.
  const [teacherDeckForReview, setTeacherDeckForReview] = useState<TeacherDeck | null>(null);
  // Bumped per attempt so the test screen remounts with a clean index and input.
  const [teacherRunId, setTeacherRunId] = useState(0);

  // == My Class state ==
  // A homework run is a full-screen overlay rather than a view: the dashboard behind it
  // keeps its class, roster and scroll position, so closing the run lands the student
  // exactly where they left off. `classRefreshKey` makes the lists re-read their counts.
  const [classWork, setClassWork] = useState<{ classId: string; assignment: ClassAssignment } | null>(null);
  const [classRefreshKey, setClassRefreshKey] = useState(0);

  const handleOpenAssignment = useCallback((classId: string, assignment: ClassAssignment) => {
    setClassWork({ classId, assignment });
  }, []);

  const handleCloseAssignment = useCallback(() => {
    setClassWork(null);
    setClassRefreshKey((key) => key + 1);
  }, []);

  const { user, profile, getIdToken } = useAuth();
  const [showPurchaseDialog, setShowPurchaseDialog] = useState(false);
  const [showAuthDialog, setShowAuthDialog] = useState(false);

  // `until` carries the end of a subscription; null unlocks the device for good, which
  // is what an access code and a lifetime licence mean.
  const grantFullVersion = useCallback((until: number | null = null) => {
    setIsUnlocked(true);
    writeUnlockFlag(until);
  }, []);

  // The Full Version is owned by the account, not the browser: as soon as a signed-in
  // customer is seen, ask the worker what they own and restore it on this device too.
  // This is what lets a buyer switch device or sign back in and keep the unlock.
  // Also called from the Account tab's refresh, so a purchase reconciled while the buyer
  // waits unlocks without a full reload.
  const refreshEntitlements = useCallback(async () => {
    // While billing is off the full version is open to everyone, so "owns nothing" is not
    // a downgrade — without this guard signing in would flip `isUnlocked` back to false and
    // re-lock the demo limits for every account (admin included).
    if (!BILLING_ENABLED) return;
    const token = await getIdToken();
    if (!token) {
      setEntitlements([]);
      return;
    }
    const entitlement = await fetchEntitlement(token);
    // A failed lookup is not an answer: keep whatever this device already holds, so a
    // paying customer stays unlocked while offline.
    if (!entitlement) return;
    setEntitlements(entitlement.entitlements);
    const until = activeAccessUntil(entitlement.entitlements);
    if (until === undefined) {
      // Nothing is live on this account any more (a term plan lapsed, or a licence was
      // revoked): drop the device unlock so the demo limits come back on the next render.
      setIsUnlocked(false);
      clearUnlockFlag();
      return;
    }
    grantFullVersion(until);
  }, [getIdToken, grantFullVersion]);

  useEffect(() => {
    if (!user) {
      setEntitlements([]);
      return;
    }
    void refreshEntitlements();
  }, [user, refreshEntitlements]);

  // Unlock paths: both the purchased licence key and the teacher access code are checked
  // against the API worker — the access code lives only as a server secret now.
  const handleUnlock = useCallback(
    async (code: string): Promise<UnlockOutcome> => {
      if (await verifyAccessCode(code)) {
        // The classroom code has no term: it unlocks this machine for good.
        grantFullVersion(null);
        return { ok: true, accessUntil: null };
      }
      const outcome = await verifyLicenseKey(code);
      if (outcome.ok) grantFullVersion(outcome.accessUntil ?? null);
      return outcome;
    },
    [grantFullVersion],
  );

  // Called by the buy dialog once a transfer has been matched to an order: the key it
  // hands over was just issued by the same backend, so no second round-trip is needed.
  // The account re-read is what puts the plan's real end date on the device flag, so a
  // month-long order does not unlock forever.
  const handleLicensed = useCallback(() => {
    grantFullVersion();
    void refreshEntitlements();
  }, [grantFullVersion, refreshEntitlements]);

  // Quoted once on load for every "Unlock" CTA. Silently stays hidden when the API is
  // unreachable (offline install), where the CTA still reads fine without a price.
  // Skipped entirely while billing is off — no CTA exists to quote a price to.
  useEffect(() => {
    if (!BILLING_ENABLED) return;
    let cancelled = false;
    void (async () => {
      try {
        const pricing = await fetchPricing();
        const product = pricing.products[0];
        if (!cancelled && product) setPriceLabel(formatPrice(product.amount, pricing.currency));
      } catch {
        /* Pricing API unavailable — keep the label empty. */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The price leads: the dialog opens for everyone and explains what the licence covers.
  // Sign-in is only asked for at the point an order has to be created, because the worker
  // refuses to mint one without a valid ID token.
  const requestPurchase = useCallback(() => {
    setShowPurchaseDialog(true);
  }, []);

  // Raised by the purchase dialog when the buyer has no account yet; the dialog stays put
  // underneath and resumes by itself once an account appears.
  const requestSignInForPurchase = useCallback(() => {
    setShowAuthDialog(true);
  }, []);

  const toggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch((err) => {
        console.warn(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  }, []);

  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullScreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullScreenChange);
  }, []);

  useEffect(() => {
    if (isFullscreen) {
        document.body.classList.add('fullscreen-active');
    } else {
        document.body.classList.remove('fullscreen-active');
    }
  }, [isFullscreen]);

  const isCustomSoundFile = (data: any): data is CustomSoundFile | null =>
    data === null || (typeof data === 'object' && data !== null && 'name' in data && typeof data.name === 'string' && 'data' in data && typeof data.data === 'string');
  
  const isCustomSoundFileArray = (data: any): data is CustomSoundFile[] =>
    Array.isArray(data) && data.every(item => item && typeof item === 'object' && 'name' in item && typeof item.name === 'string' && 'data' in item && typeof item.data === 'string');

  useEffect(() => {
    const loadJSON = <T,>(
        key: string, 
        setter: (value: T) => void, 
        defaultValue: T, 
        validator: (data: any) => data is T
    ): void => {
        const storedValue = localStorage.getItem(key);
        if (storedValue) {
            try {
                const parsed = JSON.parse(storedValue);
                if (validator(parsed)) {
                    setter(parsed);
                } else {
                    console.warn(`Invalid data structure for ${key} in localStorage. Resetting to default.`);
                    setter(defaultValue);
                    localStorage.removeItem(key);
                }
            } catch (e) {
                console.error(`Error parsing ${key} from localStorage:`, e);
                setter(defaultValue);
                localStorage.removeItem(key);
            }
        } else {
            if (typeof defaultValue !== 'undefined') {
                 setter(defaultValue);
            }
        }
    };

    const storedMusicVol = localStorage.getItem('musicVolume');
    if (storedMusicVol) {
        const numVolume = parseFloat(storedMusicVol);
        if (!isNaN(numVolume) && numVolume >= 0 && numVolume <= 1) {
            setMusicVolume(numVolume);
        } else {
            localStorage.removeItem('musicVolume'); 
            setMusicVolume(DEFAULT_MUSIC_VOLUME); 
        }
    } else {
        setMusicVolume(DEFAULT_MUSIC_VOLUME);
    }

    const storedEffectsVol = localStorage.getItem('effectsVolume');
    if (storedEffectsVol) {
        const numVolume = parseFloat(storedEffectsVol);
        if (!isNaN(numVolume) && numVolume >= 0 && numVolume <= 1) {
            setEffectsVolume(numVolume);
        } else {
            localStorage.removeItem('effectsVolume');
            setEffectsVolume(DEFAULT_EFFECTS_VOLUME);
        }
    } else {
        setEffectsVolume(DEFAULT_EFFECTS_VOLUME);
    }

    loadJSON<CustomSoundFile | null>('customBackgroundMusic', setCustomBackgroundMusic, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customGameMusic', setCustomGameMusic, null, isCustomSoundFile); 
    loadJSON<CustomSoundFile[]>('customCorrectSounds', setCustomCorrectSounds, [], isCustomSoundFileArray);
    loadJSON<CustomSoundFile[]>('customSkipSounds', setCustomSkipSounds, [], isCustomSoundFileArray);
    loadJSON<CustomSoundFile | null>('customStartGameSound', setCustomStartGameSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customPlayAgainSound', setCustomPlayAgainSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customTimesUpSound', setCustomTimesUpSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customGameOverSound', setCustomGameOverSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customCountdownGoSound', setCustomCountdownGoSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customPowerupCollectedSound', setCustomPowerupCollectedSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customPowerupTimeFreezeSound', setCustomPowerupTimeFreezeSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customPowerupSkipFreebieUsedSound', setCustomPowerupSkipFreebieUsedSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customRushHourActivationSound', setCustomRushHourActivationSound, null, isCustomSoundFile);
    loadJSON<CustomSoundFile | null>('customRushHourMusicLoop', setCustomRushHourMusicLoop, null, isCustomSoundFile); 

    initialLoadDone.current = true;
  }, []);
  
  // Which screen the shared track belongs to. A Solo run lives on its own view while
  // `gamePhase` stays at SETUP, so a run is folded in here as PLAYING — without this the
  // setup track would keep looping for the whole run.
  const musicPhase: GamePhase | 'SILENT' =
    view === 'solo'
      ? (soloPhase === 'playing' ? GamePhase.PLAYING : 'SILENT')
      : view === 'teacher'
        ? 'SILENT'
        : view === 'exam' || view === 'claw'
          ? 'SILENT'
          : gamePhase;
  const previousMusicPhase = usePrevious(musicPhase);

  // Rush Hour swaps in its own loop through `activeMusicOverride`. That loop opens at the
  // alert level so the change of rules is heard, then settles back to the in-round bed:
  // twenty seconds of rush should not leave the describer shouting over the soundtrack.
  const [isRushHourBoosted, setIsRushHourBoosted] = useState(false);
  useEffect(() => {
    if (!activeMusicOverride) {
      setIsRushHourBoosted(false);
      return;
    }
    setIsRushHourBoosted(true);
    const timer = window.setTimeout(() => setIsRushHourBoosted(false), RUSH_HOUR_BOOST_MS);
    return () => window.clearTimeout(timer);
  }, [activeMusicOverride]);

  // The slider is the listener's ceiling, not the level of every screen: it is kept as the
  // user set it (and in localStorage), while the screen decides how far below it to sit.
  const musicGain = isRushHourBoosted
    ? MUSIC_GAIN_RUSH_HOUR
    : musicPhase === GamePhase.PLAYING
      ? MUSIC_GAIN_GAME
      : MUSIC_GAIN_SETUP;

  // The setup / instruction bed is a playlist, not a loop: when a track runs out the next
  // one is rolled. The in-round beds stay loops (they are trimmed to loop seamlessly), and
  // a custom upload is a single file, so it keeps looping too.
  const isSetupBed = musicPhase === GamePhase.SETUP || musicPhase === GamePhase.INSTRUCTION;
  const rotatesSetupMusic = isSetupBed && !customBackgroundMusic?.data;
  const handleSetupTrackEnded = useCallback(() => {
    setActiveMusicUrl((current) => pickSetupTrack(current));
  }, []);

  useEffect(() => {
    let newActiveMusicUrl: string | null = null; // Default to null (stop music / no change)

    if (musicPhase === GamePhase.PLAYING) {
        if (customGameMusic?.data) {
            newActiveMusicUrl = customGameMusic.data;
        } else if (previousMusicPhase !== GamePhase.PLAYING) {
            // Entering gameplay: roll exactly one track from the pool. Rolling on the
            // transition only (never on every render) is what stops the track re-shuffling.
            if (Array.isArray(GAME_MUSIC_URL) && GAME_MUSIC_URL.length > 0) {
                newActiveMusicUrl = GAME_MUSIC_URL[Math.floor(Math.random() * GAME_MUSIC_URL.length)];
            } else if (typeof GAME_MUSIC_URL === 'string') {
                newActiveMusicUrl = GAME_MUSIC_URL;
            }
        } else {
            // Mid-round: keep the track that was rolled on entry.
            newActiveMusicUrl = activeMusicUrl;
        }
    } else if (musicPhase === GamePhase.SETUP) {
        // Roll a fresh track when entering the phase (or when the custom bed was just
        // removed) and then keep it. Rolling on every pass of this effect would never
        // settle: each roll changes `activeMusicUrl`, which re-runs the effect.
        const playingPoolTrack = activeMusicUrl !== null && BACKGROUND_MUSIC_URL.includes(activeMusicUrl);
        if (customBackgroundMusic?.data) {
            newActiveMusicUrl = customBackgroundMusic.data;
        } else if (previousMusicPhase !== GamePhase.SETUP || !playingPoolTrack) {
            newActiveMusicUrl = pickSetupTrack(activeMusicUrl);
        } else {
            newActiveMusicUrl = activeMusicUrl;
        }
    } else if (musicPhase === GamePhase.INSTRUCTION) {
        // If coming from SETUP, keep the current music.
        // Otherwise (e.g., direct navigation or custom music change), select setup music.
        if (previousMusicPhase === GamePhase.SETUP) {
            newActiveMusicUrl = activeMusicUrl;
        } else if (customBackgroundMusic && customBackgroundMusic.data !== activeMusicUrl) {
             if (customBackgroundMusic?.data) {
                newActiveMusicUrl = customBackgroundMusic.data;
            } else {
                newActiveMusicUrl = pickSetupTrack(activeMusicUrl);
            }
        } else if (activeMusicUrl === null) { // Handles initial load to INSTRUCTION or coming from a phase where music stopped (like RESULTS)
            if (customBackgroundMusic?.data) {
                newActiveMusicUrl = customBackgroundMusic.data;
            } else {
                newActiveMusicUrl = pickSetupTrack(activeMusicUrl);
            }
        } else {
            // If no conditions met to change/set, keep current
            newActiveMusicUrl = activeMusicUrl;
        }
    }
    // For RESULTS / SILENT (e.g. a Solo run's results screen), newActiveMusicUrl stays
    // null, so the music stops.

    if (newActiveMusicUrl !== activeMusicUrl) {
        setActiveMusicUrl(newActiveMusicUrl);
    }
  }, [musicPhase, previousMusicPhase, customBackgroundMusic, customGameMusic, activeMusicUrl]);


  const saveJSON = useCallback((key: string, value: any) => {
    if (!initialLoadDone.current) return;
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error(`Error saving ${key} to localStorage:`, e);
        if (key.startsWith('custom') && !storageWarningShown.current) {
            storageWarningShown.current = true;
            toast(shellCopy.storageFull, 'error');
        }
    }
  }, [shellCopy]); 

  useEffect(() => {
    if (!initialLoadDone.current) return;
    localStorage.setItem('musicVolume', musicVolume.toString());
  }, [musicVolume]);

  useEffect(() => {
    if (!initialLoadDone.current) return;
    localStorage.setItem('effectsVolume', effectsVolume.toString());
  }, [effectsVolume]);

  useEffect(() => saveJSON('customBackgroundMusic', customBackgroundMusic), [customBackgroundMusic, saveJSON]);
  useEffect(() => saveJSON('customGameMusic', customGameMusic), [customGameMusic, saveJSON]); 
  useEffect(() => saveJSON('customCorrectSounds', customCorrectSounds), [customCorrectSounds, saveJSON]);
  useEffect(() => saveJSON('customSkipSounds', customSkipSounds), [customSkipSounds, saveJSON]);
  useEffect(() => saveJSON('customStartGameSound', customStartGameSound), [customStartGameSound, saveJSON]);
  useEffect(() => saveJSON('customPlayAgainSound', customPlayAgainSound), [customPlayAgainSound, saveJSON]);
  useEffect(() => saveJSON('customTimesUpSound', customTimesUpSound), [customTimesUpSound, saveJSON]);
  useEffect(() => saveJSON('customGameOverSound', customGameOverSound), [customGameOverSound, saveJSON]);
  useEffect(() => saveJSON('customCountdownGoSound', customCountdownGoSound), [customCountdownGoSound, saveJSON]);
  useEffect(() => saveJSON('customPowerupCollectedSound', customPowerupCollectedSound), [customPowerupCollectedSound, saveJSON]);
  useEffect(() => saveJSON('customPowerupTimeFreezeSound', customPowerupTimeFreezeSound), [customPowerupTimeFreezeSound, saveJSON]);
  useEffect(() => saveJSON('customPowerupSkipFreebieUsedSound', customPowerupSkipFreebieUsedSound), [customPowerupSkipFreebieUsedSound, saveJSON]);
  useEffect(() => saveJSON('customRushHourActivationSound', customRushHourActivationSound), [customRushHourActivationSound, saveJSON]);
  useEffect(() => saveJSON('customRushHourMusicLoop', customRushHourMusicLoop), [customRushHourMusicLoop, saveJSON]); 


  const handleGameStart = useCallback((settings: GameSettings) => {
    setGameSettings({ ...settings, isDemo: !isUnlocked });
    setGameEndDetails(null); 
    playSound(customStartGameSound?.data || SINGLE_SOUND_EFFECTS.START_GAME_SOUND, effectsVolume);
    setIsAppRushHourActive(false); 
    setGamePhase(GamePhase.INSTRUCTION); 
    setActiveMusicOverride(null); 
  }, [customStartGameSound, effectsVolume, isUnlocked]);

  const handleProceedToPlaying = useCallback(() => {
    setIsAppRushHourActive(false); 
    setGamePhase(GamePhase.PLAYING);
  }, []);

  // Leaving the landing screen and entering the game setup with the chosen mode.
  const handleEnterGame = useCallback((mode: GameMode | 'solo' = GameMode.NORMAL) => {
    setInitialGameMode(mode);
    setShowLanding(false);
    // A fresh visit to the wizard gets a fresh bed. The phase stays SETUP while the
    // dashboard is open, so the music effect never re-rolls on its own here.
    if (!customBackgroundMusic?.data) {
      setActiveMusicUrl((current) => pickSetupTrack(current));
    }
  }, [customBackgroundMusic]);

  // Dashboard "Play" — open the game (its own landing screen first).
  const handlePlayGame = useCallback(() => {
    setGamePhase(GamePhase.SETUP);
    setGameSettings(null);
    setGameEndDetails(null);
    setShowLanding(true);
    setView('game');
  }, []);

  // == Solo mode handlers ==
  // The run is fully configured inside the game setup wizard (mode → track → settings),
  // so starting one is a single call carrying the chosen track.
  const handleStartSolo = useCallback((track: SoloTrack, style: SoloStyle) => {
    setSoloTrack(track);
    setSoloStyle(style);
    setSoloDailyDateId(null);
    setSoloResult(null);
    setSoloRunId((id) => id + 1);
    setView('solo');
    setSoloPhase('playing');
  }, []);

  // Today's Challenge: the same seeded ladder for everyone, one board per day.
  // The daily board is shared, so the style is fixed to the one every existing score was
  // set in; letting the player pick here would put two different games on one board.
  const handleStartDaily = useCallback(() => {
    setSoloTrack(DAILY_TRACK);
    setSoloStyle('meaning');
    setSoloDailyDateId(localDateId());
    setSoloResult(null);
    setSoloRunId((id) => id + 1);
    setView('solo');
    setSoloPhase('playing');
  }, []);

  const handleSoloEnd = useCallback((result: SoloRunResult) => {
    setSoloResult(result);
    setSoloPhase('results');
    // The challenge is "done" the moment it ends, so the setup card can say so.
    if (result.boardId === DAILY_TRACK.id) {
      markDailyDone(result.period);
      // The daily habit has its own counter: showing up is the metric, not the score.
      // Resolved onto state so the results screen can name the freeze it spent.
      setDailyOutcome(null);
      void recordDailyCompletion(user?.uid, result.period).then(setDailyOutcome);
    }
    // A solo run counts towards the same lifetime counters as a pass-and-play round.
    void recordRound(user?.uid, {
      score: result.score,
      wordsGuessed: result.wordsGuessed,
      bestStreak: result.bestStreak,
    });
  }, [user]);

  // "Play again" rebuilds the same track so the player can try to beat their own run —
  // and replays the *same* daily ladder while the day has not turned over.
  const handleSoloPlayAgain = useCallback(() => {
    if (!soloTrack) return;
    setSoloResult(null);
    setSoloRunId((id) => id + 1);
    setSoloPhase('playing');
  }, [soloTrack]);

  // Leaving a run (Quit / Home) always lands back on the portal dashboard.
  // `showLanding` is reset here too: the portal is a silent screen, exactly as it is
  // when leaving the pass-and-play game — without this the setup music kept looping
  // on the dashboard after a Solo exit.
  const handleSoloExit = useCallback(() => {
    setSoloPhase(null);
    setSoloTrack(null);
    setSoloResult(null);
    setSoloDailyDateId(null);
    setActiveMusicOverride(null);
    setShowLanding(true);
    setView('dashboard');
  }, []);

  // == Teacher Mode handlers ==
  // Teacher Mode bypasses the landing/setup wizard entirely: a teacher opens it from the
  // dashboard, picks a level or a deck, and runs the test from there.
  const handleOpenTeacher = useCallback(() => {
    setTeacherSession(null);
    setTeacherAnswers(null);
    setTeacherDeckForReview(null);
    setShowLanding(false);
    setActiveMusicOverride(null);
    setView('teacher');
  }, []);

  // Tool 2 opens from the same shelf and needs the same silence: it is a document editor,
  // not a round, so the setup bed stops and the landing screen is skipped.
  const handleOpenExamMixer = useCallback(() => {
    setShowLanding(false);
    setActiveMusicOverride(null);
    setView('exam');
  }, []);

  // Claw Words is a live room: the host screen opens the room and shows the QR codes.
  const handleOpenClaw = useCallback(() => {
    setShowLanding(false);
    setActiveMusicOverride(null);
    setView('claw');
  }, []);

  // Phones arrive at `?claw=CODE&p=1|2`. Read it once on load; the parameters stay in the
  // address bar so a reload puts the same phone back in the same seat.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('claw');
    const seat = params.get('p');
    if (!code || (seat !== '1' && seat !== '2')) return;
    setClawController({ code: normalizeClawCode(code), player: seat === '1' ? 'p1' : 'p2' });
  }, []);

  const startTeacherSession = useCallback((session: TeacherSession) => {
    setTeacherSession(session);
    setTeacherAnswers(null);
    setTeacherDeckForReview(null);
    setTeacherRunId((id) => id + 1);
  }, []);

  const handleStartLevelTest = useCallback(
    (levelId: TeacherLevelId, count: number, mode: TeacherTestMode) =>
      startTeacherSession(buildLevelSession(levelId, count, mode)),
    [startTeacherSession],
  );

  // A deck is studied before it is tested: open the flashcards, and the test starts from
  // the review screen once the class says it is ready.
  const handleStartDeckTest = useCallback((deck: TeacherDeck) => {
    setTeacherSession(null);
    setTeacherAnswers(null);
    setTeacherDeckForReview(deck);
  }, []);

  const handleStartReviewedDeck = useCallback(
    (mode: TeacherTestMode) => {
      if (!teacherDeckForReview) return;
      startTeacherSession(buildDeckTest(teacherDeckForReview, mode));
    },
    [startTeacherSession, teacherDeckForReview],
  );

  // "Test this deck" skips the cards and starts the graded pass straight from the shelf.
  const handleTestDeck = useCallback(
    (deck: TeacherDeck, mode: TeacherTestMode) => startTeacherSession(buildDeckTest(deck, mode)),
    [startTeacherSession],
  );

  const handleTeacherFinish = useCallback((answers: TeacherAnswer[]) => {
    setTeacherAnswers(answers);
  }, []);

  const handleTeacherRetryMissed = useCallback(() => {
    if (!teacherSession || !teacherAnswers) return;
    startTeacherSession(buildRetrySession(teacherSession, teacherAnswers));
  }, [startTeacherSession, teacherAnswers, teacherSession]);

  const handleTeacherRetryAll = useCallback(() => {
    if (!teacherSession) return;
    startTeacherSession(reshuffleSession(teacherSession));
  }, [startTeacherSession, teacherSession]);

  // Back to the setup screen rather than the dashboard, so a teacher can run a second
  // test without walking through the portal again.
  const handleTeacherBackToSetup = useCallback(() => {
    setTeacherSession(null);
    setTeacherAnswers(null);
    setTeacherDeckForReview(null);
  }, []);

  const handleTeacherExit = useCallback(() => {
    setTeacherSession(null);
    setTeacherAnswers(null);
    setTeacherDeckForReview(null);
    setShowLanding(true);
    setActiveMusicOverride(null);
    setView('dashboard');
  }, []);

  // Returning from the instructions screen drops back into the setup wizard.
  const handleBackToSetupFromInstruction = useCallback(() => {
    setIsAppRushHourActive(false); 
    setGamePhase(GamePhase.SETUP);
  }, []);


  const handleGameEnd = useCallback((details: { baseScore?: number; timeLeftSeconds?: number; teamAScore?: number; teamBScore?: number; wordsGuessed: number; bestStreak: number; endReason?: 'completed' | 'time-up' }) => {
    let achievedScore = 0;
    // What the progress counters record. For Normal/Hell that is the score the results
    // screen shows (base + time bonus); for Team it is the winning team's points.
    let roundScore = 0;
    // FIX: Replaced 'settings' with 'gameSettings' which is the correct state variable.
    let timeLeft = gameSettings?.totalTimeLimit ?? 0;

    if (gameSettings?.gameMode === GameMode.TEAM && details.teamAScore !== undefined && details.teamBScore !== undefined) {
      setGameEndDetails({
        teamAScore: details.teamAScore,
        teamBScore: details.teamBScore,
      });
      achievedScore = Math.max(details.teamAScore, details.teamBScore);
      roundScore = achievedScore;
      timeLeft = 0; // Team mode ends when timer hits 0
    } else if (details.baseScore !== undefined && details.timeLeftSeconds !== undefined) {
      const { baseScore, timeLeftSeconds } = details;
      const timeBonusValue = gameSettings?.gameMode === GameMode.NORMAL ? Math.max(0, timeLeftSeconds * 10) : 0;
      const calculatedFinalScore = baseScore + timeBonusValue;
      setGameEndDetails({
        baseScore,
        timeBonus: timeBonusValue,
        finalScore: calculatedFinalScore,
      });
      achievedScore = baseScore;
      roundScore = calculatedFinalScore;
      timeLeft = timeLeftSeconds;
    }

    // Fold the finished round into the account's lifetime counters. Best-effort: it only
    // reaches Firestore for a signed-in player, and a failure never blocks the results.
    void recordRound(user?.uid, {
      score: roundScore,
      wordsGuessed: details.wordsGuessed,
      bestStreak: details.bestStreak,
    });

    setIsAppRushHourActive(false);
    setGamePhase(GamePhase.RESULTS);
    setActiveMusicOverride(null);

    // Count the finished demo round so the upsell can escalate from the 2nd round on.
    if (gameSettings?.isDemo) {
      setDemoRounds(incrementDemoRounds());
    }

    // The end cue follows why the round stopped, not the clock value: Team mode has no
    // clock, so a winning team that clears the deck is reported as `completed` even though
    // the results screen treats it as "no time left". Both cues are positive takes; `result`
    // is the brighter, more heroic one, so it is kept for actually finishing the deck.
    const endedOnClock = details.endReason ? details.endReason === 'time-up' : timeLeft <= 0;
    playSound(
      endedOnClock
        ? customTimesUpSound?.data || SINGLE_SOUND_EFFECTS.TIMES_UP_WORD
        : customGameOverSound?.data || SINGLE_SOUND_EFFECTS.GAME_OVER,
      effectsVolume,
    );
    // FIX: Removed redundant 'settings' from dependency array.
  }, [customTimesUpSound, customGameOverSound, effectsVolume, gameSettings, user]);

  // == Version check: only a MAJOR release is worth interrupting the player for ==
  // Minor/patch releases are applied silently by the auto-updating service worker
  // on the next launch, so the player is never asked to reload for them.
  const [majorUpdateVersion, setMajorUpdateVersion] = useState<string | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState<string | null>(() => readDismissedUpdateVersion());

  useEffect(() => {
    let cancelled = false;
    const checkForMajorUpdate = async () => {
      const remoteVersion = await fetchRemoteVersion();
      if (cancelled || !remoteVersion) return;
      if (isMajorUpgrade(remoteVersion)) setMajorUpdateVersion(remoteVersion);
    };
    void checkForMajorUpdate();
    // Re-check whenever the player returns to the app (tab focus / PWA resume).
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void checkForMajorUpdate();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, []);

  // == Service-worker update watcher ==
  // Minor/patch builds are installed silently by the auto-updating service worker, so
  // instead of reloading mid-game we surface a small reload offer — and only while the
  // player is on a static screen. Reloading then serves the freshly precached build,
  // which removes the "I deployed but the tab still shows the old build" confusion.
  const [pwaUpdateReady, setPwaUpdateReady] = useState(false);
  const [dismissedPwaUpdate, setDismissedPwaUpdate] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;

    const watchInstalling = (worker: ServiceWorker | null) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        // 'installed' while a controller already exists means an UPDATE (not the very
        // first install) has finished and will serve the new build on the next load.
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          setPwaUpdateReady(true);
        }
      });
    };

    const track = async () => {
      registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return;
      if (registration.waiting && navigator.serviceWorker.controller) setPwaUpdateReady(true);
      registration.addEventListener('updatefound', () => watchInstalling(registration?.installing ?? null));
      watchInstalling(registration.installing);
    };
    void track();

    // A tab can stay open for a whole lesson, so re-check when it regains focus.
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void registration?.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Refresh the service worker first so the reload picks up the new build.
  const handleReloadForUpdate = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      await registration?.update();
    } catch {
      // Offline or unsupported: a plain reload is still the best attempt.
    }
    window.location.reload();
  }, []);

  const handleDismissUpdateNotice = useCallback(() => {
    if (!majorUpdateVersion) return;
    writeDismissedUpdateVersion(majorUpdateVersion);
    setDismissedUpdateVersion(majorUpdateVersion);
  }, [majorUpdateVersion]);

  const handlePlayAgain = useCallback(() => {
    setGameSettings(null);
    setGameEndDetails(null);
    setIsAppRushHourActive(false); 
    setGamePhase(GamePhase.SETUP);
    playSound(customPlayAgainSound?.data || SINGLE_SOUND_EFFECTS.PLAY_AGAIN_SOUND, effectsVolume);
    setActiveMusicOverride(null); 
  }, [customPlayAgainSound, effectsVolume]);

  // Results screen "Home" button: return to the portal dashboard.
  const handleGoHome = useCallback(() => {
    setGameSettings(null);
    setGameEndDetails(null);
    setIsAppRushHourActive(false);
    setActiveMusicOverride(null);
    setShowLanding(true);
    setGamePhase(GamePhase.SETUP);
    setView('dashboard');
  }, []);

  const handleMusicVolumeChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(event.target.value);
    if (!isNaN(newVolume) && newVolume >= 0 && newVolume <= 1) {
      setMusicVolume(newVolume);
    }
  }, []);

  const handleEffectsVolumeChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(event.target.value);
    if (!isNaN(newVolume) && newVolume >= 0 && newVolume <= 1) {
      setEffectsVolume(newVolume);
    }
  }, []);
  
  const getInstructionCardClass = () => {
    if (gamePhase !== GamePhase.INSTRUCTION || !gameSettings) return '';
    if (gameSettings.gameMode === GameMode.HELL) {
        return 'border-2 border-danger-red/70 shadow-lg shadow-danger-red/30';
    }
    if (gameSettings.gameMode === GameMode.TEAM) {
        return 'border-2 border-cyan-400/70 shadow-lg shadow-cyan-400/20';
    }
    return 'border-2 border-neon-green/70 shadow-lg shadow-neon-green/20';
  };

  const getMainCardClass = () => {
    if (gamePhase === GamePhase.RESULTS) return 'results-card-animation';
    if (gamePhase === GamePhase.INSTRUCTION) return getInstructionCardClass();
    if (isAppRushHourActive && gamePhase === GamePhase.PLAYING) {
        return gameSettings?.gameMode === GameMode.HELL 
            ? 'rush-hour-active-visuals shadow-[var(--elev-3)]' // Hell Mode Rush keeps the same pulses
            : 'rush-hour-active-visuals'; // Normal Rush
    }
    return ''; // Default card style
  };


  const renderScreen = () => {
    switch (gamePhase) {
      case GamePhase.SETUP:
        return <SetupScreen 
                  initialGameMode={initialGameMode}
                  isUnlocked={isUnlocked}
                  onUnlock={handleUnlock}
                  onGameStart={handleGameStart}
                  onStartSolo={handleStartSolo}
                  onStartDaily={handleStartDaily}
                  isSignedIn={Boolean(user)}
                  musicVolume={musicVolume}
                  onMusicVolumeChange={handleMusicVolumeChange}
                  effectsVolume={effectsVolume}
                  onEffectsVolumeChange={handleEffectsVolumeChange}
                  customBackgroundMusic={customBackgroundMusic}
                  setCustomBackgroundMusic={setCustomBackgroundMusic}
                  customGameMusic={customGameMusic} 
                  setCustomGameMusic={setCustomGameMusic} 
                  customCorrectSounds={customCorrectSounds}
                  setCustomCorrectSounds={setCustomCorrectSounds}
                  customSkipSounds={customSkipSounds}
                  setCustomSkipSounds={setCustomSkipSounds}
                  customStartGameSound={customStartGameSound}
                  setCustomStartGameSound={setCustomStartGameSound}
                  customPlayAgainSound={customPlayAgainSound}
                  setCustomPlayAgainSound={setCustomPlayAgainSound}
                  customTimesUpSound={customTimesUpSound}
                  setCustomTimesUpSound={setCustomTimesUpSound}
                  customGameOverSound={customGameOverSound}
                  setCustomGameOverSound={setCustomGameOverSound}
                  customCountdownGoSound={customCountdownGoSound}
                  setCustomCountdownGoSound={setCustomCountdownGoSound}
                  customPowerupCollectedSound={customPowerupCollectedSound}
                  setCustomPowerupCollectedSound={setCustomPowerupCollectedSound}
                  customPowerupTimeFreezeSound={customPowerupTimeFreezeSound}
                  setCustomPowerupTimeFreezeSound={setCustomPowerupTimeFreezeSound}
                  customPowerupSkipFreebieUsedSound={customPowerupSkipFreebieUsedSound}
                  setCustomPowerupSkipFreebieUsedSound={setCustomPowerupSkipFreebieUsedSound}
                  customRushHourActivationSound={customRushHourActivationSound}
                  setCustomRushHourActivationSound={setCustomRushHourActivationSound}
                  customRushHourMusicLoop={customRushHourMusicLoop} 
                  setCustomRushHourMusicLoop={setCustomRushHourMusicLoop} 
                />;
      case GamePhase.INSTRUCTION: 
        if (!gameSettings) { 
            handlePlayAgain(); 
            return <p className="text-danger-red">Error: Game settings missing for instructions. Returning to setup...</p>;
        }
        return <InstructionScreen 
                  gameMode={gameSettings.gameMode}
                  onStartPlaying={handleProceedToPlaying} 
                  onGoBackToSetup={handleBackToSetupFromInstruction} 
                />;
      case GamePhase.PLAYING:
        if (!gameSettings) {
            handlePlayAgain(); 
            return <p className="text-danger-red">Error: Game settings missing. Returning to setup...</p>;
        }
        return <GameScreen 
                  settings={gameSettings} 
                  isDemo={!!gameSettings.isDemo}
                  onGameEnd={handleGameEnd} 
                  effectsVolume={effectsVolume} 
                  musicVolume={musicVolume}
                  onMusicVolumeChange={handleMusicVolumeChange}
                  onEffectsVolumeChange={handleEffectsVolumeChange}
                  customCorrectSounds={customCorrectSounds}
                  customSkipSounds={customSkipSounds}
                  customCountdownGoSound={customCountdownGoSound}
                  customPowerupCollectedSound={customPowerupCollectedSound}
                  customPowerupTimeFreezeSound={customPowerupTimeFreezeSound}
                  customPowerupSkipFreebieUsedSound={customPowerupSkipFreebieUsedSound}
                  customRushHourActivationSound={customRushHourActivationSound}
                  customRushHourMusicLoop={customRushHourMusicLoop} 
                  setActiveMusicOverride={setActiveMusicOverride} 
                  onSetRushHourActiveVisuals={setIsAppRushHourActive} 
                  isAppRushHourActive={isAppRushHourActive}
                />;
      case GamePhase.RESULTS:
        if (!gameEndDetails || !gameSettings) { // Ensure gameSettings is also available for gameMode
            handlePlayAgain();
            return <p className="text-light-text animate-subtlePulse">Loading results...</p>;
        }
        return <ResultsScreen 
                  {...gameEndDetails}
                  // Team mode only, but resolved here so the results card speaks the same
                  // two colours the board did.
                  teamAColor={resolveTeamColor(gameSettings.teamAColor)}
                  teamBColor={resolveTeamColor(gameSettings.teamBColor, DEFAULT_TEAM_B_COLOR)}
                  onHome={handleGoHome}
                  gameMode={gameSettings.gameMode}
                  isUnlocked={isUnlocked}
                  onUnlock={handleUnlock}
                  demoRounds={demoRounds}
                />;
      default:
        return <p className="text-light-text animate-subtlePulse">Initializing Interface...</p>;
    }
  };

  const renderSoloScreen = () => {
    if (soloPhase === 'playing' && soloTrack) {
      return (
        <SoloGameScreen
          key={soloRunId}
          track={soloTrack}
          style={soloStyle}
          effectsVolume={effectsVolume}
          customCorrectSounds={customCorrectSounds}
          dailyDateId={soloDailyDateId ?? undefined}
          onEnd={handleSoloEnd}
        />
      );
    }
    if (soloPhase === 'results' && soloTrack && soloResult) {
      return (
        <SoloResultsScreen
          track={soloTrack}
          result={soloResult}
          userId={user?.uid ?? null}
          userName={leaderboardName(
            profile?.displayName ?? user?.displayName ?? null,
            user?.email ?? null,
          )}
          dailyStreak={profile?.dailyStreak ?? 0}
          dailyBestStreak={profile?.dailyBestStreak ?? 0}
          dailyOutcome={dailyOutcome}
          onPlayAgain={handleSoloPlayAgain}
          onHome={handleSoloExit}
        />
      );
    }
    return null;
  };

  const renderTeacherScreen = () => {
    if (teacherSession && teacherAnswers) {
      return (
        <TeacherReportScreen
          session={teacherSession}
          answers={teacherAnswers}
          onRetryMissed={handleTeacherRetryMissed}
          onRetryAll={handleTeacherRetryAll}
          onHome={handleTeacherExit}
        />
      );
    }
    if (teacherSession) {
      return (
        <TeacherTestScreen
          key={teacherRunId}
          session={teacherSession}
          onFinish={handleTeacherFinish}
          onExit={handleTeacherBackToSetup}
        />
      );
    }
    if (teacherDeckForReview) {
      return (
        <FlashcardReviewScreen
          // The cards are seeded from the deck once, so a different deck must be a
          // different screen — never the same instance handed new words.
          key={teacherDeckForReview.id}
          deck={teacherDeckForReview}
          onStartTest={handleStartReviewedDeck}
          onExit={() => setTeacherDeckForReview(null)}
        />
      );
    }
    return (
      <TeacherSetupScreen
        onStartLevel={handleStartLevelTest}
        onStartDeck={handleStartDeckTest}
        onTestDeck={handleTestDeck}
        onExit={handleTeacherExit}
        onRequireSignIn={() => setShowAuthDialog(true)}
      />
    );
  };

  const rushHourBounceClass = isAppRushHourActive && gamePhase === GamePhase.PLAYING ? 'animate-rushHourBounce' : '';
  const isSolo = view === 'solo';
  const isTeacher = view === 'teacher';
  const isExam = view === 'exam';
  // Solo now configures itself inside the shared setup wizard, so the header simply
  // frames that wizard as solo while the mode is pre-selected.
  const isSoloSetup = !isSolo && !showLanding && gamePhase === GamePhase.SETUP && initialGameMode === 'solo';
  // Never interrupt an active round: a pending major update is announced once the
  // player is back on a static screen.
  const isRoundInProgress =
    (view === 'game' && !showLanding && gamePhase === GamePhase.PLAYING) ||
    (isSolo && soloPhase === 'playing') ||
    (isTeacher && Boolean(teacherSession) && !teacherAnswers);

  // A live round is painful to lose to a stray refresh, Cmd+W or a mis-swiped tab, so ask
  // the browser to confirm before the page unloads. Browsers only honour the prompt once
  // the page has been interacted with — always true while a round is being played — and
  // they show their own generic wording, which is the most we can control.
  useEffect(() => {
    if (!isRoundInProgress) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isRoundInProgress]);
  // Escape hatch back to the portal, offered on the setup wizard only so a live round
  // (in either mode) can never be abandoned by a stray tap on the header. Teacher Mode
  // carries its own exit controls, and its test screen asks before dropping answers.
  const canExitToHome = !isSolo && !isTeacher && !showLanding && gamePhase === GamePhase.SETUP;
  const showMajorUpdateNotice = Boolean(majorUpdateVersion && majorUpdateVersion !== dismissedUpdateVersion);
  // The minor/patch reload offer is surfaced on a static screen only — never while a
  // round is being played — and steps aside for the louder MAJOR notice when both are due.
  const isStaticScreen =
    view === 'dashboard' ||
    isExam ||
    isTeacher ||
    showLanding ||
    (!isSolo && gamePhase === GamePhase.SETUP);
  const showPwaUpdatePill = pwaUpdateReady && !dismissedPwaUpdate && isStaticScreen && !showMajorUpdateNotice;

  return (
    <div className={`wc-viewport flex flex-col items-center text-light-text selection:bg-cyber-purple selection:text-white overflow-hidden justify-center ${view === 'dashboard' || isExam || view === 'claw' ? 'wc-theme bg-[var(--page-bg)]' : 'bg-[var(--surface-0)]'} ${isFullscreen || view === 'dashboard' || isExam || view === 'claw' || showLanding ? 'p-0' : 'p-2 sm:p-3'}`}>
      <BackgroundMusicPlayer 
        volume={musicVolume * musicGain} 
        musicUrl={showLanding ? null : (activeMusicOverride || activeMusicUrl)} 
        loop={!rotatesSetupMusic}
        onEnded={rotatesSetupMusic ? handleSetupTrackEnded : undefined}
      />
      <FeedbackHost />
      {showMajorUpdateNotice && !isRoundInProgress && (
        <div className="pointer-events-none fixed inset-x-0 top-2 z-[200] flex justify-center px-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-electric-blue/50 bg-dark-metal/95 px-3 py-1.5 shadow-[var(--elev-3)] animate-fadeInScaleUp sm:gap-3 sm:px-4 sm:py-2">
            <span className="text-base sm:text-lg" aria-hidden="true">🎉</span>
            <p className="font-sans text-xs text-light-text sm:text-sm">
              <span className="font-heading tracking-wide text-electric-blue">{shellCopy.update.majorName(majorUpdateVersion)}</span>{shellCopy.update.majorTail}
            </p>
            <button
              type="button"
              onClick={handleReloadForUpdate}
              className="futuristic-button rounded-full bg-electric-blue px-3 py-1 text-xs font-bold text-dark-metal hover:bg-sky-400 sm:text-sm"
            >
              {shellCopy.update.reload}
            </button>
            <button
              type="button"
              onClick={handleDismissUpdateNotice}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-text hover:text-light-text"
              aria-label={shellCopy.update.dismissMajorAria}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}
      {showPwaUpdatePill && (
        <div className="pointer-events-none fixed inset-x-0 top-2 z-[190] flex justify-center px-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-neon-green/50 bg-dark-metal/95 px-3 py-1.5 shadow-[var(--elev-3)] animate-fadeInScaleUp sm:gap-3 sm:px-4 sm:py-2">
            <span className="text-base sm:text-lg" aria-hidden="true">✨</span>
            <p className="font-sans text-xs text-light-text sm:text-sm">
              {shellCopy.update.ready}
            </p>
            <button
              type="button"
              onClick={handleReloadForUpdate}
              className="futuristic-button rounded-full bg-neon-green px-3 py-1 text-xs font-bold text-dark-metal hover:bg-emerald-400 sm:text-sm"
            >
              {shellCopy.update.reload}
            </button>
            <button
              type="button"
              onClick={() => setDismissedPwaUpdate(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-text hover:text-light-text"
              aria-label={shellCopy.update.dismissMinorAria}
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>
      )}
      {clawController ? (
        <Suspense fallback={<ScreenFallback />}>
          <ClawController
            code={clawController.code}
            player={clawController.player}
            onExit={() => setClawController(null)}
          />
        </Suspense>
      ) : view === 'dashboard' ? (
        <Dashboard
          isUnlocked={isUnlocked}
          entitlements={entitlements}
          onPlayGame={handlePlayGame}
          onStartDaily={handleStartDaily}
          onOpenTeacher={handleOpenTeacher}
          onOpenExamMixer={handleOpenExamMixer}
          onOpenAssignment={handleOpenAssignment}
          onOpenClaw={handleOpenClaw}
          classRefreshKey={classRefreshKey}
          onUnlock={requestPurchase}
          onRefreshAccount={refreshEntitlements}
        />
      ) : view === 'claw' ? (
        <Suspense fallback={<ScreenFallback />}>
          <ClawGameScreen onExit={handleGoHome} />
        </Suspense>
      ) : isExam ? (
        <div className="h-full w-full overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-6 sm:px-6">
            <header>
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-[var(--wn-9)]">
                {dashboardCopy.tools.cards['exam-mixer'].slot}
              </p>
              <h1 className="mt-0.5 text-2xl font-bold text-[var(--wn-12)]">
                {dashboardCopy.tools.cards['exam-mixer'].name}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-[var(--wn-10)]">
                {dashboardCopy.tools.cards['exam-mixer'].summary}
              </p>
            </header>
            <Suspense fallback={<ScreenFallback />}>
              <ExamMixerScreen onExit={handleGoHome} />
            </Suspense>
          </div>
        </div>
      ) : showLanding ? (
        <Suspense fallback={<ScreenFallback />}>
          <LandingScreen
            isUnlocked={isUnlocked}
            onUnlock={handleUnlock}
            onUpgrade={requestPurchase}
            onPlay={handleEnterGame}
            onBack={handleGoHome}
          />
        </Suspense>
      ) : (
      <div className="container mx-auto w-full flex flex-col h-full max-w-4xl">
        <header className={`mb-3 sm:mb-4 flex-shrink-0 text-center ${rushHourBounceClass}`}>
          <span className="block text-[0.65rem] sm:text-xs font-sans uppercase tracking-[0.35em] text-electric-blue/80 mb-1">
            {isTeacher
              ? `${dashboardCopy.tools.cards['vocabulary-check'].slot} · ${dashboardCopy.tools.cards['vocabulary-check'].name}`
              : isSolo || isSoloSetup
                ? shellCopy.banner.solo
                : shellCopy.banner.party}
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-bold tracking-wider text-warning-yellow animate-goldPulseGlow">
            {canExitToHome ? (
              <button
                type="button"
                onClick={handleGoHome}
                className="cursor-pointer rounded-md transition-transform duration-200 hover:scale-[1.04] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-electric-blue"
                title={shellCopy.header.backHome}
                aria-label={shellCopy.header.homeAria}
              >
                WordCrew
              </button>
            ) : (
              'WordCrew'
            )}
          </h1>
          <p className="mt-1 sm:mt-2 text-base sm:text-lg text-muted-text font-sans">
            {isTeacher
              ? teacherSession
                ? shellCopy.header.teacherRunning(
                    (teacherSession.origin.kind === 'level'
                      ? teacherCopy.test.levelTitle(teacherSession.origin.levelId)
                      : teacherSession.origin.name) +
                      (teacherSession.retry ? teacherCopy.test.retrySuffix : ''),
                  )
                : shellCopy.header.teacherIdle
              : isSolo || isSoloSetup
                ? soloPhase === 'playing' && soloTrack
                  ? shellCopy.header.soloRunning(soloTrack.emoji, trackText(gameCopy.setup.tracks, soloTrack).name)
                  : shellCopy.header.soloIdle
                : shellCopy.header.party}
          </p>
        </header>
        <div className="relative flex min-h-0 w-full flex-grow flex-col">
          <main 
            className={`futuristic-card shadow-2xl rounded-xl w-full min-h-0 flex-grow overflow-y-auto ${getMainCardClass()}`}
          >
            <Suspense fallback={<ScreenFallback />}>
              {isSolo ? renderSoloScreen() : isTeacher ? renderTeacherScreen() : renderScreen()}
            </Suspense>
          </main>
          {canExitToHome && (
            <button
              type="button"
              onClick={handleGoHome}
              className="absolute right-1.5 top-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-full text-muted-text transition-colors hover:bg-cyber-purple/40 hover:text-light-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-electric-blue"
              aria-label={shellCopy.header.exitSetupAria}
              title={shellCopy.header.exitSetup}
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-5 w-5 sm:h-6 sm:w-6">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        <footer className={`mt-3 sm:mt-4 text-xs sm:text-sm text-muted-text flex justify-between items-center w-full px-1 flex-shrink-0 ${rushHourBounceClass} max-w-4xl`}>
          <p className="footer-credit">{shellCopy.footer.credit} <span role="img" aria-label={shellCopy.footer.heartAria} className="text-danger-red">❤️</span></p>
          <div className="flex items-center fullscreen-toggle-container">
              <button
                  type="button"
                  onClick={toggleFullScreen}
                  className="p-1.5 rounded-full text-muted-text hover:text-light-text hover:bg-cyber-purple/50 transition-colors"
                  aria-label={isFullscreen ? shellCopy.fullscreen.exit : shellCopy.fullscreen.enter}
                  title={isFullscreen ? shellCopy.fullscreen.exit : shellCopy.fullscreen.enter}
              >
                  {isFullscreen ? (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-4 w-4 sm:h-5 sm:w-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5M15 15l5.25 5.25" />
                  </svg>
                  ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-4 w-4 sm:h-5 sm:w-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9m11.25 11.25v-4.5m0 4.5h-4.5m4.5 0L15 15m-11.25 4.5v-4.5m0 4.5h4.5m-4.5 0L9 15m11.25-11.25v4.5m0-4.5h-4.5m4.5 0L15 9" />
                  </svg>
                  )}
              </button>
          </div>
        </footer>
      </div>
      )}

      {/* Homework sits above the portal rather than replacing it, so the shelf behind
          still holds the class the student came from. */}
      {classWork && (
        <Suspense fallback={<ScreenFallback />}>
          <ClassWorkScreen
            key={`${classWork.classId}:${classWork.assignment.id}`}
            classId={classWork.classId}
            assignment={classWork.assignment}
            onClose={handleCloseAssignment}
          />
        </Suspense>
      )}

      {/* Portal-level dialogs: reachable from the dashboard and from a game. */}
      <AuthDialog
        isOpen={showAuthDialog}
        onClose={() => setShowAuthDialog(false)}
        reason={shellCopy.signInForCheckout}
      />
      {/* Purchase is the one dialog that only exists when something is for sale,
          so it is not even mounted during the free launch. */}
      {BILLING_ENABLED && (
        <PurchaseDialog
          isOpen={showPurchaseDialog}
          onClose={() => setShowPurchaseDialog(false)}
          onLicensed={() => {
            setShowPurchaseDialog(false);
            handleLicensed();
          }}
          onRequireSignIn={requestSignInForPurchase}
          suspendEscape={showAuthDialog}
          priceLabel={priceLabel}
        />
      )}
    </div>
  );
};

export default App;