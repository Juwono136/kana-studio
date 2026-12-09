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
  PromptGuard,
  SmartDeck,
  SubVariantRotator,
  normalizePromptKey,
  shuffleArray,
} from './deck-scheduler';

export interface DeckInitSeed {
  answeredRecords?: Pick<QuizAnswerRecord, 'id' | 'prompt' | 'questionType' | 'exerciseFormat'>[];
  priorPrompts?: string[];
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
    if (tierPool.length >= 6) {
      items = tierPool;
    }
  }
  return items;
}

function getWordPool(config: QuizConfig): KanaWord[] {
  let words = [...KANA_WORDS];
  if (config.script !== 'mixed' && config.script !== 'n5') {
    words = words.filter((w) => w.script === config.script);
  }
  if (config.category !== 'all') {
    const filtered = words.filter((w) => w.category === config.category);
    if (filtered.length >= 3) {
      words = filtered;
    }
  }

  const diff = normalizeDifficulty(config.difficulty);
  if (diff === 'easy') {
    const easyWords = words.filter((w) => splitKanaMoras(w.kana).length <= 3);
    if (easyWords.length >= 4) words = easyWords;
  } else if (diff === 'hard' || diff === 'very_hard') {
    const hardWords = words.filter(
      (w) =>
        splitKanaMoras(w.kana).length >= 3 ||
        w.category === 'yoon' ||
        w.category === 'special' ||
        w.category === 'dakuten'
    );
    if (hardWords.length >= 4) words = hardWords;
  }

  return words;
}

function getSentencePool(config: QuizConfig): KanaSentence[] {
  let sentences = [...KANA_SENTENCES];
  if (config.script === 'hiragana') {
    sentences = sentences.filter((s) => s.script === 'hiragana');
  } else if (config.script === 'katakana') {
    const katakanaOrMixed = sentences.filter(
      (s) => s.script === 'katakana' || s.script === 'mixed'
    );
    if (katakanaOrMixed.length >= 3) {
      sentences = katakanaOrMixed;
    }
  }

  if (config.category !== 'all') {
    const filtered = sentences.filter((s) => s.category === config.category);
    if (filtered.length >= 3) {
      sentences = filtered;
    }
  }

  const diff = normalizeDifficulty(config.difficulty);
  if (diff === 'easy') {
    const shortSents = sentences.filter((s) => tokenizeJapaneseSentence(s.kana).length <= 4);
    if (shortSents.length >= 3) sentences = shortSents;
  } else if (diff === 'hard' || diff === 'very_hard') {
    const longSents = sentences.filter((s) => tokenizeJapaneseSentence(s.kana).length >= 4);
    if (longSents.length >= 3) sentences = longSents;
  }

  return sentences;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildCharMcqQuestion(
  item: KanaItem,
  allItems: KanaItem[],
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): QuizQuestion {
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
  };
}

function buildWordMcqQuestion(word: KanaWord, diff: ConcreteDifficulty): QuizQuestion {
  const params = getDifficultyParams(diff);
  const scriptName = word.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const options = shuffleArray([word.romaji, ...word.distractorRomajis]);

  return {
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
  };
}

function buildSentenceMcqQuestion(
  sentence: KanaSentence,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): QuizQuestion {
  const params = getDifficultyParams(diff);
  const scriptName =
    sentence.script === 'hiragana'
      ? 'Hiragana'
      : sentence.script === 'katakana'
        ? 'Katakana'
        : 'Hiragana & Katakana';

  const dirSlot = rotator.nextIndex(`sent-dir:${sentence.id}`, 2);
  const askMeaning = diff === 'easy' ? dirSlot === 0 || Math.random() < 0.5 : dirSlot === 0;

  if (askMeaning) {
    const options = shuffleArray([sentence.meaning, ...sentence.distractorMeanings]);
    return {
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
    };
  }

  const options = shuffleArray([sentence.romaji, ...sentence.distractorRomajis]);
  return {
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
  };
}

function buildKanaMatchPairsQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  charDeck: SmartDeck<KanaItem>,
  wordDeck: SmartDeck<KanaWord>,
  wordPool: KanaWord[],
  config: QuizConfig,
  diff: ConcreteDifficulty,
  turn: number
): QuizQuestion {
  const pairs: MatchPairItem[] = [];

  if (chosenType === 'char' && charDeck.size >= 4) {
    const pickedChars = charDeck.drawBatch(4, turn, {
      canAdd: (item, picked) =>
        !picked.some((p) => p.char === item.char || p.romaji === item.romaji),
    });
    for (const item of pickedChars) {
      pairs.push({
        id: item.id,
        left: item.char,
        right: item.romaji,
        speak: item.char,
      });
    }
  }

  if (pairs.length < 4) {
    pairs.length = 0;
    const askRomaji = diff === 'very_hard' ? false : Math.random() < 0.5;
    const pickedWords =
      wordDeck.size >= 4
        ? wordDeck.drawBatch(4, turn, {
            canAdd: (w, picked) => {
              const r = askRomaji ? w.romaji : w.meaning;
              return !picked.some(
                (p) => p.kana === w.kana || (askRomaji ? p.romaji : p.meaning) === r
              );
            },
          })
        : shuffleArray(wordPool.length >= 4 ? wordPool : KANA_WORDS).slice(0, 4);

    for (const w of pickedWords) {
      pairs.push({
        id: w.id,
        left: w.kana,
        right: askRomaji ? w.romaji : w.meaning,
        speak: w.kana,
      });
    }
  }

  const pairSummary = pairs.map((p) => `${p.left}=${p.right}`).join(', ');
  const isWordPairs = chosenType !== 'char' || pairs.some((p) => p.left.length > 2);

  return {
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
  };
}

function buildKanaWordSelectionQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  charDeck: SmartDeck<KanaItem>,
  wordDeck: SmartDeck<KanaWord>,
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number
): QuizQuestion {
  const params = getDifficultyParams(diff);

  if (chosenType === 'char' && charDeck.size > 0) {
    const target = charDeck.draw(turn)!;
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
    };
  }

  const target = wordDeck.draw(turn) ?? KANA_WORDS[0];
  const others = shuffleArray(
    KANA_WORDS.filter((w) => w.id !== target.id && w.kana !== target.kana)
  ).slice(0, params.wordChoiceCount - 1);
  const choices = shuffleArray([
    { text: target.kana, speak: target.kana },
    ...others.map((o) => ({ text: o.kana, speak: o.kana })),
  ]);

  return {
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
  };
}

function buildKanaWordBankQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  wordDeck: SmartDeck<KanaWord>,
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number
): QuizQuestion {
  const params = getDifficultyParams(diff);

  if (chosenType === 'sentence' && sentenceDeck.size > 0) {
    const sent = sentenceDeck.draw(turn)!;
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
    };
  }

  const word = wordDeck.draw(turn) ?? KANA_WORDS[0];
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
  };
}

function buildKanaFillBlankQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  wordDeck: SmartDeck<KanaWord>,
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  allKana: KanaItem[],
  diff: ConcreteDifficulty,
  turn: number,
  rotator: SubVariantRotator
): QuizQuestion {
  const params = getDifficultyParams(diff);
  const preferWord =
    chosenType === 'char' ||
    (chosenType === 'word' && (diff === 'easy' || diff === 'medium' || Math.random() < 0.65));

  if (preferWord) {
    const word =
      wordDeck.draw(turn, { prefer: (w) => splitKanaMoras(w.kana).length >= 2 }) ?? KANA_WORDS[0];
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
    };
  }

  const sent = sentenceDeck.draw(turn) ?? KANA_SENTENCES[0];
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
  };
}

function buildKanaCompleteSentenceQuestion(
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  wordDeck: SmartDeck<KanaWord>,
  diff: ConcreteDifficulty,
  turn: number
): QuizQuestion {
  const sent = sentenceDeck.draw(turn, {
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
    };
  }

  return buildWordMcqQuestion(wordDeck.draw(turn) ?? KANA_WORDS[0], diff);
}

