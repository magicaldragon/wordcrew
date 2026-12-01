import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';
import { confirmDialog, toast } from './Feedback';
import { useAuth } from '../contexts/AuthContext';
import { useT } from '../i18n/useT';
import { downloadLessonHtml } from '../services/teachingExport';
import {
  cachedTeachingProgress,
  drillQuestionKey,
  lessonTotals,
  loadTeachingProgress,
  mergeTeachingProgress,
  saveTeachingProgress,
  summarizeLesson,
  withDrillAnswer,
  withLessonTotals,
  withSlideSeen,
  type LessonSummary,
  type TeachingProgress,
} from '../services/teachingProgress';
import { extractPdfPages, fileToDataUrl, readPdfPageCount } from '../services/lessonBuilder';
import { TEACHING_BOOKS, loadBookLesson } from '../content/teachingBooks';
import {
  DRILL_LEVELS,
  buildDrillSets,
  deleteStoredLesson,
  drillKind,
  isDrillAnswered,
  isDrillResponseCorrect,
  lessonAudioCount,
  lessonSlideCount,
  listStoredLessons,
  makeId,
  placedAudioIds,
  saveStoredLesson,
  shuffle,
  slideBullets,
  withSlideBullets,
  type BookLessonRef,
  type DrillLevel,
  type DrillQuestion,
  type DrillResponse,
  type LessonAudio,
  type LessonBlock,
  type LessonSlide,
  type TeachingLesson,
} from '../services/teachingMaterials';

const INPUT_CLASS =
  'w-full rounded-[var(--r-md)] border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--wn-12)] outline-none transition placeholder:text-[var(--wn-8)] focus:border-[var(--wa-5)] focus:ring-2 focus:ring-[var(--wa-4)]';

const SELECT_CLASS = `${INPUT_CLASS} cursor-pointer`;

const FIELD_LABEL = 'text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--wn-9)]';

interface TeachingMaterialsPanelProps {
  /** Only the portal admin can build or delete lessons. */
  canCreate: boolean;
}

type SourceTone = 'emerald' | 'indigo' | 'amber' | 'neutral';

/** One lesson inside a document, before its deck is loaded. */
interface LessonEntry {
  key: string;
  /** Stable id used as the progress key — equals `TeachingLesson.id`. */
  lessonId: string;
  title: string;
  subtitle?: string;
  /** Line above the title: the unit, or where a built deck came from. */
  context: string;
  level: string;
  pages: string;
  tone: SourceTone;
  status: 'ready' | 'planned';
  bookSlug?: string;
  ref?: BookLessonRef;
  /** Already-loaded deck, for lessons stored on this device. */
  lesson?: TeachingLesson;
}

/** One tile of the shelf: a coursebook, or the lessons built on this device. */
interface DocEntry {
  key: string;
  title: string;
  subtitle?: string;
  level: string;
  tone: SourceTone;
  ready: number;
  planned: number;
  lessons: LessonEntry[];
  /** Lower-cased text the search box matches against. */
  haystack: string;
}

export const TeachingMaterialsPanel: React.FC<TeachingMaterialsPanelProps> = ({ canCreate }) => {
  const copy = useT('dashboard').teaching;
  const { user } = useAuth();
  const owner = user?.uid ?? 'guest';
  const [stored, setStored] = useState<TeachingLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  /** The document whose lesson grid is open; null shows the shelf. */
  const [openDoc, setOpenDoc] = useState<string | null>(null);
  const [presenting, setPresenting] = useState<TeachingLesson | null>(null);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);

  // ── Progress ─────────────────────────────────────────────────────────────
  // The record is read once, painted from the cache, then written back on a debounce.
  // Every edit is synchronous in memory; the account copy catches up in the background.
  const [progress, setProgress] = useState<TeachingProgress>(() => cachedTeachingProgress(owner));
  const progressRef = useRef(progress);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const pendingRef = useRef<{ owner: string; progress: TeachingProgress } | null>(null);
  const saveTimer = useRef<number | null>(null);

  const flush = useCallback(() => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) void saveTeachingProgress(pending.owner, pending.progress);
  }, []);

  const queueSave = useCallback(() => {
    pendingRef.current = { owner: ownerRef.current, progress: progressRef.current };
    if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) void saveTeachingProgress(pending.owner, pending.progress);
    }, 2000);
  }, []);

  const commit = useCallback(
    (next: TeachingProgress) => {
      if (next === progressRef.current) return;
      progressRef.current = next;
      setProgress(next);
      queueSave();
    },
    [queueSave],
  );

  useEffect(() => () => flush(), [flush]);

  useEffect(() => {
    let cancelled = false;
    const cached = cachedTeachingProgress(owner);
    progressRef.current = cached;
    setProgress(cached);
    void loadTeachingProgress(owner).then((loaded) => {
      if (cancelled) return;
      // Work done while the read was in flight must survive the account answer.
      const merged = mergeTeachingProgress(progressRef.current, loaded);
      progressRef.current = merged;
      setProgress(merged);
    });
    return () => {
      cancelled = true;
    };
  }, [owner]);

  useEffect(() => {
    let cancelled = false;
    void listStoredLessons().then((lessons) => {
      if (!cancelled) {
        setStored(lessons);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** The shelf: one tile per coursebook, plus one for the decks built here. */
  const docs = useMemo<DocEntry[]>(() => {
    const books = TEACHING_BOOKS.map((book) => {
      const lessons = book.skills.flatMap((skill) =>
        skill.units.flatMap((unit) =>
          unit.lessons.map<LessonEntry>((ref) => ({
            key: `${book.slug}:${ref.id}`,
            lessonId: ref.id,
            title: ref.title,
            subtitle: ref.subtitle,
            context: unit.title === ref.title ? skill.title : `${skill.title} · ${unit.title}`,
            level: book.level,
            pages: ref.pages,
            tone: book.tone ?? 'emerald',
            status: ref.status,
            bookSlug: book.slug,
            ref,
          })),
        ),
      );
      return {
        key: book.slug,
        title: book.title,
        subtitle: book.subtitle,
        level: book.level,
        tone: book.tone ?? ('emerald' as SourceTone),
        ready: lessons.filter((entry) => entry.status === 'ready').length,
        planned: lessons.filter((entry) => entry.status !== 'ready').length,
        lessons,
        haystack: [
          book.title,
          book.subtitle,
          book.level,
          ...lessons.map((entry) => `${entry.title} ${entry.subtitle ?? ''}`),
        ]
          .join(' ')
          .toLowerCase(),
      } satisfies DocEntry;
    });

    if (stored.length > 0) {
      const lessons = stored.map<LessonEntry>((lesson) => ({
        key: `stored:${lesson.id}`,
        lessonId: lesson.id,
        title: lesson.title,
        subtitle: lesson.subtitle,
        context: [lesson.level, lesson.pages ? copy.pageLabel(lesson.pages) : '']
          .filter(Boolean)
          .join(' · '),
        level: lesson.level,
        pages: lesson.pages,
        tone: 'neutral',
        status: 'ready',
        lesson,
      }));
      books.unshift({
        key: 'stored',
        title: copy.yourLessonsTitle,
        subtitle: copy.yourLessonsHint,
        level: copy.yourLessonsLevel,
        tone: 'neutral',
        ready: lessons.length,
        planned: 0,
        lessons,
        haystack: [copy.yourLessonsTitle, ...lessons.map((entry) => `${entry.title} ${entry.subtitle ?? ''}`)]
          .join(' ')
          .toLowerCase(),
      });
    }

    return books;
  }, [stored, copy]);

  const levels = useMemo(() => Array.from(new Set(docs.map((doc) => doc.level))), [docs]);

  const visibleDocs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return docs.filter((doc) => {
      if (levelFilter !== 'all' && doc.level !== levelFilter) return false;
      return !needle || doc.haystack.includes(needle);
    });
  }, [docs, query, levelFilter]);

  const narrowed = query.trim() !== '' || levelFilter !== 'all';
  const resetFilters = () => {
    setQuery('');
    setLevelFilter('all');
  };

  const activeDoc = openDoc ? docs.find((doc) => doc.key === openDoc) ?? null : null;

  const openLesson = async (entry: LessonEntry) => {
    if (entry.status !== 'ready') return;
    let lesson = entry.lesson;
    if (!lesson) {
      if (!entry.bookSlug || !entry.ref) return;
      setOpeningKey(entry.key);
      try {
        lesson = (await loadBookLesson(entry.bookSlug, entry.ref.file)) ?? undefined;
      } catch {
        lesson = undefined;
      } finally {
        setOpeningKey(null);
      }
      if (!lesson) {
        toast(copy.loadFailed, 'error');
        return;
      }
    }
    // The deck is code-split, so this is the first moment its bank size is known.
    commit(withLessonTotals(progressRef.current, lesson.id, lessonTotals(lesson)));
    setPresenting(lesson);
  };

  const downloadEntry = async (entry: LessonEntry) => {
    if (entry.status !== 'ready') return;
    setDownloadingId(entry.key);
    try {
      const lesson =
        entry.lesson ??
        (entry.bookSlug && entry.ref ? await loadBookLesson(entry.bookSlug, entry.ref.file) : null);
      if (!lesson) throw new Error('missing lesson');
      await downloadLessonHtml(lesson);
    } catch {
      toast(copy.downloadFailed, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const deleteEntry = async (entry: LessonEntry) => {
    const lesson = entry.lesson;
    if (!lesson) return;
    const confirmed = await confirmDialog(copy.deleteAsk(lesson.title), {
      confirmLabel: copy.deleteLabel,
      destructive: true,
    });
    if (!confirmed) return;
    await deleteStoredLesson(lesson.id);
    setStored((current) => current.filter((item) => item.id !== lesson.id));
    if (presenting?.id === lesson.id) setPresenting(null);
    toast(copy.deleted, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--wn-10)]">{copy.libraryHint}</p>
        {canCreate && (
          <button type="button" onClick={() => setBuilding(true)} className="wc-btn wc-btn-primary">
            <Icon name="plus" size={16} />
            {copy.create}
          </button>
        )}
      </div>

      {activeDoc ? (
        <LessonShelf
          doc={activeDoc}
          progress={progress}
          openingKey={openingKey}
          downloadingId={downloadingId}
          canDelete={canCreate}
          onBack={() => setOpenDoc(null)}
          onOpen={(entry) => void openLesson(entry)}
          onDownload={(entry) => void downloadEntry(entry)}
          onDelete={(entry) => void deleteEntry(entry)}
        />
      ) : (
        <>
          <div className="wc-card space-y-3 p-3 sm:p-4">
            <div className="flex flex-col gap-2 md:flex-row md:items-center">
              <div className="relative md:flex-1">
                <label htmlFor="teachingSearch" className="sr-only">
                  {copy.searchLabel}
                </label>
                <Icon
                  name="search"
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--wn-8)]"
                />
                <input
                  id="teachingSearch"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.searchPlaceholder}
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>

              <div className="md:w-[15rem]">
                <label htmlFor="teachingLevelFilter" className="sr-only">
                  {copy.filterLevel}
                </label>
                <select
                  id="teachingLevelFilter"
                  value={levelFilter}
                  onChange={(event) => setLevelFilter(event.target.value)}
                  className={SELECT_CLASS}
                >
                  <option value="all">{copy.levelAll}</option>
                  {levels.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--wn-9)]">
              <p role="status" aria-live="polite">
                {copy.results(visibleDocs.length, docs.length)}
              </p>
              {narrowed && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-semibold text-[var(--wa-10)] transition hover:underline"
                >
                  {copy.clearFilters}
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div
              className="wc-card flex items-center justify-center gap-3 p-10"
              role="status"
              aria-live="polite"
            >
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--wn-4)] border-t-electric-blue" />
              <span className="text-sm text-[var(--wn-9)]">…</span>
            </div>
          ) : visibleDocs.length === 0 ? (
            <div className="wc-card flex flex-col items-center gap-3 p-10 text-center">
              <Icon name="list" size={22} className="text-[var(--wn-8)]" />
              <p className="text-sm font-semibold text-[var(--wn-11)]">{copy.noResults}</p>
              {narrowed && (
                <button type="button" onClick={resetFilters} className="wc-btn wc-btn-secondary wc-btn-sm">
                  {copy.clearFilters}
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visibleDocs.map((doc) => (
                <DocTile
                  key={doc.key}
                  doc={doc}
                  passed={
                    doc.lessons.filter(
                      (entry) =>
                        entry.status === 'ready' &&
                        summarizeLesson(progress.lessons[entry.lessonId]).passed,
                    ).length
                  }
                  onOpen={() => setOpenDoc(doc.key)}
                />
              ))}
            </div>
          )}

          <p className="text-xs text-[var(--wn-9)]">{copy.emptyHint}</p>
        </>
      )}

      {presenting && (
        <Presenter
          lesson={presenting}
          onClose={() => {
            setPresenting(null);
            flush();
          }}
          onSlideSeen={(slideId) =>
            commit(withSlideSeen(progressRef.current, presenting.id, slideId))
          }
          onDrillAnswer={(slideId, blockIndex, questionId, correct) =>
            commit(
              withDrillAnswer(
                progressRef.current,
                presenting.id,
                drillQuestionKey(slideId, blockIndex, questionId),
                correct,
              ),
            )
          }
        />
      )}
      {building && (
        <LessonBuilder
          onClose={() => setBuilding(false)}
          onSaved={(lesson) => setStored((current) => [lesson, ...current])}
        />
      )}
    </div>
  );
};

