/**
 * The maths of the Exam Mixer: deterministic shuffling, matrix selection and code
 * patterns.
 *
 * Every random choice is derived from a seed, never from `Math.random()` at export
 * time. Two consequences that matter to a teacher:
 *   - re-exporting a code reproduces the same paper byte for byte;
 *   - the answer key is computed from the *shuffled* option order, so moving A/B/C/D
 *     can never leave a stale answer behind.
 */

import type {
  ExamLevel,
  ExamPaper,
  ExamQuestion,
  MatrixRow,
  MixSettings,
  RenderedQuestion,
  VariantDoc,
} from './examBank';

export interface BankQuestion extends ExamQuestion {
  paperId: string;
  paperTitle: string;
}

/** FNV-1a — small, stable and dependency-free. */
export const hashString = (value: string): number => {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

/** Mulberry32: a tiny deterministic PRNG, good enough for paper shuffling. */
export const mulberry32 = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const shuffleWith = <T>(items: T[], rng: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const renderQuestion = (
  question: BankQuestion,
  settings: MixSettings,
  rng: () => number,
): RenderedQuestion => {
  const order = question.choices.map((_, index) => index);
  const finalOrder = settings.shuffleChoices ? shuffleWith(order, rng) : order;
  const choices = finalOrder.map((index) => question.choices[index]);
  // The answer is wherever the old correct option landed — never the old index.
  const answer = finalOrder.indexOf(question.answer);
  return {
    prompt: question.prompt,
    choices,
    answer: answer >= 0 ? answer : 0,
    chapter: question.chapter,
    topic: question.topic,
    level: question.level,
    explanation: question.explanation,
    sourcePaperId: question.paperId,
    sourceQuestionId: question.id,
  };
};

const variantSignature = (variant: VariantDoc): string =>
  variant.questions
    .map((question) => `${question.prompt}\u0001${question.choices.join('\u0002')}`)
    .join('\u0003');

/** Builds one code. Exposed so a single preview can be rendered without a full job. */
export const buildVariant = (
  questions: BankQuestion[],
  code: string,
  settings: MixSettings,
  baseSeed: number,
): VariantDoc => {
  const seed = hashString(`${baseSeed}:${code}`);
  const rng = mulberry32(seed);
  const ordered = settings.shuffleQuestions ? shuffleWith(questions, rng) : [...questions];
  return {
    code,
    seed,
    questions: ordered.map((question) => renderQuestion(question, settings, rng)),
  };
};

/**
 * Builds every requested code. If two codes happen to land on the same permutation
 * (possible with very short papers), the second one is re-rolled — two identical
 * "different" codes would be worse than a slightly different seed.
 */
export const buildVariants = (
  questions: BankQuestion[],
  codes: string[],
  settings: MixSettings,
  baseSeed: number,
): VariantDoc[] => {
  const seen = new Set<string>();
  const variants: VariantDoc[] = [];

  for (const code of codes) {
    let variant = buildVariant(questions, code, settings, baseSeed);
    if (settings.shuffleQuestions || settings.shuffleChoices) {
      let attempt = 0;
      while (attempt < 8 && seen.has(variantSignature(variant))) {
        attempt += 1;
        variant = buildVariant(questions, code, settings, baseSeed + attempt * 7919);
      }
    }
    seen.add(variantSignature(variant));
    variants.push(variant);
  }

  return variants;
};

const dedupe = (values: string[]): string[] => [...new Set(values)];

export const DEFAULT_CODE_START = '101';

/**
 * Reads whatever the teacher typed as the code list.
 *
 *   101          -> 101, 102, 103, …
 *   A            -> A, B, C, …
 *   A,B,C,D      -> exactly those four
 *   HK1-{n:3}    -> HK1-001, HK1-002, …
 *   DE           -> DE1, DE2, …
 *
 * `count` only drives the generated forms; an explicit list is taken as-is.
 */
export const resolveCodes = (input: string, count: number): string[] => {
  const raw = input.trim();
  const size = Math.max(0, Math.min(50, Math.floor(count) || 0));

  if (!raw) return Array.from({ length: size }, (_, index) => String(101 + index));

  if (raw.includes(',')) {
    return dedupe(raw.split(',').map((part) => part.trim()).filter(Boolean)).slice(0, 50);
  }

  if (/\{n(?::\d+)?\}/i.test(raw)) {
    const pad = Number(raw.match(/\{n:(\d+)\}/i)?.[1] ?? 0);
    return Array.from({ length: size }, (_, index) =>
      raw.replace(/\{n(?::\d+)?\}/i, String(index + 1).padStart(pad, '0')),
    );
  }

  if (/^\d+$/.test(raw)) {
    const start = Number(raw);
    return Array.from({ length: size }, (_, index) => String(start + index));
  }

  if (/^[A-Za-z]$/.test(raw)) {
    const start = raw.toUpperCase().charCodeAt(0);
    return Array.from({ length: size }, (_, index) => String.fromCharCode(start + index));
  }

  return Array.from({ length: size }, (_, index) => `${raw}${index + 1}`);
};

const normalise = (value: string): string => value.replace(/\s+/g, ' ').trim().toLowerCase();

export const questionsOfPaper = (paper: ExamPaper): BankQuestion[] =>
  paper.questions.map((question) => ({
    ...question,
    paperId: paper.id,
    paperTitle: paper.title,
  }));

/** The whole library flattened, with content-duplicates (same stem + options) removed. */
export const collectPool = (papers: ExamPaper[]): BankQuestion[] => {
  const seen = new Set<string>();
  const pool: BankQuestion[] = [];
  for (const paper of papers) {
    for (const question of questionsOfPaper(paper)) {
      const key = `${normalise(question.prompt)}::${question.choices.map(normalise).join('|')}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push(question);
    }
  }
  return pool;
};

export interface MatrixShortage {
  row: MatrixRow;
  wanted: number;
  found: number;
}

export interface MatrixResult {
  questions: BankQuestion[];
  shortages: MatrixShortage[];
}

/**
 * Picks questions to satisfy the specification, row by row. A row narrows the pool by
 * chapter and difficulty; the questions inside a row are drawn at random (seeded), and
 * a question can never be used twice. When a row cannot be filled, the shortfall is
 * reported instead of silently borrowing from another row — a matrix is a promise
 * about the paper's balance, so quietly breaking it is the one thing it must not do.
 */
export const selectByMatrix = (
  papers: ExamPaper[],
  rows: MatrixRow[],
  seed: number,
): MatrixResult => {
  const pool = collectPool(papers);
  const rng = mulberry32(hashString(`matrix:${seed}`));
  const used = new Set<string>();
  const picked: BankQuestion[] = [];
  const shortages: MatrixShortage[] = [];

  for (const row of rows) {
    const count = Math.max(0, Math.floor(row.count) || 0);
    if (count === 0) continue;

    const candidates = shuffleWith(
      pool.filter((question) => {
        if (used.has(`${question.paperId}:${question.id}`)) return false;
        if (row.chapter && question.chapter !== row.chapter) return false;
        if (row.level !== 'any' && question.level !== row.level) return false;
        return true;
      }),
      rng,
    );

    const take = candidates.slice(0, count);
    for (const question of take) {
      used.add(`${question.paperId}:${question.id}`);
      picked.push(question);
    }
    if (take.length < count) {
      shortages.push({ row, wanted: count, found: take.length });
    }
  }

  return { questions: picked, shortages };
};

export const matrixTotal = (rows: MatrixRow[]): number =>
  rows.reduce((sum, row) => sum + Math.max(0, Math.floor(row.count) || 0), 0);

/** Chapters present in the library, for the matrix's chapter picker. */
export const availableChapters = (papers: ExamPaper[]): string[] => {
  const set = new Set<string>();
  for (const paper of papers) {
    for (const question of paper.questions) {
      if (question.chapter) set.add(question.chapter);
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
};

export const LEVEL_ORDER: ExamLevel[] = ['nhan-biet', 'thong-hieu', 'van-dung', 'van-dung-cao'];
