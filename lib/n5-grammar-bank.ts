import { N5_GRAMMAR_ITEMS, N5GrammarExample, N5GrammarItem, N5GrammarQuizPrompt } from './n5-grammar-data';
import { N5_GRAMMAR_BANK_1 } from './n5-grammar-bank-1';
import { N5_GRAMMAR_BANK_2 } from './n5-grammar-bank-2';
import { N5_GRAMMAR_BANK_3 } from './n5-grammar-bank-3';
import type { GrammarBankChunk } from './n5-grammar-bank-types';

const ALL_CHUNKS: Record<string, GrammarBankChunk> = {
  ...N5_GRAMMAR_BANK_1,
  ...N5_GRAMMAR_BANK_2,
  ...N5_GRAMMAR_BANK_3,
};

function normSentence(s: string): string {
  return s.replace(/\s+/g, '').replace(/[。、．，.?!！？]/g, '').trim();
}

export const EXPANDED_N5_GRAMMAR_ITEMS: N5GrammarItem[] = N5_GRAMMAR_ITEMS.map((item) => {
  const chunk = ALL_CHUNKS[item.id];
  if (!chunk) return item;

  const seenQuiz = new Set<string>(item.quizItems.map((q) => normSentence(q.sentenceWithBlank)));
  const mergedQuiz: N5GrammarQuizPrompt[] = [...item.quizItems];

  for (const [sentenceWithBlank, romajiHint, translation, correct, distractors, note] of chunk.quiz) {
    const key = normSentence(sentenceWithBlank);
    if (!key || seenQuiz.has(key)) continue;
    seenQuiz.add(key);
    mergedQuiz.push({
      sentenceWithBlank,
      romajiHint,
      translation,
      correct,
      distractors,
      note,
    });
  }

  const seenExamples = new Set<string>(item.examples.map((e) => normSentence(e.jp)));
  const mergedExamples: N5GrammarExample[] = [...item.examples];

  for (const [jp, romaji, id] of chunk.examples) {
    const key = normSentence(jp);
    if (!key || seenExamples.has(key)) continue;
    seenExamples.add(key);
    mergedExamples.push({ jp, romaji, id });
  }

  return {
    ...item,
    examples: mergedExamples,
    quizItems: mergedQuiz,
  };
});
