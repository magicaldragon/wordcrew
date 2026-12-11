/**
 * Word bank + round builder for Claw Words.
 *
 * A round shows one Vietnamese meaning on the projector and floats four English words
 * in bubbles; exactly one of them is the meaning's word. Decoys are real words from the
 * same CEFR packs, never a word whose Vietnamese meaning matches the prompt (so "dad"
 * and "father" can never both be valid for "bố").
 */

import { cefrWordLists } from '../../cefrWordLists';
import { getHintMeaning } from '../../vietnameseMeanings';

export interface ClawWordEntry {
  word: string;
  meaning: string;
}

export interface ClawPreparedRound {
  meaning: string;
  options: { id: string; text: string }[];
  correctId: string;
  answer: string;
}

const MAX_OPTION_LENGTH = 18;

const buildBank = (): ClawWordEntry[] => {
  const seenWords = new Set<string>();
  const bank: ClawWordEntry[] = [];

  for (const categories of Object.values(cefrWordLists)) {
    const buckets = [
      categories.nouns,
      categories.verbs,
      categories.adjectives,
      categories.phrasalVerbs ?? [],
    ];
    for (const bucket of buckets) {
      for (const raw of bucket) {
        const word = raw.trim();
        const key = word.toLowerCase();
        if (!word || seenWords.has(key)) continue;
        if (word.length > MAX_OPTION_LENGTH) continue;
        const meaning = getHintMeaning(word);
        if (!meaning) continue;
        seenWords.add(key);
        bank.push({ word, meaning: meaning.trim() });
      }
    }
  }

  return bank;
};

let cachedBank: ClawWordEntry[] | null = null;

export const getClawWordBank = (): ClawWordEntry[] => {
  if (!cachedBank) cachedBank = buildBank();
  return cachedBank;
};

const shuffle = <T,>(items: readonly T[]): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/**
 * Builds `count` rounds. Targets and prompts are unique inside the run, and every round
 * carries four distinct English words with exactly one matching the prompt.
 */
export const buildClawRounds = (count: number): ClawPreparedRound[] => {
  const bank = getClawWordBank();
  const targets = shuffle(bank);
  const rounds: ClawPreparedRound[] = [];
  const usedPrompts = new Set<string>();

  for (const target of targets) {
    if (rounds.length >= count) break;
    if (usedPrompts.has(target.meaning)) continue;

    const decoys: ClawWordEntry[] = [];
    const usedWords = new Set<string>([target.word.toLowerCase()]);
    for (const candidate of shuffle(bank)) {
      if (decoys.length >= 3) break;
      const wordKey = candidate.word.toLowerCase();
      if (usedWords.has(wordKey)) continue;
      // A different word with the same gloss would be a second right answer.
      if (candidate.meaning === target.meaning) continue;
      usedWords.add(wordKey);
      decoys.push(candidate);
    }
    if (decoys.length < 3) continue;

    usedPrompts.add(target.meaning);
    const entries = shuffle([
      { entry: target, correct: true },
      ...decoys.map((entry) => ({ entry, correct: false })),
    ]);
    const options = entries.map((item, index) => ({
      id: `o${index}`,
      text: item.entry.word,
    }));
    const correctIndex = entries.findIndex((item) => item.correct);

    rounds.push({
      meaning: target.meaning,
      options,
      correctId: options[correctIndex].id,
      answer: target.word,
    });
  }

  return rounds;
};
