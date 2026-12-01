/**
 * Teaching Materials — lesson decks built from a coursebook PDF plus its audio.
 *
 * A lesson is structured data, never a stack of page scans: each slide carries a
 * title, a lead line and a small set of presentation blocks (cards, tables,
 * callouts, exercises, transcripts). The presenter renders those blocks natively,
 * so the class sees a clean teaching outline rather than a photographed page.
 *
 * Ready-made decks live under `content/<book>/lessons/` and point at audio under
 * `public/teaching/<book>/`, so they ship with the app and work offline. Lessons
 * an admin builds in the portal are stored on that device (IndexedDB) because
 * their audio would be far too large for a Firestore document.
 */

export interface LessonAudio {
  id: string;
  /** What the teacher sees, e.g. "Track 2 · Four introductions". */
  label: string;
  /** Static path, data URL or object URL. */
  src: string;
}

/** One item of a coursebook exercise, with the answer kept beside it. */
export interface ExerciseQuestion {
  /** The book's numbering, e.g. "1", "5" or "a". */
  id: string;
  /** The question exactly as the book asks it, blanks included. */
  prompt: string;
  /** Answer-key answer, e.g. "C · organising a party". */
  answer: string;
  /** Why that answer is right — a quote or a paraphrase from the recording. */
  explanation?: string;
}

/** Bloom-style ladder used to grade every drill item. */
export type DrillLevel = 'remember' | 'understand' | 'apply' | 'analyze';

export const DRILL_LEVELS: DrillLevel[] = ['remember', 'understand', 'apply', 'analyze'];

/**
 * A bank of 30 items is served as three short sets, so one sitting stays under
 * ten minutes and the student can stop between sets.
 */
export const DRILL_SET_SIZE = 10;

/** How a drill item is answered; inferred from its payload when omitted. */
export type DrillKind = 'choice' | 'fill' | 'order' | 'match';

/** One left/right pair of a drag-and-drop matching item. */
export interface DrillPair {
  /** The stem shown in the left column, e.g. a sentence with a gap. */
  left: string;
  /** The chip dragged into that row's slot. */
  right: string;
}

/**
 * An item in a practice bank.
 *
 * - `choice` — pick one `options` entry.
 * - `fill` — type the missing word.
 * - `order` — drag `tokens` into a sentence; `answer` is the finished sentence.
 * - `match` — drag each `right` chip into the slot beside its `left`.
 */
export interface DrillQuestion {
  id: string;
  level: DrillLevel;
  kind?: DrillKind;
  prompt: string;
  options?: string[];
  /** Word chips of an `order` item, in the order they are displayed. */
  tokens?: string[];
  /** Pairs of a `match` item; the chips are shuffled in the UI. */
  pairs?: DrillPair[];
  /** The chosen option, the typed word, or the finished sentence. */
  answer: string;
  /** Additional accepted answers, e.g. contractions or a second word order. */
  accept?: string[];
  explanation?: string;
}

/** What a student has done with one item, kept per question id. */
export interface DrillResponse {
  /** Answer of a choice or fill item. */
  text?: string;
  /** Token indexes of an `order` item, in the chosen order. */
  order?: number[];
  /** Match slots keyed by pair index. */
  slots?: Record<string, string>;
}

export interface TranscriptLine {
  /** Starts a new block of the script, e.g. "Conversation 1" or "Item 3". */
  heading?: string;
  /** "A", "B" or "Speaker 1". */
  speaker?: string;
  text: string;
}