function buildKanaSentenceTranslationQuestion(
  sentenceDeck: SmartDeck<KanaSentence>,
  sentencePool: KanaSentence[],
  diff: ConcreteDifficulty,
  turn: number
): QuizQuestion {
  const params = getDifficultyParams(diff);
  const sent = sentenceDeck.draw(turn) ?? KANA_SENTENCES[0];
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
  };
}

function extractSeedIdsFromAnswerIds<T>(
  pool: T[],
  getId: (item: T) => string,
  getPrompts: (item: T) => string[],
  seed?: DeckInitSeed
): { seedUsedIds: string[]; softDeprioritizeIds: Set<string> } {
  const seedUsedIds: string[] = [];
  const softDeprioritizeIds = new Set<string>();
  const answered = seed?.answeredRecords ?? [];
  const priorSet = new Set((seed?.priorPrompts ?? []).map(normalizePromptKey).filter(Boolean));
  const answeredPromptSet = new Set(
    answered.map((r) => normalizePromptKey(r.prompt)).filter(Boolean)
  );
  const answeredRecordIds = answered.map((r) => r.id);

  for (const item of pool) {
    const id = getId(item);
    const idToken = `-${id}-`;
    const matchedById = answeredRecordIds.some((rid) => rid.includes(idToken));
    const prompts = getPrompts(item).map(normalizePromptKey);
    const matchedByPrompt = prompts.some((p) => p && answeredPromptSet.has(p));

    if (matchedById || matchedByPrompt) {
      seedUsedIds.push(id);
    } else if (prompts.some((p) => p && priorSet.has(p))) {
      softDeprioritizeIds.add(id);
    }
  }

  return { seedUsedIds, softDeprioritizeIds };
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
  private turn = 0;
  private lastFormat: ExerciseFormat | null = null;
  private secondLastFormat: ExerciseFormat | null = null;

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
      softDeprioritizeIds: charSeed.softDeprioritizeIds,
    });
    this.wordDeck = new SmartDeck(this.wordPool, {
      getId: (w) => w.id,
      seedUsedIds: wordSeed.seedUsedIds,
      softDeprioritizeIds: wordSeed.softDeprioritizeIds,
    });
    this.sentenceDeck = new SmartDeck(this.sentencePool, {
      getId: (s) => s.id,
      seedUsedIds: sentSeed.seedUsedIds,
      softDeprioritizeIds: sentSeed.softDeprioritizeIds,
    });

    const initialPrompts = (seed?.answeredRecords ?? []).map((r) => r.prompt);
    this.turn = initialPrompts.length;
    this.promptGuard = new PromptGuard(initialPrompts, 64);
  }

  private pickType(chosenFormat: ExerciseFormat): 'char' | 'word' | 'sentence' {
    if (
      this.config.questionType === 'char' ||
      this.config.questionType === 'word' ||
      this.config.questionType === 'sentence'
    ) {
      if (this.config.questionType === 'char' && this.charDeck.size === 0) return 'word';
      return this.config.questionType;
    }

    if (chosenFormat === 'complete_sentence' || chosenFormat === 'sentence_translation') {
      return 'sentence';
    }

    if (this.config.category === 'special') {
      const wAvail = Math.max(0.15, this.wordDeck.freshAvailability());
      const sAvail =
        this.sentenceDeck.freshAvailability() > 0 ? this.sentenceDeck.freshAvailability() : 0.15;
      const total = wAvail + sAvail * 0.45;
      return Math.random() * total < wAvail ? 'word' : 'sentence';
    }

    // Weighted by actual fresh remaining capacity so small sentence pool isn't over-burned
    const charWeight =
      this.charDeck.size === 0 ? 0 : 0.48 + this.charDeck.freshAvailability() * 0.85;
    const wordWeight =
      this.wordDeck.size === 0 ? 0 : 0.36 + this.wordDeck.freshAvailability() * 0.65;
    const sentWeight =
      this.sentenceDeck.size === 0 ? 0 : 0.14 + this.sentenceDeck.freshAvailability() * 0.35;

    const total = charWeight + wordWeight + sentWeight;
    if (total <= 0) return 'word';
    let r = Math.random() * total;
    r -= charWeight;
    if (r <= 0) return 'char';
    r -= wordWeight;
    if (r <= 0) return 'word';
    return 'sentence';
  }

  public nextQuestion(): QuizQuestion {
    const enabledFormats = normalizeExerciseFormats(this.config.exerciseFormats);
    const configuredDiff = normalizeDifficulty(this.config.difficulty);

    const charOrWordFresh =
      this.charDeck.freshAvailability() > 0 || this.wordDeck.freshAvailability() > 0;
    const sentenceFresh = this.sentenceDeck.freshAvailability() > 0;

    const formatWeights: Partial<Record<ExerciseFormat, number>> = {};
    if (this.config.questionType !== 'sentence' && charOrWordFresh && !sentenceFresh) {
      // Deprioritize sentence-only formats once sentence pool is exhausted while chars/words remain fresh
      formatWeights.complete_sentence = 0.22;
      formatWeights.sentence_translation = 0.22;
    }

    let question: QuizQuestion | null = null;

    for (let attempt = 0; attempt < 6; attempt++) {
      this.turn += 1;
      const diff = resolveQuestionDifficulty(configuredDiff);
      const chosenFormat = pickNextFormat(
        enabledFormats,
        this.lastFormat,
        diff,
        formatWeights,
        this.secondLastFormat
      );
      const chosenType = this.pickType(chosenFormat);

      if (chosenFormat === 'match_pairs') {
        question = buildKanaMatchPairsQuestion(
          chosenType,
          this.charDeck,
          this.wordDeck,
          this.wordPool,
          this.config,
          diff,
          this.turn
        );
      } else if (chosenFormat === 'word_selection') {
        question = buildKanaWordSelectionQuestion(
          chosenType,
          this.charDeck,
          this.wordDeck,
          this.allKana,
          diff,
          this.turn
        );
      } else if (chosenFormat === 'word_bank') {
        question = buildKanaWordBankQuestion(
          chosenType,
          this.wordDeck,
          this.sentenceDeck,
          this.sentencePool,
          this.allKana,
          diff,
          this.turn
        );
      } else if (chosenFormat === 'fill_blank') {
        question = buildKanaFillBlankQuestion(
          chosenType,
          this.wordDeck,
          this.sentenceDeck,
          this.sentencePool,
          this.allKana,
          diff,
          this.turn,
          this.subRotator
        );
      } else if (chosenFormat === 'complete_sentence') {
        question = buildKanaCompleteSentenceQuestion(
          this.sentenceDeck,
          this.sentencePool,
          this.wordDeck,
          diff,
          this.turn
        );
      } else if (chosenFormat === 'sentence_translation') {
        question = buildKanaSentenceTranslationQuestion(
          this.sentenceDeck,
          this.sentencePool,
          diff,
          this.turn
        );
      } else {
        if (chosenType === 'char' && this.charDeck.size > 0) {
          question = buildCharMcqQuestion(
            this.charDeck.draw(this.turn)!,
            this.allKana,
            diff,
            this.subRotator
          );
        } else if (chosenType === 'word') {
          question = buildWordMcqQuestion(
            this.wordDeck.draw(this.turn) ?? KANA_WORDS[0],
            diff
          );
        } else {
          question = buildSentenceMcqQuestion(
            this.sentenceDeck.draw(this.turn) ?? KANA_SENTENCES[0],
            diff,
            this.subRotator
          );
        }
      }

      if (question && !this.promptGuard.hasSeenRecently(question.prompt)) {
        this.promptGuard.record(question.prompt);
        this.secondLastFormat = this.lastFormat;
        this.lastFormat = question.format;
        return question;
      }
    }

    const fallback = question!;
    this.promptGuard.record(fallback.prompt);
    this.secondLastFormat = this.lastFormat;
    this.lastFormat = fallback.format;
    return fallback;
  }
}

export { ALL_EXERCISE_FORMATS };
