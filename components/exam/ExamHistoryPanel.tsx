import React, { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import { useT } from '../../i18n/useT';
import { deleteJob, fetchJob, listJobs, type ExamJob, type ExamJobSummary, type VariantDoc } from '../../services/examBank';
import { buildAnswerKeyDocx, buildExamDocx, downloadBlob, safeFilename } from '../../services/examDocx';
import { examErrorMessage } from './examDraft';

interface ExamHistoryPanelProps {
  refreshKey: number;
  onChanged: () => void;
}

const formatDate = (value: number): string =>
  new Date(value).toLocaleString(undefined, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Every mix run, with the codes it produced. Because a job stores the rendered
 * variants, "open" here re-prints the same paper even months later — the shuffle is
 * not re-rolled.
 */
export const ExamHistoryPanel: React.FC<ExamHistoryPanelProps> = ({ refreshKey, onChanged }) => {
  const t = useT('examMixer');
  const [jobs, setJobs] = useState<ExamJobSummary[]>([]);
  const [opened, setOpened] = useState<ExamJob | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void listJobs()
      .then((rows) => {
        if (!cancelled) setJobs(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(examErrorMessage(err, t));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey, t]);

  const open = async (id: string) => {
    setError('');
    try {
      setOpened(await fetchJob(id));
    } catch (err) {
      setError(examErrorMessage(err, t));
    }
  };

  const remove = async (id: string, title: string) => {
    if (!window.confirm(t.history.confirmDelete(title))) return;
    try {
      await deleteJob(id);
      setJobs((current) => current.filter((job) => job.id !== id));
      if (opened?.id === id) setOpened(null);
      onChanged();
    } catch (err) {
      setError(examErrorMessage(err, t));
    }
  };

  const download = async (job: ExamJob, variant: VariantDoc, kind: 'exam' | 'key') => {
    setDownloading(`${variant.code}:${kind}`);
    try {
      const blob =
        kind === 'exam'
          ? await buildExamDocx(variant, job.payload.meta)
          : await buildAnswerKeyDocx(variant, job.payload.meta);
      const suffix = kind === 'key' ? '-dapan' : '';
      downloadBlob(blob, `${safeFilename(job.payload.meta.title)}-${safeFilename(variant.code)}${suffix}.docx`);
    } catch {
      setError(t.errors.generic);
    } finally {
      setDownloading('');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="wc-card flex flex-col gap-2 p-4">
        <h2 className="text-lg font-bold text-[var(--wn-12)]">{t.history.heading}</h2>
        <p className="text-sm leading-relaxed text-[var(--wn-10)]">{t.history.hint}</p>
        {loading && <p className="text-xs text-[var(--wn-9)]">{t.editor.parsing}</p>}
        {error && <p className="text-sm text-danger-red">{error}</p>}
      </div>

      {jobs.length === 0 ? (
        <p className="wc-card p-6 text-center text-sm text-[var(--wn-10)]">{t.history.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {jobs.map((job) => (
            <li key={job.id} className="wc-card flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--wn-12)]">{job.title}</p>
                  <p className="mt-0.5 text-xs text-[var(--wn-9)]">
                    {job.kind === 'merge' ? t.history.kindMerge : t.history.kindVariant} ·{' '}
                    {t.history.codes(job.codes.length)} · {t.history.questionCount(job.questionCount)} ·{' '}
                    {formatDate(job.createdAt)}
                  </p>
                  <p className="mt-1 text-xs text-[var(--wn-10)]">{job.codes.join(', ')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="wc-btn wc-btn-secondary wc-btn-sm" onClick={() => void open(job.id)}>
                    <Icon name="folder" size={15} />
                    {t.history.open}
                  </button>
                  <button
                    type="button"
                    className="wc-btn wc-btn-ghost wc-btn-sm text-danger-red"
                    onClick={() => void remove(job.id, job.title)}
                  >
                    <Icon name="close" size={15} />
                    {t.history.delete}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {opened && (
        <div className="wc-card flex flex-col gap-3 p-4">
          <h3 className="text-base font-bold text-[var(--wn-12)]">{opened.title}</h3>
          <ul className="flex flex-col gap-2">
            {opened.payload.variants.map((variant) => (
              <li key={variant.code} className="flex flex-wrap items-center gap-2 border-t border-[var(--wn-4)] pt-2">
                <span className="text-sm font-semibold text-[var(--wn-12)]">{variant.code}</span>
                <button
                  type="button"
                  className="wc-btn wc-btn-secondary wc-btn-sm"
                  onClick={() => void download(opened, variant, 'exam')}
                  disabled={Boolean(downloading)}
                >
                  <Icon name="save" size={14} />
                  {t.history.downloadExam}
                </button>
                <button
                  type="button"
                  className="wc-btn wc-btn-ghost wc-btn-sm"
                  onClick={() => void download(opened, variant, 'key')}
                  disabled={Boolean(downloading)}
                >
                  <Icon name="list" size={14} />
                  {t.history.downloadKey}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
