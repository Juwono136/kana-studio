import {
  HIRAGANA_ITEMS,
  KATAKANA_ITEMS,
  KANA_WORDS,
  KANA_SENTENCES,
  KanaItem,
  KanaScript,
  KanaSentence,
  KanaWord,
} from './kana-data';
import {
  ALL_EXERCISE_FORMATS,
  ExerciseFormat,
  QuizAnswerRecord,
  QuizConfig,
  QuizDifficulty,
  normalizeDifficulty,
  normalizeExerciseFormats,
} from './cookie-session';
import {
  ConceptTracker,
  FormatBag,
  PromptGuard,
  SmartDeck,
  SubVariantRotator,
  normalizePromptKey,
  normalizeSurfaceKey,
  shuffleArray,
} from './deck-scheduler';
import { EXTRA_KANA_SENTENCES, EXTRA_KANA_WORDS } from './kana-extra-bank';

const EXPANDED_KANA_WORDS: KanaWord[] = (() => {
  const seen = new Set(KANA_WORDS.map((w) => w.kana));
  const out = [...KANA_WORDS];
  for (const w of EXTRA_KANA_WORDS) {
    if (!seen.has(w.kana)) {
      seen.add(w.kana);
      out.push(w);
    }
  }
  return out;
})();

const EXPANDED_KANA_SENTENCES: KanaSentence[] = (() => {
  const seen = new Set(KANA_SENTENCES.map((s) => normalizeSurfaceKey(s.kana)));
  const out = [...KANA_SENTENCES];
  for (const s of EXTRA_KANA_SENTENCES) {
    const k = normalizeSurfaceKey(s.kana);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out;
})();

export interface PriorAnswerSeedRecord {
  id: string;
  prompt: string;
  correctAnswer?: string;
}

export interface DeckInitSeed {
  answeredRecords?: Array<
    Pick<QuizAnswerRecord, 'id' | 'prompt' | 'questionType' | 'exerciseFormat'> & {
      isCorrect?: boolean;
    }
  >;
  priorPrompts?: string[];
  priorRecords?: PriorAnswerSeedRecord[];
  masteredIds?: string[];
}

export interface MatchPairItem {
  id: string;
  left: string;
  right: string;
  speak?: string;
}

export interface WordChoiceItem {
  text: string;
  sub?: string;
  speak?: string;
}

export interface BankToken {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  format: ExerciseFormat;
  questionType: 'char' | 'word' | 'sentence' | 'vocab' | 'kanji' | 'bunpou';
  script: KanaScript | 'mixed' | 'n5';
  category: string;
  questionLabel: string;
  instruction: string;
  prompt: string;
  promptSub?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  speakText: string;
  matchPairs?: MatchPairItem[];
  wordChoices?: WordChoiceItem[];
  bankTokens?: BankToken[];
  correctTokens?: string[];
  sentenceParts?: [string, string];
}

export const EXERCISE_FORMAT_META: Record<
  ExerciseFormat,
  {
    label: string;
    group: 'Pilihan Ganda' | 'Selection & Matching' | 'Word & Sentence Construction';
    desc: string;
  }
> = {
  multiple_choice: {
    label: 'Pilihan Ganda',
    group: 'Pilihan Ganda',
    desc: 'Pilih 1 dari 4 opsi jawaban secara cepat',
  },
  match_pairs: {
    label: 'Match the Pairs',
    group: 'Selection & Matching',
    desc: 'Cocokkan 4 pasangan huruf, kata, atau arti',
  },
  word_selection: {
    label: 'Word Selection',
    group: 'Selection & Matching',
    desc: 'Pilih kartu kata/huruf Jepang yang paling tepat',
  },
  word_bank: {
    label: 'Word Bank / Sentence Building',
    group: 'Word & Sentence Construction',
    desc: 'Susun kata atau kalimat Jepang dari potongan blok kata',
  },
  fill_blank: {
    label: 'Fill in the Blanks',
    group: 'Word & Sentence Construction',
    desc: 'Lengkapi bagian kosong di dalam kalimat atau kata',
  },
  complete_sentence: {
    label: 'Complete the Sentence',
    group: 'Word & Sentence Construction',
    desc: 'Lanjutkan akhir kalimat atau dialog hingga utuh',
  },
  sentence_translation: {
    label: 'Sentence Translation',
    group: 'Word & Sentence Construction',
    desc: 'Susun terjemahan kalimat dari bank kata bahasa Indonesia',
  },
};

export const DIFFICULTY_META: Record<
  QuizDifficulty,
  { label: string; shortLabel: string; desc: string }
> = {
  mixed: {
    label: 'Campur (Semua Level)',
    shortLabel: 'Campur',
    desc: 'Kombinasi acak soal mudah hingga sangat sulit dalam satu sesi.',
  },
  easy: {
    label: 'Mudah',
    shortLabel: 'Mudah',
    desc: 'Materi dasar populer, opsi pembeda jelas, dengan petunjuk bacaan.',
  },
  medium: {
    label: 'Sedang',
    shortLabel: 'Sedang',
    desc: 'Variasi materi dasar hingga menengah dengan pengecoh seimbang.',
  },
  hard: {
    label: 'Sulit',
    shortLabel: 'Sulit',
    desc: 'Karakter/kanji mirip, minim petunjuk romaji, dan lebih banyak pengecoh.',
  },
  very_hard: {
    label: 'Sangat Sulit',
    shortLabel: 'Sangat Sulit',
    desc: 'Tanpa bantuan romaji, pengecoh sangat mirip, dan blok susunan ekstra.',
  },
};

export type ConcreteDifficulty = Exclude<QuizDifficulty, 'mixed'>;

export interface DifficultyParams {
  difficulty: ConcreteDifficulty;
  wordChoiceCount: number;
  bankDistractors: number;
  hideHints: boolean;
  confusableLimit: number;
}

export function resolveQuestionDifficulty(
  configured?: QuizDifficulty
): ConcreteDifficulty {
  const norm = normalizeDifficulty(configured);
  if (norm !== 'mixed') return norm;
  const r = Math.random();
  if (r < 0.25) return 'easy';
  if (r < 0.6) return 'medium';
  if (r < 0.85) return 'hard';
  return 'very_hard';
}

export function getDifficultyParams(diff: ConcreteDifficulty): DifficultyParams {
  switch (diff) {
    case 'easy':
      return {
        difficulty: 'easy',
        wordChoiceCount: 4,
        bankDistractors: 2,
        hideHints: false,
        confusableLimit: 0,
      };
    case 'medium':
      return {
        difficulty: 'medium',
        wordChoiceCount: 4,
        bankDistractors: 3,
        hideHints: false,
        confusableLimit: 1,
      };
    case 'hard':
      return {
        difficulty: 'hard',
        wordChoiceCount: 6,
        bankDistractors: 4,
        hideHints: true,
        confusableLimit: 2,
      };
    case 'very_hard':
      return {
        difficulty: 'very_hard',
        wordChoiceCount: 6,
        bankDistractors: 5,
        hideHints: true,
        confusableLimit: 3,
      };
  }
}

export function withDifficultyLabel(
  baseLabel: string,
  difficulty: ConcreteDifficulty
): string {
  return `${baseLabel} · ${DIFFICULTY_META[difficulty].shortLabel}`;
}

export { shuffleArray };

const EASY_LEANING_FORMATS = new Set<ExerciseFormat>([
  'multiple_choice',
  'word_selection',
  'match_pairs',
]);
const HARD_LEANING_FORMATS = new Set<ExerciseFormat>([
  'word_bank',
  'fill_blank',
  'complete_sentence',
  'sentence_translation',
]);

export function pickNextFormat(
  enabledFormats: ExerciseFormat[] | undefined,
  lastFormat: ExerciseFormat | null,
  difficulty: QuizDifficulty = 'mixed',
  formatWeights?: Partial<Record<ExerciseFormat, number>>,
  secondLastFormat: ExerciseFormat | null = null
): ExerciseFormat {
  const pool = normalizeExerciseFormats(enabledFormats);
  if (pool.length === 1) return pool[0];

  const weights = pool.map((fmt) => {
    let w = formatWeights?.[fmt] ?? 1;
    if (difficulty === 'easy' && EASY_LEANING_FORMATS.has(fmt)) {
      w *= 1.35;
    } else if (
      (difficulty === 'hard' || difficulty === 'very_hard') &&
      HARD_LEANING_FORMATS.has(fmt)
    ) {
      w *= difficulty === 'very_hard' ? 1.45 : 1.3;
    }
    if (lastFormat && fmt === lastFormat) {
      w *= 0.15;
    } else if (secondLastFormat && fmt === secondLastFormat) {
      w *= 0.45;
    }
    return Math.max(0.01, w);
  });

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

const SMALL_COMBINE = new Set([
  'ゃ',
  'ゅ',
  'ょ',
  'ぁ',
  'ぃ',
  'ぅ',
  'ぇ',
  'ぉ',
  'ャ',
  'ュ',
  'ョ',
  'ァ',
  'ィ',
  'ゥ',
  'ェ',
  'ォ',
]);

export function splitKanaMoras(kana: string): string[] {
  const primary = kana.split(/[・\/]/)[0].trim();
  const cleaned = primary.replace(/[。？！、\s]/g, '');
  const chars = Array.from(cleaned);
  const tokens: string[] = [];
  for (const ch of chars) {
    if (SMALL_COMBINE.has(ch) && tokens.length > 0) {
      tokens[tokens.length - 1] += ch;
    } else {
      tokens.push(ch);
    }
  }
  return tokens.filter(Boolean);
}

const JP_PARTICLE_SPLITTER =
  /(は|が|を|に|へ|で|と|も|の|から|まで|より|ので|けど|です|ます|ました|ません|でした|でしたか|ですか|ますか)/g;

export function tokenizeJapaneseSentence(jp: string): string[] {
  const cleaned = jp
    .replace(/[。？！、]/g, ' ')
    .replace(/（[^）]*）/g, ' ')
    .trim();

  const rawWords = cleaned.split(/\s+/).filter(Boolean);
  if (rawWords.length >= 3) {
    return rawWords;
  }

  const expanded: string[] = [];
  for (const word of rawWords) {
    const parts = word.split(JP_PARTICLE_SPLITTER).filter(Boolean);
    expanded.push(...parts);
  }

  const result = expanded.filter(Boolean);
  if (result.length >= 2) {
    return result;
  }

  const moras = splitKanaMoras(cleaned);
  return moras.length > 0 ? moras : [cleaned];
}

export function tokenizeIndonesianSentence(text: string): string[] {
  const cleaned = text
    .replace(/\(.*?\)/g, ' ')
    .replace(/(?<!\d)[.,:]|[.,:](?!\d)|[?!;/"“”']/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  return words.length > 0 ? words : [text.trim()];
}

export function createBankTokens(
  correctTokens: string[],
  distractorPool: string[],
  maxDistractors = 3
): BankToken[] {
  const usedCorrect = new Set(correctTokens.map((t) => t.toLowerCase()));
  const chosenDistractors: string[] = [];

  for (const cand of shuffleArray(distractorPool)) {
    const trimmed = cand.trim();
    if (!trimmed) continue;
    if (usedCorrect.has(trimmed.toLowerCase())) continue;
    if (chosenDistractors.some((d) => d.toLowerCase() === trimmed.toLowerCase())) continue;
    chosenDistractors.push(trimmed);
    if (chosenDistractors.length >= maxDistractors) break;
  }

  const allTexts = shuffleArray([...correctTokens, ...chosenDistractors]);
  return allTexts.map((text, idx) => ({
    id: `tok-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  }));
}

function getAllKanaPool(config: QuizConfig): KanaItem[] {
  let items: KanaItem[] = [];
  if (config.script === 'hiragana') {
    items = [...HIRAGANA_ITEMS];
  } else if (config.script === 'katakana') {
    items = [...KATAKANA_ITEMS];
  } else {
    items = [...HIRAGANA_ITEMS, ...KATAKANA_ITEMS];
  }

  if (config.category !== 'all' && config.category !== 'special') {
    items = items.filter((item) => item.category === config.category);
  } else if (config.category === 'all') {
    const diff = normalizeDifficulty(config.difficulty);
    let tierPool: KanaItem[] = items;
    if (diff === 'easy') {
      tierPool = items.filter((item) => item.category === 'basic');
    } else if (diff === 'medium') {
      tierPool = items.filter(
        (item) =>
          item.category === 'basic' ||
          item.category === 'dakuten' ||
          item.category === 'handakuten'
      );
    } else if (diff === 'hard') {
      tierPool = items.filter(
        (item) =>
          item.category === 'dakuten' ||
          item.category === 'handakuten' ||
          item.category === 'yoon'
      );
    } else if (diff === 'very_hard') {
      tierPool = items.filter(
        (item) =>
          item.category === 'yoon' ||
          (Array.isArray(item.confusables) && item.confusables.length > 0)
      );
    }
    if (tierPool.length >= 28) {
      items = tierPool;
    }
  }
  return items;
}

function getWordPool(config: QuizConfig): KanaWord[] {
  let words = [...EXPANDED_KANA_WORDS];
  if (config.script !== 'mixed' && config.script !== 'n5') {
    words = words.filter((w) => w.script === config.script);
  }
  if (config.category !== 'all') {
    const filtered = words.filter((w) => w.category === config.category);
    if (filtered.length >= 4) {
      words = filtered;
    }
  }

  // Only narrow by mora difficulty if a rich pool (>= 22 words) remains so small categories never loop
  const diff = normalizeDifficulty(config.difficulty);
  if (diff === 'easy') {
    const easyWords = words.filter((w) => splitKanaMoras(w.kana).length <= 3);
    if (easyWords.length >= 22) words = easyWords;
  } else if (diff === 'hard' || diff === 'very_hard') {
    const hardWords = words.filter(
      (w) =>
        splitKanaMoras(w.kana).length >= 3 ||
        w.category === 'yoon' ||
        w.category === 'special' ||
        w.category === 'dakuten'
    );
    if (hardWords.length >= 22) words = hardWords;
  }

  return words;
}

function getSentencePool(config: QuizConfig): KanaSentence[] {
  let sentences = [...EXPANDED_KANA_SENTENCES];
  if (config.script === 'hiragana') {
    sentences = sentences.filter((s) => s.script === 'hiragana');
  } else if (config.script === 'katakana') {
    const katakanaOrMixed = sentences.filter(
      (s) => s.script === 'katakana' || s.script === 'mixed'
    );
    if (katakanaOrMixed.length >= 6) {
      sentences = katakanaOrMixed;
    }
  }

  if (config.category !== 'all') {
    const filtered = sentences.filter((s) => s.category === config.category);
    if (filtered.length >= 4) {
      sentences = filtered;
    }
  }

  // Preserve full category pool unless plenty of sentences remain (>= 18)
  const diff = normalizeDifficulty(config.difficulty);
  if (diff === 'easy') {
    const shortSents = sentences.filter((s) => tokenizeJapaneseSentence(s.kana).length <= 4);
    if (shortSents.length >= 18) sentences = shortSents;
  } else if (diff === 'hard' || diff === 'very_hard') {
    const longSents = sentences.filter((s) => tokenizeJapaneseSentence(s.kana).length >= 4);
    if (longSents.length >= 18) sentences = longSents;
  }

  return sentences;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

interface BuiltKanaQuestion {
  question: QuizQuestion;
  conceptKeys: string[];
  charIds?: string[];
  wordIds?: string[];
  sentenceIds?: string[];
}

function buildCharMcqQuestion(
  item: KanaItem,
  allItems: KanaItem[],
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);
  const scriptName = item.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const categoryName =
    item.category === 'basic'
      ? 'Huruf Dasar'
      : item.category === 'dakuten'
        ? 'Dakuten'
        : item.category === 'handakuten'
          ? 'Handakuten'
          : 'Yōon';

  const dirSlot = rotator.nextIndex(`char-dir:${item.id}`, 2);
  const isKanaToRomaji =
    diff === 'easy' ? dirSlot === 0 || Math.random() < 0.65 : dirSlot === 0;

  const conceptKeys = [`char:${item.id}`, `surf:${item.char}`];

  if (isKanaToRomaji) {
    const candidatePool = allItems.filter(
      (x) => x.romaji !== item.romaji && !item.altRomaji?.includes(x.romaji)
    );
    const distractors: string[] = [];

    if (item.confusables && params.confusableLimit > 0) {
      for (const c of shuffleArray(item.confusables)) {
        if (
          c !== item.romaji &&
          !distractors.includes(c) &&
          distractors.length < params.confusableLimit
        ) {
          distractors.push(c);
        }
      }
    }

    const filteredNonConfusable =
      diff === 'easy' && item.confusables
        ? candidatePool.filter((c) => !item.confusables?.includes(c.romaji))
        : candidatePool;

    for (const candidate of shuffleArray(
      filteredNonConfusable.length >= 3 ? filteredNonConfusable : candidatePool
    )) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(candidate.romaji)) {
        distractors.push(candidate.romaji);
      }
    }

    const options = shuffleArray([item.romaji, ...distractors.slice(0, 3)]);
    return {
      conceptKeys,
      charIds: [item.id],
      question: {
        id: makeId(`q-char-${item.id}`),
        format: 'multiple_choice',
        questionType: 'char',
        script: item.script,
        category: item.category,
        questionLabel: withDifficultyLabel(`Pilihan Ganda · ${scriptName} · ${categoryName}`, diff),
        instruction: 'Pilih bacaan romaji yang tepat untuk huruf berikut:',
        prompt: item.char,
        options,
        correctAnswer: item.romaji,
        explanation: `${item.char} (${scriptName}) dibaca "${item.romaji}". ${item.pronunciationTip} Contoh: ${item.exampleWord.kana} (${item.exampleWord.romaji} — ${item.exampleWord.meaning}).`,
        speakText: item.char,
      },
    };
  }

  const sameScriptPool = allItems.filter(
    (x) => x.script === item.script && x.char !== item.char && x.romaji !== item.romaji
  );
  const distractors: string[] = [];

  if (item.confusables && params.confusableLimit > 0) {
    for (const confRomaji of shuffleArray(item.confusables)) {
      const match = sameScriptPool.find((x) => x.romaji === confRomaji);
      if (
        match &&
        !distractors.includes(match.char) &&
        distractors.length < params.confusableLimit
      ) {
        distractors.push(match.char);
      }
    }
  }

  for (const candidate of shuffleArray(sameScriptPool)) {
    if (distractors.length >= 3) break;
    if (!distractors.includes(candidate.char)) {
      distractors.push(candidate.char);
    }
  }

  const options = shuffleArray([item.char, ...distractors.slice(0, 3)]);
  return {
    conceptKeys,
    charIds: [item.id],
    question: {
      id: makeId(`q-char-${item.id}`),
      format: 'multiple_choice',
      questionType: 'char',
      script: item.script,
      category: item.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda · ${scriptName} · ${categoryName}`, diff),
      instruction: `Pilih huruf ${scriptName} yang tepat untuk bunyi romaji:`,
      prompt: item.romaji,
      options,
      correctAnswer: item.char,
      explanation: `Bunyi "${item.romaji}" dalam ${scriptName} ditulis ${item.char}. ${item.pronunciationTip}`,
      speakText: item.char,
    },
  };
}

function buildWordMcqQuestion(word: KanaWord, diff: ConcreteDifficulty): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);
  const scriptName = word.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const options = shuffleArray([word.romaji, ...word.distractorRomajis]);

  return {
    conceptKeys: [`word:${word.id}`, `surf:${word.kana}`, `mean:${normalizePromptKey(word.meaning)}`],
    wordIds: [word.id],
    question: {
      id: makeId(`q-word-${word.id}`),
      format: 'multiple_choice',
      questionType: 'word',
      script: word.script,
      category: word.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda · Kata ${scriptName}`, diff),
      instruction: 'Pilih pelafalan romaji yang tepat untuk kata berikut:',
      prompt: word.kana,
      promptSub: params.hideHints ? undefined : `Arti: "${word.meaning}"`,
      options,
      correctAnswer: word.romaji,
      explanation: `${word.kana} dibaca "${word.romaji}" yang berarti "${word.meaning}". ${word.tip}`,
      speakText: word.kana,
    },
  };
}

function buildSentenceMcqQuestion(
  sentence: KanaSentence,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);
  const scriptName =
    sentence.script === 'hiragana'
      ? 'Hiragana'
      : sentence.script === 'katakana'
        ? 'Katakana'
        : 'Hiragana & Katakana';

  const dirSlot = rotator.nextIndex(`sent-dir:${sentence.id}`, 2);
  const askMeaning = diff === 'easy' ? dirSlot === 0 || Math.random() < 0.5 : dirSlot === 0;
  const conceptKeys = [
    `sent:${sentence.id}`,
    `stem:${normalizeSurfaceKey(sentence.kana)}`,
    `mean:${normalizePromptKey(sentence.meaning)}`,
  ];

  if (askMeaning) {
    const options = shuffleArray([sentence.meaning, ...sentence.distractorMeanings]);
    return {
      conceptKeys,
      sentenceIds: [sentence.id],
      question: {
        id: makeId(`q-sent-${sentence.id}`),
        format: 'multiple_choice',
        questionType: 'sentence',
        script: sentence.script,
        category: sentence.category,
        questionLabel: withDifficultyLabel(`Pilihan Ganda · Kalimat ${scriptName}`, diff),
        instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kalimat ini:',
        prompt: sentence.kana,
        promptSub: diff === 'easy' ? `Bacaan: ${sentence.romaji}` : undefined,
        options,
        correctAnswer: sentence.meaning,
        explanation: `${sentence.kana} (${sentence.romaji}) berarti "${sentence.meaning}". ${sentence.tip}`,
        speakText: sentence.kana,
      },
    };
  }

  const options = shuffleArray([sentence.romaji, ...sentence.distractorRomajis]);
  return {
    conceptKeys,
    sentenceIds: [sentence.id],
    question: {
      id: makeId(`q-sent-${sentence.id}`),
      format: 'multiple_choice',
      questionType: 'sentence',
      script: sentence.script,
      category: sentence.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda · Kalimat ${scriptName}`, diff),
      instruction: 'Pilih cara baca romaji yang tepat untuk kalimat ini:',
      prompt: sentence.kana,
      promptSub: params.hideHints ? undefined : `Arti: "${sentence.meaning}"`,
      options,
      correctAnswer: sentence.romaji,
      explanation: `${sentence.kana} dibaca "${sentence.romaji}" ("${sentence.meaning}"). ${sentence.tip}`,
      speakText: sentence.kana,
    },
  };
}

function buildKanaMatchPairsQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  charDeck: SmartDeck<KanaItem>,
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  config: QuizConfig,
  diff: ConcreteDifficulty,
  turn: number,
  hotCharIds: Set<string>,
  hotWordIds: Set<string>
): BuiltKanaQuestion {
  const pairs: MatchPairItem[] = [];
  const conceptKeys: string[] = [];
  const charIds: string[] = [];
  const wordIds: string[] = [];

  if (chosenType === 'char' && charDeck.remainingInCycle >= 4) {
    const coolChars = charDeck.coolCount(turn, hotCharIds);
    const pickedChars = charDeck.drawBatch(4, turn, {
      excludeIds: coolChars >= 4 ? hotCharIds : undefined,
      softDeprioritizeIds: hotCharIds,
      canAdd: (item, picked) =>
        !picked.some((p) => p.char === item.char || p.romaji === item.romaji),
    });
    for (const item of pickedChars) {
      charIds.push(item.id);
      conceptKeys.push(`char:${item.id}`, `surf:${item.char}`);
      pairs.push({
        id: item.id,
        left: item.char,
        right: item.romaji,
        speak: item.char,
      });
    }
  }

  if (pairs.length < 4) {
    for (const cid of charIds) {
      const cItem = HIRAGANA_ITEMS.concat(KATAKANA_ITEMS).find((x) => x.id === cid);
      if (cItem) charDeck.deferBackToCycle(cItem);
    }
    pairs.length = 0;
    charIds.length = 0;
    conceptKeys.length = 0;
    const askRomaji = diff === 'very_hard' ? false : Math.random() < 0.5;
    const coolWords = wordDeck.coolCount(turn, hotWordIds);
    const pickedWords =
      wordDeck.remainingInCycle >= 4
        ? wordDeck.drawBatch(4, turn, {
            excludeIds: coolWords >= 4 ? hotWordIds : undefined,
            softDeprioritizeIds: hotWordIds,
            canAdd: (w, picked) => {
              const r = askRomaji ? w.romaji : w.meaning;
              return !picked.some(
                (p) => p.kana === w.kana || (askRomaji ? p.romaji : p.meaning) === r
              );
            },
          })
        : wordDeck.size >= 4
          ? wordDeck.drawBatch(4, turn, {
              excludeIds: coolWords >= 4 ? hotWordIds : undefined,
              softDeprioritizeIds: hotWordIds,
              canAdd: (w, picked) => {
                const r = askRomaji ? w.romaji : w.meaning;
                return !picked.some(
                  (p) => p.kana === w.kana || (askRomaji ? p.romaji : p.meaning) === r
                );
              },
            })
          : shuffleArray(wordPool.length >= 4 ? wordPool : EXPANDED_KANA_WORDS).slice(0, 4);

    for (const w of pickedWords) {
      wordIds.push(w.id);
      conceptKeys.push(`word:${w.id}`, `surf:${w.kana}`, `mean:${normalizePromptKey(w.meaning)}`);
      pairs.push({
        id: w.id,
        left: w.kana,
        right: askRomaji ? w.romaji : w.meaning,
        speak: w.kana,
      });
    }
    if (pairs.length < 4) {
      const fillerPool = shuffleArray(wordPool.length >= 4 ? wordPool : EXPANDED_KANA_WORDS);
      for (const w of fillerPool) {
        if (pairs.length >= 4) break;
        const r = askRomaji ? w.romaji : w.meaning;
        if (pairs.some((p) => p.id === w.id || p.left === w.kana || p.right === r)) continue;
        pairs.push({
          id: w.id,
          left: w.kana,
          right: r,
          speak: w.kana,
        });
      }
    }
  }

  const pairSummary = pairs.map((p) => `${p.left}=${p.right}`).join(', ');
  const isWordPairs = wordIds.length > 0 || pairs.some((p) => p.left.length > 2);

  return {
    conceptKeys,
    charIds,
    wordIds,
    question: {
      id: makeId('q-mp'),
      format: 'match_pairs',
      questionType: isWordPairs ? 'word' : 'char',
      script: config.script === 'n5' ? 'mixed' : config.script,
      category: config.category,
      questionLabel: withDifficultyLabel(
        `Match the Pairs · ${isWordPairs ? 'Kata Kana' : 'Huruf Kana'}`,
        diff
      ),
      instruction: 'Ketuk huruf/kata di sebelah kiri lalu pasangkan dengan bacaan atau arti di sebelah kanan:',
      prompt: pairs.map((p) => p.left).join(' · '),
      promptSub: 'Cocokkan semua 4 pasangan dengan tepat',
      options: pairs.map((p) => `${p.left} = ${p.right}`),
      correctAnswer: pairSummary,
      explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
      speakText: pairs[0]?.speak ?? '',
      matchPairs: pairs,
    },
  };
}

function buildKanaWordSelectionQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  charDeck: SmartDeck<KanaItem>,
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number,
  hotCharIds: Set<string>,
  hotWordIds: Set<string>
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);

  if (chosenType === 'char' && charDeck.size > 0) {
    const target = charDeck.draw(turn, { excludeIds: hotCharIds })!;
    const scriptName = target.script === 'hiragana' ? 'Hiragana' : 'Katakana';
    const sameScript = allKana.filter(
      (x) => x.script === target.script && x.char !== target.char && x.romaji !== target.romaji
    );

    const confusableMatches =
      target.confusables && params.confusableLimit > 0
        ? sameScript.filter((x) => target.confusables?.includes(x.romaji))
        : [];
    const prioritized = [...shuffleArray(confusableMatches), ...shuffleArray(sameScript)];
    const seenChars = new Set<string>([target.char]);
    const distractors: WordChoiceItem[] = [];
    for (const d of prioritized) {
      if (distractors.length >= params.wordChoiceCount - 1) break;
      if (seenChars.has(d.char)) continue;
      seenChars.add(d.char);
      distractors.push({ text: d.char, speak: d.char });
    }

    const choices = shuffleArray([{ text: target.char, speak: target.char }, ...distractors]);

    return {
      conceptKeys: [`char:${target.id}`, `surf:${target.char}`],
      charIds: [target.id],
      question: {
        id: makeId(`q-ws-${target.id}`),
        format: 'word_selection',
        questionType: 'char',
        script: target.script,
        category: target.category,
        questionLabel: withDifficultyLabel(`Word Selection · ${scriptName}`, diff),
        instruction: `Pilih kartu huruf ${scriptName} yang berbunyi:`,
        prompt: target.romaji,
        promptSub: params.hideHints ? undefined : `Contoh kata: "${target.exampleWord.meaning}"`,
        options: choices.map((c) => c.text),
        correctAnswer: target.char,
        explanation: `Bunyi "${target.romaji}" ditulis ${target.char} (${scriptName}). ${target.pronunciationTip}`,
        speakText: target.char,
        wordChoices: choices,
      },
    };
  }

  const target = wordDeck.draw(turn, { excludeIds: hotWordIds }) ?? wordPool[0] ?? EXPANDED_KANA_WORDS[0];
  const sameScriptWords = wordPool.filter((w) => w.id !== target.id && w.kana !== target.kana);
  const fallbackWords = EXPANDED_KANA_WORDS.filter((w) => w.id !== target.id && w.kana !== target.kana);
  const distractorSource =
    sameScriptWords.length >= params.wordChoiceCount - 1 ? sameScriptWords : fallbackWords;
  const others = shuffleArray(distractorSource).slice(0, params.wordChoiceCount - 1);
  const choices = shuffleArray([
    { text: target.kana, speak: target.kana },
    ...others.map((o) => ({ text: o.kana, speak: o.kana })),
  ]);

  return {
    conceptKeys: [
      `word:${target.id}`,
      `surf:${target.kana}`,
      `mean:${normalizePromptKey(target.meaning)}`,
    ],
    wordIds: [target.id],
    question: {
      id: makeId(`q-ws-${target.id}`),
      format: 'word_selection',
      questionType: 'word',
      script: target.script,
      category: target.category,
      questionLabel: withDifficultyLabel(
        `Word Selection · Kata ${target.script === 'hiragana' ? 'Hiragana' : 'Katakana'}`,
        diff
      ),
      instruction: 'Pilih kartu kata bahasa Jepang yang sesuai dengan arti berikut:',
      prompt: target.meaning,
      promptSub: params.hideHints ? undefined : `Pelafalan: [${target.romaji}]`,
      options: choices.map((c) => c.text),
      correctAnswer: target.kana,
      explanation: `"${target.meaning}" ditulis ${target.kana} (${target.romaji}). ${target.tip}`,
      speakText: target.kana,
      wordChoices: choices,
    },
  };
}

function buildKanaWordBankQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number,
  hotWordIds: Set<string>,
  hotSentIds: Set<string>
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);

  if (chosenType === 'sentence' && sentenceDeck.size > 0) {
    const sent = sentenceDeck.draw(turn, { excludeIds: hotSentIds })!;
    const correctTokens = tokenizeJapaneseSentence(sent.kana);
    const distractorSource = sentencePool
      .filter((s) => s.id !== sent.id)
      .flatMap((s) => tokenizeJapaneseSentence(s.kana));
    const bankTokens = createBankTokens(
      correctTokens,
      distractorSource,
      params.bankDistractors
    );

    return {
      conceptKeys: [
        `sent:${sent.id}`,
        `stem:${normalizeSurfaceKey(sent.kana)}`,
        `mean:${normalizePromptKey(sent.meaning)}`,
      ],
      sentenceIds: [sent.id],
      question: {
        id: makeId(`q-wb-${sent.id}`),
        format: 'word_bank',
        questionType: 'sentence',
        script: sent.script,
        category: sent.category,
        questionLabel: withDifficultyLabel('Word Bank / Sentence Building · Kalimat Kana', diff),
        instruction: 'Susun kalimat bahasa Jepang berikut dari blok kata yang tersedia:',
        prompt: sent.meaning,
        promptSub: params.hideHints ? undefined : `Petunjuk bunyi: ${sent.romaji}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: correctTokens.join(' '),
        explanation: `Kalimat yang benar: ${sent.kana} (${sent.romaji}) — "${sent.meaning}". ${sent.tip}`,
        speakText: sent.kana,
        bankTokens,
        correctTokens,
      },
    };
  }

  const word = wordDeck.draw(turn, { excludeIds: hotWordIds }) ?? wordPool[0] ?? EXPANDED_KANA_WORDS[0];
  const correctTokens = splitKanaMoras(word.kana);
  const sameScriptChars = allKana
    .filter((k) => k.script === word.script)
    .map((k) => k.char);
  const bankTokens = createBankTokens(
    correctTokens,
    sameScriptChars,
    params.bankDistractors
  );

  return {
    conceptKeys: [`word:${word.id}`, `surf:${word.kana}`, `mean:${normalizePromptKey(word.meaning)}`],
    wordIds: [word.id],
    question: {
      id: makeId(`q-wb-${word.id}`),
      format: 'word_bank',
      questionType: 'word',
      script: word.script,
      category: word.category,
      questionLabel: withDifficultyLabel(
        `Word Bank · Susun Kata ${word.script === 'hiragana' ? 'Hiragana' : 'Katakana'}`,
        diff
      ),
      instruction: 'Susun huruf Kana menjadi kata yang tepat untuk arti berikut:',
      prompt: word.meaning,
      promptSub: params.hideHints ? undefined : `Bacaan: "${word.romaji}"`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: word.kana,
      explanation: `Susunan yang tepat adalah ${word.kana} (${word.romaji}) yang berarti "${word.meaning}". ${word.tip}`,
      speakText: word.kana,
      bankTokens,
      correctTokens,
    },
  };
}

function buildKanaFillBlankQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number,
  rotator: SubVariantRotator,
  hotWordIds: Set<string>,
  hotSentIds: Set<string>
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);
  const canDrawSentence = sentenceDeck.hasPendingInCycle();
  const canDrawWord = wordDeck.hasPendingInCycle();
  const preferWord =
    chosenType === 'sentence'
      ? !canDrawSentence && canDrawWord
      : canDrawWord && (chosenType === 'char' || chosenType === 'word' || !canDrawSentence);

  if (preferWord) {
    const word =
      wordDeck.draw(turn, {
        excludeIds: hotWordIds,
        prefer: (w) => splitKanaMoras(w.kana).length >= 2,
      }) ??
      wordPool[0] ??
      EXPANDED_KANA_WORDS[0];
    const moras = splitKanaMoras(word.kana);
    const blankIdx =
      moras.length >= 2 ? rotator.nextIndex(`word-blank:${word.id}`, moras.length) : 0;
    const targetMora = moras[blankIdx];
    const before = moras.slice(0, blankIdx).join('');
    const after = moras.slice(blankIdx + 1).join('');

    const targetItem = allKana.find((k) => k.char === targetMora && k.script === word.script);
    const sameScriptPool = allKana.filter(
      (k) => k.script === word.script && k.char !== targetMora
    );
    const confusableChars =
      targetItem?.confusables && params.confusableLimit > 0
        ? sameScriptPool.filter((k) => targetItem.confusables?.includes(k.romaji))
        : [];
    const distractorChars = Array.from(
      new Set([
        ...shuffleArray(confusableChars)
          .slice(0, params.confusableLimit)
          .map((k) => k.char),
        ...shuffleArray(sameScriptPool).map((k) => k.char),
      ])
    ).slice(0, 3);

    const options = shuffleArray([targetMora, ...distractorChars]);

    return {
      conceptKeys: [
        `word:${word.id}`,
        `surf:${word.kana}`,
        `mean:${normalizePromptKey(word.meaning)}`,
      ],
      wordIds: [word.id],
      question: {
        id: makeId(`q-fb-${word.id}`),
        format: 'fill_blank',
        questionType: 'word',
        script: word.script,
        category: word.category,
        questionLabel: withDifficultyLabel('Fill in the Blanks · Lengkapi Kata Kana', diff),
        instruction: 'Pilih huruf yang tepat untuk mengisi bagian yang rumpang:',
        prompt: `${before}(   )${after}`,
        promptSub: params.hideHints ? `Arti: "${word.meaning}"` : `${word.romaji} · Arti: "${word.meaning}"`,
        options,
        correctAnswer: targetMora,
        explanation: `Kata lengkapnya adalah ${word.kana} (${word.romaji} — "${word.meaning}"). ${word.tip}`,
        speakText: word.kana,
        sentenceParts: [before, after],
      },
    };
  }

  const sent =
    sentenceDeck.draw(turn, { excludeIds: hotSentIds }) ??
    sentencePool[0] ??
    EXPANDED_KANA_SENTENCES[0];
  const tokens = tokenizeJapaneseSentence(sent.kana);
  const blankIdx =
    tokens.length >= 2 ? rotator.nextIndex(`sent-blank:${sent.id}`, tokens.length) : 0;
  const missing = tokens[blankIdx];
  const before = tokens.slice(0, blankIdx).join(' ');
  const after = tokens.slice(blankIdx + 1).join(' ');

  const distractorPool = sentencePool
    .filter((s) => s.id !== sent.id)
    .flatMap((s) => tokenizeJapaneseSentence(s.kana))
    .filter((t) => t !== missing);
  const distractors = Array.from(new Set(shuffleArray(distractorPool))).slice(0, 3);
  const options = shuffleArray([missing, ...distractors]);

  return {
    conceptKeys: [
      `sent:${sent.id}`,
      `stem:${normalizeSurfaceKey(sent.kana)}`,
      `mean:${normalizePromptKey(sent.meaning)}`,
    ],
    sentenceIds: [sent.id],
    question: {
      id: makeId(`q-fb-${sent.id}`),
      format: 'fill_blank',
      questionType: 'sentence',
      script: sent.script,
      category: sent.category,
      questionLabel: withDifficultyLabel('Fill in the Blanks · Kalimat Kana', diff),
      instruction: 'Pilih kata atau partikel yang tepat untuk melengkapi kalimat:',
      prompt: `${before ? `${before} ` : ''}(   )${after ? ` ${after}` : ''}`,
      promptSub: `Arti: "${sent.meaning}"`,
      options,
      correctAnswer: missing,
      explanation: `Kalimat lengkapnya adalah: ${sent.kana} (${sent.romaji} — "${sent.meaning}"). ${sent.tip}`,
      speakText: sent.kana,
      sentenceParts: [before ? `${before} ` : '', after ? ` ${after}` : ''],
    },
  };
}

function buildKanaCompleteSentenceQuestion(
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  diff: ConcreteDifficulty,
  turn: number,
  hotSentIds: Set<string>,
  hotWordIds: Set<string>
): BuiltKanaQuestion {
  const sent = sentenceDeck.draw(turn, {
    excludeIds: hotSentIds,
    prefer: (s) => tokenizeJapaneseSentence(s.kana).length >= 2,
  });
  if (sent && tokenizeJapaneseSentence(sent.kana).length >= 2) {
    const tokens = tokenizeJapaneseSentence(sent.kana);
    const tailLen = diff === 'hard' || diff === 'very_hard' ? Math.min(3, Math.max(2, tokens.length - 1)) : 2;
    const splitAt = Math.max(1, tokens.length - tailLen);
    const prefix = tokens.slice(0, splitAt).join(' ');
    const ending = tokens.slice(splitAt).join(' ');

    const otherEndings = sentencePool
      .filter((s) => s.id !== sent.id && tokenizeJapaneseSentence(s.kana).length >= 2)
      .map((s) => {
        const t = tokenizeJapaneseSentence(s.kana);
        return t.slice(Math.max(1, t.length - tailLen)).join(' ');
      })
      .filter((e) => e && e !== ending);

    const distractors = Array.from(new Set(shuffleArray(otherEndings))).slice(0, 3);
    while (distractors.length < 3) {
      const fallback = ['です', 'ます', 'いきます', 'すきです'][distractors.length];
      if (!distractors.includes(fallback) && fallback !== ending) distractors.push(fallback);
      else break;
    }

    const options = shuffleArray([ending, ...distractors]);

    return {
      conceptKeys: [
        `sent:${sent.id}`,
        `stem:${normalizeSurfaceKey(sent.kana)}`,
        `mean:${normalizePromptKey(sent.meaning)}`,
      ],
      sentenceIds: [sent.id],
      question: {
        id: makeId(`q-cs-${sent.id}`),
        format: 'complete_sentence',
        questionType: 'sentence',
        script: sent.script,
        category: sent.category,
        questionLabel: withDifficultyLabel('Complete the Sentence · Lengkapi Kalimat', diff),
        instruction: 'Pilih lanjutan frasa yang tepat agar kalimat menjadi utuh sesuai artinya:',
        prompt: `${prefix} ＿＿＿`,
        promptSub: `Target arti: "${sent.meaning}"`,
        options,
        correctAnswer: ending,
        explanation: `Kalimat lengkap: ${sent.kana} (${sent.romaji}) yang berarti "${sent.meaning}".`,
        speakText: sent.kana,
        sentenceParts: [`${prefix} `, ''],
      },
    };
  }

  return buildWordMcqQuestion(
    wordDeck.draw(turn, { excludeIds: hotWordIds }) ?? wordPool[0] ?? EXPANDED_KANA_WORDS[0],
    diff
  );
}

function buildKanaSentenceTranslationQuestion(
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  diff: ConcreteDifficulty,
  turn: number,
  hotSentIds: Set<string>
): BuiltKanaQuestion {
  const params = getDifficultyParams(diff);
  const sent =
    sentenceDeck.draw(turn, { excludeIds: hotSentIds }) ??
    sentencePool[0] ??
    EXPANDED_KANA_SENTENCES[0];
  const correctTokens = tokenizeIndonesianSentence(sent.meaning);
  const distractorWords = sentencePool
    .filter((s) => s.id !== sent.id)
    .flatMap((s) => tokenizeIndonesianSentence(s.meaning));
  const bankTokens = createBankTokens(
    correctTokens,
    distractorWords,
    params.bankDistractors
  );

  return {
    conceptKeys: [
      `sent:${sent.id}`,
      `stem:${normalizeSurfaceKey(sent.kana)}`,
      `mean:${normalizePromptKey(sent.meaning)}`,
    ],
    sentenceIds: [sent.id],
    question: {
      id: makeId(`q-st-${sent.id}`),
      format: 'sentence_translation',
      questionType: 'sentence',
      script: sent.script,
      category: sent.category,
      questionLabel: withDifficultyLabel('Sentence Translation · Terjemahkan Kalimat', diff),
      instruction: 'Susun terjemahan bahasa Indonesia yang tepat dari kalimat Jepang berikut:',
      prompt: sent.kana,
      promptSub: params.hideHints ? undefined : `Bacaan: ${sent.romaji}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `"${sent.kana}" (${sent.romaji}) berarti "${sent.meaning}". ${sent.tip}`,
      speakText: sent.kana,
      bankTokens,
      correctTokens,
    },
  };
}