export type LessonBlock =
  | { kind: 'bullets'; items: string[] }
  | { kind: 'cards'; items: { title: string; body?: string }[] }
  | { kind: 'table'; headers: string[]; rows: string[][]; caption?: string }
  | {
      kind: 'split';
      left: { title: string; items: string[] };
      right: { title: string; items: string[] };
    }
  | { kind: 'callout'; tone: 'tip' | 'example' | 'remember' | 'goal'; title?: string; body: string }
  | { kind: 'steps'; items: { title: string; body?: string }[] }
  | {
      kind: 'audio';
      /** Ids of tracks in the slide's `audio` array, played at this point in the slide. */
      trackIds: string[];
      caption?: string;
    }
  | {
      kind: 'exercise';
      title?: string;
      /** The rubric, e.g. "Complete the notes with NO MORE THAN ONE WORD". */
      instructions?: string;
      /** Any extra hint shown above the questions. */
      note?: string;
      /**
       * Tracks played right under the rubric, before the questions — the class
       * should be able to start the recording without scrolling to the end of
       * the exercise.
       */
      audioTrackIds?: string[];
      questions: ExerciseQuestion[];
    }
  | {
      /**
       * Practice bank served one question at a time, ten per set, so the same
       * exercise never repeats itself.
       */
      kind: 'drill';
      title?: string;
      instructions?: string;
      /** Difficulty band shown above the bank. */
      tier?: 'basic' | 'advanced';
      /** Questions per set; defaults to DRILL_SET_SIZE. */
      size?: number;
      questions: DrillQuestion[];
    }
  | {
      kind: 'transcript';
      title?: string;
      /** Where the script comes from, e.g. "Recording script · page 334". */
      source?: string;
      lines: TranscriptLine[];
    };

export interface LessonSlide {
  id: string;
  /** Small label above the title, e.g. "Unit 1.2". */
  kicker?: string;
  title: string;
  /** One sentence that frames the slide. */
  lead?: string;
  blocks: LessonBlock[];
  /** Presenter-only. Never shown on the projected slide. */
  notes?: string;
  /** Source reference, e.g. "Page 15". */
  pageLabel?: string;
  audio: LessonAudio[];
}

export interface TeachingLesson {
  id: string;
  title: string;
  subtitle: string;
  /** Coursebook / material name. */
  source: string;
  level: string;
  pages: string;
  duration?: string;
  createdAt: number;
  /** Ships with the app, cannot be deleted. */
  builtIn?: boolean;
  slides: LessonSlide[];
}

/** A lesson listed in a book's table of contents. */
export interface BookLessonRef {
  id: string;
  /** Path under `content/<book>/lessons/`, without the `.ts` extension. */
  file: string;
  title: string;
  subtitle?: string;
  pages: string;
  status: 'ready' | 'planned';
}

export interface BookUnit {
  id: string;
  title: string;
  pages?: string;
  lessons: BookLessonRef[];
}

export interface BookSkill {
  id: string;
  title: string;
  /** Printed page range of the whole skill section. */
  pages: string;
  units: BookUnit[];
}

export interface TeachingBook {
  id: string;
  /** Folder name under `public/teaching/`, URL-safe. */
  slug: string;
  title: string;
  subtitle: string;
  level: string;
  /** Accent of the library header; emerald when omitted. */
  tone?: 'emerald' | 'indigo' | 'amber';
  skills: BookSkill[];
}

/** Builds the public URL of an audio/figure file inside a book's folder. */
export const teachingAsset = (bookSlug: string, path: string): string =>
  `${import.meta.env.BASE_URL}teaching/${bookSlug}/${path}`;

export const lessonSlideCount = (lesson: TeachingLesson): number => lesson.slides.length;

/** Track ids already played inside the slide body (by a block, not the footer). */
export const placedAudioIds = (slide: LessonSlide): string[] =>
  slide.blocks.flatMap((block) => {
    if (block.kind === 'audio') return block.trackIds;
    if (block.kind === 'exercise') return block.audioTrackIds ?? [];
    return [];
  });

export const lessonAudioCount = (lesson: TeachingLesson): number =>
  lesson.slides.reduce((total, slide) => total + slide.audio.length, 0);

export const lessonExerciseCount = (lesson: TeachingLesson): number =>
  lesson.slides.reduce(
    (total, slide) =>
      total +
      slide.blocks.reduce(
        (count, block) => count + (block.kind === 'exercise' ? block.questions.length : 0),
        0,
      ),
    0,
  );

/** The bullet lines of a slide, used by the simple editor in the builder. */
export const slideBullets = (slide: LessonSlide): string[] => {
  const block = slide.blocks.find((item) => item.kind === 'bullets');
  return block && block.kind === 'bullets' ? block.items : [];
};

export const withSlideBullets = (slide: LessonSlide, items: string[]): LessonSlide => {
  const hasBullets = slide.blocks.some((item) => item.kind === 'bullets');
  return {
    ...slide,
    blocks: hasBullets
      ? slide.blocks.map((item) => (item.kind === 'bullets' ? { kind: 'bullets', items } : item))
      : [...slide.blocks, { kind: 'bullets', items }],
  };
};

