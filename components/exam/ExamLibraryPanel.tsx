import React, { useRef, useState } from 'react';
import { Icon } from '../Icon';
import { useT } from '../../i18n/useT';
import type { PaperSummary } from '../../services/examBank';
import { parseDocxFile, parsePaperText } from '../../services/examParse';
import { draftFromParse, examErrorMessage, type ExamDraft } from './examDraft';

interface ExamLibraryPanelProps {
  papers: PaperSummary[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onOpen: (id: string) => void;
  onDraft: (draft: ExamDraft) => void;
  onDelete: (id: string) => Promise<void>;
  onDownloadSource: (id: string) => void;
}

/**
 * The shelf of imported papers. Import is the only place a file is read: .docx goes
 * through mammoth in the browser, pasted text through the same parser, and both land
 * in the editor for review before anything is saved.
 */
export const ExamLibraryPanel: React.FC<ExamLibraryPanelProps> = ({
  papers,
  loading,
  error,
  onRefresh,
  onOpen,
  onDraft,
  onDelete,
  onDownloadSource,
}) => {
  const t = useT('examMixer');
  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setLocalError('');
    try {
      const report = await parseDocxFile(file);
      onDraft(draftFromParse(report, file.name, 'docx', file));
    } catch (err) {
      setLocalError(examErrorMessage(err, t));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handlePaste = () => {
    if (!pasteText.trim()) return;
    const report = parsePaperText(pasteText);
    onDraft(draftFromParse(report, 'pasted-paper', 'text'));
    setPasteOpen(false);
    setPasteText('');
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="wc-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[var(--wn-12)]">{t.library.heading}</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-[var(--wn-10)]">{t.library.hint}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="wc-btn wc-btn-primary wc-btn-sm"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              <Icon name="plus" size={16} />
              {t.library.importDocx}
            </button>
            <button
              type="button"
              className="wc-btn wc-btn-secondary wc-btn-sm"
              onClick={() => setPasteOpen((open) => !open)}
            >
              <Icon name="type" size={16} />
              {t.library.importPaste}
            </button>
            <button
              type="button"
              className="wc-btn wc-btn-ghost wc-btn-sm"
              onClick={onRefresh}
              disabled={loading}
              aria-label={t.library.refresh}
            >
              <Icon name="rotate" size={16} />
            </button>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        {busy && <p className="text-sm text-[var(--wn-10)]">{t.editor.parsing}</p>}
      </div>

      {pasteOpen && (
        <div className="wc-card flex flex-col gap-3 p-4">
          <h3 className="text-base font-bold text-[var(--wn-12)]">{t.editor.pasteHeading}</h3>
          <textarea
            className="futuristic-input min-h-40 w-full px-3 py-2 text-sm leading-relaxed"
            value={pasteText}
            placeholder={t.editor.pastePlaceholder}
            onChange={(event) => setPasteText(event.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className="wc-btn wc-btn-primary wc-btn-sm" onClick={handlePaste}>
              {t.editor.parse}
            </button>
            <button
              type="button"
              className="wc-btn wc-btn-ghost wc-btn-sm"
              onClick={() => setPasteOpen(false)}
            >
              {t.editor.cancel}
            </button>
          </div>
        </div>
      )}

      {(error || localError) && (
        <p className="rounded-[var(--r-md)] border border-danger-red/40 bg-danger-red/10 px-3 py-2 text-sm text-danger-red">
          {localError || error}
        </p>
      )}

      {papers.length === 0 ? (
        <p className="wc-card p-6 text-center text-sm text-[var(--wn-10)]">{t.library.empty}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {papers.map((paper) => (
            <li key={paper.id} className="wc-card flex flex-col gap-3 p-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-[var(--wn-12)]">{paper.title}</h3>
                <p className="mt-0.5 text-xs text-[var(--wn-9)]">
                  {[paper.subject, paper.grade].filter(Boolean).join(' · ') || '—'}
                </p>
                <p className="mt-1 text-xs font-medium text-[var(--wn-10)]">
                  {t.library.questionCount(paper.questionCount)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="wc-btn wc-btn-secondary wc-btn-sm"
                  onClick={() => onOpen(paper.id)}
                >
                  <Icon name="pencil" size={15} />
                  {t.library.edit}
                </button>
                {paper.sourceName && (
                  <button
                    type="button"
                    className="wc-btn wc-btn-ghost wc-btn-sm"
                    onClick={() => onDownloadSource(paper.id)}
                  >
                    <Icon name="folder" size={15} />
                    {t.library.downloadSource}
                  </button>
                )}
                <button
                  type="button"
                  className="wc-btn wc-btn-ghost wc-btn-sm text-danger-red"
                  onClick={() => {
                    if (window.confirm(t.library.confirmDelete(paper.title))) void onDelete(paper.id);
                  }}
                >
                  <Icon name="close" size={15} />
                  {t.library.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