function extractSeedIdsFromAnswerIds<T>(
  pool: T[],
  getId: (item: T) => string,
  getPrompts: (item: T) => string[],
  seed?: DeckInitSeed
): { seedUsedIds: string[]; seedWrongIds: string[]; softDeprioritizeIds: Set<string> } {
  const solvedSet = new Set<string>();
  const wrongSet = new Set<string>();
  const softDeprioritizeIds = new Set<string>();
  const answered = seed?.answeredRecords ?? [];
  const priorRecords = seed?.priorRecords ?? [];

  const priorPromptSet = new Set(
    [...(seed?.priorPrompts ?? []), ...priorRecords.map((r) => r.prompt)]
      .map(normalizePromptKey)
      .filter(Boolean)
  );
  const priorAnswerTextSet = new Set(
    priorRecords
      .map((r) => normalizePromptKey(r.correctAnswer ?? ''))
      .filter(Boolean)
  );
  const priorIds = priorRecords.map((r) => r.id);

  // Replay answered records chronologically so fixed wrong answers graduate cleanly
  for (const item of pool) {
    const id = getId(item);
    const idToken = `-${id}-`;
    const prompts = getPrompts(item).map(normalizePromptKey).filter(Boolean);

    let touchedInSession = false;
    for (const rec of answered) {
      const recPrompt = normalizePromptKey(rec.prompt);
      const matched = rec.id.includes(idToken) || (recPrompt && prompts.includes(recPrompt));
      if (!matched) continue;
      touchedInSession = true;
      if (rec.isCorrect === false) {
        solvedSet.delete(id);
        wrongSet.add(id);
      } else {
        solvedSet.add(id);
        wrongSet.delete(id);
      }
    }

    if (!touchedInSession) {
      if (
        priorIds.some((pid) => pid.includes(idToken)) ||
        prompts.some(
          (p) =>
            priorPromptSet.has(p) ||
            priorAnswerTextSet.has(p) ||
            Array.from(priorAnswerTextSet).some((ans) => ans.includes(`${p}=`) || ans.includes(`=${p}`))
        )
      ) {
        softDeprioritizeIds.add(id);
      }
    }
  }

  return {
    seedUsedIds: Array.from(solvedSet),
    seedWrongIds: Array.from(wrongSet),
    softDeprioritizeIds,
  };
}

