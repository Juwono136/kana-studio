export type CompactGrammarQuizRow = [
  sentenceWithBlank: string,
  romajiHint: string,
  translation: string,
  correct: string,
  distractors: [string, string, string],
  note: string,
];

export type CompactGrammarExampleRow = [jp: string, romaji: string, id: string];

export interface GrammarBankChunk {
  quiz: CompactGrammarQuizRow[];
  examples: CompactGrammarExampleRow[];
}
