/**
 * Teaching Materials — lesson decks built from a coursebook PDF plus its audio.
 *
 * A lesson is plain data: an ordered list of slides, each optionally carrying a
 * page image, teacher notes and one or more audio tracks. The ready-made
 * Cambridge Guide to IELTS lesson points at files under `public/teaching/`, so it
 * ships with the app and works offline. Lessons an admin builds in the portal are
 * stored on that device (IndexedDB) because their page images and audio would be
 * far too large for a Firestore document.
 */

export interface LessonAudio {
  id: string;
  /** What the teacher sees, e.g. "Track 2 · Four introductions". */
  label: string;
  /** Static path, data URL or object URL. */
  src: string;
}

export interface LessonSlide {
  id: string;
  /** Small label above the title, e.g. "Before you listen". */
  kicker?: string;
  title: string;
  bullets: string[];
  /** Presenter-only. Never shown on the projected slide. */
  notes?: string;
  /** Page scan, data URL or object URL. */
  image?: string;
  /** Printed page label, e.g. "Page 15". */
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

const asset = (path: string): string =>
  `${import.meta.env.BASE_URL}teaching/cambridge-guide-ielts/${path}`;

/** Ready-made deck for Cambridge Guide to IELTS, printed pages 13–17. */
export const CAMBRIDGE_GUIDE_LESSON: TeachingLesson = {
  id: 'cambridge-guide-ielts-listening-u1',
  title: 'Cambridge Guide to IELTS — Listening Skills',
  subtitle: 'Unit 1 · Getting ready to listen',
  source: 'Cambridge Guide to IELTS',
  level: 'B2',
  pages: '13–17',
  duration: '45–60 min',
  createdAt: Date.UTC(2026, 10, 30),
  builtIn: true,
  slides: [
    {
      id: 'cover',
      kicker: 'IELTS Listening',
      title: 'Unit 1 · Getting ready to listen',
      bullets: [
        'Cambridge Guide to IELTS — Listening Skills',
        'Pages 13–17 · B2 · 45–60 minutes',
        'In this unit: understanding the context, using correct spelling, writing numbers',
      ],
      notes:
        'Warm-up: ask the class what happens in the IELTS Listening paper and how many times they hear each recording. Keep the answers on the board — the lesson returns to them.',
      pageLabel: 'Lesson overview',
      audio: [],
    },
    {
      id: 'paper',
      kicker: 'Overview',
      title: 'The IELTS Listening paper',
      bullets: [
        'About 30 minutes of listening + 10 minutes to transfer answers to the answer sheet',
        'Four sections, each a little harder than the one before',
        'Section 1: conversation · Section 2: monologue · Section 3: academic conversation · Section 4: academic monologue',
        'Speakers come from a variety of English-speaking countries',
        'You hear each recording ONCE only — 40 questions in total',
        'The questions usually paraphrase the recording, so listen for meaning, not exact words',
      ],
      notes:
        'Check understanding: “How many times will you hear the recording?” (Once.) “How long is the transfer time?” (10 minutes.) Ask why paraphrasing matters.',
      image: asset('pages/p13.jpg'),
      pageLabel: 'Page 13',
      audio: [],
    },
    {
      id: 'question-types',
      kicker: 'Listening skills',
      title: 'What question types will I meet?',
      bullets: [
        'Write words or numbers you hear: form, notes, table, flow-chart and summary completion; short-answer questions; sentence completion',
        'Choose from a list: labelling a diagram, plan or map; matching; multiple choice',
        'Ten questions in each section, with a variety of question types',
        'The instructions and questions tell you what to listen for and what kind of answer to give',
        'Tip: follow the instructions on the question paper carefully',
      ],
      notes:
        'Question-type awareness is half the battle. Ask students to underline the instruction verb (complete, choose, label) and the word limit before every exercise.',
      image: asset('pages/p14.jpg'),
      pageLabel: 'Page 14',
      audio: [],
    },
    {
      id: 'context',
      kicker: 'Unit 1.1',
      title: 'Understanding the context',
      bullets: [
        'The introduction tells you WHO is speaking, WHAT they are talking about and WHY',
        'Use the 30–45 seconds before each section to read the questions and predict what you will hear',
        'Task 1.1: listen to four test introductions and choose the context for Sections 1–4',
        'Contexts A–F: shopping for food · discussing an assignment · organising a party · describing a research project · buying presents · explaining how something works',
        'Example: Section 1 = C (organising a party)',
        'Task 1.2: listen again — how many speakers will you hear, and who are they?',
      ],
      notes:
        'Play Track 2 once for the context task, then again for 1.2. Ask students to justify each answer with a phrase they heard. Expected contexts from the book: Section 2 = E, Section 3 = B, Section 4 = D — confirm against the answer key before revealing.',
      image: asset('pages/p15.jpg'),
      pageLabel: 'Page 15',
      audio: [{ id: 'track-2', label: 'Track 2 · Four test introductions (0:45)', src: asset('audio/Cam02.mp3') }],
    },
    {
      id: 'spelling',
      kicker: 'Unit 1.2',
      title: 'Using correct spelling',
      bullets: [
        'Section 1 often asks for a name or a place — the spelling is given, but you hear it ONCE',
        'Know the English alphabet and write letters quickly',
        '2.1 Listen and write the letters you hear (1–5)',
        '2.2 Listen to five short conversations and complete notes 1–5: NO MORE THAN ONE WORD AND/OR A NUMBER',
        '2.3 Listen again and complete extracts a–f from the conversations',
        'A spelling mistake is marked wrong — check every name and address',
      ],
      notes:
        'Notes for 2.2: 1 Name: Mr Andrew ___ · 2 Address: 63 ___ Road, Birmingham · 3 Website: www.___.com · 4 Meet at the ___ Hotel · 5 Registration number: ___. Drill the alphabet first, then pause after each item and let students compare spellings.',
      image: asset('pages/p16.jpg'),
      pageLabel: 'Page 16',
      audio: [
        { id: 'track-3', label: 'Track 3 · Letters you hear (0:39)', src: asset('audio/Cam03.mp3') },
        { id: 'track-4', label: 'Track 4 · Five short conversations (1:55)', src: asset('audio/Cam04.mp3') },
      ],
    },
    {
      id: 'numbers',
      kicker: 'Unit 1.3',
      title: 'Writing numbers',
      bullets: [
        'Section 1 tests specific details: prices, dates, times, room and registration numbers',
        '3.1 Listen and circle the number you hear in each pair: 1st/3rd · $10.50/$10.15 · 6th/5th · 17/70 · 19/90 · 15/50 · 52/62 · £110/£810 · 31st/33rd · 22nd/27th',
        '3.3 Listen and complete the information: room price, money to bring, garage width and height, bus tickets, party date',
        '3.5 Listen to four short talks and choose the correct answer, A, B or C',
        'Numbers often come in pairs — one is a distractor, so wait for the full phrase',
      ],
      notes:
        'Play Track 5 for 3.1 and let pairs compare before checking. For 3.3, write the answer frames on the board: £___ · $___ · ___ m × ___ m · A $25 / B $55 / C $75 · date ___. For 3.5, ask students to say why the other two options are wrong.',
      image: asset('pages/p17.jpg'),
      pageLabel: 'Page 17',
      audio: [
        { id: 'track-5', label: 'Track 5 · Circle the number (0:49)', src: asset('audio/Cam05.mp3') },
        { id: 'track-6', label: 'Track 6 · Complete the information (3:36)', src: asset('audio/Cam06.mp3') },
        { id: 'track-7', label: 'Track 7 · Choose A, B or C (1:32)', src: asset('audio/Cam07.mp3') },
      ],
    },
    {
      id: 'wrap-up',
      kicker: 'Wrap-up',
      title: 'Three skills, one habit',
      bullets: [
        'Context: use the introduction and the 30–45 seconds before each section to predict',
        'Spelling: names and places are spelled once — know the alphabet and check your answer',
        'Numbers: listen for the whole phrase, because the similar number is usually a distractor',
        'Homework: spell your full name and address aloud; practise ten number pairs; preview Unit 2 — Following a conversation',
        'Exit ticket: what will you do in the 30–45 seconds before a section?',
      ],
      notes:
        'Close the loop with the warm-up question. Ask two or three students to answer the exit ticket before the class leaves.',
      pageLabel: 'Recap',
      audio: [],
    },
  ],
};

export const lessonSlideCount = (lesson: TeachingLesson): number => lesson.slides.length;

export const lessonAudioCount = (lesson: TeachingLesson): number =>
  lesson.slides.reduce((total, slide) => total + slide.audio.length, 0);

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
