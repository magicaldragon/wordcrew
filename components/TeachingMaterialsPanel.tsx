import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { confirmDialog, toast } from './Feedback';
import { useT } from '../i18n/useT';
import { downloadLessonHtml } from '../services/teachingExport';
import { fileToDataUrl, readPdfPageCount, renderPdfPages } from '../services/lessonBuilder';
import {
  CAMBRIDGE_GUIDE_LESSON,
  deleteStoredLesson,
  lessonAudioCount,
  lessonSlideCount,
  listStoredLessons,
  makeId,
  saveStoredLesson,
  type LessonAudio,
  type LessonSlide,
  type TeachingLesson,
} from '../services/teachingMaterials';

const INPUT_CLASS =
  'w-full rounded-[var(--r-md)] border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--wn-12)] outline-none transition placeholder:text-[var(--wn-8)] focus:border-[var(--wa-5)] focus:ring-2 focus:ring-[var(--wa-4)]';

const FIELD_LABEL = 'text-[0.7rem] font-semibold uppercase tracking-wider text-[var(--wn-9)]';

interface TeachingMaterialsPanelProps {
  /** Only the portal admin can build or delete lessons. */
  canCreate: boolean;
}

export const TeachingMaterialsPanel: React.FC<TeachingMaterialsPanelProps> = ({ canCreate }) => {
  const copy = useT('dashboard').teaching;
  const [stored, setStored] = useState<TeachingLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [presenting, setPresenting] = useState<TeachingLesson | null>(null);
  const [building, setBuilding] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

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

  const lessons = useMemo(() => [CAMBRIDGE_GUIDE_LESSON, ...stored], [stored]);

  const handleDownload = async (lesson: TeachingLesson) => {
    setDownloadingId(lesson.id);
    try {
      await downloadLessonHtml(lesson);
    } catch {
      toast(copy.downloadFailed, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (lesson: TeachingLesson) => {
    const confirmed = await confirmDialog(copy.deleteAsk(lesson.title), {
      confirmLabel: copy.deleteLabel,
      destructive: true,
    });
    if (!confirmed) return;
    await deleteStoredLesson(lesson.id);
    setStored((current) => current.filter((item) => item.id !== lesson.id));
    toast(copy.deleted, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--wn-10)]">{copy.libraryHint}</p>
        {canCreate && (
          <button type="button" onClick={() => setBuilding(true)} className="wc-btn wc-btn-primary">
            <Icon name="plus" size={16} />
            {copy.create}
          </button>
        )}
      </div>

      {loading ? (
        <div className="wc-card flex items-center justify-center gap-3 p-10" role="status" aria-live="polite">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--wn-4)] border-t-electric-blue" />
          <span className="text-sm text-[var(--wn-9)]">…</span>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lessons.map((lesson) => (
            <LessonCard
              key={lesson.id}
              lesson={lesson}
              downloading={downloadingId === lesson.id}
              canDelete={canCreate && !lesson.builtIn}
              onPresent={() => setPresenting(lesson)}
              onDownload={() => void handleDownload(lesson)}
              onDelete={() => void handleDelete(lesson)}
            />
          ))}
        </div>
      )}

      <p className="text-xs text-[var(--wn-9)]">{copy.emptyHint}</p>

      {presenting && <Presenter lesson={presenting} onClose={() => setPresenting(null)} />}
      {building && (
        <LessonBuilder
          onClose={() => setBuilding(false)}
          onSaved={(lesson) => setStored((current) => [lesson, ...current])}
        />
      )}
    </div>
  );
};