export class QuestionDeckGenerator {
  private config: QuizConfig;
  private allKana: KanaItem[];
  private charPool: KanaItem[];
  private wordPool: KanaWord[];
  private sentencePool: KanaSentence[];
  private charDeck: SmartDeck<KanaItem>;
  private wordDeck: SmartDeck<KanaWord>;
  private sentenceDeck: SmartDeck<KanaSentence>;
  private subRotator = new SubVariantRotator();
  private promptGuard: PromptGuard;
  private conceptTracker = new ConceptTracker();
  private formatBag = new FormatBag<ExerciseFormat>();
  private questionMetaMap = new Map<
    string,
    { charIds?: string[]; wordIds?: string[]; sentenceIds?: string[] }
  >();
  private turn = 0;

  constructor(config: QuizConfig, seed?: DeckInitSeed) {
    this.config = config;
    this.allKana = [...HIRAGANA_ITEMS, ...KATAKANA_ITEMS];
    this.charPool = getAllKanaPool(this.config);
    this.wordPool = getWordPool(this.config);
    this.sentencePool = getSentencePool(this.config);

    const charSeed = extractSeedIdsFromAnswerIds(
      this.charPool,
      (c) => c.id,
      (c) => [c.char, c.romaji],
      seed
    );
    const wordSeed = extractSeedIdsFromAnswerIds(
      this.wordPool,
      (w) => w.id,
      (w) => [w.kana, w.meaning],
      seed
    );
    const sentSeed = extractSeedIdsFromAnswerIds(
      this.sentencePool,
      (s) => s.id,
      (s) => [s.kana, s.meaning],
      seed
    );

    this.charDeck = new SmartDeck(this.charPool, {
      getId: (c) => c.id,
      seedUsedIds: charSeed.seedUsedIds,
      seedWrongIds: charSeed.seedWrongIds,
      softDeprioritizeIds: charSeed.softDeprioritizeIds,
    });
    this.wordDeck = new SmartDeck(this.wordPool, {
      getId: (w) => w.id,
      seedUsedIds: wordSeed.seedUsedIds,
      seedWrongIds: wordSeed.seedWrongIds,
      softDeprioritizeIds: wordSeed.softDeprioritizeIds,
    });
    this.sentenceDeck = new SmartDeck(this.sentencePool, {
      getId: (s) => s.id,
      seedUsedIds: sentSeed.seedUsedIds,
      seedWrongIds: sentSeed.seedWrongIds,
      softDeprioritizeIds: sentSeed.softDeprioritizeIds,
    });

    const initialPrompts = (seed?.answeredRecords ?? []).map((r) => r.prompt);
    this.turn = initialPrompts.length;
    this.promptGuard = new PromptGuard(initialPrompts, 200);

    const seedAnswered = seed?.answeredRecords ?? [];
    seedAnswered.forEach((rec, idx) => {
      const t = idx + 1;
      const keys: string[] = [`stem:${normalizeSurfaceKey(rec.prompt)}`];
      for (const c of this.charPool) {
        if (rec.id.includes(`-${c.id}-`)) keys.push(`char:${c.id}`, `surf:${c.char}`);
      }
      for (const w of this.wordPool) {
        if (rec.id.includes(`-${w.id}-`)) {
          keys.push(`word:${w.id}`, `surf:${w.kana}`, `mean:${normalizePromptKey(w.meaning)}`);
        }
      }
      for (const s of this.sentencePool) {
        if (rec.id.includes(`-${s.id}-`)) {
          keys.push(`sent:${s.id}`, `stem:${normalizeSurfaceKey(s.kana)}`, `mean:${normalizePromptKey(s.meaning)}`);
        }
      }
      this.conceptTracker.recordConcept(keys, t, 20);
    });
  }

