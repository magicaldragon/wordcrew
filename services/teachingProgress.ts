/**
 * Teaching progress — what one account has worked through in the lesson library.
 *
 * A lesson is *passed* when the learner has seen every slide **and** answered every
 * item of the drill bank **and** got more than 90% of that bank right. The bank is the
 * whole lesson, not one set of ten: `buildDrillSets` deals the same questions into
 * sets, so answering across every set is what "100% of the exercises" means here.
 *
 * Only the pair (lesson id, slide id) and (lesson id, drill key) are stored. Totals
 * are recorded the first time a deck is opened, because decks are code-split — the
 * library cannot know a lesson's bank size until someone opens it, and loading every
 * deck just to paint a progress bar would defeat that split.
 *
 * The record lives in Firestore at `teachingProgress/{uid}`: one document per account,
 * read once when the panel opens and written back with a debounce. localStorage is the
 * offline cache and the only store a guest has.
 */

import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { TeachingLesson } from './teachingMaterials';

const COLLECTION = 'teachingProgress';
const CACHE_PREFIX = 'wordcrew_teaching_progress_v1';

/** A pass needs *more* than 90% of the bank correct, as the classroom rule states. */
const PASS_RATIO = 0.9;

export interface LessonTotals {
  slides: number;
  drills: number;
}

export interface LessonProgress {
  /** Slide ids already shown in the presenter. */
  slides: string[];
  /**
   * Drill key → the checked answer was right. A key only ever moves false → true:
   * getting an item right on a later attempt is progress, and a pass should not
   * evaporate because the same drill was reopened.
   */
  answers: Record<string, boolean>;
  /** Bank size of the deck when it was last opened; absent until then. */
  totals?: LessonTotals;
}

export interface TeachingProgress {
  lessons: Record<string, LessonProgress>;
  updatedAt: number;
}

export interface LessonSummary {
  /** False until the deck has been opened once — its bank size is unknown before that. */
  known: boolean;
  percent: number;
  passed: boolean;
  slidesSeen: number;
  slideTotal: number;
  drillsAnswered: number;
  drillTotal: number;
  drillsCorrect: number;
}

export const emptyTeachingProgress = (): TeachingProgress => ({ lessons: {}, updatedAt: 0 });

/** Unique inside one lesson: question ids repeat between blocks and decks. */
export const drillQuestionKey = (
  slideId: string,
  blockIndex: number,
  questionId: string,
): string => `${slideId}#${blockIndex}#${questionId}`;

/** Slides and drill items of a deck — the two halves a pass is measured against. */
export const lessonTotals = (lesson: TeachingLesson): LessonTotals => {
  let drills = 0;
  for (const slide of lesson.slides) {
    for (const block of slide.blocks) {
      if (block.kind === 'drill') drills += block.questions.length;
    }
  }
  return { slides: lesson.slides.length, drills };
};

/** Everything the tile and the progress bar need, from the stored record alone. */
export const summarizeLesson = (record?: LessonProgress): LessonSummary => {
  const totals = record?.totals;
  if (!record || !totals) {
    return {
      known: false,
      percent: 0,
      passed: false,
      slidesSeen: 0,
      slideTotal: 0,
      drillsAnswered: 0,
      drillTotal: 0,
      drillsCorrect: 0,
    };
  }

  const slidesSeen = Math.min(record.slides.length, totals.slides);
  const drillsAnswered = Math.min(Object.keys(record.answers).length, totals.drills);
  const drillsCorrect = Math.min(
    Object.values(record.answers).filter(Boolean).length,
    drillsAnswered,
  );

  // Two equal halves: covering the lesson and practising it. A deck with no drill
  // bank is measured on its slides alone.
  const slidePart = totals.slides === 0 ? 1 : slidesSeen / totals.slides;
  const drillPart = totals.drills === 0 ? 1 : drillsAnswered / totals.drills;
  const percent = Math.round(((slidePart + drillPart) / 2) * 100);

  const passed =
    slidesSeen >= totals.slides &&
    drillsAnswered >= totals.drills &&
    (totals.drills === 0 || drillsCorrect / totals.drills > PASS_RATIO);

  return {
    known: true,
    percent,
    passed,
    slidesSeen,
    slideTotal: totals.slides,
    drillsAnswered,
    drillTotal: totals.drills,
    drillsCorrect,
  };
};

const emptyRecord = (): LessonProgress => ({ slides: [], answers: {} });

/** Runs one edit on a lesson's record and returns a new shelf, or the same one. */
const withRecord = (
  progress: TeachingProgress,
  lessonId: string,
  mutate: (record: LessonProgress) => LessonProgress,
): TeachingProgress => {
  const current = progress.lessons[lessonId] ?? emptyRecord();
  const next = mutate(current);
  if (next === current) return progress;
  return {
    ...progress,
    lessons: { ...progress.lessons, [lessonId]: next },
    updatedAt: Date.now(),
  };
};

export const withLessonTotals = (
  progress: TeachingProgress,
  lessonId: string,
  totals: LessonTotals,
): TeachingProgress =>
  withRecord(progress, lessonId, (record) =>
    record.totals && record.totals.slides === totals.slides && record.totals.drills === totals.drills
      ? record
      : { ...record, totals },
  );

