import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icon';
import { useT } from '../../i18n/useT';
import {
  EXAM_LEVELS,
  fetchPaper,
  makeExamId,
  saveJob,
  type ExamDocMeta,
  type ExamJob,
  type ExamPaper,
  type MatrixRow,
  type MixSettings,
  type PaperSummary,
  type VariantDoc,
} from '../../services/examBank';
import {
  availableChapters,
  buildVariants,
  collectPool,
  matrixTotal,
  questionsOfPaper,
  resolveCodes,
  selectByMatrix,
  type BankQuestion,
} from '../../services/examMix';
import { buildAnswerKeyDocx, buildExamDocx, downloadBlob, safeFilename } from '../../services/examDocx';
import { examErrorMessage } from './examDraft';

interface ExamMixPanelProps {
  papers: PaperSummary[];
  onGenerated: () => void;
}

const LETTERS = 'ABCDEFGH';

const newRow = (): MatrixRow => ({
  id: makeExamId(),
  chapter: '',
  level: 'any',
  count: 10,
});

export const ExamMixPanel: React.FC<ExamMixPanelProps> = ({ papers, onGenerated }) => {
  const t = useT('examMixer');
  const [mode, setMode] = useState<'variant' | 'merge'>('variant');
  const [variantPaperId, setVariantPaperId] = useState('');
  const [excluded, setExcluded] = useState<string[]>([]);
  const [poolPapers, setPoolPapers] = useState<ExamPaper[]>([]);
  const [poolLoading, setPoolLoading] = useState(false);
  const [rows, setRows] = useState<MatrixRow[]>([newRow()]);
  const [settings, setSettings] = useState<MixSettings>({ shuffleQuestions: true, shuffleChoices: true });
  const [codeInput, setCodeInput] = useState('101');
  const [codeCount, setCodeCount] = useState(4);
  const [meta, setMeta] = useState<ExamDocMeta>({
    title: '',
    subject: '',
    grade: '',
    school: '',
    teacher: '',
    durationMinutes: 45,
    instructions: '',
  });
  const [variants, setVariants] = useState<VariantDoc[] | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Merge mode needs the questions themselves, not just the shelf summaries: the matrix
  // lists real chapters and picks real questions. The library is small by design, so
  // loading it once when the mode opens is cheaper than a per-paper drill-down.
  useEffect(() => {
    if (mode !== 'merge' || papers.length === 0) return;
    let cancelled = false;
    setPoolLoading(true);
    void Promise.all(papers.map((paper) => fetchPaper(paper.id)))
      .then((loaded) => {
        if (!cancelled) setPoolPapers(loaded);
      })
      .catch((err) => {
        if (!cancelled) setError(examErrorMessage(err, t));
      })
      .finally(() => {
        if (!cancelled) setPoolLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, papers, t]);

  useEffect(() => {
    if (mode !== 'variant' || !variantPaperId) return;
    const paper = papers.find((item) => item.id === variantPaperId);
    if (!paper) return;
    setMeta((current) => ({
      ...current,
      title: current.title || paper.title,
      subject: current.subject || paper.subject,
      grade: current.grade || paper.grade,
    }));
  }, [mode, variantPaperId, papers]);

  const codes = useMemo(() => resolveCodes(codeInput, codeCount), [codeInput, codeCount]);
  const chapters = useMemo(() => availableChapters(poolPapers), [poolPapers]);
  const total = matrixTotal(rows);

  const updateRow = (id: string, changes: Partial<MatrixRow>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...changes } : row)));

  const generate = async () => {
    setError('');
    setNotice('');

    if (codes.length === 0) {
      setError(t.mix.needCodes);
      return;
    }
    if (!settings.shuffleQuestions && !settings.shuffleChoices) {
      setError(t.mix.noShuffle);
      return;
    }

    setBusy(true);
    try {
      let bankQuestions: BankQuestion[] = [];

      if (mode === 'variant') {
        if (!variantPaperId) {
          setError(t.mix.needPaper);
          return;
        }
        bankQuestions = questionsOfPaper(await fetchPaper(variantPaperId));
      } else {
        const included = poolPapers.filter((paper) => !excluded.includes(paper.id));
        if (included.length === 0) {
          setError(t.mix.needPapers);
          return;
        }
        if (rows.filter((row) => row.count > 0).length === 0) {
          bankQuestions = collectPool(included);
        } else {
          const seed = Date.now();
          const result = selectByMatrix(included, rows, seed);
          if (result.shortages.length > 0) {
            setError(
              result.shortages
                .map((shortage) =>
                  t.mix.matrixShortage(
                    shortage.row.chapter,
                    shortage.row.level === 'any' ? t.levelAny : t.levels[shortage.row.level],
                    shortage.wanted,
                    shortage.found,
                  ),
                )
                .join(' '),
            );
            return;
          }
          bankQuestions = result.questions;
        }
      }

      if (bankQuestions.length === 0) {
        setError(t.mix.needQuestions);
        return;
      }

      const seed = Date.now();
      const built = buildVariants(bankQuestions, codes, settings, seed);
      setVariants(built);
      setPreviewIndex(0);

      const job: ExamJob = {
        id: makeExamId(),
        title: meta.title || (mode === 'variant' ? papers.find((paper) => paper.id === variantPaperId)?.title ?? 'Exam' : 'Exam'),
        kind: mode,
        codes,
        questionCount: bankQuestions.length,
        createdAt: seed,
        payload: {
          settings,
          variants: built,
          meta,
          matrix: mode === 'merge' ? rows : undefined,
          createdAt: seed,
        },
      };

      try {
        await saveJob(job);
        setNotice(t.mix.savedHistory);
        onGenerated();
      } catch (err) {
        // The paper is already generated and downloadable; only history failed.
        setError(examErrorMessage(err, t));
      }
    } catch (err) {
      setError(examErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const download = async (variant: VariantDoc, kind: 'exam' | 'key') => {
    setDownloading(`${variant.code}:${kind}`);
    try {
      const blob = kind === 'exam' ? await buildExamDocx(variant, meta) : await buildAnswerKeyDocx(variant, meta);
      const suffix = kind === 'key' ? '-dapan' : '';
      downloadBlob(blob, `${safeFilename(meta.title)}-${safeFilename(variant.code)}${suffix}.docx`);
    } catch {
      setError(t.errors.generic);
    } finally {
      setDownloading('');
    }
  };

  const downloadAll = async () => {
    if (!variants) return;
    for (const variant of variants) {
      // Sequential on purpose: browsers throttle parallel downloads.
      // eslint-disable-next-line no-await-in-loop
      await download(variant, 'exam');
    }
  };

  const preview = variants && variants[previewIndex];

  return (
    <div className="flex flex-col gap-4">
      <div className="wc-card flex flex-col gap-3 p-4">
        <h2 className="text-lg font-bold text-[var(--wn-12)]">{t.mix.heading}</h2>
        <div className="flex flex-wrap gap-2">
          {(['variant', 'merge'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setMode(value);
                setVariants(null);
              }}
              className={`wc-btn wc-btn-sm ${mode === value ? 'wc-btn-primary' : 'wc-btn-secondary'}`}
            >
              {value === 'variant' ? t.mix.modeVariant : t.mix.modeMerge}
            </button>
          ))}
        </div>
        <p className="text-sm leading-relaxed text-[var(--wn-10)]">
          {mode === 'variant' ? t.mix.variantHint : t.mix.mergeHint}
        </p>
      </div>

      {mode === 'variant' ? (
        <div className="wc-card flex flex-col gap-3 p-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.sourcePaper}</span>
            <select
              className="futuristic-input w-full px-3 py-2 text-base"
              value={variantPaperId}
              onChange={(event) => setVariantPaperId(event.target.value)}
            >
              <option value="">{t.mix.pickPaper}</option>
              {papers.map((paper) => (
                <option key={paper.id} value={paper.id}>
                  {paper.title} · {t.library.questionCount(paper.questionCount)}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="wc-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.pickPapers}</span>
            {poolLoading && <span className="text-xs text-[var(--wn-9)]">{t.editor.parsing}</span>}
          </div>
          <ul className="flex flex-col gap-2">
            {papers.map((paper) => (
              <li key={paper.id}>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--wn-11)]">
                  <input
                    type="checkbox"
                    checked={!excluded.includes(paper.id)}
                    onChange={(event) =>
                      setExcluded((current) =>
                        event.target.checked
                          ? current.filter((id) => id !== paper.id)
                          : [...current, paper.id],
                      )
                    }
                  />
                  <span className="truncate">{paper.title}</span>
                  <span className="ml-auto shrink-0 text-xs text-[var(--wn-9)]">
                    {t.library.questionCount(paper.questionCount)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}

      {mode === 'merge' && (
        <div className="wc-card flex flex-col gap-3 p-4">
          <div>
            <h3 className="text-base font-bold text-[var(--wn-12)]">{t.mix.matrixHeading}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[var(--wn-10)]">{t.mix.matrixHint}</p>
          </div>

          <div className="flex flex-col gap-2">
            {rows.map((row) => (
              <div key={row.id} className="grid gap-2 sm:grid-cols-[1fr_1fr_6rem_auto]">
                <select
                  className="futuristic-input w-full px-2 py-1.5 text-sm"
                  value={row.chapter}
                  onChange={(event) => updateRow(row.id, { chapter: event.target.value })}
                  aria-label={t.mix.matrixChapter}
                >
                  <option value="">{t.mix.matrixAny}</option>
                  {chapters.map((chapter) => (
                    <option key={chapter} value={chapter}>
                      {chapter}
                    </option>
                  ))}
                </select>
                <select
                  className="futuristic-input w-full px-2 py-1.5 text-sm"
                  value={row.level}
                  onChange={(event) => updateRow(row.id, { level: event.target.value as MatrixRow['level'] })}
                  aria-label={t.mix.matrixLevel}
                >
                  <option value="any">{t.levelAny}</option>
                  {EXAM_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {t.levels[level]}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  className="futuristic-input w-full px-2 py-1.5 text-sm"
                  value={row.count}
                  onChange={(event) => updateRow(row.id, { count: Number(event.target.value) })}
                  aria-label={t.mix.matrixCount}
                />
                <button
                  type="button"
                  className="wc-btn wc-btn-ghost wc-btn-sm"
                  onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                  aria-label={t.mix.matrixRemove}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="wc-btn wc-btn-secondary wc-btn-sm" onClick={() => setRows((current) => [...current, newRow()])}>
              <Icon name="plus" size={14} />
              {t.mix.matrixAdd}
            </button>
            <span className="text-sm text-[var(--wn-10)]">{t.mix.matrixTotalLabel(total)}</span>
          </div>
        </div>
      )}

      <div className="wc-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-[var(--wn-11)]">
            <input
              type="checkbox"
              checked={settings.shuffleQuestions}
              onChange={(event) => setSettings((current) => ({ ...current, shuffleQuestions: event.target.checked }))}
            />
            {t.mix.shuffleQuestions}
          </label>
          <label className="flex items-center gap-2 text-sm text-[var(--wn-11)]">
            <input
              type="checkbox"
              checked={settings.shuffleChoices}
              onChange={(event) => setSettings((current) => ({ ...current, shuffleChoices: event.target.checked }))}
            />
            {t.mix.shuffleChoices}
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.codesLabel}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-base"
              value={codeInput}
              onChange={(event) => setCodeInput(event.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.count}</span>
            <input
              type="number"
              min={1}
              max={50}
              className="futuristic-input w-full px-3 py-2 text-base"
              value={codeCount}
              onChange={(event) => setCodeCount(Number(event.target.value))}
            />
          </label>
        </div>
        <p className="text-xs leading-relaxed text-[var(--wn-9)]">{t.mix.codesHint}</p>
        <p className="text-sm font-medium text-[var(--wn-11)]">{t.mix.codesPreview(codes.join(', '))}</p>
      </div>

      <div className="wc-card flex flex-col gap-3 p-4">
        <h3 className="text-base font-bold text-[var(--wn-12)]">{t.mix.metaHeading}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaTitle}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-base"
              value={meta.title}
              onChange={(event) => setMeta((current) => ({ ...current, title: event.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaSubject}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.subject}
              onChange={(event) => setMeta((current) => ({ ...current, subject: event.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaGrade}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.grade}
              onChange={(event) => setMeta((current) => ({ ...current, grade: event.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaSchool}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.school}
              onChange={(event) => setMeta((current) => ({ ...current, school: event.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaTeacher}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.teacher}
              onChange={(event) => setMeta((current) => ({ ...current, teacher: event.target.value }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaDuration}</span>
            <input
              type="number"
              min={0}
              max={600}
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.durationMinutes}
              onChange={(event) => setMeta((current) => ({ ...current, durationMinutes: Number(event.target.value) }))}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.mix.metaInstructions}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-sm"
              value={meta.instructions}
              onChange={(event) => setMeta((current) => ({ ...current, instructions: event.target.value }))}
            />
          </label>
        </div>
      </div>

      <div className="wc-card flex flex-col gap-3 p-4">
        {error && <p className="text-sm text-danger-red">{error}</p>}
        {notice && <p className="text-sm text-[var(--wn-10)]">{notice}</p>}
        <button type="button" className="wc-btn wc-btn-primary self-start" onClick={() => void generate()} disabled={busy}>
          <Icon name="shuffle" size={16} />
          {busy ? t.mix.generating : t.mix.generate}
        </button>
      </div>

      {variants && variants.length > 0 && (
        <div className="wc-card flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[var(--wn-12)]">{t.mix.preview}</h3>
            <button type="button" className="wc-btn wc-btn-secondary wc-btn-sm" onClick={() => void downloadAll()}>
              <Icon name="save" size={15} />
              {t.mix.downloadAll}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {variants.map((variant, index) => (
              <button
                key={variant.code}
                type="button"
                onClick={() => setPreviewIndex(index)}
                className={`wc-btn wc-btn-sm ${previewIndex === index ? 'wc-btn-primary' : 'wc-btn-secondary'}`}
              >
                {variant.code}
              </button>
            ))}
          </div>

          {preview && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="wc-btn wc-btn-secondary wc-btn-sm"
                  onClick={() => void download(preview, 'exam')}
                  disabled={Boolean(downloading)}
                >
                  <Icon name="save" size={15} />
                  {t.mix.downloadExam}
                </button>
                <button
                  type="button"
                  className="wc-btn wc-btn-ghost wc-btn-sm"
                  onClick={() => void download(preview, 'key')}
                  disabled={Boolean(downloading)}
                >
                  <Icon name="list" size={15} />
                  {t.mix.downloadKey}
                </button>
              </div>

              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">
                {t.mix.previewTitle(preview.code)}
              </p>
              <ol className="flex flex-col gap-3">
                {preview.questions.map((question, index) => (
                  <li key={`${preview.code}-${index}`}>
                    <p className="text-sm font-medium text-[var(--wn-12)]">
                      {t.mix.questionLabel(index + 1)}. {question.prompt}
                    </p>
                    <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                      {question.choices.map((choice, choiceIndex) => (
                        <li
                          key={choiceIndex}
                          className={`text-sm ${
                            choiceIndex === question.answer
                              ? 'font-semibold text-[var(--wn-12)]'
                              : 'text-[var(--wn-10)]'
                          }`}
                        >
                          {LETTERS[choiceIndex]}. {choice}
                          {choiceIndex === question.answer ? ' ✓' : ''}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
};