  public recordOutcome(question: QuizQuestion, isCorrect: boolean): void {
    const meta = this.questionMetaMap.get(question.id);
    const charIds = meta?.charIds ?? [];
    const wordIds = meta?.wordIds ?? [];
    const sentenceIds = meta?.sentenceIds ?? [];

    if (question.format === 'match_pairs' && question.matchPairs && !isCorrect) {
      // On missed match_pairs, schedule at most 2 items for spaced retry and graduate the rest
      const pairs = question.matchPairs;
      charIds.forEach((cid, i) => this.charDeck.reportOutcome(cid, i >= 2, this.turn));
      wordIds.forEach((wid, i) => this.wordDeck.reportOutcome(wid, i >= 2, this.turn));
      if (charIds.length === 0 && wordIds.length === 0) {
        pairs.forEach((p, i) => {
          this.charDeck.reportOutcome(p.id, i >= 2, this.turn);
          this.wordDeck.reportOutcome(p.id, i >= 2, this.turn);
        });
      }
      return;
    }

    for (const cid of charIds) this.charDeck.reportOutcome(cid, isCorrect, this.turn);
    for (const wid of wordIds) this.wordDeck.reportOutcome(wid, isCorrect, this.turn);
    for (const sid of sentenceIds) this.sentenceDeck.reportOutcome(sid, isCorrect, this.turn);
  }