export const withSlideSeen = (
  progress: TeachingProgress,
  lessonId: string,
  slideId: string,
): TeachingProgress =>
  withRecord(progress, lessonId, (record) =>
    record.slides.includes(slideId)
      ? record
      : { ...record, slides: [...record.slides, slideId] },
  );

export const withDrillAnswer = (
  progress: TeachingProgress,
  lessonId: string,
  key: string,
  correct: boolean,
): TeachingProgress =>
  withRecord(progress, lessonId, (record) => {
    const previous = record.answers[key];
    if (previous === true || previous === correct) return record;
    return { ...record, answers: { ...record.answers, [key]: correct } };
  });

// ── Storage ─────────────────────────────────────────────────────────────────

const cacheKey = (owner: string): string => `${CACHE_PREFIX}:${owner || 'guest'}`;

const isRecord = (value: unknown): value is LessonProgress => {
  if (!value || typeof value !== 'object') return false;
  const record = value as LessonProgress;
  return (
    Array.isArray(record.slides) &&
    record.slides.every((item) => typeof item === 'string') &&
    Boolean(record.answers) &&
    typeof record.answers === 'object' &&
    Object.values(record.answers).every((item) => typeof item === 'boolean')
  );
};

const parseProgress = (value: unknown): TeachingProgress | null => {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const lessons: Record<string, LessonProgress> = {};
  if (raw.lessons && typeof raw.lessons === 'object') {
    for (const [lessonId, record] of Object.entries(raw.lessons as Record<string, unknown>)) {
      if (isRecord(record)) lessons[lessonId] = record;
    }
  }
  return {
    lessons,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
  };
};

/** A pass never regresses, so merging two devices is a union of what each has done. */
const mergeRecord = (a?: LessonProgress, b?: LessonProgress): LessonProgress | undefined => {
  if (!a) return b;
  if (!b) return a;
  const slides = Array.from(new Set([...a.slides, ...b.slides]));
  const answers: Record<string, boolean> = {};
  for (const key of new Set([...Object.keys(a.answers), ...Object.keys(b.answers)])) {
    answers[key] = Boolean(a.answers[key]) || Boolean(b.answers[key]);
  }
  const totals = b.totals ?? a.totals;
  return { slides, answers, ...(totals ? { totals } : {}) };
};

/** Union of two shelves — used when the account copy arrives after the cache painted. */
export const mergeTeachingProgress = (a: TeachingProgress, b: TeachingProgress): TeachingProgress => {
  const lessons: Record<string, LessonProgress> = { ...a.lessons };
  for (const [lessonId, record] of Object.entries(b.lessons)) {
    const merged = mergeRecord(lessons[lessonId], record);
    if (merged) lessons[lessonId] = merged;
  }
  return { lessons, updatedAt: Math.max(a.updatedAt, b.updatedAt) };
};

const readCache = (owner: string): TeachingProgress => {
  try {
    const raw = localStorage.getItem(cacheKey(owner));
    if (!raw) return emptyTeachingProgress();
    return parseProgress(JSON.parse(raw)) ?? emptyTeachingProgress();
  } catch {
    return emptyTeachingProgress();
  }
};

const writeCache = (owner: string, progress: TeachingProgress): void => {
  try {
    localStorage.setItem(cacheKey(owner), JSON.stringify(progress));
  } catch {
    /* Storage blocked — the account copy is still the source of truth. */
  }
};

/** What this device already knows, so the shelf paints before the network answers. */
export const cachedTeachingProgress = (owner: string): TeachingProgress => readCache(owner);

/** Firestore rejects undefined inside maps, so the document is rebuilt without holes. */
const toDocument = (progress: TeachingProgress) => ({
  lessons: Object.fromEntries(
    Object.entries(progress.lessons).map(([lessonId, record]) => [
      lessonId,
      {
        slides: record.slides,
        answers: record.answers,
        ...(record.totals
          ? { totals: { slides: record.totals.slides, drills: record.totals.drills } }
          : {}),
      },
    ]),
  ),
  updatedAt: Date.now(),
});

const canSync = (owner: string): boolean => Boolean(db) && Boolean(owner) && owner !== 'guest';

/**
 * The account copy merged with the device cache, so work done offline is not lost and
 * a lesson passed on another device still shows as passed here.
 */
export const loadTeachingProgress = async (owner: string): Promise<TeachingProgress> => {
  const local = readCache(owner);
  if (!canSync(owner)) return local;

  try {
    const snap = await getDoc(doc(db!, COLLECTION, owner));
    if (!snap.exists()) return local;
    const remote = parseProgress(snap.data());
    if (!remote) return local;
    const merged = mergeTeachingProgress(local, remote);
    writeCache(owner, merged);
    return merged;
  } catch {
    // Offline, or the rules have not been published yet: the cache still opens.
    return local;
  }
};

/** Writes the device copy first, then the account copy; a failed sync never loses work. */
export const saveTeachingProgress = async (
  owner: string,
  progress: TeachingProgress,
): Promise<void> => {
  writeCache(owner, progress);
  if (!canSync(owner)) return;
  try {
    await setDoc(doc(db!, COLLECTION, owner), toDocument(progress));
  } catch {
    /* The cache keeps the work until the next save. */
  }
};
