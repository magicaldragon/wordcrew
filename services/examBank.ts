/**
 * Exam Mixer data model and API client (Tool 2).
 *
 * A **paper** is one source exam a teacher imported from a .docx (or pasted). Its
 * questions carry the labels the matrix needs — chapter, topic, difficulty — because
 * the mixer can only balance a paper against a specification it can actually see.
 *
 * A **job** is one mix run. Its variants are stored fully rendered (questions already
 * shuffled, answers already remapped), so re-exporting a code months later reproduces
 * exactly the file the class sat, without re-running any randomiser.
 *
 * Storage: papers and jobs are JSON objects in R2; D1 keeps the index rows. See
 * worker/exams.ts.
 */

import { AppError } from './apiError';
import { auth, firebaseConfigured } from './firebase';

/** Bloom-style difficulty ladder used by the matrix. */
export type ExamLevel = 'nhan-biet' | 'thong-hieu' | 'van-dung' | 'van-dung-cao';

export const EXAM_LEVELS: ExamLevel[] = ['nhan-biet', 'thong-hieu', 'van-dung', 'van-dung-cao'];

export interface ExamQuestion {
  id: string;
  prompt: string;
  /** Original order. `answer` is an index into this array. */
  choices: string[];
  answer: number;
  chapter: string;
  topic: string;
  level: ExamLevel;
  explanation?: string;
}

export interface ExamPaper {
  id: string;
  title: string;
  subject: string;
  grade: string;
  questions: ExamQuestion[];
  origin?: { type: 'docx' | 'text'; fileName: string } | null;
  createdAt: number;
  updatedAt: number;
}

export type PaperSummary = Omit<ExamPaper, 'questions' | 'origin'> & {
  questionCount: number;
  sourceName: string;
};

/** A question after shuffling: `answer` is already the index into `choices`. */
export interface RenderedQuestion {
  prompt: string;
  choices: string[];
  answer: number;
  chapter: string;
  topic: string;
  level: ExamLevel;
  explanation?: string;
  sourcePaperId?: string;
  sourceQuestionId?: string;
}

export interface VariantDoc {
  code: string;
  questions: RenderedQuestion[];
  seed: number;
}

export interface MixSettings {
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
}

/** The letterhead a generated .docx carries. Stored with the job so re-export matches. */
export interface ExamDocMeta {
  title: string;
  subject: string;
  grade: string;
  school: string;
  teacher: string;
  durationMinutes: number;
  instructions: string;
}

export interface ExamJobPayload {
  settings: MixSettings;
  variants: VariantDoc[];
  meta: ExamDocMeta;
  /** Present on merge jobs: the matrix that produced the question list. */
  matrix?: MatrixRow[];
  createdAt: number;
}

export interface ExamJobSummary {
  id: string;
  title: string;
  kind: 'variant' | 'merge';
  codes: string[];
  questionCount: number;
  createdAt: number;
}

export interface ExamJob extends ExamJobSummary {
  payload: ExamJobPayload;
}

/** One row of the specification: "this many questions from this chapter, this level". */
export interface MatrixRow {
  id: string;
  /** Empty means any chapter. */
  chapter: string;
  level: ExamLevel | 'any';
  count: number;
}

export const examLibraryAvailable = (): boolean => firebaseConfigured && Boolean(auth?.currentUser);

export const makeExamId = (): string => {
  const random = Math.random().toString(36).slice(2, 8);
  return `${Date.now().toString(36)}${random}`.replace(/[^A-Za-z0-9]/g, '').slice(0, 24);
};

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const user = auth?.currentUser;
  if (!user) throw new AppError('signInRequired', 'Please sign in to use the exam library.');
  const token = await user.getIdToken();

  const response = await fetch(`/api/exams${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
    throw new AppError(
      typeof record.code === 'string' ? record.code : 'generic',
      typeof record.error === 'string' ? record.error : 'Request failed.',
    );
  }
  return payload as T;
};

export const listPapers = async (): Promise<PaperSummary[]> => {
  const data = await request<{ papers?: PaperSummary[] }>('/papers');
  return Array.isArray(data.papers) ? data.papers : [];
};

export const fetchPaper = async (id: string): Promise<ExamPaper> => {
  const data = await request<{ paper: ExamPaper }>(`/papers/${encodeURIComponent(id)}`);
  return data.paper;
};

/** Create or update — the worker upserts on the paper id. */
export const savePaper = async (paper: ExamPaper): Promise<ExamPaper> => {
  const data = await request<{ paper: ExamPaper }>('/papers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paper }),
  });
  return data.paper;
};

export const deletePaper = async (id: string): Promise<void> => {
  await request(`/papers/${encodeURIComponent(id)}`, { method: 'DELETE' });
};

/**
 * Uploads the original .docx beside the parsed paper. Uses a raw body (not multipart)
 * so the browser can send the File directly and the worker stores it untouched.
 */
export const uploadPaperSource = async (
  id: string,
  file: File,
): Promise<{ sourceName: string; size: number }> => {
  const data = await request<{ sourceName: string; size: number }>(
    `/papers/${encodeURIComponent(id)}/source?name=${encodeURIComponent(file.name)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    },
  );
  return data;
};

/** Returns a download URL for the original file, or `null` when the paper has none. */
export const fetchPaperSourceUrl = async (id: string): Promise<string | null> => {
  const user = auth?.currentUser;
  if (!user) throw new AppError('signInRequired', 'Please sign in.');
  const token = await user.getIdToken();
  const response = await fetch(`/api/exams/papers/${encodeURIComponent(id)}/source`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  return URL.createObjectURL(await response.blob());
};

export const listJobs = async (): Promise<ExamJobSummary[]> => {
  const data = await request<{ jobs?: ExamJobSummary[] }>('/jobs');
  return Array.isArray(data.jobs) ? data.jobs : [];
};

export const fetchJob = async (id: string): Promise<ExamJob> => {
  const data = await request<ExamJob>(`/jobs/${encodeURIComponent(id)}`);
  return data;
};

export const saveJob = async (job: ExamJob): Promise<ExamJobSummary> => {
  const data = await request<{ job: ExamJobSummary }>('/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      job: {
        id: job.id,
        title: job.title,
        kind: job.kind,
        codes: job.codes,
        questionCount: job.questionCount,
        createdAt: job.createdAt,
        payload: job.payload,
      },
    }),
  });
  return data.job;
};

export const deleteJob = async (id: string): Promise<void> => {
  await request(`/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' });
};