  private ensureMixedCycleSync(): void {
    const useChar = this.charPool.length > 0 && (this.config.questionType === 'all' || this.config.questionType === 'char');
    const useWord = this.wordPool.length > 0 && (this.config.questionType === 'all' || this.config.questionType === 'word');
    const useSent = this.sentencePool.length > 0 && (this.config.questionType === 'all' || this.config.questionType === 'sentence');

    const charPending = useChar && this.charDeck.hasPendingInCycle();
    const wordPending = useWord && this.wordDeck.hasPendingInCycle();
    const sentPending = useSent && this.sentenceDeck.hasPendingInCycle();

    if (!charPending && !wordPending && !sentPending) {
      if (useChar) this.charDeck.refillQueue();
      if (useWord) this.wordDeck.refillQueue();
      if (useSent) this.sentenceDeck.refillQueue();
    }
  }

  private pickType(
    chosenFormat: ExerciseFormat,
    hotCharIds: Set<string>,
    hotWordIds: Set<string>,
    hotSentIds: Set<string>
  ): 'char' | 'word' | 'sentence' {
    if (
      this.config.questionType === 'char' ||
      this.config.questionType === 'word' ||
      this.config.questionType === 'sentence'
    ) {
      if (this.config.questionType === 'char' && this.charDeck.size === 0) return 'word';
      return this.config.questionType;
    }

    const hasChar = this.charDeck.hasPendingInCycle();
    const hasWord = this.wordDeck.hasPendingInCycle();
    const hasSent = this.sentenceDeck.hasPendingInCycle();

    if ((chosenFormat === 'complete_sentence' || chosenFormat === 'sentence_translation') && hasSent) {
      return 'sentence';
    }
    if (chosenFormat === 'word_bank' || chosenFormat === 'fill_blank') {
      if (!hasWord && hasSent) return 'sentence';
      if (hasWord && !hasSent) return 'word';
      if (hasWord && hasSent) {
        if (this.wordDeck.hasDueWrongRetry(this.turn)) return 'word';
        if (this.sentenceDeck.hasDueWrongRetry(this.turn)) return 'sentence';
        const ww = this.wordDeck.remainingInCycle * 0.9 + 1;
        const sw = this.sentenceDeck.remainingInCycle * 0.65 + 0.5;
        return Math.random() * (ww + sw) < ww ? 'word' : 'sentence';
      }
    }
    if (chosenFormat === 'word_selection') {
      if (!hasChar && hasWord) return 'word';
      if (hasChar && !hasWord) return 'char';
      if (hasChar && hasWord) {
        if (this.charDeck.hasDueWrongRetry(this.turn)) return 'char';
        if (this.wordDeck.hasDueWrongRetry(this.turn)) return 'word';
        const cw = this.charDeck.remainingInCycle * 1.1 + 1;
        const ww = this.wordDeck.remainingInCycle * 0.9 + 1;
        return Math.random() * (cw + ww) < cw ? 'char' : 'word';
      }
    }
    if (chosenFormat === 'match_pairs') {
      const canPairC = this.charDeck.remainingInCycle >= 4;
      const canPairW = this.wordDeck.remainingInCycle >= 4;
      if (canPairC && !canPairW) return 'char';
      if (!canPairC && canPairW) return 'word';
    }

    // Prioritize due wrong retries across whichever deck has a ready retry
    if (hasChar && this.charDeck.hasDueWrongRetry(this.turn)) return 'char';
    if (hasWord && this.wordDeck.hasDueWrongRetry(this.turn)) return 'word';
    if (hasSent && this.sentenceDeck.hasDueWrongRetry(this.turn)) return 'sentence';

    const charAvail = hasChar ? this.charDeck.coolCount(this.turn, hotCharIds) + 0.5 : 0;
    const wordAvail = hasWord ? this.wordDeck.coolCount(this.turn, hotWordIds) + 0.5 : 0;
    const sentAvail = hasSent ? this.sentenceDeck.coolCount(this.turn, hotSentIds) + 0.25 : 0;

    if (this.config.category === 'special') {
      if (!hasSent) return 'word';
      if (!hasWord) return 'sentence';
      return Math.random() * (wordAvail + sentAvail) < wordAvail ? 'word' : 'sentence';
    }

    const charWeight = hasChar ? (charAvail > 0 ? this.charDeck.remainingInCycle * 1.1 + 1 : 0.2) : 0;
    const wordWeight = hasWord ? (wordAvail > 0 ? this.wordDeck.remainingInCycle * 0.9 + 1 : 0.2) : 0;
    const sentWeight = hasSent ? (sentAvail > 0 ? this.sentenceDeck.remainingInCycle * 0.65 + 0.5 : 0.1) : 0;

    const total = charWeight + wordWeight + sentWeight;
    if (total <= 0) return hasWord ? 'word' : hasChar ? 'char' : 'sentence';
    let r = Math.random() * total;
    r -= charWeight;
    if (r <= 0) return 'char';
    r -= wordWeight;
    if (r <= 0) return 'word';
    return 'sentence';
  }

  private deferUnusedDraws(built: BuiltKanaQuestion): void {
    for (const cid of built.charIds ?? []) {
      const c = this.charPool.find((x) => x.id === cid);
      if (c) this.charDeck.deferBackToCycle(c);
    }
    for (const wid of built.wordIds ?? []) {
      const w = this.wordPool.find((x) => x.id === wid);
      if (w) this.wordDeck.deferBackToCycle(w);
    }
    for (const sid of built.sentenceIds ?? []) {
      const s = this.sentencePool.find((x) => x.id === sid);
      if (s) this.sentenceDeck.deferBackToCycle(s);
    }
  }