/** Accent of a tile, borrowed from the coursebook's tone. */
const TONE_STRIP: Record<SourceTone, string> = {
  emerald: 'bg-[linear-gradient(90deg,#0f7a3a,#22c55e)]',
  indigo: 'bg-[linear-gradient(90deg,#3730a3,#6366f1)]',
  amber: 'bg-[linear-gradient(90deg,#b45309,#f59e0b)]',
  neutral: 'bg-[linear-gradient(90deg,#475569,#94a3b8)]',
};

const TONE_BADGE: Record<SourceTone, string> = {
  emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  indigo: 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  amber: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  neutral: 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)]',
};

/** Shelf tile: one coursebook (or the lessons built here) and its overall progress. */
const DocTile: React.FC<{ doc: DocEntry; passed: number; onOpen: () => void }> = ({
  doc,
  passed,
  onOpen,
}) => {
  const copy = useT('dashboard').teaching;
  const percent = doc.ready === 0 ? 0 : Math.round((passed / doc.ready) * 100);
  const complete = doc.ready > 0 && passed >= doc.ready;

  return (
    <article
      className={`wc-card flex flex-col overflow-hidden transition-colors ${
        complete ? 'border-emerald-500/45 hover:border-emerald-500/60' : 'hover:border-[var(--wa-5)]'
      }`}
    >
      <span aria-hidden className={`h-1 shrink-0 ${TONE_STRIP[doc.tone]}`} />

      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <span
          title={doc.level}
          className={`min-w-0 truncate rounded-full border px-2.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider ${TONE_BADGE[doc.tone]}`}
        >
          {doc.level}
        </span>
        {doc.planned > 0 && (
          <span className="shrink-0 text-[0.6rem] font-semibold uppercase tracking-wider text-[var(--wn-9)]">
            {copy.plannedCount(doc.planned)}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onOpen}
        aria-label={`${copy.openBook}: ${doc.title}`}
        className="group min-w-0 flex-1 px-4 pt-2 text-left"
      >
        <h3 className="line-clamp-2 text-base font-black leading-snug text-[var(--wn-12)] transition-colors group-hover:text-[var(--wa-10)]">
          {doc.title}
        </h3>
        {doc.subtitle && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--wn-9)]">
            {doc.subtitle}
          </p>
        )}
      </button>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-2.5 text-[0.7rem] text-[var(--wn-9)]">
        <span className="inline-flex items-center gap-1">
          <Icon name="list" size={12} />
          {copy.lessonsCount(doc.ready)}
        </span>
        {complete && (
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
            <Icon name="check" size={12} />
            {copy.allPassed}
          </span>
        )}
      </div>

      <div className="mt-auto space-y-1.5 px-4 pb-3 pt-3">
        <div className="flex items-center justify-between text-[0.65rem] text-[var(--wn-9)]">
          <span>{copy.lessonsPassed(passed, doc.ready)}</span>
          <span className="tabular-nums">{percent}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--wn-3)]">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              complete ? 'bg-emerald-500' : 'bg-[var(--wa-8)]'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      <div className="border-t border-[var(--wn-4)] px-3 py-2.5">
        <button type="button" onClick={onOpen} className="wc-btn wc-btn-secondary wc-btn-sm w-full">
          {copy.openBook}
          <Icon name="arrowRight" size={14} />
        </button>
      </div>
    </article>
  );
};