const LessonCard: React.FC<{
  lesson: TeachingLesson;
  downloading: boolean;
  canDelete: boolean;
  onPresent: () => void;
  onDownload: () => void;
  onDelete: () => void;
}> = ({ lesson, downloading, canDelete, onPresent, onDownload, onDelete }) => {
  const copy = useT('dashboard').teaching;
  const cover = lesson.slides.find((slide) => slide.image)?.image;

  return (
    <article className="wc-card flex flex-col overflow-hidden">
      <div className="relative h-36 shrink-0 bg-[var(--wn-2)]">
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--wa-3)] to-[var(--wn-3)] text-[var(--wa-11)]">
            <Icon name="folder" size={38} />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-wider text-white">
          {lesson.builtIn ? copy.readyMade : copy.yourLesson}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <p className="truncate text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--wn-9)]">
            {lesson.source} · {lesson.level} · {lesson.pages}
          </p>
          <h3 className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-[var(--wn-12)]">
            {lesson.title}
          </h3>
          {lesson.subtitle && (
            <p className="mt-0.5 truncate text-xs text-[var(--wn-9)]">{lesson.subtitle}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.7rem] text-[var(--wn-9)]">
          <span className="inline-flex items-center gap-1">
            <Icon name="list" size={12} />
            {copy.slidesCount(lessonSlideCount(lesson))}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="volume" size={12} />
            {copy.audioCount(lessonAudioCount(lesson))}
          </span>
          {lesson.duration && <span>{lesson.duration}</span>}
        </div>

        <div className="mt-auto flex items-center gap-2 pt-1">
          <button type="button" onClick={onPresent} className="wc-btn wc-btn-primary wc-btn-sm flex-1">
            <Icon name="play" size={14} />
            {copy.present}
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
              <Icon name="ban" size={14} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

// ── Presenter ────────────────────────────────────────────────────────────────

const Presenter: React.FC<{ lesson: TeachingLesson; onClose: () => void }> = ({ lesson, onClose }) => {
  const copy = useT('dashboard').teaching;
  const [index, setIndex] = useState(0);
  const [notesOpen, setNotesOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const slide = lesson.slides[index];

  const go = useCallback(
    (step: number) => {
      setIndex((current) => Math.max(0, Math.min(lesson.slides.length - 1, current + step)));
      setZoomed(false);
    },
    [lesson.slides.length],
  );

  const toggleFullscreen = useCallback(() => {
    const node = overlayRef.current;
    if (!node) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void node.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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
      } else if (event.key === 'f' || event.key === 'F') {
        toggleFullscreen();
      } else if (event.key === 'Escape') {
        if (zoomed) setZoomed(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [go, onClose, toggleFullscreen, zoomed]);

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

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[80] flex flex-col bg-[#080d18] text-white"
      role="dialog"
      aria-modal="true"
      aria-label={lesson.title}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 md:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{lesson.title}</p>
          <p className="truncate text-[0.7rem] text-white/50">
            {lesson.subtitle} · {lesson.source} · {lesson.pages}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNotesOpen((open) => !open)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              notesOpen
                ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200'
                : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            {copy.notes}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10"
          >
            {copy.fullscreen}
          </button>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10 disabled:opacity-50"
          >
            {copy.download}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10"
          >
            <Icon name="close" size={14} />
            {copy.exit}
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-hidden p-4 md:p-6">
        <div
          className={`mx-auto grid h-full max-w-7xl gap-5 ${
            slide.image ? 'md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]' : 'grid-cols-1'
          }`}
        >
          {slide.image && (
            <div className="flex min-h-0 flex-col gap-2">
              <button
                type="button"
                onClick={() => setZoomed(true)}
                title={copy.enlarge}
                className="flex min-h-[180px] flex-1 cursor-zoom-in items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white p-1"
              >
                <img
                  src={slide.image}
                  alt={slide.pageLabel ?? slide.title}
                  className="max-h-full max-w-full object-contain"
                />
              </button>
              {slide.pageLabel && (
                <p className="text-center text-[0.7rem] text-white/40">{slide.pageLabel}</p>
              )}
            </div>
          )}

          <div className={`min-h-0 overflow-y-auto pr-1 ${slide.image ? '' : 'mx-auto w-full max-w-4xl self-center'}`}>
            {slide.kicker && (
              <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.22em] text-emerald-300">
                {slide.kicker}
              </p>
            )}
            <h2 className="mt-2 text-2xl font-black leading-tight md:text-4xl">{slide.title}</h2>
            <ul className="mt-5 space-y-3">
              {slide.bullets.map((bullet, bulletIndex) => (
                <li key={bulletIndex} className="relative pl-5 text-sm leading-relaxed text-white/85 md:text-base">
                  <span className="absolute left-0 top-[0.55em] h-2 w-2 rounded-full bg-emerald-300" />
                  {bullet}
                </li>
              ))}
            </ul>

            {slide.audio.length > 0 && (
              <div className="mt-6 space-y-2">
                <p className="text-[0.65rem] font-bold uppercase tracking-widest text-white/40">Audio</p>
                {slide.audio.map((track) => (
                  <div key={track.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <p className="mb-2 text-xs font-semibold text-white/70">{track.label}</p>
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
              <div className="mt-6 rounded-r-xl border-l-4 border-emerald-300 bg-white/5 p-4 text-xs leading-relaxed text-white/65 md:text-sm">
                <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-widest text-emerald-300">
                  {copy.notes}
                </p>
                {slide.notes}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3 md:px-6">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={index === 0}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10 disabled:opacity-30"
        >
          ←
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-3">
          <div className="flex max-w-full flex-wrap items-center justify-center gap-1.5">
            {lesson.slides.map((item, slideIndex) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(slideIndex)}
                aria-label={`${slideIndex + 1}`}
                className={`h-2 rounded-full transition-all ${
                  slideIndex === index ? 'w-5 bg-emerald-300' : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>
          <span className="shrink-0 text-[0.7rem] tabular-nums text-white/45">
            {copy.slideOf(index + 1, lesson.slides.length)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={index === lesson.slides.length - 1}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/75 transition hover:bg-white/10 disabled:opacity-30"
        >
          →
        </button>
      </footer>
      <p className="hidden pb-2 text-center text-[0.6rem] text-white/25 md:block">{copy.presentHint}</p>

      {zoomed && slide.image && (
        <div
          className="fixed inset-0 z-[90] flex cursor-zoom-out items-center justify-center bg-black/95 p-6"
          onClick={() => setZoomed(false)}
        >
          <img src={slide.image} alt="" className="max-h-full max-w-full object-contain" />
          <span className="absolute right-5 top-5 rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/70">
            {copy.close}
          </span>
        </div>
      )}
    </div>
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
      const rendered = await renderPdfPages(pdf, fromPage, toPage, (done, total) => {
        setProgressLabel(copy.renderProgress(done, total));
      });
      const newSlides: LessonSlide[] = rendered.map((page) => ({
        id: makeId(),
        title: firstLine(page.text) || `${copy.slideTitle} · ${page.pageNumber}`,
        bullets: textToBullets(page.text),
        notes: '',
        image: page.image,
        pageLabel: `Page ${page.pageNumber}`,
        audio: [],
      }));
      const cover: LessonSlide = {
        id: makeId(),
        kicker: source.trim() || copy.defaultSource,
        title: title.trim() || subtitle.trim() || copy.createTitle,
        bullets: [
          subtitle.trim(),
          `${copy.pagesLabel}: ${fromPage}${toPage !== fromPage ? `–${toPage}` : ''}`,
          level.trim(),
        ].filter(Boolean),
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
          bullets: slide.bullets.map((bullet) => bullet.trim()).filter(Boolean),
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
                  <div
                    key={slide.id}
                    className="grid gap-3 rounded-xl border border-[var(--wn-4)] p-3 sm:grid-cols-[130px_minmax(0,1fr)]"
                  >
                    <div className="flex flex-col gap-2">
                      {slide.image ? (
                        <img
                          src={slide.image}
                          alt=""
                          className="h-32 w-full rounded-lg border border-[var(--wn-4)] bg-white object-contain"
                        />
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-[var(--wn-4)] text-[var(--wn-8)]">
                          <Icon name="type" size={22} />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setSlides((current) => current.filter((item) => item.id !== slide.id))}
                        className="text-[0.65rem] font-semibold uppercase tracking-wider text-[var(--wn-8)] transition hover:text-[var(--danger)]"
                      >
                        {copy.removeSlide}
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[0.65rem] font-bold uppercase tracking-wider text-[var(--wn-8)]">
                          {copy.slideN(slideIndex + 1)}
                        </span>
                        {slide.pageLabel && (
                          <span className="text-[0.65rem] text-[var(--wn-8)]">{slide.pageLabel}</span>
                        )}
                      </div>
                      <input
                        value={slide.title}
                        onChange={(event) => updateSlide(slide.id, { title: event.target.value })}
                        className={INPUT_CLASS}
                        placeholder={copy.slideTitle}
                        aria-label={copy.slideTitle}
                      />
                      <textarea
                        value={slide.bullets.join('\n')}
                        onChange={(event) => updateSlide(slide.id, { bullets: event.target.value.split('\n') })}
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
  return text
    .split(/\s{2,}|\n/)
    .map((part) => part.trim())
    .filter((part) => part.length > 2)
    .slice(0, 8);
};