  private commitBuiltQuestion(built: BuiltKanaQuestion): QuizQuestion {
    const q = built.question;
    this.promptGuard.record(q.prompt);

    if (this.questionMetaMap.size > 300) {
      const firstKey = this.questionMetaMap.keys().next().value;
      if (firstKey) this.questionMetaMap.delete(firstKey);
    }
    this.questionMetaMap.set(q.id, {
      charIds: built.charIds,
      wordIds: built.wordIds,
      sentenceIds: built.sentenceIds,
    });

    const maxCool =
      q.questionType === 'char'
        ? Math.max(2, Math.min(18, Math.floor(this.charPool.length * 0.5)))
        : q.questionType === 'word'
          ? Math.max(2, Math.min(20, Math.floor(this.wordPool.length * 0.5)))
          : Math.max(2, Math.min(18, Math.floor(this.sentencePool.length * 0.5)));

    const extraKeys: string[] = [
      ...built.conceptKeys,
      `stem:${normalizeSurfaceKey(q.prompt)}`,
    ];

    // Record cross-link concepts in ConceptTracker (spacing only, without erasing items from cycleQueue)
    if (built.sentenceIds && built.sentenceIds.length > 0) {
      for (const sid of built.sentenceIds) {
        const sentObj = this.sentencePool.find((s) => s.id === sid);
        if (sentObj) {
          for (const w of this.wordPool) {
            if (sentObj.kana.includes(w.kana)) {
              extraKeys.push(`word:${w.id}`, `surf:${w.kana}`);
            }
          }
        }
      }
    }

    if (built.wordIds && built.wordIds.length > 0) {
      for (const wid of built.wordIds) {
        const wordObj = this.wordPool.find((w) => w.id === wid);
        if (wordObj) {
          for (const s of this.sentencePool) {
            if (s.kana.includes(wordObj.kana)) {
              extraKeys.push(`sent:${s.id}`, `stem:${normalizeSurfaceKey(s.kana)}`);
            }
          }
        }
      }
    }

    this.conceptTracker.recordConcept(extraKeys, this.turn, maxCool);
    return q;
  }

  public nextQuestion(): QuizQuestion {
    const enabledFormats = normalizeExerciseFormats(this.config.exerciseFormats);
    const configuredDiff = normalizeDifficulty(this.config.difficulty);

    let bestCandidate: BuiltKanaQuestion | null = null;
    const rareFormats = new Set<ExerciseFormat>(
      this.config.questionType === 'sentence'
        ? ['match_pairs']
        : ['match_pairs', 'complete_sentence', 'sentence_translation']
    );

    this.ensureMixedCycleSync();

    const hasReadyForNextAttempt = (): boolean => {
      if (this.config.questionType === 'char') {
        return this.charDeck.size > 0
          ? this.charDeck.hasReadyInCycle(this.turn + 1)
          : this.wordDeck.hasReadyInCycle(this.turn + 1);
      }
      if (this.config.questionType === 'word') return this.wordDeck.hasReadyInCycle(this.turn + 1);
      if (this.config.questionType === 'sentence') return this.sentenceDeck.hasReadyInCycle(this.turn + 1);
      return (
        this.charDeck.hasReadyInCycle(this.turn + 1) ||
        this.wordDeck.hasReadyInCycle(this.turn + 1) ||
        this.sentenceDeck.hasReadyInCycle(this.turn + 1)
      );
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      this.turn += 1;

      const hotCharIds = this.conceptTracker.getHotIdsByPrefix('char:', this.turn);
      const hotWordIds = this.conceptTracker.getHotIdsByPrefix('word:', this.turn);
      const hotSentIds = this.conceptTracker.getHotIdsByPrefix('sent:', this.turn);

      const hasPendingSent = this.sentenceDeck.hasReadyInCycle(this.turn);
      const hasPendingWord = this.wordDeck.hasReadyInCycle(this.turn);
      const hasPendingChar = this.charDeck.hasReadyInCycle(this.turn);
      const canPairChars =
        this.config.questionType !== 'sentence' &&
        this.config.questionType !== 'word' &&
        this.charDeck.remainingInCycle >= 4;
      const canPairWords =
        this.config.questionType !== 'sentence' && this.wordDeck.remainingInCycle >= 4;

      const chosenFormat = this.formatBag.next(
        enabledFormats,
        (fmt) => {
          if (this.config.questionType === 'char' && this.charDeck.size > 0) {
            if (fmt === 'match_pairs') return this.charDeck.remainingInCycle >= 4;
            return fmt === 'multiple_choice' || fmt === 'word_selection';
          }
          if (this.config.questionType === 'word') {
            if (fmt === 'complete_sentence' || fmt === 'sentence_translation') return false;
            if (fmt === 'match_pairs') return this.wordDeck.remainingInCycle >= 4;
            return true;
          }
          if (this.config.questionType === 'sentence') {
            return fmt !== 'word_selection' && fmt !== 'match_pairs';
          }
          if (
            (fmt === 'complete_sentence' || fmt === 'sentence_translation') &&
            !hasPendingSent
          ) {
            return false;
          }
          if (
            (fmt === 'word_bank' || fmt === 'fill_blank') &&
            !hasPendingWord &&
            !hasPendingSent
          ) {
            return false;
          }
          if (fmt === 'word_selection' && !hasPendingChar && !hasPendingWord) {
            return false;
          }
          if (fmt === 'match_pairs' && !canPairChars && !canPairWords) {
            return false;
          }
          return true;
        },
        rareFormats
      );

      const diff = resolveQuestionDifficulty(configuredDiff);
      const chosenType = this.pickType(chosenFormat, hotCharIds, hotWordIds, hotSentIds);

      let built: BuiltKanaQuestion;

      if (chosenFormat === 'match_pairs' && (canPairChars || canPairWords)) {
        built = buildKanaMatchPairsQuestion(
          chosenType,
          this.charDeck,
          this.wordDeck,
          this.wordPool,
          this.config,
          diff,
          this.turn,
          hotCharIds,
          hotWordIds
        );
      } else if (chosenFormat === 'word_selection') {
        built = buildKanaWordSelectionQuestion(
          chosenType,
          this.charDeck,
          this.wordDeck,
          this.wordPool,
          this.allKana,
          diff,
          this.turn,
          hotCharIds,
          hotWordIds
        );
      } else if (chosenFormat === 'word_bank') {
        built = buildKanaWordBankQuestion(
          chosenType,
          this.wordDeck,
          this.wordPool,
          this.sentenceDeck,
          this.sentencePool,
          this.allKana,
          diff,
          this.turn,
          hotWordIds,
          hotSentIds
        );
      } else if (chosenFormat === 'fill_blank') {
        built = buildKanaFillBlankQuestion(
          chosenType,
          this.wordDeck,
          this.wordPool,
          this.sentenceDeck,
          this.sentencePool,
          this.allKana,
          diff,
          this.turn,
          this.subRotator,
          hotWordIds,
          hotSentIds
        );
      } else if (chosenFormat === 'complete_sentence') {
        built = buildKanaCompleteSentenceQuestion(
          this.sentenceDeck,
          this.sentencePool,
          this.wordDeck,
          this.wordPool,
          diff,
          this.turn,
          hotSentIds,
          hotWordIds
        );
      } else if (chosenFormat === 'sentence_translation') {
        built = buildKanaSentenceTranslationQuestion(
          this.sentenceDeck,
          this.sentencePool,
          diff,
          this.turn,
          hotSentIds
        );
      } else {
        if (chosenType === 'char' && this.charDeck.size > 0) {
          built = buildCharMcqQuestion(
            this.charDeck.draw(this.turn, { excludeIds: hotCharIds })!,
            this.allKana,
            diff,
            this.subRotator
          );
        } else if (chosenType === 'word') {
          built = buildWordMcqQuestion(
            this.wordDeck.draw(this.turn, { excludeIds: hotWordIds }) ??
              this.wordPool[0] ??
              EXPANDED_KANA_WORDS[0],
            diff
          );
        } else {
          built = buildSentenceMcqQuestion(
            this.sentenceDeck.draw(this.turn, { excludeIds: hotSentIds }) ??
              this.sentencePool[0] ??
              EXPANDED_KANA_SENTENCES[0],
            diff,
            this.subRotator
          );
        }
      }

      const isPromptDup = this.promptGuard.hasSeenRecently(built.question.prompt);
      const isConceptHot = this.conceptTracker.isAnyHot(built.conceptKeys, this.turn);

      if (!isPromptDup && !isConceptHot) {
        if (bestCandidate) this.deferUnusedDraws(bestCandidate);
        return this.commitBuiltQuestion(built);
      }

      if (!bestCandidate) {
        bestCandidate = built;
      } else if (!isPromptDup) {
        this.deferUnusedDraws(bestCandidate);
        bestCandidate = built;
      } else {
        this.deferUnusedDraws(built);
      }

      if (!hasReadyForNextAttempt()) {
        break;
      }
    }

    return this.commitBuiltQuestion(bestCandidate!);
  }
}

export { ALL_EXERCISE_FORMATS };