/** The lesson grid of one document, reached by tapping a shelf tile. */
const LessonShelf: React.FC<{
  doc: DocEntry;
  progress: TeachingProgress;
  openingKey: string | null;
  downloadingId: string | null;
  canDelete: boolean;
  onBack: () => void;
  onOpen: (entry: LessonEntry) => void;
  onDownload: (entry: LessonEntry) => void;
  onDelete: (entry: LessonEntry) => void;
}> = ({
  doc,
  progress,
  openingKey,
  downloadingId,
  canDelete,
  onBack,
  onOpen,
  onDownload,
  onDelete,
}) => {
  const copy = useT('dashboard').teaching;
  const ready = doc.lessons.filter((entry) => entry.status === 'ready');
  const passed = ready.filter(
    (entry) => summarizeLesson(progress.lessons[entry.lessonId]).passed,
  ).length;
  const percent = ready.length === 0 ? 0 : Math.round((passed / ready.length) * 100);
  const complete = ready.length > 0 && passed >= ready.length;

  return (
    <section className="space-y-4">
      <div className="wc-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="wc-btn wc-btn-secondary wc-btn-sm shrink-0"
          >
            <Icon name="arrowLeft" size={14} />
            {copy.allMaterials}
          </button>
          <div className="min-w-0">
            <p className="truncate text-[0.65rem] font-bold uppercase tracking-[0.18em] text-[var(--wa-10)]">
              {doc.level}
            </p>
            <h3 className="truncate text-base font-black leading-tight text-[var(--wn-12)]">
              {doc.title}
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-3 sm:w-64">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--wn-3)]">
            <div
              className={`h-full rounded-full transition-[width] duration-300 ${
                complete ? 'bg-emerald-500' : 'bg-[var(--wa-8)]'
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--wn-9)]">
            {copy.lessonsPassed(passed, ready.length)}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {doc.lessons.map((entry) => (
          <LessonTile
            key={entry.key}
            entry={entry}
            summary={summarizeLesson(progress.lessons[entry.lessonId])}
            opening={openingKey === entry.key}
            downloading={downloadingId === entry.key}
            canDelete={canDelete && Boolean(entry.lesson)}
            onOpen={() => onOpen(entry)}
            onDownload={() => onDownload(entry)}
            onDelete={() => onDelete(entry)}
          />
        ))}
      </div>
    </section>
  );
};

/** One lesson: progress bar, pass colour, and the way into the deck. */
const LessonTile: React.FC<{
  entry: LessonEntry;
  summary: LessonSummary;
  opening: boolean;
  downloading: boolean;
  canDelete: boolean;
  onOpen: () => void;
  onDownload: () => void;
  onDelete: () => void;
}> = ({ entry, summary, opening, downloading, canDelete, onOpen, onDownload, onDelete }) => {
  const copy = useT('dashboard').teaching;
  const locked = entry.status !== 'ready';
  const passed = summary.passed;

  return (
    <article
      className={`wc-card flex flex-col overflow-hidden transition-colors ${
        locked
          ? 'opacity-70'
          : passed
            ? 'border-emerald-500/50 bg-emerald-500/[0.045] hover:border-emerald-500/70'
            : 'hover:border-[var(--wa-5)]'
      }`}
    >
      <span
        aria-hidden
        className={`h-1 shrink-0 ${
          passed ? 'bg-[linear-gradient(90deg,#047857,#34d399)]' : TONE_STRIP[entry.tone]
        }`}
      />

      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <span className="min-w-0 truncate text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--wn-9)]">
          {entry.context}
        </span>
        {locked ? (
          <span className="shrink-0 text-[0.6rem] font-bold uppercase tracking-wider text-[var(--wn-9)]">
            {copy.planned}
          </span>
        ) : passed ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <Icon name="check" size={11} />
            {copy.passedBadge}
          </span>
        ) : (
          <span className="shrink-0 text-[0.6rem] font-bold tabular-nums text-[var(--wn-9)]">
            {summary.known ? `${summary.percent}%` : ''}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={onOpen}
        disabled={locked || opening}
        aria-label={locked ? undefined : `${copy.openLesson}: ${entry.title}`}
        className="group min-w-0 flex-1 px-4 pt-2 text-left disabled:cursor-default"
      >
        <h3
          className={`line-clamp-2 text-sm font-bold leading-snug text-[var(--wn-12)] ${
            locked ? '' : 'transition-colors group-hover:text-[var(--wa-10)]'
          }`}
        >
          {entry.title}
        </h3>
        {entry.subtitle && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--wn-9)]">
            {entry.subtitle}
          </p>
        )}
      </button>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-3 pt-2.5 text-[0.7rem] text-[var(--wn-9)]">
        {entry.lesson ? (
          <>
            <span className="inline-flex items-center gap-1">
              <Icon name="list" size={12} />
              {copy.slidesCount(lessonSlideCount(entry.lesson))}
            </span>
            <span className="inline-flex items-center gap-1">
              <Icon name="volume" size={12} />
              {copy.audioCount(lessonAudioCount(entry.lesson))}
            </span>
            {entry.lesson.duration && <span>{entry.lesson.duration}</span>}
          </>
        ) : (
          <>
            <span>{entry.level}</span>
            <span>{copy.pageLabel(entry.pages)}</span>
          </>
        )}
      </div>

      <div className="px-4 pb-3">
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--wn-3)]">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              passed ? 'bg-emerald-500' : 'bg-[var(--wa-8)]'
            }`}
            style={{ width: `${summary.percent}%` }}
          />
        </div>
        <p className="mt-1 text-[0.65rem] text-[var(--wn-9)]">
          {locked
            ? copy.planned
            : passed
              ? copy.passedHint
              : summary.known
                ? copy.progressPercent(summary.percent)
                : copy.notStarted}
        </p>
      </div>

      <div className="mt-auto flex items-center gap-2 border-t border-[var(--wn-4)] px-3 py-2.5">
        {locked ? (
          <span className="rounded-full border border-[var(--wn-4)] px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-wider text-[var(--wn-9)]">
            {copy.planned}
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpen}
              disabled={opening}
              className="wc-btn wc-btn-secondary wc-btn-sm flex-1"
            >
              <Icon name="play" size={13} />
              {opening ? copy.loading : copy.openLesson}
            </button>
            <button
              type="button"
              onClick={onDownload}
              disabled={downloading}
              title={copy.downloadTitle}
              aria-label={copy.downloadTitle}
              className="wc-btn wc-btn-secondary wc-btn-sm"
            >
              <Icon name="save" size={14} />
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={onDelete}
                title={copy.delete}
                aria-label={copy.delete}
                className="wc-btn wc-btn-secondary wc-btn-sm text-[var(--danger)]"
              >
                <Icon name="ban" size={13} />
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
};


// ── Native slide blocks ──────────────────────────────────────────────────────

const CALLOUT_TONES = {
  tip: {
    box: 'border-[var(--wa-5)] bg-[var(--wa-2)]',
    label: 'text-[var(--wa-11)]',
    icon: 'check' as const,
  },
  example: {
    box: 'border-sky-500/50 bg-sky-500/10 dark:border-sky-400/45 dark:bg-sky-400/10',
    label: 'text-sky-700 dark:text-sky-300',
    icon: 'type' as const,
  },
  remember: {
    box: 'border-amber-500/50 bg-amber-500/10 dark:border-amber-400/45 dark:bg-amber-400/10',
    label: 'text-amber-700 dark:text-amber-300',
    icon: 'trophy' as const,
  },
};

const BlockView: React.FC<{
  block: LessonBlock;
  slideId: string;
  blockIndex: number;
  revealAnswers: boolean;
  tracks: LessonAudio[];
  onPlayAudio: (element: HTMLAudioElement) => void;
  onDrillAnswer?: (
    slideId: string,
    blockIndex: number,
    questionId: string,
    correct: boolean,
  ) => void;
}> = ({ block, slideId, blockIndex, revealAnswers, tracks, onPlayAudio, onDrillAnswer }) => {
  const copy = useT('dashboard').teaching;

  if (block.kind === 'bullets') {
    return (
      <ul className="space-y-2.5">
        {block.items.map((item, itemIndex) => (
          <li
            key={itemIndex}
            className="relative pl-5 text-sm leading-relaxed text-[var(--wn-11)] md:text-base"
          >
            <span className="absolute left-0 top-[0.6em] h-1.5 w-1.5 rounded-full bg-[var(--wa-9)]" />
            {item}
          </li>
        ))}
      </ul>
    );
  }

  if (block.kind === 'cards') {
    const columns =
      block.items.length === 3
        ? 'sm:grid-cols-3'
        : block.items.length === 4
          ? 'sm:grid-cols-2 lg:grid-cols-4'
          : 'sm:grid-cols-2 lg:grid-cols-3';
    return (
      <div className={`grid gap-3 ${columns}`}>
        {block.items.map((item, itemIndex) => (
          <div
            key={itemIndex}
            className="rounded-xl border border-[var(--wn-4)] bg-[var(--card-bg)] p-4 transition-colors hover:bg-[var(--surface-hover)]"
          >
            <p className="text-[0.95rem] font-bold leading-snug text-[var(--wn-12)]">{item.title}</p>
            {item.body && (
              <p className="mt-1 text-[0.8rem] leading-relaxed text-[var(--wn-10)]">{item.body}</p>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (block.kind === 'table') {
    return (
      <div>
        <div className="overflow-x-auto rounded-xl border border-[var(--wn-4)]">
          <table className="w-full border-collapse text-left text-[0.82rem] md:text-sm">
            <thead>
              <tr className="bg-[var(--wn-2)]">
                {block.headers.map((header, headerIndex) => (
                  <th
                    key={headerIndex}
                    scope="col"
                    className="whitespace-nowrap px-3 py-2.5 text-[0.65rem] font-bold uppercase tracking-wider text-[var(--wn-9)]"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-t border-[var(--wn-4)]">
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`px-3 py-2.5 align-top leading-relaxed ${
                        cellIndex === 0
                          ? 'font-semibold text-[var(--wn-12)]'
                          : 'text-[var(--wn-11)]'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {block.caption && <p className="mt-2 text-xs text-[var(--wn-9)]">{block.caption}</p>}
      </div>
    );
  }

  if (block.kind === 'split') {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        {[block.left, block.right].map((panel) => (
          <div
            key={panel.title}
            className="rounded-xl border border-[var(--wn-4)] bg-[var(--card-bg)] p-4"
          >
            <p className="mb-2.5 flex items-center gap-2 text-[0.7rem] font-bold uppercase tracking-wider text-[var(--wa-11)]">
              <span className="h-3 w-1 rounded-full bg-[var(--wa-9)]" />
              {panel.title}
            </p>
            <ul className="space-y-2">
              {panel.items.map((item, itemIndex) => (
                <li
                  key={itemIndex}
                  className="relative pl-4 text-[0.85rem] leading-relaxed text-[var(--wn-11)]"
                >
                  <span className="absolute left-0 top-[0.6em] h-1 w-1 rounded-full bg-[var(--wn-5)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  if (block.kind === 'callout') {
    if (block.tone === 'goal') {
      return (
        <div className="rounded-2xl border border-[var(--wa-5)] bg-[var(--wa-2)] p-5 md:p-6">
          <p className="flex items-center gap-2 text-[0.7rem] font-black uppercase tracking-[0.18em] text-[var(--wa-11)]">
            <Icon name="trophy" size={14} />
            {block.title ?? copy.goal}
          </p>
          <p className="mt-2 text-2xl font-bold leading-snug text-[var(--wn-12)] md:text-3xl">
            {block.body}
          </p>
        </div>
      );
    }

    const tone = CALLOUT_TONES[block.tone];
    return (
      <div className={`rounded-r-xl border-l-4 p-4 ${tone.box}`}>
        <p
          className={`mb-1 flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-widest ${tone.label}`}
        >
          <Icon name={tone.icon} size={12} />
          {block.title ?? block.tone}
        </p>
        <p className="text-sm leading-relaxed text-[var(--wn-11)]">{block.body}</p>
      </div>
    );
  }

  if (block.kind === 'audio') {
    return <AudioBlock block={block} tracks={tracks} onPlayAudio={onPlayAudio} />;
  }

  if (block.kind === 'exercise') {
    return (
      <ExerciseBlock
        block={block}
        revealAnswers={revealAnswers}
        tracks={tracks}
        onPlayAudio={onPlayAudio}
      />
    );
  }

  if (block.kind === 'drill') {
    return (
      <DrillBlock
        block={block}
        slideId={slideId}
        blockIndex={blockIndex}
        revealAnswers={revealAnswers}
        onAnswer={onDrillAnswer}
      />
    );
  }

  if (block.kind === 'steps') {
    return (
      <ol className="space-y-3">
        {block.items.map((item, itemIndex) => (
          <li key={itemIndex} className="relative pl-11">
            <span className="absolute left-0 top-0 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--wa-5)] bg-[var(--wa-2)] text-[0.7rem] font-bold tabular-nums text-[var(--wa-11)]">
              {String(itemIndex + 1).padStart(2, '0')}
            </span>
            <p className="text-[0.95rem] font-bold leading-snug text-[var(--wn-12)]">{item.title}</p>
            {item.body && (
              <p className="mt-0.5 text-[0.82rem] leading-relaxed text-[var(--wn-10)]">{item.body}</p>
            )}
          </li>
        ))}
      </ol>
    );
  }

  // The recording script lives in the full-screen script modal, so the slide
  // itself stays short and the class sees only the task.
  return null;
};

/** Audio players for a set of tracks — under a rubric, or on a slide on its own. */
const AudioTracks: React.FC<{
  trackIds: string[];
  tracks: LessonAudio[];
  onPlayAudio?: (element: HTMLAudioElement) => void;
  caption?: string;
}> = ({ trackIds, tracks, onPlayAudio, caption }) => {
  const copy = useT('dashboard').teaching;
  const selected = trackIds
    .map((id) => tracks.find((track) => track.id === id))
    .filter((track): track is LessonAudio => Boolean(track));

  if (selected.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--wa-5)] bg-[var(--wa-2)] p-3.5">
      <p className="text-[0.65rem] font-bold uppercase tracking-widest text-[var(--wa-11)]">
        {copy.audioLabel}
      </p>
      <div className="mt-2 space-y-2.5">
        {selected.map((track) => (
          <div key={track.id}>
            <p className="mb-1.5 text-xs font-semibold text-[var(--wn-11)]">{track.label}</p>
            <audio
              controls
              preload="none"
              src={track.src}
              className="w-full"
              onPlay={(event) => onPlayAudio?.(event.currentTarget)}
            />
          </div>
        ))}
      </div>
      {caption && <p className="mt-2 text-xs leading-relaxed text-[var(--wn-9)]">{caption}</p>}
    </div>
  );
};

/** The recording for this task, sitting right under the rubric. */
const AudioBlock: React.FC<{
  block: Extract<LessonBlock, { kind: 'audio' }>;
  tracks: LessonAudio[];
  onPlayAudio: (element: HTMLAudioElement) => void;
}> = ({ block, tracks, onPlayAudio }) => (
  <AudioTracks
    trackIds={block.trackIds}
    tracks={tracks}
    onPlayAudio={onPlayAudio}
    caption={block.caption}
  />
);

/** A coursebook exercise: the answer stays hidden until the teacher reveals it. */
const ExerciseBlock: React.FC<{
  block: Extract<LessonBlock, { kind: 'exercise' }>;
  revealAnswers: boolean;
  tracks: LessonAudio[];
  onPlayAudio: (element: HTMLAudioElement) => void;
}> = ({ block, revealAnswers, tracks, onPlayAudio }) => {
  const copy = useT('dashboard').teaching;
  const [open, setOpen] = useState<string[]>([]);

  const toggle = (id: string) => {
    setOpen((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  return (
    <div className="space-y-3">
      {(block.title || block.instructions || block.note) && (
        <div className="space-y-1">
          {block.title && (
            <p className="text-[0.7rem] font-bold uppercase tracking-wider text-[var(--wa-11)]">
              {block.title}
            </p>
          )}
          {block.instructions && (
            <p className="text-sm leading-relaxed text-[var(--wn-10)]">{block.instructions}</p>
          )}
          {block.note && <p className="text-xs leading-relaxed text-[var(--wn-9)]">{block.note}</p>}
        </div>
      )}

      {block.audioTrackIds && block.audioTrackIds.length > 0 && (
        <AudioTracks trackIds={block.audioTrackIds} tracks={tracks} onPlayAudio={onPlayAudio} />
      )}

      <ol className="space-y-2">
        {block.questions.map((question) => {
          const shown = revealAnswers || open.includes(question.id);
          return (
            <li key={question.id}>
              <button
                type="button"
                onClick={() => toggle(question.id)}
                aria-expanded={shown}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  shown
                    ? 'border-[var(--wa-5)] bg-[var(--wa-2)]'
                    : 'border-[var(--wn-4)] bg-[var(--field-bg)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <span className="flex gap-3">
                  <span className="mt-0.5 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border border-[var(--wn-4)] bg-[var(--card-bg)] px-1.5 text-[0.7rem] font-bold tabular-nums text-[var(--wn-10)]">
                    {question.id}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-relaxed text-[var(--wn-11)] md:text-[0.95rem]">
                      {question.prompt}
                    </span>
                    {shown ? (
                      <span className="mt-2 block">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--wa-3)] px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-wider text-[var(--wa-12)]">
                          <Icon name="check" size={11} />
                          {copy.answer}
                          <span className="normal-case tracking-normal">{question.answer}</span>
                        </span>
                        {question.explanation && (
                          <span className="mt-1.5 block text-xs leading-relaxed text-[var(--wn-10)]">
                            {question.explanation}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="mt-1 block text-[0.65rem] uppercase tracking-wider text-[var(--wn-9)]">
                        {copy.tapToReveal}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

type TranscriptBlock = Extract<LessonBlock, { kind: 'transcript' }>;

const DRILL_LEVEL_STYLES: Record<DrillLevel, string> = {
  remember: 'border-sky-400/50 bg-sky-400/10 text-sky-700 dark:text-sky-300',
  understand: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300',
  apply: 'border-amber-400/50 bg-amber-400/10 text-amber-700 dark:text-amber-300',
  analyze: 'border-rose-400/50 bg-rose-400/10 text-rose-700 dark:text-rose-300',
};

const DRILL_CHIP =
  'inline-flex min-h-[40px] items-center rounded-lg border px-2.5 py-1 text-[0.82rem] font-medium leading-snug transition disabled:cursor-default';

const DRILL_CHIP_TONES = {
  pool: 'border-[var(--wn-4)] bg-[var(--card-bg)] text-[var(--wn-11)] hover:bg-[var(--surface-hover)]',
  picked: 'border-[var(--wa-6)] bg-[var(--wa-2)] text-[var(--wa-12)]',
  placed: 'border-[var(--wn-4)] bg-[var(--wn-2)] text-[var(--wn-10)] hover:bg-[var(--surface-hover)]',
  right:
    'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  wrong: 'border-rose-500/60 bg-rose-500/10 text-rose-700 dark:text-rose-300',
} as const;

/** A draggable word chip shared by the ordering and matching items. */
const DrillChip: React.FC<{
  label: string;
  tone?: keyof typeof DRILL_CHIP_TONES;
  disabled?: boolean;
  draggable?: boolean;
  onClick?: () => void;
  onDragStart?: (event: React.DragEvent<HTMLButtonElement>) => void;
}> = ({ label, tone = 'pool', disabled, draggable, onClick, onDragStart }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    draggable={draggable}
    onDragStart={onDragStart}
    className={`${DRILL_CHIP} ${DRILL_CHIP_TONES[tone]}`}
  >
    {label}
  </button>
);

/** Drag the tokens into a sentence; tapping a placed token puts it back. */
const DrillOrder: React.FC<{
  question: DrillQuestion;
  order: number[];
  locked: boolean;
  onChange: (order: number[]) => void;
}> = ({ question, order, locked, onChange }) => {
  const copy = useT('dashboard').teaching;
  const tokens = question.tokens ?? [];
  const placed = new Set(order);
  const pool = tokens
    .map((token, index) => ({ token, index }))
    .filter((item) => !placed.has(item.index));

  const append = (index: number) => {
    if (locked || placed.has(index)) return;
    onChange([...order, index]);
  };

  const dropToken = (event: React.DragEvent<HTMLDivElement>) => {
    if (locked) return;
    event.preventDefault();
    const index = Number(event.dataTransfer.getData('text/plain'));
    if (Number.isInteger(index) && index >= 0 && index < tokens.length) append(index);
  };

  return (
    <div className="mt-3 space-y-2.5">
      <p className="text-[0.7rem] text-[var(--wn-9)]">{copy.drillOrderHint}</p>
      <div
        onDragOver={(event) => {
          if (!locked) event.preventDefault();
        }}
        onDrop={dropToken}
        className="flex min-h-[56px] flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-[var(--wn-5)] bg-[var(--field-bg)] p-2"
      >
        {order.length === 0 ? (
          <span className="px-1 text-xs text-[var(--wn-8)]">{copy.drillOrderSlot}</span>
        ) : (
          order.map((tokenIndex, position) => (
            <DrillChip
              key={`${tokenIndex}-${position}`}
              label={tokens[tokenIndex] ?? ''}
              tone="placed"
              disabled={locked}
              onClick={() => {
                if (locked) return;
                onChange(order.filter((_, at) => at !== position));
              }}
            />
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {pool.map((item) => (
          <DrillChip
            key={item.index}
            label={item.token}
            disabled={locked}
            draggable={!locked}
            onClick={() => append(item.index)}
            onDragStart={(event) => event.dataTransfer.setData('text/plain', String(item.index))}
          />
        ))}
        {!locked && order.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="ml-1 text-[0.7rem] font-semibold text-[var(--wa-11)] underline"
          >
            {copy.drillOrderReset}
          </button>
        )}
      </div>
    </div>
  );
};

/** Drag each right-hand chip into the slot beside its stem. */
const DrillMatch: React.FC<{
  question: DrillQuestion;
  slots: Record<string, string>;
  locked: boolean;
  checked: boolean;
  onChange: (slots: Record<string, string>) => void;
}> = ({ question, slots, locked, checked, onChange }) => {
  const copy = useT('dashboard').teaching;
  const [selected, setSelected] = useState<string | null>(null);
  const pairs = question.pairs ?? [];
  const [pool] = useState(() => {
    const rights = pairs.map((pair) => pair.right);
    for (let index = rights.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [rights[index], rights[swap]] = [rights[swap], rights[index]];
    }
    return rights;
  });

  const used = new Set(Object.values(slots));
  const remaining = pool.filter((right) => !used.has(right));

  const place = (slotIndex: number, value: string) => {
    if (locked || !value) return;
    const next: Record<string, string> = {};
    Object.entries(slots).forEach(([key, item]) => {
      if (item !== value) next[key] = item;
    });
    next[String(slotIndex)] = value;
    onChange(next);
    setSelected(null);
  };

  return (
    <div className="mt-3 space-y-2.5">
      <p className="text-[0.7rem] text-[var(--wn-9)]">{copy.drillMatchHint}</p>
      <div className="space-y-1.5">
        {pairs.map((pair, index) => {
          const value = slots[String(index)];
          const rowTone =
            checked && value
              ? value === pair.right
                ? 'border-emerald-500/60 bg-emerald-500/[0.06]'
                : 'border-rose-500/50 bg-rose-500/[0.05]'
              : 'border-[var(--wn-4)] bg-[var(--field-bg)]';
          return (
            <div
              key={index}
              className={`flex flex-col gap-1.5 rounded-xl border p-2.5 sm:flex-row sm:items-center sm:justify-between ${rowTone}`}
            >
              <p className="text-[0.85rem] leading-relaxed text-[var(--wn-11)]">{pair.left}</p>
              <button
                type="button"
                onClick={() => {
                  if (locked) return;
                  if (value) {
                    const next = { ...slots };
                    delete next[String(index)];
                    onChange(next);
                  } else if (selected) {
                    place(index, selected);
                  }
                }}
                onDragOver={(event) => {
                  if (!locked) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  place(index, event.dataTransfer.getData('text/plain'));
                }}
                disabled={locked}
                className={`flex min-h-[44px] min-w-[140px] shrink-0 items-center justify-center rounded-lg border px-2.5 text-[0.82rem] font-semibold transition ${
                  value
                    ? 'border-[var(--wa-6)] bg-[var(--wa-2)] text-[var(--wa-12)]'
                    : 'border-dashed border-[var(--wn-5)] bg-[var(--card-bg)] text-[var(--wn-8)]'
                } disabled:cursor-default`}
              >
                {value ?? selected ?? copy.drillMatchEmpty}
              </button>
            </div>
          );
        })}
      </div>
      {remaining.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[0.65rem] font-bold uppercase tracking-wider text-[var(--wn-9)]">
            {copy.drillMatchPool}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {remaining.map((right) => (
              <DrillChip
                key={right}
                label={right}
                tone={selected === right ? 'picked' : 'pool'}
                disabled={locked}
                draggable={!locked}
                onClick={() => setSelected(selected === right ? null : right)}
                onDragStart={(event) => event.dataTransfer.setData('text/plain', right)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/** The answer key of an item, phrased for its interaction. */
const DrillAnswer: React.FC<{ question: DrillQuestion }> = ({ question }) => {
  const copy = useT('dashboard').teaching;
  if (drillKind(question) === 'match') {
    return (
      <div className="space-y-1">
        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {copy.drillAnswer}
        </p>
        <ul className="space-y-0.5 text-xs leading-relaxed text-[var(--wn-10)]">
          {(question.pairs ?? []).map((pair, index) => (
            <li key={index}>
              {pair.left} → <strong className="font-semibold">{pair.right}</strong>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
      {copy.drillAnswer}: {question.answer}
    </p>
  );
};

/**
 * Presentation size of the question text. The default is already large enough
 * for a laptop; the two extra steps are for projecting onto a classroom TV.
 */
const DRILL_TEXT_SCALE = [
  { prompt: 'text-[1rem] md:text-lg', option: 'text-[0.85rem]' },
  { prompt: 'text-lg md:text-xl', option: 'text-[0.95rem]' },
  { prompt: 'text-xl md:text-2xl', option: 'text-base' },
] as const;

/**
 * A practice bank served one question per screen, ten per set and three sets per
 * bank. Every set is checked item by item; “Reset” clears the current set and
 * reshuffles its questions for another attempt.
 */
const DrillBlock: React.FC<{
  block: Extract<LessonBlock, { kind: 'drill' }>;
  slideId: string;
  blockIndex: number;
  revealAnswers: boolean;
  onAnswer?: (
    slideId: string,
    blockIndex: number,
    questionId: string,
    correct: boolean,
  ) => void;
}> = ({ block, slideId, blockIndex, revealAnswers, onAnswer }) => {
  const copy = useT('dashboard').teaching;
  const [sets, setSets] = useState<DrillQuestion[][]>(() =>
    buildDrillSets(block.questions, block.size),
  );
  const [setIndex, setSetIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, DrillResponse>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [summary, setSummary] = useState(false);
  const [view, setView] = useState<'one' | 'all'>('one');
  const [zoom, setZoom] = useState(1);

  const currentSet = sets[setIndex] ?? [];
  const question = currentSet[questionIndex];
  const response = question ? responses[question.id] : undefined;
  const isChecked = question ? Boolean(checked[question.id]) : false;
  const show = Boolean(revealAnswers || isChecked);
  const checkedCount = currentSet.filter((item) => checked[item.id]).length;
  const correctCount = currentSet.filter(
    (item) => checked[item.id] && isDrillResponseCorrect(item, responses[item.id]),
  ).length;
  const breakdown = DRILL_LEVELS.map((level) => ({
    level,
    total: currentSet.filter((item) => item.level === level).length,
    correct: currentSet.filter(
      (item) => item.level === level && checked[item.id] && isDrillResponseCorrect(item, responses[item.id]),
    ).length,
  })).filter((row) => row.total > 0);
  const ratio = currentSet.length === 0 ? 0 : correctCount / currentSet.length;
  const verdict = ratio >= 0.9 ? copy.drillGreat : ratio >= 0.6 ? copy.drillOkay : copy.drillLow;
  const scale = DRILL_TEXT_SCALE[zoom];

  const write = (next: DrillResponse) => {
    if (!question || show) return;
    setResponses((current) => ({ ...current, [question.id]: next }));
  };

  const checkCurrent = () => {
    if (!question || !isDrillAnswered(question, response)) return;
    const correct = isDrillResponseCorrect(question, response);
    setChecked((current) => ({ ...current, [question.id]: true }));
    onAnswer?.(slideId, blockIndex, question.id, correct);
  };

  const openSet = (target: number) => {
    setSetIndex(target);
    setQuestionIndex(0);
    setSummary(false);
  };

  const goToQuestion = (next: number) => {
    setSummary(false);
    setQuestionIndex(Math.min(Math.max(0, next), Math.max(0, currentSet.length - 1)));
  };

  const goNext = () => {
    if (questionIndex < currentSet.length - 1) goToQuestion(questionIndex + 1);
    else setSummary(true);
  };

  /**
   * Clears the answers of the current set and shuffles its questions, so the
   * same ten items come back in a different order instead of a fresh draw.
   */
  const reset = () => {
    setSets((current) =>
      current.map((items, index) => (index === setIndex ? shuffle(items) : items)),
    );
    setResponses((current) => {
      const next = { ...current };
      currentSet.forEach((item) => delete next[item.id]);
      return next;
    });
    setChecked((current) => {
      const next = { ...current };
      currentSet.forEach((item) => delete next[item.id]);
      return next;
    });
    setQuestionIndex(0);
    setSummary(false);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--wn-4)] bg-[var(--card-bg)] p-4 md:p-5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          {block.tier && (
            <span
              className={`rounded-full border px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider ${
                block.tier === 'basic'
                  ? 'border-sky-400/50 bg-sky-400/10 text-sky-700 dark:text-sky-300'
                  : 'border-rose-400/50 bg-rose-400/10 text-rose-700 dark:text-rose-300'
              }`}
            >
              {copy.drillTier[block.tier]}
            </span>
          )}
          {block.title && (
            <p className="text-[0.7rem] font-bold uppercase tracking-wider text-[var(--wa-11)]">
              {block.title}
            </p>
          )}
        </div>
        {block.instructions && (
          <p className="text-sm leading-relaxed text-[var(--wn-10)]">{block.instructions}</p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="rounded-full border border-[var(--wa-5)] bg-[var(--wa-2)] px-2.5 py-1 text-[0.65rem] font-bold text-[var(--wa-11)]">
            {copy.drillMeta(block.size ?? 10, sets.length, block.questions.length)}
          </span>
          <span className="rounded-full border border-[var(--wn-4)] bg-[var(--field-bg)] px-2.5 py-1 text-[0.65rem] font-semibold tabular-nums text-[var(--wn-9)]">
            {copy.drillProgress(checkedCount, currentSet.length)}
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--wn-3)]">
          <div
            className="h-full rounded-full bg-[var(--wa-8)] transition-[width] duration-300"
            style={{
              width: `${currentSet.length === 0 ? 0 : (checkedCount / currentSet.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {sets.map((set, index) => {
            const done = set.filter((item) => checked[item.id]).length;
            const active = index === setIndex;
            return (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => openSet(index)}
                className={`min-h-[36px] rounded-lg border px-2.5 text-[0.7rem] font-bold tabular-nums transition ${
                  active
                    ? 'border-[var(--wa-6)] bg-[var(--wa-2)] text-[var(--wa-12)]'
                    : 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-9)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {copy.drillSetTab(index + 1)} · {done}/{set.length}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <div className="flex overflow-hidden rounded-lg border border-[var(--wn-4)]">
            {(['one', 'all'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
                className={`min-h-[36px] px-2.5 text-[0.7rem] font-bold transition ${
                  view === mode
                    ? 'bg-[var(--wa-2)] text-[var(--wa-12)]'
                    : 'bg-[var(--field-bg)] text-[var(--wn-9)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {mode === 'one' ? copy.drillViewOne : copy.drillViewAll}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setZoom((current) => Math.max(0, current - 1))}
            disabled={zoom === 0}
            aria-label={copy.drillZoomLess}
            title={copy.drillZoomLess}
            className="min-h-[36px] min-w-[32px] rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] text-[0.65rem] font-bold text-[var(--wn-9)] transition hover:bg-[var(--surface-hover)] disabled:opacity-40"
          >
            A−
          </button>
          <button
            type="button"
            onClick={() => setZoom((current) => Math.min(DRILL_TEXT_SCALE.length - 1, current + 1))}
            disabled={zoom === DRILL_TEXT_SCALE.length - 1}
            aria-label={copy.drillZoomMore}
            title={copy.drillZoomMore}
            className="min-h-[36px] min-w-[32px] rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] text-[0.8rem] font-bold text-[var(--wn-9)] transition hover:bg-[var(--surface-hover)] disabled:opacity-40"
          >
            A+
          </button>
          <button type="button" onClick={reset} className="wc-btn wc-btn-secondary wc-btn-sm">
            <Icon name="shuffle" size={14} />
            {copy.drillReset}
          </button>
        </div>
      </div>

      {summary ? (
        <div
          className="space-y-2.5 rounded-xl border border-[var(--wn-4)] bg-[var(--wn-2)] p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[0.7rem] font-bold uppercase tracking-wider text-[var(--wa-11)]">
              {copy.drillSetResult} · {copy.drillSetOf(setIndex + 1, sets.length)}
            </p>
            <p className="text-lg font-black tabular-nums text-[var(--wn-12)]">
              {copy.drillScore(correctCount, currentSet.length)}
            </p>
          </div>
          <p className="text-xs font-semibold text-[var(--wn-10)]">{verdict}</p>
          <div className="flex flex-wrap gap-1.5">
            {breakdown.map((row) => (
              <span
                key={row.level}
                className={`rounded-md border px-2 py-1 text-[0.65rem] font-bold tabular-nums ${
                  DRILL_LEVEL_STYLES[row.level]
                }`}
              >
                {copy.drillLevels[row.level]} · {row.correct}/{row.total}
              </span>
            ))}
          </div>
          {checkedCount < currentSet.length && (
            <p className="text-xs text-[var(--wn-9)]">
              {copy.drillUnanswered(currentSet.length - checkedCount)}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSummary(false)}
              className="wc-btn wc-btn-secondary wc-btn-sm"
            >
              {copy.drillBackToSet}
            </button>
            <button type="button" onClick={reset} className="wc-btn wc-btn-secondary wc-btn-sm">
              {copy.drillRetry}
            </button>
            {setIndex < sets.length - 1 && (
              <button
                type="button"
                onClick={() => openSet(setIndex + 1)}
                className="wc-btn wc-btn-primary wc-btn-sm"
              >
                {copy.drillNextSet}
                <Icon name="arrowRight" size={14} />
              </button>
            )}
          </div>
        </div>
      ) : view === 'all' ? (
        <div className="space-y-2">
          <p className="text-[0.7rem] text-[var(--wn-9)]">{copy.drillAllHint}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {currentSet.map((item, index) => {
              const done = Boolean(checked[item.id]);
              const ok = done && isDrillResponseCorrect(item, responses[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    goToQuestion(index);
                    setView('one');
                  }}
                  className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition ${
                    done
                      ? ok
                        ? 'border-emerald-500/50 bg-emerald-500/[0.06]'
                        : 'border-rose-500/40 bg-rose-500/[0.05]'
                      : 'border-[var(--wn-4)] bg-[var(--field-bg)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="mt-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-md border border-[var(--wn-4)] bg-[var(--card-bg)] text-[0.6rem] font-bold tabular-nums text-[var(--wn-9)]">
                    {index + 1}
                  </span>
                  <span className="min-w-0 space-y-1">
                    <span className={`block leading-snug text-[var(--wn-12)] ${scale.option}`}>
                      {item.prompt}
                    </span>
                    {drillKind(item) === 'order' && (
                      <span className="block text-[0.7rem] leading-snug text-[var(--wn-9)]">
                        {(item.tokens ?? []).join(' / ')}
                      </span>
                    )}
                    <span
                      className={`inline-block rounded border px-1.5 py-0.5 text-[0.55rem] font-bold uppercase tracking-wider ${DRILL_LEVEL_STYLES[item.level]}`}
                    >
                      {copy.drillLevels[item.level]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : question ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.7rem] font-bold tabular-nums text-[var(--wn-9)]">
              {copy.drillQuestionOf(questionIndex + 1, currentSet.length)}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider ${
                  DRILL_LEVEL_STYLES[question.level]
                }`}
              >
                {copy.drillLevels[question.level]}
              </span>
              {isChecked && (
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[0.6rem] font-bold uppercase tracking-wider ${
                    isDrillResponseCorrect(question, response)
                      ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/60 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {isDrillResponseCorrect(question, response) ? copy.drillCorrect : copy.drillWrong}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1" aria-label={copy.drillQuestionOf(questionIndex + 1, currentSet.length)}>
            {currentSet.map((item, index) => {
              const done = Boolean(checked[item.id]);
              const ok = done && isDrillResponseCorrect(item, responses[item.id]);
              const active = index === questionIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goToQuestion(index)}
                  aria-current={active ? 'step' : undefined}
                  className={`min-h-[28px] min-w-[28px] rounded-md border text-[0.65rem] font-bold tabular-nums transition ${
                    done
                      ? ok
                        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-rose-500/60 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-9)] hover:bg-[var(--surface-hover)]'
                  } ${active ? 'ring-2 ring-[var(--wa-7)]' : ''}`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>

          <p className={`font-medium leading-relaxed text-[var(--wn-12)] ${scale.prompt}`}>
            {question.prompt}
          </p>

          {drillKind(question) === 'order' && (
            <DrillOrder
              key={question.id}
              question={question}
              order={response?.order ?? []}
              locked={show}
              onChange={(order) => write({ order })}
            />
          )}

          {drillKind(question) === 'match' && (
            <DrillMatch
              key={question.id}
              question={question}
              slots={response?.slots ?? {}}
              locked={show}
              checked={show}
              onChange={(slots) => write({ slots })}
            />
          )}

          {drillKind(question) === 'choice' && (
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {(question.options ?? []).map((option) => {
                const selected = response?.text === option;
                const isAnswer = option === question.answer;
                const tone =
                  show && isAnswer
                    ? 'border-emerald-500/70 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : show && selected
                      ? 'border-rose-500/60 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                      : selected
                        ? 'border-[var(--wa-6)] bg-[var(--wa-2)] text-[var(--wa-12)]'
                        : 'border-[var(--wn-4)] bg-[var(--card-bg)] text-[var(--wn-11)] hover:bg-[var(--surface-hover)]';
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => write({ text: option })}
                    disabled={show}
                    aria-pressed={selected}
                    className={`flex min-h-[44px] items-center rounded-lg border px-3 py-2 text-left leading-snug transition disabled:cursor-default ${scale.option} ${tone}`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          )}

          {drillKind(question) === 'fill' && (
            <input
              type="text"
              value={response?.text ?? ''}
              onChange={(event) => write({ text: event.target.value })}
              disabled={show}
              placeholder={copy.drillPlaceholder}
              className={`${INPUT_CLASS} ${scale.option} ${
                show && !isDrillResponseCorrect(question, response)
                  ? 'border-rose-500/60'
                  : show
                    ? 'border-emerald-500/70'
                    : ''
              }`}
            />
          )}

          {show && (
            <div className="space-y-1 rounded-xl border border-[var(--wn-4)] bg-[var(--field-bg)] p-3">
              {!isDrillResponseCorrect(question, response) && <DrillAnswer question={question} />}
              {question.explanation && (
                <p className="text-xs leading-relaxed text-[var(--wn-10)]">
                  {question.explanation}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => goToQuestion(questionIndex - 1)}
              disabled={questionIndex === 0}
              className="wc-btn wc-btn-secondary wc-btn-sm"
            >
              <Icon name="arrowLeft" size={14} />
              {copy.drillPrev}
            </button>
            {!isChecked && (
              <button
                type="button"
                onClick={checkCurrent}
                disabled={!isDrillAnswered(question, response)}
                className="wc-btn wc-btn-primary wc-btn-sm"
              >
                <Icon name="check" size={14} />
                {copy.drillCheckOne}
              </button>
            )}
            <button type="button" onClick={goNext} className="wc-btn wc-btn-secondary wc-btn-sm">
              {questionIndex === currentSet.length - 1 ? copy.drillSeeResult : copy.drillNext}
              <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </div>
      ) : null}

      <p className="text-[0.65rem] text-[var(--wn-9)]">{copy.drillRandomHint}</p>
    </div>
  );
};

const formatTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Full-screen recording script for one slide: the audio on top, the script
 * underneath in presentation-sized type, and the line being played highlighted
 * like karaoke.
 *
 * The coursebook ships no per-line timestamps, so each line's window is
 * estimated from its length across the track's real duration. Clicking a line
 * seeks there, which keeps the estimate honest and makes the modal easy to
 * drive in front of a class.
 */
const ScriptModal: React.FC<{
  track: LessonAudio;
  transcripts: TranscriptBlock[];
  onClose: () => void;
}> = ({ track, transcripts, onClose }) => {
  const copy = useT('dashboard').teaching;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);

  const lines = useMemo(() => transcripts.flatMap((block) => block.lines), [transcripts]);
  const source = transcripts.find((block) => block.source)?.source;

  /** Estimated start of every spoken line, aligned to `lines` (-1 = heading). */
  const starts = useMemo(() => {
    const total = lines.reduce((sum, line) => sum + (line.text ? line.text.length : 0), 0);
    if (!duration || total === 0) return lines.map(() => -1);
    let consumed = 0;
    return lines.map((line) => {
      if (!line.text) return -1;
      const start = (consumed / total) * duration;
      consumed += line.text.length;
      return start;
    });
  }, [lines, duration]);

  const activeIndex = useMemo(() => {
    let found = -1;
    starts.forEach((start, lineIndex) => {
      if (start >= 0 && current >= start) found = lineIndex;
    });
    return found;
  }, [starts, current]);

  useEffect(() => {
    if (activeIndex < 0) return;
    lineRefs.current[activeIndex]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [activeIndex]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const limit = Number.isFinite(audio.duration) ? audio.duration : seconds;
    audio.currentTime = Math.max(0, Math.min(seconds, limit));
    setCurrent(audio.currentTime);
    void audio.play();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === ' ') {
        event.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, togglePlay]);

  const renderLine = (line: TranscriptBlock['lines'][number], lineIndex: number) => {
    if (lineIndex !== activeIndex || !line.text) return line.text;
    const start = starts[lineIndex];
    const next = starts.slice(lineIndex + 1).find((value) => value >= 0);
    const end = next ?? duration;
    const ratio =
      end > start ? Math.min(1, Math.max(0, (current - start) / (end - start))) : 1;
    const words = line.text.split(' ');
    const spoken = Math.floor(ratio * words.length);
    return words.map((word, wordIndex) => (
      <React.Fragment key={wordIndex}>
        <span className={wordIndex < spoken ? 'text-[var(--wa-12)]' : 'text-[var(--wn-9)]'}>
          {word}
        </span>
        {wordIndex < words.length - 1 ? ' ' : null}
      </React.Fragment>
    ));
  };

  return (
    <div
      className="wc-theme fixed inset-0 z-[95] flex flex-col bg-[var(--page-bg)] text-[var(--wn-12)]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.transcript}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--wn-4)] bg-[var(--card-bg)] px-4 py-3 md:px-6">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--wn-12)]">{copy.transcript}</p>
          <p className="truncate text-[0.7rem] text-[var(--wn-9)]">
            {track.label}
            {source ? ` · ${source}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary-bg)] px-4 py-2 text-sm font-bold text-[var(--on-accent)] transition hover:bg-[var(--btn-primary-hover)]"
          >
            <Icon name={playing ? 'pause' : 'play'} size={16} />
            {playing ? copy.pause : copy.play}
          </button>
          <button
            type="button"
            onClick={() => seekTo(current - 10)}
            className="rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)]"
          >
            −10s
          </button>
          <button
            type="button"
            onClick={() => seekTo(current + 10)}
            className="rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)]"
          >
            +10s
          </button>
          <span className="tabular-nums text-xs text-[var(--wn-10)]">
            {formatTime(current)} / {formatTime(duration)}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)]"
          >
            <Icon name="close" size={14} />
            {copy.close}
          </button>
        </div>
      </header>

      <div className="shrink-0 border-b border-[var(--wn-4)] bg-[var(--card-bg)] px-4 py-2.5 md:px-6">
        <audio
          ref={audioRef}
          src={track.src}
          controls
          preload="metadata"
          className="w-full"
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
          onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      </div>

      <main className="wc-scroll min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8">
        <div className="mx-auto w-full max-w-4xl space-y-2">
          {lines.map((line, lineIndex) => (
            <div key={lineIndex}>
              {line.heading && (
                <p className="mb-1.5 mt-5 flex items-center gap-2 text-[0.7rem] font-black uppercase tracking-[0.2em] text-[var(--wa-11)]">
                  <span className="h-px w-6 bg-[var(--wa-5)]" />
                  {line.heading}
                </p>
              )}
              {line.text && (
                <button
                  type="button"
                  ref={(node) => {
                    lineRefs.current[lineIndex] = node;
                  }}
                  onClick={() => seekTo(starts[lineIndex])}
                  className={`block w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                    lineIndex === activeIndex
                      ? 'border-[var(--wa-5)] bg-[var(--wa-2)]'
                      : 'border-transparent hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="flex gap-3">
                    {line.speaker && (
                      <span
                        className={`mt-1 shrink-0 text-sm font-black uppercase ${
                          lineIndex === activeIndex ? 'text-[var(--wa-11)]' : 'text-[var(--wn-9)]'
                        }`}
                      >
                        {line.speaker}
                      </span>
                    )}
                    <span
                      className={`text-lg leading-relaxed md:text-2xl ${
                        lineIndex === activeIndex ? 'text-[var(--wn-12)]' : 'text-[var(--wn-10)]'
                      }`}
                    >
                      {renderLine(line, lineIndex)}
                    </span>
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      </main>

      <footer className="border-t border-[var(--wn-4)] bg-[var(--card-bg)] px-4 py-2 text-center text-[0.7rem] text-[var(--wn-9)]">
        {copy.scriptHint}
      </footer>
    </div>
  );
};

// ── Presenter ────────────────────────────────────────────────────────────────

const Presenter: React.FC<{
  lesson: TeachingLesson;
  onClose: () => void;
  /** Fired when a slide is shown — the "covered the lesson" half of a pass. */
  onSlideSeen?: (slideId: string) => void;
  /** Fired when a drill item is checked, with whether the answer was right. */
  onDrillAnswer?: (
    slideId: string,
    blockIndex: number,
    questionId: string,
    correct: boolean,
  ) => void;
}> = ({ lesson, onClose, onSlideSeen, onDrillAnswer }) => {
  const copy = useT('dashboard').teaching;
  const [index, setIndex] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [answersOpen, setAnswersOpen] = useState(false);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const slide = lesson.slides[index];
  const unplacedTracks = slide.audio.filter((track) => !placedAudioIds(slide).includes(track.id));
  const scriptTrack =
    slide.audio.find((track) => placedAudioIds(slide).includes(track.id)) ?? slide.audio[0];
  // Some exercises replay a recording scripted on an earlier slide (Track 4 and
  // 4b are the same file), so borrow that script by matching the audio source.
  const ownScripts = slide.blocks.filter(
    (block): block is TranscriptBlock => block.kind === 'transcript',
  );
  const borrowedScripts =
    scriptTrack && ownScripts.length === 0
      ? lesson.slides
          .filter(
            (item) =>
              item !== slide &&
              item.audio.some((track) => track.src === scriptTrack.src) &&
              item.blocks.some((block) => block.kind === 'transcript'),
          )
          .flatMap((item) =>
            item.blocks.filter((block): block is TranscriptBlock => block.kind === 'transcript'),
          )
      : [];
  const transcripts = ownScripts.length > 0 ? ownScripts : borrowedScripts;
  const hasScript = transcripts.length > 0 && Boolean(scriptTrack);

  // The callback keeps a new identity on every parent render (progress updates), so it
  // is read from a ref: the effect fires once per slide, not once per saved answer.
  const seenRef = useRef(onSlideSeen);
  seenRef.current = onSlideSeen;
  useEffect(() => {
    seenRef.current?.(slide.id);
  }, [slide.id]);

  const go = useCallback(
    (step: number) => {
      setIndex((current) => Math.max(0, Math.min(lesson.slides.length - 1, current + step)));
    },
    [lesson.slides.length],
  );

  const toggleFullscreen = useCallback(() => {
    const node = overlayRef.current;
    if (!node) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void node.requestFullscreen?.().catch(() => undefined);
  }, []);

  // Answers and scripts belong to the slide they were opened on.
  useEffect(() => {
    setAnswersOpen(false);
    setScriptOpen(false);
  }, [index]);

  // Only the script modal's player should be audible while it is open.
  useEffect(() => {
    if (scriptOpen) overlayRef.current?.querySelectorAll('audio').forEach((audio) => audio.pause());
  }, [scriptOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // The script modal owns the keyboard while it is open.
      if (scriptOpen) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown' || event.key === ' ') {
        event.preventDefault();
        go(1);
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        go(-1);
      } else if (event.key === 'n' || event.key === 'N') {
        setNotesOpen((open) => !open);
      } else if (event.key === 'a' || event.key === 'A') {
        setAnswersOpen((open) => !open);
      } else if (event.key === 's' || event.key === 'S') {
        setScriptOpen((open) => !open);
      } else if (event.key === 'f' || event.key === 'F') {
        toggleFullscreen();
      } else if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [go, onClose, toggleFullscreen, scriptOpen]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadLessonHtml(lesson);
    } catch {
      toast(copy.downloadFailed, 'error');
    } finally {
      setDownloading(false);
    }
  };

  const pauseOthers = (element: HTMLAudioElement) => {
    overlayRef.current?.querySelectorAll('audio').forEach((audio) => {
      if (audio !== element) audio.pause();
    });
  };

  const openScript = () => {
    // The slide audio would otherwise keep playing under the script player.
    overlayRef.current?.querySelectorAll('audio').forEach((audio) => audio.pause());
    setScriptOpen(true);
  };

  return createPortal(
    <div
      ref={overlayRef}
      className="wc-theme fixed inset-0 z-[300] flex flex-col overflow-hidden bg-[var(--page-bg)] text-[var(--wn-12)]"
      role="dialog"
      aria-modal="true"
      aria-label={lesson.title}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--wn-4)] bg-[var(--card-bg)] px-4 py-3 md:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[var(--wn-12)]">{lesson.title}</p>
          <p className="truncate text-[0.7rem] text-[var(--wn-9)]">
            {lesson.subtitle} · {lesson.source} · {lesson.pages}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {slide.blocks.some((block) => block.kind === 'exercise' || block.kind === 'drill') && (
            <button
              type="button"
              onClick={() => setAnswersOpen((open) => !open)}
              aria-pressed={answersOpen}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                answersOpen
                  ? 'border-[var(--wa-5)] bg-[var(--wa-2)] text-[var(--wa-11)]'
                  : 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {copy.answers}
            </button>
          )}
          {hasScript && (
            <button
              type="button"
              onClick={openScript}
              aria-pressed={scriptOpen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                scriptOpen
                  ? 'border-[var(--wa-5)] bg-[var(--wa-2)] text-[var(--wa-11)]'
                  : 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Icon name="music" size={14} />
              {copy.transcript}
            </button>
          )}
          <button
            type="button"
            onClick={() => setNotesOpen((open) => !open)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              notesOpen
                ? 'border-[var(--wa-5)] bg-[var(--wa-2)] text-[var(--wa-11)]'
                : 'border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            {copy.notes}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)]"
          >
            {copy.fullscreen}
          </button>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            {copy.download}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)]"
          >
            <Icon name="close" size={14} />
            {copy.exit}
          </button>
        </div>
      </header>

      <main className="wc-scroll min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-10 md:py-9">
        <article className="mx-auto w-full max-w-5xl">
          {slide.kicker && (
            <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-[var(--wa-11)]">
              {slide.kicker}
            </p>
          )}
          <h2 className="mt-2 text-2xl font-black leading-[1.12] text-[var(--wn-12)] md:text-4xl">
            {slide.title}
          </h2>
          {slide.lead && (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[var(--wn-10)] md:text-base">
              {slide.lead}
            </p>
          )}

          <div className="mt-7 space-y-5">
            {slide.blocks.map((block, blockIndex) => (
              <BlockView
                key={blockIndex}
                block={block}
                slideId={slide.id}
                blockIndex={blockIndex}
                revealAnswers={answersOpen}
                tracks={slide.audio}
                onPlayAudio={pauseOthers}
                onDrillAnswer={onDrillAnswer}
              />
            ))}
          </div>

          {unplacedTracks.length > 0 && (
            <div className="mt-7 space-y-2">
              <p className="text-[0.65rem] font-bold uppercase tracking-widest text-[var(--wn-9)]">
                {copy.audioLabel}
              </p>
              {unplacedTracks.map((track) => (
                <div
                  key={track.id}
                  className="rounded-xl border border-[var(--wa-5)] bg-[var(--wa-2)] p-3"
                >
                  <p className="mb-2 text-xs font-semibold text-[var(--wn-11)]">{track.label}</p>
                  <audio
                    controls
                    preload="none"
                    src={track.src}
                    className="w-full"
                    onPlay={(event) => pauseOthers(event.currentTarget)}
                  />
                </div>
              ))}
            </div>
          )}

          {notesOpen && slide.notes && (
            <div className="mt-6 rounded-r-xl border-l-4 border-[var(--wa-5)] bg-[var(--wa-2)] p-4 text-xs leading-relaxed text-[var(--wn-11)] md:text-sm">
              <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-widest text-[var(--wa-11)]">
                {copy.notes}
              </p>
              {slide.notes}
            </div>
          )}

          {slide.pageLabel && (
            <p className="mt-6 text-center text-[0.7rem] text-[var(--wn-9)]">{slide.pageLabel}</p>
          )}
        </article>
      </main>

      <footer className="border-t border-[var(--wn-4)] bg-[var(--card-bg)] px-4 pb-2 pt-2.5 md:px-6">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={index === 0}
            aria-label={copy.slidePrev}
            title={copy.slidePrev}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)] disabled:opacity-30 md:h-12 md:w-12"
          >
            <Icon name="arrowLeft" size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1" role="tablist" aria-label={copy.slidesLabel}>
              {lesson.slides.map((item, slideIndex) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={slideIndex === index}
                  aria-label={copy.slideN(slideIndex + 1)}
                  title={item.title}
                  onClick={() => setIndex(slideIndex)}
                  className={`h-2 flex-1 rounded-full transition-all ${
                    slideIndex === index
                      ? 'bg-[var(--wa-9)]'
                      : 'bg-[var(--wn-5)] hover:bg-[var(--wn-6)]'
                  }`}
                />
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span className="shrink-0 text-[0.7rem] font-semibold tabular-nums text-[var(--wn-10)] md:text-sm">
                {copy.slideOf(index + 1, lesson.slides.length)}
              </span>
              <span className="hidden truncate text-[0.65rem] text-[var(--wn-9)] md:block">
                {copy.presentHint}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={index === lesson.slides.length - 1}
            aria-label={copy.slideNext}
            title={copy.slideNext}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--wn-4)] bg-[var(--field-bg)] text-[var(--wn-10)] transition hover:bg-[var(--surface-hover)] disabled:opacity-30 md:h-12 md:w-12"
          >
            <Icon name="arrowRight" size={18} />
          </button>
        </div>
      </footer>

      {scriptOpen && hasScript && scriptTrack && (
        <ScriptModal
          track={scriptTrack}
          transcripts={transcripts}
          onClose={() => setScriptOpen(false)}
        />
      )}
    </div>,
    document.body,
  );
};

// ── Builder ──────────────────────────────────────────────────────────────────

interface AudioEntry {
  id: string;
  name: string;
  file: File;
  url: string;
}

const LessonBuilder: React.FC<{
  onClose: () => void;
  onSaved: (lesson: TeachingLesson) => void;
}> = ({ onClose, onSaved }) => {
  const copy = useT('dashboard').teaching;
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [source, setSource] = useState('');
  const [level, setLevel] = useState('B2');
  const [pages, setPages] = useState('');
  const [pdf, setPdf] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [fromPage, setFromPage] = useState(1);
  const [toPage, setToPage] = useState(1);
  const [readingPdf, setReadingPdf] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [slides, setSlides] = useState<LessonSlide[]>([]);
  const [audioLibrary, setAudioLibrary] = useState<AudioEntry[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const audioRef = useRef<AudioEntry[]>([]);
  useEffect(() => {
    audioRef.current = audioLibrary;
  }, [audioLibrary]);
  useEffect(
    () => () => {
      audioRef.current.forEach((entry) => URL.revokeObjectURL(entry.url));
    },
    [],
  );

  const choosePdf = async (file: File | undefined) => {
    if (!file) return;
    setPdf(file);
    setError('');
    setPageCount(0);
    setSlides([]);
    setReadingPdf(true);
    if (!title) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
    try {
      const count = await readPdfPageCount(file);
      setPageCount(count);
      setFromPage(1);
      setToPage(Math.min(count, 5));
      if (!pages) setPages(count > 1 ? `1–${Math.min(count, 5)}` : '1');
    } catch {
      setError(copy.readError);
    } finally {
      setReadingPdf(false);
    }
  };

  const generate = async () => {
    if (!pdf) return;
    setGenerating(true);
    setError('');
    setProgressLabel(copy.generating);
    try {
      const extracted = await extractPdfPages(pdf, fromPage, toPage, (done, total) => {
        setProgressLabel(copy.renderProgress(done, total));
      });
      if (extracted.length > 0 && extracted.every((page) => !page.text)) {
        toast(copy.noTextFound, 'info');
      }
      const newSlides: LessonSlide[] = extracted.map((page) => ({
        id: makeId(),
        title: firstLine(page.text) || `${copy.slideTitle} · ${page.pageNumber}`,
        blocks: page.text ? [{ kind: 'bullets', items: textToBullets(page.text) }] : [],
        notes: '',
        pageLabel: `Page ${page.pageNumber}`,
        audio: [],
      }));
      const cover: LessonSlide = {
        id: makeId(),
        kicker: source.trim() || copy.defaultSource,
        title: title.trim() || subtitle.trim() || copy.createTitle,
        lead: subtitle.trim(),
        blocks: [
          {
            kind: 'bullets',
            items: [
              `${copy.pagesLabel}: ${fromPage}${toPage !== fromPage ? `–${toPage}` : ''}`,
              level.trim(),
            ].filter(Boolean),
          },
        ],
        notes: '',
        pageLabel: copy.slidesLabel,
        audio: [],
      };
      setSlides([cover, ...newSlides]);
      setPages(fromPage === toPage ? String(fromPage) : `${fromPage}–${toPage}`);
    } catch {
      setError(copy.readError);
    } finally {
      setGenerating(false);
      setProgressLabel('');
    }
  };

  const addAudioFiles = (files: FileList | null) => {
    if (!files) return;
    const next = Array.from(files).map((file) => ({
      id: makeId(),
      name: file.name.replace(/\.[^.]+$/, ''),
      file,
      url: URL.createObjectURL(file),
    }));
    setAudioLibrary((current) => [...current, ...next]);
  };

  const updateSlide = (id: string, patch: Partial<LessonSlide>) => {
    setSlides((current) => current.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide)));
  };

  const editBullets = (slide: LessonSlide, value: string) => {
    setSlides((current) =>
      current.map((item) => (item.id === slide.id ? withSlideBullets(item, value.split('\n')) : item)),
    );
  };

  const attachAudio = (slideId: string, audioId: string) => {
    const entry = audioLibrary.find((item) => item.id === audioId);
    if (!entry) return;
    setSlides((current) =>
      current.map((slide) => {
        if (slide.id !== slideId || slide.audio.some((track) => track.id === entry.id)) return slide;
        const track: LessonAudio = { id: entry.id, label: entry.name, src: entry.url };
        return { ...slide, audio: [...slide.audio, track] };
      }),
    );
  };

  const removeAudio = (slideId: string, audioId: string) => {
    setSlides((current) =>
      current.map((slide) =>
        slide.id === slideId
          ? { ...slide, audio: slide.audio.filter((track) => track.id !== audioId) }
          : slide,
      ),
    );
  };

  const save = async () => {
    if (!title.trim() || slides.length === 0) {
      setError(copy.incomplete);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const converted = new Map<string, string>();
      const resolvedSlides: LessonSlide[] = [];
      for (const slide of slides) {
        const audio: LessonAudio[] = [];
        for (const track of slide.audio) {
          if (track.src.startsWith('blob:')) {
            const entry = audioLibrary.find((item) => item.id === track.id);
            if (entry) {
              if (!converted.has(entry.id)) converted.set(entry.id, await fileToDataUrl(entry.file));
              audio.push({ ...track, src: converted.get(entry.id) as string });
              continue;
            }
          }
          audio.push(track);
        }
        resolvedSlides.push({
          ...slide,
          blocks: slide.blocks.map((block): LessonBlock =>
            block.kind === 'bullets'
              ? { kind: 'bullets', items: block.items.map((item) => item.trim()).filter(Boolean) }
              : block,
          ),
          audio,
        });
      }

      const lesson: TeachingLesson = {
        id: makeId(),
        title: title.trim(),
        subtitle: subtitle.trim(),
        source: source.trim() || copy.defaultSource,
        level: level.trim() || 'B2',
        pages: pages.trim(),
        createdAt: Date.now(),
        slides: resolvedSlides,
      };
      await saveStoredLesson(lesson);
      onSaved(lesson);
      toast(copy.saved, 'success');
      onClose();
    } catch {
      setError(copy.storageError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-black/55 p-3 backdrop-blur-sm sm:p-6">
      <div className="mx-auto max-w-5xl rounded-2xl border border-[var(--wn-4)] bg-[var(--card-bg)] shadow-[var(--elev-4)]">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 rounded-t-2xl border-b border-[var(--wn-4)] bg-[var(--card-bg)] px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--wn-12)]">{copy.createTitle}</h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-[var(--wn-9)]">{copy.createBody}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.close}
            className="rounded-lg p-2 text-[var(--wn-9)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--wn-12)]"
          >
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="space-y-5 px-5 py-5">
          <section className="space-y-3">
            <p className={FIELD_LABEL}>{copy.details}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={FIELD_LABEL}>{copy.titleLabel}</span>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className={INPUT_CLASS}
                  placeholder="Cambridge Guide to IELTS — Unit 2"
                />
              </label>
              <label className="space-y-1">
                <span className={FIELD_LABEL}>{copy.subtitleLabel}</span>
                <input
                  value={subtitle}
                  onChange={(event) => setSubtitle(event.target.value)}
                  className={INPUT_CLASS}
                  placeholder="Following a conversation"
                />
              </label>
              <label className="space-y-1">
                <span className={FIELD_LABEL}>{copy.sourceLabel}</span>
                <input
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                  className={INPUT_CLASS}
                  placeholder="Cambridge Guide to IELTS"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className={FIELD_LABEL}>{copy.levelLabel}</span>
                  <input value={level} onChange={(event) => setLevel(event.target.value)} className={INPUT_CLASS} />
                </label>
                <label className="space-y-1">
                  <span className={FIELD_LABEL}>{copy.pagesLabel}</span>
                  <input
                    value={pages}
                    onChange={(event) => setPages(event.target.value)}
                    className={INPUT_CLASS}
                    placeholder="13–17"
                  />
                </label>
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-[var(--wn-4)] p-4">
            <p className={FIELD_LABEL}>{copy.pdfLabel}</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="wc-btn wc-btn-secondary wc-btn-sm cursor-pointer">
                <Icon name="folder" size={14} />
                {copy.choosePdf}
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  onChange={(event) => void choosePdf(event.target.files?.[0])}
                />
              </label>
              <span className="min-w-0 truncate text-xs text-[var(--wn-9)]">
                {pdf ? pdf.name : copy.choosePdf}
                {pageCount > 0 ? ` · ${copy.pagesInFile(pageCount)}` : ''}
              </span>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="w-24 space-y-1">
                <span className={FIELD_LABEL}>{copy.pageFrom}</span>
                <input
                  type="number"
                  min={1}
                  max={pageCount || undefined}
                  value={fromPage}
                  onChange={(event) => setFromPage(Number(event.target.value))}
                  className={INPUT_CLASS}
                />
              </label>
              <label className="w-24 space-y-1">
                <span className={FIELD_LABEL}>{copy.pageTo}</span>
                <input
                  type="number"
                  min={1}
                  max={pageCount || undefined}
                  value={toPage}
                  onChange={(event) => setToPage(Number(event.target.value))}
                  className={INPUT_CLASS}
                />
              </label>
              <button
                type="button"
                onClick={() => void generate()}
                disabled={!pdf || readingPdf || generating}
                className="wc-btn wc-btn-primary wc-btn-sm"
              >
                {generating ? progressLabel || copy.generating : copy.generate}
              </button>
              {readingPdf && <span className="text-xs text-[var(--wn-9)]">{copy.generating}</span>}
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-[var(--wn-4)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className={FIELD_LABEL}>{copy.audioLibrary}</p>
                <p className="mt-0.5 text-xs text-[var(--wn-9)]">{copy.audioHint}</p>
              </div>
              <label className="wc-btn wc-btn-secondary wc-btn-sm cursor-pointer">
                <Icon name="music" size={14} />
                {copy.addAudioFiles}
                <input
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg"
                  multiple
                  className="sr-only"
                  onChange={(event) => {
                    addAudioFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
              </label>
            </div>
            {audioLibrary.length === 0 ? (
              <p className="text-xs text-[var(--wn-9)]">{copy.noAudio}</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {audioLibrary.map((entry) => (
                  <li
                    key={entry.id}
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-1.5 text-xs text-[var(--wn-10)]"
                  >
                    <Icon name="music" size={12} />
                    <span className="max-w-[180px] truncate">{entry.name}</span>
                    <button
                      type="button"
                      aria-label={copy.removeAudio}
                      onClick={() => {
                        URL.revokeObjectURL(entry.url);
                        setAudioLibrary((current) => current.filter((item) => item.id !== entry.id));
                        setSlides((current) =>
                          current.map((slide) => ({
                            ...slide,
                            audio: slide.audio.filter((track) => track.id !== entry.id),
                          })),
                        );
                      }}
                      className="text-[var(--wn-8)] transition hover:text-[var(--danger)]"
                    >
                      <Icon name="close" size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <p className={FIELD_LABEL}>{copy.slidesLabel}</p>
            {slides.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--wn-4)] p-6 text-center text-xs text-[var(--wn-9)]">
                {copy.noSlides}
              </p>
            ) : (
              <div className="space-y-3">
                {slides.map((slide, slideIndex) => (
                  <div key={slide.id} className="space-y-2 rounded-xl border border-[var(--wn-4)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.65rem] font-bold uppercase tracking-wider text-[var(--wn-8)]">
                        {copy.slideN(slideIndex + 1)}
                      </span>
                      <div className="flex items-center gap-3">
                        {slide.pageLabel && (
                          <span className="text-[0.65rem] text-[var(--wn-8)]">{slide.pageLabel}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => setSlides((current) => current.filter((item) => item.id !== slide.id))}
                          className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--wn-8)] transition hover:text-[var(--danger)]"
                        >
                          {copy.removeSlide}
                        </button>
                      </div>
                    </div>
                    <input
                      value={slide.title}
                      onChange={(event) => updateSlide(slide.id, { title: event.target.value })}
                      className={INPUT_CLASS}
                      placeholder={copy.slideTitle}
                      aria-label={copy.slideTitle}
                    />
                    <textarea
                      value={slideBullets(slide).join('\n')}
                      onChange={(event) => editBullets(slide, event.target.value)}
                      className={INPUT_CLASS}
                      rows={4}
                      placeholder={copy.bulletsLabel}
                      aria-label={copy.bulletsLabel}
                    />
                    <textarea
                      value={slide.notes ?? ''}
                      onChange={(event) => updateSlide(slide.id, { notes: event.target.value })}
                      className={INPUT_CLASS}
                      rows={2}
                      placeholder={copy.notesLabel}
                      aria-label={copy.notesLabel}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {slide.audio.map((track) => (
                        <span
                          key={track.id}
                          className="inline-flex max-w-full items-center gap-2 rounded-full bg-[var(--wa-2)] px-3 py-1 text-[0.7rem] font-semibold text-[var(--wa-11)]"
                        >
                          <Icon name="volume" size={11} />
                          <span className="max-w-[160px] truncate">{track.label}</span>
                          <button
                            type="button"
                            aria-label={copy.removeAudio}
                            onClick={() => removeAudio(slide.id, track.id)}
                            className="text-[var(--wa-10)] transition hover:text-[var(--danger)]"
                          >
                            <Icon name="close" size={11} />
                          </button>
                        </span>
                      ))}
                      {audioLibrary.length > 0 && (
                        <select
                          value=""
                          aria-label={copy.addAudioToSlide}
                          onChange={(event) => {
                            attachAudio(slide.id, event.target.value);
                            event.target.value = '';
                          }}
                          className="rounded-lg border border-[var(--wn-4)] bg-[var(--field-bg)] px-2 py-1 text-xs text-[var(--wn-10)] outline-none"
                        >
                          <option value="">{copy.addAudioToSlide}</option>
                          {audioLibrary
                            .filter((entry) => !slide.audio.some((track) => track.id === entry.id))
                            .map((entry) => (
                              <option key={entry.id} value={entry.id}>
                                {entry.name}
                              </option>
                            ))}
                        </select>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {error && (
            <p className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
              {error}
            </p>
          )}
        </div>

        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 rounded-b-2xl border-t border-[var(--wn-4)] bg-[var(--card-bg)] px-5 py-3">
          <button type="button" onClick={onClose} className="wc-btn wc-btn-secondary wc-btn-sm">
            {copy.cancel}
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || slides.length === 0}
            className="wc-btn wc-btn-primary wc-btn-sm"
          >
            <Icon name="save" size={14} />
            {saving ? copy.saving : copy.save}
          </button>
        </footer>
      </div>
    </div>
  );
};

const firstLine = (text: string): string => {
  const line = text.split(/\n|[.!?]\s/)[0]?.trim() ?? '';
  return line.length > 80 ? `${line.slice(0, 77)}…` : line;
};

const textToBullets = (text: string): string[] => {
  if (!text) return [];
  const lines = text
    .split('\n')
    .map((part) => part.trim())
    .filter((part) => part.length > 2);
  const parts = lines.length > 1 ? lines : text.split(/[.!?]\s+/);
  return parts
    .map((part) => part.trim())
    .filter((part) => part.length > 2)
    .slice(0, 10);
};