// ── Randomised drills ────────────────────────────────────────────────────────

export const shuffle = <T>(items: T[]): T[] => {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
};

const isEmptyResponse = (response?: DrillResponse): boolean =>
  !response ||
  ((response.text ?? '').trim() === '' &&
    (response.order ?? []).length === 0 &&
    Object.keys(response.slots ?? {}).length === 0);

/** Resolves the interaction of an item, so old banks keep working untouched. */
export const drillKind = (question: DrillQuestion): DrillKind => {
  if (question.kind) return question.kind;
  if (question.pairs && question.pairs.length > 0) return 'match';
  if (question.tokens && question.tokens.length > 1) return 'order';
  if (question.options && question.options.length > 0) return 'choice';
  return 'fill';
};

const normalizeDrillText = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Typed answers accept the model answer plus any listed spelling. */
export const isDrillAnswerCorrect = (question: DrillQuestion, value: string): boolean =>
  [question.answer, ...(question.accept ?? [])]
    .map(normalizeDrillText)
    .includes(normalizeDrillText(value));

/** True once the item has an answer complete enough to be checked. */
export const isDrillAnswered = (question: DrillQuestion, response?: DrillResponse): boolean => {
  if (isEmptyResponse(response)) return false;
  const kind = drillKind(question);
  if (kind === 'order') return (response?.order ?? []).length === (question.tokens ?? []).length;
  if (kind === 'match')
    return Object.keys(response?.slots ?? {}).length === (question.pairs ?? []).length;
  return (response?.text ?? '').trim() !== '';
};

/** Grades one item, whatever its interaction. */
export const isDrillResponseCorrect = (
  question: DrillQuestion,
  response?: DrillResponse,
): boolean => {
  if (!response) return false;
  const kind = drillKind(question);
  if (kind === 'match') {
    return (question.pairs ?? []).every(
      (pair, index) => response.slots?.[String(index)] === pair.right,
    );
  }
  if (kind === 'order') {
    const tokens = response.order ?? [];
    if (tokens.length !== (question.tokens ?? []).length || tokens.length === 0) return false;
    const sentence = tokens.map((index) => question.tokens?.[index] ?? '').join(' ');
    return normalizeDrillText(sentence) === normalizeDrillText(question.answer);
  }
  return isDrillAnswerCorrect(question, response.text ?? '');
};

/**
 * Splits a bank into sets of ten, level-balanced: one item of every ladder rung
 * per round, so no set is all recall or all analysis. Callers rebuild the sets
 * on every new attempt, which reshuffles both the sets and the order inside.
 */
export const buildDrillSets = (
  bank: DrillQuestion[],
  size: number = DRILL_SET_SIZE,
): DrillQuestion[][] => {
  if (bank.length === 0) return [];
  const perSet = Math.max(1, Math.floor(size));
  const pools = DRILL_LEVELS.map((level) => shuffle(bank.filter((item) => item.level === level)));
  const sequence: DrillQuestion[] = [];

  while (sequence.length < bank.length) {
    let added = false;
    for (const pool of pools) {
      const next = pool.shift();
      if (next) {
        sequence.push(next);
        added = true;
      }
    }
    if (!added) break;
  }

  const sets: DrillQuestion[][] = [];
  for (let start = 0; start < sequence.length; start += perSet) {
    sets.push(sequence.slice(start, start + perSet));
  }
  return sets;
};

// ── Device storage for lessons built inside the portal ───────────────────────

const DB_NAME = 'wordcrew-teaching';
const DB_VERSION = 1;
const STORE = 'lessons';

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open lesson storage'));
  });

const runRequest = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Lesson storage request failed'));
  });

export const listStoredLessons = async (): Promise<TeachingLesson[]> => {
  try {
    const db = await openDb();
    const lessons = await runRequest(
      db.transaction(STORE, 'readonly').objectStore(STORE).getAll() as IDBRequest<TeachingLesson[]>,
    );
    db.close();
    return lessons.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
};

export const saveStoredLesson = async (lesson: TeachingLesson): Promise<void> => {
  const db = await openDb();
  await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).put(lesson));
  db.close();
};

export const deleteStoredLesson = async (id: string): Promise<void> => {
  const db = await openDb();
  await runRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id));
  db.close();
};

export const makeId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
