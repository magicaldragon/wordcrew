/**
 * Turns a teacher's file into questions — the "scan" step of the Exam Mixer.
 *
 * This is deliberately a *rule-based* parser, not an AI one:
 *   - .docx is unzipped in the browser by mammoth and reduced to text blocks;
 *   - the text is read with a small state machine that understands the shapes a
 *     Vietnamese multiple-choice paper actually uses ("Câu 1:", "A." "B.", "Đáp án: B",
 *     plus an answer-key block at the end).
 *
 * No network call, no per-page cost, and nothing leaves the device until the teacher
 * reviews the parsed table and saves it. A parse is never final on its own: the editor
 * shows every question for correction before it enters the library, which is what makes
 * a rule-based scan good enough in practice.
 */

import mammoth from 'mammoth';
import { AppError } from './apiError';

export interface ParsedQuestion {
  prompt: string;
  choices: string[];
  /** Index into `choices`, or `-1` when the paper gave no answer. */
  answer: number;
  /** 1-based number the paper printed, used to match the answer key. */
  number: number;
}

export interface ParseReport {
  questions: ParsedQuestion[];
  warnings: string[];
}

const QUESTION_RE = /^(?:câu|question|quest|q)\s*(\d{1,3})\s*[.:)\-–]\s*(.*)$/i;
const NUMBER_RE = /^(\d{1,3})\s*[.)]\s+(.*)$/;
const CHOICE_RE = /^([A-F])\s*[.)\]:\-/]\s*(.*)$/i;
const ANSWER_HEADING_RE = /^(?:đáp\s*án|dap\s*an|đ\/a|answer(?:\s*key)?|ans|key)\s*[:\-–]?\s*(.*)$/i;
const ANSWER_PAIR_RE = /(?:câu\s*)?(\d{1,3})\s*[.:)\-–]?\s*([A-F])\b/gi;

const letterToIndex = (letter: string): number => letter.toUpperCase().charCodeAt(0) - 65;

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

/**
 * Splits a paragraph that holds several choices on one line ("A. one B. two C. three")
 * into separate lines. Only splits when at least three markers are present, so a
 * sentence that merely mentions "A." mid-way is left alone.
 */
const expandInlineChoices = (line: string): string[] => {
  const markers = [...line.matchAll(/(?:^|\s)([A-F])[.)]\s/g)];
  if (markers.length < 3) return [line];
  const firstStart = (markers[0].index ?? 0) + (line[(markers[0].index ?? 0)] === ' ' ? 1 : 0);
  const stem = line.slice(0, firstStart).trim();

  const parts: string[] = [];
  markers.forEach((marker, index) => {
    const matchIndex = marker.index ?? 0;
    const start = matchIndex + (line[matchIndex] === ' ' ? 1 : 0);
    const nextIndex = index + 1 < markers.length ? markers[index + 1].index ?? line.length : line.length;
    parts.push(line.slice(start, nextIndex).trim());
  });
  return [stem, ...parts].filter(Boolean);
};

/** Every line of the document, with `<br>` treated as a paragraph break. */
const htmlToLines = (html: string): string[] => {
  const withBreaks = html.replace(/<br\s*\/?>/gi, '\n');
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
  const lines: string[] = [];

  const push = (text: string | null) => {
    for (const part of String(text ?? '').split('\n')) {
      const value = clean(part);
      if (value) lines.push(value);
    }
  };

  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'p' || tag === 'li' || /^h[1-6]$/.test(tag)) {
        push(child.textContent);
      } else if (tag === 'tr') {
        push(
          Array.from(child.querySelectorAll('td, th'))
            .map((cell) => cell.textContent ?? '')
            .join(' '),
        );
      } else {
        walk(child);
      }
    }
  };

  walk(doc.body);
  return lines;
};

/**
 * Reads one paper's text into questions. Public because pasted text uses the same
 * grammar as a .docx — there is no reason to keep two parsers in step.
 */
export const parsePaperText = (raw: string): ParseReport => {
  const warnings: string[] = [];
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .flatMap((line) => expandInlineChoices(clean(line)))
    .filter(Boolean);

  interface Draft {
    number: number;
    prompt: string[];
    choices: string[];
    answer: number;
  }

  const drafts: Draft[] = [];
  const answerKey = new Map<number, number>();
  let current: Draft | null = null;
  let inAnswerKey = false;

  const flush = () => {
    if (current) drafts.push(current);
    current = null;
  };

  const collectPairs = (text: string) => {
    for (const match of text.matchAll(ANSWER_PAIR_RE)) {
      answerKey.set(Number(match[1]), letterToIndex(match[2]));
    }
  };

  for (const line of lines) {
    const answerHeading = line.match(ANSWER_HEADING_RE);
    if (answerHeading) {
      const rest = (answerHeading[1] || '').trim();
      // "Đáp án: B" belongs to the question above; "ĐÁP ÁN" or "Đáp án: 1.B 2.C" starts
      // the key block at the end of the paper.
      const singleLetter = rest.match(/^([A-F])\b/i);
      if (singleLetter && !/\d/.test(rest) && current && current.choices.length > 0) {
        current.answer = letterToIndex(singleLetter[1]);
        continue;
      }
      inAnswerKey = true;
      flush();
      if (rest) collectPairs(rest);
      continue;
    }

    if (inAnswerKey) {
      collectPairs(line);
      continue;
    }

    const question = line.match(QUESTION_RE) ?? line.match(NUMBER_RE);
    if (question && !/^[A-F]\b/i.test(line)) {
      flush();
      current = { number: Number(question[1]), prompt: [question[2] ?? ''], choices: [], answer: -1 };
      continue;
    }

    const choice = line.match(CHOICE_RE);
    if (choice && current) {
      current.choices.push(choice[2]);
      continue;
    }

    if (current) {
      if (current.choices.length > 0) {
        const last = current.choices.length - 1;
        current.choices[last] = clean(`${current.choices[last]} ${line}`);
      } else {
        current.prompt.push(line);
      }
    }
  }
  flush();

  const questions: ParsedQuestion[] = [];
  let missingAnswer = 0;
  let missingChoices = 0;

  for (const draft of drafts) {
    const prompt = clean(draft.prompt.join(' '));
    if (!prompt && draft.choices.length === 0) continue;
    const keyAnswer = answerKey.get(draft.number);
    const answer = draft.answer >= 0 ? draft.answer : keyAnswer ?? -1;
    if (draft.choices.length < 2) missingChoices += 1;
    if (answer < 0 || answer >= draft.choices.length) missingAnswer += 1;
    questions.push({
      number: draft.number,
      prompt,
      choices: draft.choices,
      answer: answer >= 0 && answer < draft.choices.length ? answer : -1,
    });
  }

  if (questions.length === 0) {
    warnings.push('noQuestions');
  }
  if (missingChoices > 0) warnings.push(`missingChoices:${missingChoices}`);
  if (missingAnswer > 0) warnings.push(`missingAnswer:${missingAnswer}`);

  return { questions, warnings };
};

/** Unzips a .docx and parses it. Throws `invalidDocx` when the file is not readable. */
export const parseDocxFile = async (file: File): Promise<ParseReport> => {
  let html = '';
  try {
    const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    html = result.value;
  } catch {
    throw new AppError('invalidDocx', 'Could not read that .docx file.');
  }
  const report = parsePaperText(htmlToLines(html).join('\n'));
  return report;
};
