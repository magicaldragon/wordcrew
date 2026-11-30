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
