import React, { useCallback, useEffect, useState } from 'react';
import { Icon } from '../Icon';
import { useT } from '../../i18n/useT';
import { useAuth } from '../../contexts/AuthContext';
import {
  deletePaper,
  fetchPaper,
  fetchPaperSourceUrl,
  listPapers,
  type PaperSummary,
} from '../../services/examBank';
import { ExamLibraryPanel } from './ExamLibraryPanel';
import { ExamEditorPanel } from './ExamEditorPanel';
import { ExamMixPanel } from './ExamMixPanel';
import { ExamHistoryPanel } from './ExamHistoryPanel';
import { examErrorMessage, type ExamDraft } from './examDraft';

interface ExamMixerScreenProps {
  onExit: () => void;
}

type Tab = 'library' | 'mix' | 'history';

/**
 * Tool 2 entry point. Three shelves in one screen:
 *   - Library: import, review and label papers;
 *   - Mix: variants of one paper, or a merged paper drawn from the library;
 *   - History: re-export anything generated before.
 *
 * The screen stays usable without an account up to the point of saving — but every
 * library route is account-scoped, so the sign-in panel comes first.
 */
export const ExamMixerScreen: React.FC<ExamMixerScreenProps> = ({ onExit }) => {
  const t = useT('examMixer');
  const { user, signInWithGoogle } = useAuth();

  const [tab, setTab] = useState<Tab>('library');
  const [papers, setPapers] = useState<PaperSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<ExamDraft | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  const loadPapers = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      setPapers(await listPapers());
    } catch (err) {
      setError(examErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
  }, [user, t]);

  useEffect(() => {
    void loadPapers();
  }, [loadPapers]);

  const openPaper = async (id: string) => {
    setError('');
    try {
      const paper = await fetchPaper(id);
      setDraft({ paper, sourceFile: null, warnings: [] });
    } catch (err) {
      setError(examErrorMessage(err, t));
    }
  };

  const removePaper = async (id: string) => {
    try {
      await deletePaper(id);
      setPapers((current) => current.filter((paper) => paper.id !== id));
    } catch (err) {
      setError(examErrorMessage(err, t));
    }
  };

  const downloadSource = async (id: string) => {
    try {
      const url = await fetchPaperSourceUrl(id);
      if (!url) return;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = papers.find((paper) => paper.id === id)?.sourceName || 'paper.docx';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setError(examErrorMessage(err, t));
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col gap-4">
        <div className="wc-card flex flex-col items-start gap-3 p-6">
          <span className="flex h-12 w-12 items-center justify-center rounded-[var(--r-md)] bg-[var(--wa-2)] text-[var(--wa-11)]">
            <Icon name="lock" size={22} />
          </span>
          <h2 className="text-lg font-bold text-[var(--wn-12)]">{t.signInTitle}</h2>
          <p className="max-w-prose text-sm leading-relaxed text-[var(--wn-10)]">{t.signInBody}</p>
          <button type="button" className="wc-btn wc-btn-primary" onClick={() => void signInWithGoogle()}>
            <Icon name="user" size={16} />
            {t.signIn}
          </button>
          <button type="button" className="wc-btn wc-btn-ghost wc-btn-sm" onClick={onExit}>
            <Icon name="arrowLeft" size={15} />
            {t.back}
          </button>
        </div>
      </div>
    );
  }

  if (draft) {
    return (
      <ExamEditorPanel
        draft={draft}
        onCancel={() => setDraft(null)}
        onSaved={() => {
          setDraft(null);
          setNotice(t.editor.saved);
          setTab('library');
          void loadPapers();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {([
            ['library', t.tabs.library],
            ['mix', t.tabs.mix],
            ['history', t.tabs.history],
          ] as [Tab, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`wc-btn wc-btn-sm ${tab === value ? 'wc-btn-primary' : 'wc-btn-ghost'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="wc-btn wc-btn-ghost wc-btn-sm" onClick={onExit}>
          <Icon name="arrowLeft" size={15} />
          {t.back}
        </button>
      </div>

      {notice && (
        <p className="rounded-[var(--r-md)] border border-[var(--wn-4)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--wn-11)]">
          {notice}
        </p>
      )}

      {tab === 'library' && (
        <ExamLibraryPanel
          papers={papers}
          loading={loading}
          error={error}
          onRefresh={() => void loadPapers()}
          onOpen={(id) => void openPaper(id)}
          onDraft={(next) => {
            setNotice('');
            setDraft(next);
          }}
          onDelete={removePaper}
          onDownloadSource={(id) => void downloadSource(id)}
        />
      )}

      {tab === 'mix' && <ExamMixPanel papers={papers} onGenerated={() => setHistoryKey((key) => key + 1)} />}

      {tab === 'history' && (
        <ExamHistoryPanel refreshKey={historyKey} onChanged={() => setHistoryKey((key) => key + 1)} />
      )}
    </div>
  );
};
