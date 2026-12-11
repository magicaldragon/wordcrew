/**
 * Small helpers shared by the Exam Mixer panels: turning a parse report into an
 * editable draft, and turning an API failure into a sentence in the reader's language.
 */

import { AppError } from '../../services/apiError';
import type { Dictionary } from '../../i18n/types';
import { makeExamId, type ExamPaper, type ExamQuestion } from '../../services/examBank';
import type { ParseReport } from '../../services/examParse';

export interface ExamDraft {
  paper: ExamPaper;
  sourceFile: File | null;
  warnings: string[];
}

const titleFromFile = (fileName: string): string =>
  fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

export const emptyQuestion = (): ExamQuestion => ({
  id: makeExamId(),
  prompt: '',
  choices: ['', '', '', ''],
  answer: -1,
  chapter: '',
  topic: '',
  level: 'thong-hieu',
});

export const draftFromParse = (
  report: ParseReport,
  fileName: string,
  type: 'docx' | 'text',
  sourceFile: File | null = null,
): ExamDraft => {
  const questions: ExamQuestion[] = report.questions.map((parsed) => ({
    id: makeExamId(),
    prompt: parsed.prompt,
    // Keep fewer than four options if the paper really had fewer; the editor can add
    // more. An empty option is worse than a short list.
    choices: parsed.choices.length > 0 ? parsed.choices : ['', '', '', ''],
    answer: parsed.answer,
    chapter: '',
    topic: '',
    level: 'thong-hieu',
  }));

  return {
    paper: {
      id: makeExamId(),
      title: titleFromFile(fileName) || '',
      subject: '',
      grade: '',
      questions: questions.length > 0 ? questions : [emptyQuestion()],
      origin: { type, fileName },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    sourceFile: type === 'docx' ? sourceFile : null,
    warnings: report.warnings,
  };
};

export const examErrorMessage = (error: unknown, t: Dictionary['examMixer']): string => {
  if (error instanceof AppError) {
    if (error.code === 'signInRequired' || error.code === 'sessionExpired') return t.errors.signInRequired;
    if (error.code === 'invalidDocx') return t.errors.invalidDocx;
  }
  return t.errors.generic;
};

export const LETTERS = 'ABCDEFGH';
