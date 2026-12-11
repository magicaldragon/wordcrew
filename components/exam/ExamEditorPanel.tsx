import React, { useState } from 'react';
import { Icon } from '../Icon';
import { useT } from '../../i18n/useT';
import type { Dictionary } from '../../i18n/types';
import { EXAM_LEVELS, savePaper, uploadPaperSource, type ExamPaper, type ExamQuestion } from '../../services/examBank';
import { emptyQuestion, examErrorMessage, LETTERS, type ExamDraft } from './examDraft';

interface ExamEditorPanelProps {
  draft: ExamDraft;
  onSaved: () => void;
  onCancel: () => void;
}

const warningText = (warning: string, t: Dictionary['examMixer']): string => {
  const [key, value] = warning.split(':');
  if (key === 'noQuestions') return t.editor.warnings.noQuestions;
  if (key === 'missingChoices') return t.editor.warnings.missingChoices(Number(value) || 0);
  if (key === 'missingAnswer') return t.editor.warnings.missingAnswer(Number(value) || 0);
  return '';
};

/**
 * The review step. Parsing is never trusted blindly: every question is editable here,
 * and the labels set on this screen are exactly what the matrix later filters on.
 */
export const ExamEditorPanel: React.FC<ExamEditorPanelProps> = ({ draft, onSaved, onCancel }) => {
  const t = useT('examMixer');
  const [paper, setPaper] = useState<ExamPaper>(draft.paper);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const patch = (changes: Partial<ExamPaper>) => setPaper((current) => ({ ...current, ...changes }));

  const patchQuestion = (id: string, changes: Partial<ExamQuestion>) =>
    setPaper((current) => ({
      ...current,
      questions: current.questions.map((question) =>
        question.id === id ? { ...question, ...changes } : question,
      ),
    }));

  const setChoice = (question: ExamQuestion, index: number, value: string) => {
    const choices = question.choices.map((choice, position) => (position === index ? value : choice));
    patchQuestion(question.id, { choices });
  };

  const addChoice = (question: ExamQuestion) => {
    if (question.choices.length >= LETTERS.length) return;
    patchQuestion(question.id, { choices: [...question.choices, ''] });
  };

  const removeChoice = (question: ExamQuestion, index: number) => {
    if (question.choices.length <= 2) return;
    const choices = question.choices.filter((_, position) => position !== index);
    // Keep the answer pointing at the same option after the removal.
    let answer = question.answer;
    if (index === answer) answer = -1;
    else if (index < answer) answer -= 1;
    patchQuestion(question.id, { choices, answer });
  };

  const removeQuestion = (id: string) =>
    setPaper((current) => ({
      ...current,
      questions: current.questions.filter((question) => question.id !== id),
    }));

  const save = async () => {
    setError('');
    if (!paper.title.trim()) {
      setError(t.editor.noTitle);
      return;
    }
    if (paper.questions.length === 0) {
      setError(t.editor.noQuestions);
      return;
    }
    const incomplete = paper.questions.some((question) => {
      const filled = question.choices.filter((choice) => choice.trim()).length;
      return !question.prompt.trim() || filled < 2 || question.answer < 0 || question.answer >= question.choices.length;
    });
    if (incomplete) {
      setError(t.editor.incomplete);
      return;
    }

    setSaving(true);
    try {
      const cleaned: ExamPaper = {
        ...paper,
        title: paper.title.trim(),
        subject: paper.subject.trim(),
        grade: paper.grade.trim(),
        questions: paper.questions.map((question) => ({
          ...question,
          prompt: question.prompt.trim(),
          choices: question.choices.map((choice) => choice.trim()),
          chapter: question.chapter.trim(),
          topic: question.topic.trim(),
        })),
        updatedAt: Date.now(),
      };
      const saved = await savePaper(cleaned);
      // The original file is a convenience, not the source of truth: a failed upload
      // must not block saving the questions the teacher just reviewed.
      if (draft.sourceFile) {
        try {
          await uploadPaperSource(saved.id, draft.sourceFile);
        } catch {
          /* ignore — the parsed paper is already stored */
        }
      }
      onSaved();
    } catch (err) {
      setError(examErrorMessage(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="wc-card flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--wn-12)]">{t.editor.heading}</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-[var(--wn-10)]">{t.editor.hint}</p>
          </div>
          <button type="button" className="wc-btn wc-btn-ghost wc-btn-sm" onClick={onCancel}>
            <Icon name="arrowLeft" size={15} />
            {t.editor.cancel}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 sm:col-span-3">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.paperTitle}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-base"
              value={paper.title}
              placeholder={t.editor.untitled}
              onChange={(event) => patch({ title: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.subject}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-base"
              value={paper.subject}
              onChange={(event) => patch({ subject: event.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.grade}</span>
            <input
              className="futuristic-input w-full px-3 py-2 text-base"
              value={paper.grade}
              onChange={(event) => patch({ grade: event.target.value })}
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.sourceFile}</span>
            <span className="truncate text-sm text-[var(--wn-10)]">{paper.origin?.fileName || '—'}</span>
          </div>
        </div>

        {draft.warnings.length > 0 && (
          <ul className="flex flex-col gap-1 rounded-[var(--r-md)] border border-warning-yellow/40 bg-warning-yellow/10 px-3 py-2">
            {draft.warnings.map((warning) => {
              const text = warningText(warning, t);
              return text ? (
                <li key={warning} className="text-sm text-[var(--wn-11)]">
                  {text}
                </li>
              ) : null;
            })}
          </ul>
        )}
      </div>

      {paper.questions.map((question, index) => (
        <div key={question.id} className="wc-card flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--wn-12)]">{t.editor.questionNumber(index + 1)}</h3>
            <button
              type="button"
              className="wc-btn wc-btn-ghost wc-btn-sm text-danger-red"
              onClick={() => removeQuestion(question.id)}
              disabled={paper.questions.length <= 1}
            >
              <Icon name="close" size={15} />
              {t.editor.remove}
            </button>
          </div>

          <textarea
            className="futuristic-input min-h-16 w-full px-3 py-2 text-sm leading-relaxed"
            value={question.prompt}
            placeholder={t.editor.prompt}
            onChange={(event) => patchQuestion(question.id, { prompt: event.target.value })}
          />

          <div className="flex flex-col gap-2">
            {question.choices.map((choice, choiceIndex) => (
              <div key={choiceIndex} className="flex items-center gap-2">
                <label className="flex shrink-0 cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name={`answer-${question.id}`}
                    checked={question.answer === choiceIndex}
                    onChange={() => patchQuestion(question.id, { answer: choiceIndex })}
                    aria-label={t.editor.correct}
                  />
                  <span className="w-4 text-sm font-bold text-[var(--wn-10)]">{LETTERS[choiceIndex]}</span>
                </label>
                <input
                  className="futuristic-input w-full px-3 py-1.5 text-sm"
                  value={choice}
                  placeholder={t.editor.choice(LETTERS[choiceIndex] ?? '')}
                  onChange={(event) => setChoice(question, choiceIndex, event.target.value)}
                />
                {question.choices.length > 2 && (
                  <button
                    type="button"
                    className="wc-btn wc-btn-ghost wc-btn-sm shrink-0"
                    onClick={() => removeChoice(question, choiceIndex)}
                    aria-label={t.editor.removeChoice}
                  >
                    <Icon name="close" size={14} />
                  </button>
                )}
              </div>
            ))}
            {question.choices.length < LETTERS.length && (
              <button
                type="button"
                className="wc-btn wc-btn-ghost wc-btn-sm self-start"
                onClick={() => addChoice(question)}
              >
                <Icon name="plus" size={14} />
                {t.editor.addChoice}
              </button>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.chapter}</span>
              <input
                className="futuristic-input w-full px-3 py-1.5 text-sm"
                value={question.chapter}
                placeholder={t.editor.chapterPlaceholder}
                onChange={(event) => patchQuestion(question.id, { chapter: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.topic}</span>
              <input
                className="futuristic-input w-full px-3 py-1.5 text-sm"
                value={question.topic}
                placeholder={t.editor.topicPlaceholder}
                onChange={(event) => patchQuestion(question.id, { topic: event.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--wn-9)]">{t.editor.level}</span>
              <select
                className="futuristic-input w-full px-3 py-1.5 text-sm"
                value={question.level}
                onChange={(event) => patchQuestion(question.id, { level: event.target.value as ExamQuestion['level'] })}
              >
                {EXAM_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {t.levels[level]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      ))}

      <div className="wc-card flex flex-col gap-3 p-4">
        <button
          type="button"
          className="wc-btn wc-btn-secondary self-start"
          onClick={() => patch({ questions: [...paper.questions, emptyQuestion()] })}
        >
          <Icon name="plus" size={16} />
          {t.editor.addQuestion}
        </button>
        {error && <p className="text-sm text-danger-red">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="wc-btn wc-btn-ghost" onClick={onCancel} disabled={saving}>
            {t.editor.cancel}
          </button>
          <button type="button" className="wc-btn wc-btn-primary" onClick={() => void save()} disabled={saving}>
            <Icon name="save" size={16} />
            {saving ? t.editor.saving : t.editor.save}
          </button>
        </div>
      </div>
    </div>
  );
};
