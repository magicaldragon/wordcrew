/**
 * Exam Mixer API (Tool 2).
 *
 * Two things live behind this route:
 *   - the test library: every source paper a teacher imported, with its questions;
 *   - the history: every mix run, so a teacher can re-export the exact file again.
 *
 * D1 holds only the index (who owns what, titles, counts); the payload — questions or
 * generated variants — sits in R2 as one JSON object per paper / job. That keeps a
 * 500-question bank out of D1's row-size comfort zone and costs nothing to list.
 *
 * Every route is scoped to the Firebase uid on the verified ID token. The R2 key
 * embeds that uid, so a guessed id can never read someone else's paper.
 */

import { extractBearerToken, verifyFirebaseIdToken, type FirebaseUser } from './firebase';

interface ExamEnv {
  DB: D1Database;
  EXAMS: R2Bucket;
  FIREBASE_PROJECT_ID?: string;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const fail = (code: string, message: string, status: number): Response =>
  json({ error: message, code }, status);

const requireUser = async (request: Request, env: ExamEnv): Promise<FirebaseUser | Response> => {
  const token = extractBearerToken(request);
  if (!token) return fail('signInRequired', 'Please sign in.', 401);
  const projectId = String(env.FIREBASE_PROJECT_ID || '').trim();
  if (!projectId) return fail('signInRequired', 'Sign-in is not configured.', 401);
  const user = await verifyFirebaseIdToken(token, projectId);
  if (!user) return fail('sessionExpired', 'Your session has expired. Please sign in again.', 401);
  return user;
};

/** Ids come from the client (`makeId`) but are re-validated before they reach a key. */
const ID_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;
const MAX_QUESTIONS = 800;
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;

const paperKey = (uid: string, id: string): string => `exams/${uid}/papers/${id}.json`;
const jobKey = (uid: string, id: string): string => `exams/${uid}/jobs/${id}.json`;
const sourceKey = (uid: string, id: string, name: string): string => `exams/${uid}/sources/${id}/${name}`;

const asString = (value: unknown, max = 300): string =>
  typeof value === 'string' ? value.slice(0, max) : '';

const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** The one paper the request is about, or `null` when it is not this teacher's row. */
const loadOwnedPaper = async (
  env: ExamEnv,
  uid: string,
  id: string,
): Promise<{ title: string; r2_key: string; source_name: string | null; source_key: string | null } | null> => {
  const row = await env.DB.prepare(
    `SELECT title, r2_key, source_name, source_key FROM exam_papers WHERE id = ? AND uid = ?`,
  )
    .bind(id, uid)
    .first<{ title: string; r2_key: string; source_name: string | null; source_key: string | null }>();
  return row ?? null;
};

const loadOwnedJob = async (
  env: ExamEnv,
  uid: string,
  id: string,
): Promise<{ title: string; kind: string; codes: string; question_count: number; r2_key: string; created_at: number } | null> => {
  const row = await env.DB.prepare(
    `SELECT title, kind, codes, question_count, r2_key, created_at FROM exam_jobs WHERE id = ? AND uid = ?`,
  )
    .bind(id, uid)
    .first<{
      title: string;
      kind: string;
      codes: string;
      question_count: number;
      r2_key: string;
      created_at: number;
    }>();
  return row ?? null;
};

const listPapers = async (request: Request, env: ExamEnv, user: FirebaseUser): Promise<Response> => {
  const { results } = await env.DB.prepare(
    `SELECT id, title, subject, grade, question_count, source_name, created_at, updated_at
       FROM exam_papers
      WHERE uid = ?
      ORDER BY updated_at DESC
      LIMIT 300`,
  )
    .bind(user.uid)
    .all<{
      id: string;
      title: string;
      subject: string | null;
      grade: string | null;
      question_count: number;
      source_name: string | null;
      created_at: number;
      updated_at: number;
    }>();
  const papers = (results ?? []).map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject ?? '',
    grade: row.grade ?? '',
    questionCount: row.question_count,
    sourceName: row.source_name ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
  return json({ papers });
};

const createPaper = async (request: Request, env: ExamEnv, user: FirebaseUser): Promise<Response> => {
  const body = await readBody(request);
  const paper = (body.paper ?? {}) as Record<string, unknown>;
  const id = asString(paper.id, 64);
  if (!ID_PATTERN.test(id)) return fail('invalidPaper', 'Invalid paper id.', 400);
  const title = asString(paper.title, 300).trim();
  if (!title) return fail('invalidPaper', 'A title is required.', 400);
  const questions = Array.isArray(paper.questions) ? paper.questions : [];
  if (questions.length > MAX_QUESTIONS) return fail('tooManyQuestions', 'Too many questions.', 400);

  const now = Date.now();
  const stored = {
    id,
    title,
    subject: asString(paper.subject, 120),
    grade: asString(paper.grade, 60),
    questions,
    origin: paper.origin ?? null,
    createdAt: typeof paper.createdAt === 'number' ? paper.createdAt : now,
    updatedAt: now,
  };
  const r2Key = paperKey(user.uid, id);
  await env.EXAMS.put(r2Key, JSON.stringify(stored), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
  await env.DB.prepare(
    `INSERT INTO exam_papers
       (id, uid, title, subject, grade, question_count, r2_key, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title, subject = excluded.subject, grade = excluded.grade,
       question_count = excluded.question_count, r2_key = excluded.r2_key,
       updated_at = excluded.updated_at
     WHERE exam_papers.uid = excluded.uid`,
  )
    .bind(
      id,
      user.uid,
      title,
      stored.subject,
      stored.grade,
      questions.length,
      r2Key,
      stored.createdAt,
      now,
    )
    .run();

  return json({ paper: stored });
};

const getPaper = async (request: Request, env: ExamEnv, user: FirebaseUser, id: string): Promise<Response> => {
  const row = await loadOwnedPaper(env, user.uid, id);
  if (!row) return fail('notFound', 'Paper not found.', 404);
  const object = await env.EXAMS.get(row.r2_key);
  if (!object) return fail('notFound', 'Paper not found.', 404);
  return new Response(object.body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

const updatePaper = async (request: Request, env: ExamEnv, user: FirebaseUser, id: string): Promise<Response> => {
  const existing = await loadOwnedPaper(env, user.uid, id);
  if (!existing) return fail('notFound', 'Paper not found.', 404);
  const body = await readBody(request);
  const paper = (body.paper ?? {}) as Record<string, unknown>;
  const questions = Array.isArray(paper.questions) ? paper.questions : [];
  if (questions.length > MAX_QUESTIONS) return fail('tooManyQuestions', 'Too many questions.', 400);

  const now = Date.now();
  const stored = {
    id,
    title: asString(paper.title, 300).trim() || existing.title,
    subject: asString(paper.subject, 120),
    grade: asString(paper.grade, 60),
    questions,
    origin: paper.origin ?? null,
    createdAt: typeof paper.createdAt === 'number' ? paper.createdAt : now,
    updatedAt: now,
  };
  await env.EXAMS.put(existing.r2_key, JSON.stringify(stored), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
  await env.DB.prepare(
    `UPDATE exam_papers
        SET title = ?, subject = ?, grade = ?, question_count = ?, updated_at = ?
      WHERE id = ? AND uid = ?`,
  )
    .bind(stored.title, stored.subject, stored.grade, questions.length, now, id, user.uid)
    .run();
  return json({ paper: stored });
};

const deletePaper = async (request: Request, env: ExamEnv, user: FirebaseUser, id: string): Promise<Response> => {
  const existing = await loadOwnedPaper(env, user.uid, id);
  if (!existing) return fail('notFound', 'Paper not found.', 404);
  await env.EXAMS.delete(existing.r2_key);
  if (existing.source_key) await env.EXAMS.delete(existing.source_key);
  await env.DB.prepare(`DELETE FROM exam_papers WHERE id = ? AND uid = ?`).bind(id, user.uid).run();
  return json({ ok: true });
};

/** Stores the original .docx beside the parsed paper, so a teacher can re-download it. */
const uploadSource = async (
  request: Request,
  env: ExamEnv,
  user: FirebaseUser,
  id: string,
  url: URL,
): Promise<Response> => {
  const existing = await loadOwnedPaper(env, user.uid, id);
  if (!existing) return fail('notFound', 'Paper not found.', 404);

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0) return fail('emptyFile', 'The file is empty.', 400);
  if (bytes.byteLength > MAX_SOURCE_BYTES) return fail('fileTooLarge', 'The file is too large.', 413);

  const rawName = asString(url.searchParams.get('name') ?? '', 120) || 'paper.docx';
  const safeName = rawName.replace(/[^A-Za-z0-9._-]/g, '_');
  const key = sourceKey(user.uid, id, safeName);
  const contentType =
    request.headers.get('Content-Type') || 'application/octet-stream';

  await env.EXAMS.put(key, bytes, { httpMetadata: { contentType } });
  // Replace the previous source, if it had a different name.
  if (existing.source_key && existing.source_key !== key) await env.EXAMS.delete(existing.source_key);

  await env.DB.prepare(`UPDATE exam_papers SET source_name = ?, source_key = ? WHERE id = ? AND uid = ?`)
    .bind(safeName, key, id, user.uid)
    .run();
  return json({ sourceName: safeName, size: bytes.byteLength });
};

const downloadSource = async (
  request: Request,
  env: ExamEnv,
  user: FirebaseUser,
  id: string,
): Promise<Response> => {
  const existing = await loadOwnedPaper(env, user.uid, id);
  if (!existing || !existing.source_key) return fail('notFound', 'No source file.', 404);
  const object = await env.EXAMS.get(existing.source_key);
  if (!object) return fail('notFound', 'No source file.', 404);
  const name = existing.source_name || 'paper.docx';
  return new Response(object.body, {
    headers: {
      'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
};

const listJobs = async (request: Request, env: ExamEnv, user: FirebaseUser): Promise<Response> => {
  const { results } = await env.DB.prepare(
    `SELECT id, title, kind, codes, question_count, created_at
       FROM exam_jobs
      WHERE uid = ?
      ORDER BY created_at DESC
      LIMIT 100`,
  )
    .bind(user.uid)
    .all<{
      id: string;
      title: string;
      kind: string;
      codes: string;
      question_count: number;
      created_at: number;
    }>();
  const jobs = (results ?? []).map((row) => {
    let codes: string[] = [];
    try {
      const parsed = JSON.parse(row.codes);
      if (Array.isArray(parsed)) codes = parsed.map(String);
    } catch {
      codes = [];
    }
    return {
      id: row.id,
      title: row.title,
      kind: row.kind,
      codes,
      questionCount: row.question_count,
      createdAt: row.created_at,
    };
  });
  return json({ jobs });
};

const createJob = async (request: Request, env: ExamEnv, user: FirebaseUser): Promise<Response> => {
  const body = await readBody(request);
  const job = (body.job ?? {}) as Record<string, unknown>;
  const id = asString(job.id, 64);
  if (!ID_PATTERN.test(id)) return fail('invalidJob', 'Invalid job id.', 400);
  const title = asString(job.title, 300).trim() || 'Exam';
  const kind = job.kind === 'merge' ? 'merge' : 'variant';
  const codes = Array.isArray(job.codes) ? job.codes.map((code) => asString(code, 40)).filter(Boolean) : [];
  const createdAt = typeof job.createdAt === 'number' ? job.createdAt : Date.now();
  const payload = (job.payload ?? {}) as Record<string, unknown>;
  const questionCount =
    typeof job.questionCount === 'number' ? job.questionCount : Number(payload.questionCount ?? 0) || 0;

  const r2Key = jobKey(user.uid, id);
  await env.EXAMS.put(
    r2Key,
    JSON.stringify({ id, title, kind, codes, createdAt, payload }),
    { httpMetadata: { contentType: 'application/json; charset=utf-8' } },
  );
  await env.DB.prepare(
    `INSERT INTO exam_jobs (id, uid, title, kind, codes, question_count, r2_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title, kind = excluded.kind, codes = excluded.codes,
       question_count = excluded.question_count, r2_key = excluded.r2_key
     WHERE exam_jobs.uid = excluded.uid`,
  )
    .bind(id, user.uid, title, kind, JSON.stringify(codes), questionCount, r2Key, createdAt)
    .run();

  return json({ job: { id, title, kind, codes, questionCount, createdAt } });
};

const getJob = async (request: Request, env: ExamEnv, user: FirebaseUser, id: string): Promise<Response> => {
  const row = await loadOwnedJob(env, user.uid, id);
  if (!row) return fail('notFound', 'Job not found.', 404);
  const object = await env.EXAMS.get(row.r2_key);
  if (!object) return fail('notFound', 'Job not found.', 404);
  return new Response(object.body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
};

const deleteJob = async (request: Request, env: ExamEnv, user: FirebaseUser, id: string): Promise<Response> => {
  const row = await loadOwnedJob(env, user.uid, id);
  if (!row) return fail('notFound', 'Job not found.', 404);
  await env.EXAMS.delete(row.r2_key);
  await env.DB.prepare(`DELETE FROM exam_jobs WHERE id = ? AND uid = ?`).bind(id, user.uid).run();
  return json({ ok: true });
};

/**
 * Routes every `/api/exams/*` request. Returns `null` for an unknown path so the caller
 * can fall through to its generic 404.
 */
export const handleExamApi = async (
  request: Request,
  env: ExamEnv,
  url: URL,
): Promise<Response | null> => {
  if (!url.pathname.startsWith('/api/exams/')) return null;

  const user = await requireUser(request, env);
  if (user instanceof Response) return user;

  const method = request.method.toUpperCase();
  const rest = url.pathname.slice('/api/exams/'.length);
  const parts = rest.split('/').filter(Boolean);

  if (parts[0] === 'papers') {
    if (parts.length === 1 && method === 'GET') return listPapers(request, env, user);
    if (parts.length === 1 && method === 'POST') return createPaper(request, env, user);
    if (parts.length === 2) {
      const id = parts[1];
      if (!ID_PATTERN.test(id)) return fail('notFound', 'Paper not found.', 404);
      if (method === 'GET') return getPaper(request, env, user, id);
      if (method === 'PUT') return updatePaper(request, env, user, id);
      if (method === 'DELETE') return deletePaper(request, env, user, id);
    }
    if (parts.length === 3 && parts[2] === 'source') {
      const id = parts[1];
      if (!ID_PATTERN.test(id)) return fail('notFound', 'Paper not found.', 404);
      if (method === 'PUT') return uploadSource(request, env, user, id, url);
      if (method === 'GET') return downloadSource(request, env, user, id);
    }
    return fail('notFound', 'Not found.', 404);
  }

  if (parts[0] === 'jobs') {
    if (parts.length === 1 && method === 'GET') return listJobs(request, env, user);
    if (parts.length === 1 && method === 'POST') return createJob(request, env, user);
    if (parts.length === 2) {
      const id = parts[1];
      if (!ID_PATTERN.test(id)) return fail('notFound', 'Job not found.', 404);
      if (method === 'GET') return getJob(request, env, user, id);
      if (method === 'DELETE') return deleteJob(request, env, user, id);
    }
    return fail('notFound', 'Not found.', 404);
  }

  return fail('notFound', 'Not found.', 404);
};
