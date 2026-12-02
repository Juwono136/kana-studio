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
  QuizConfig,
  normalizeExerciseFormats,
} from './cookie-session';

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

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickNextFormat(
  enabledFormats: ExerciseFormat[] | undefined,
  lastFormat: ExerciseFormat | null
): ExerciseFormat {
  const pool = normalizeExerciseFormats(enabledFormats);
  if (pool.length === 1) return pool[0];
  if (lastFormat && pool.length >= 2 && Math.random() < 0.78) {
    const filtered = pool.filter((f) => f !== lastFormat);
    return filtered[Math.floor(Math.random() * filtered.length)];
  }
  return pool[Math.floor(Math.random() * pool.length)];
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
  const cleaned = kana.replace(/[。？！、\s]/g, '');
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
  if (rawWords.length >= 3 && rawWords.length <= 7) {
    return rawWords;
  }

  const expanded: string[] = [];
  for (const word of rawWords) {
    const parts = word.split(JP_PARTICLE_SPLITTER).filter(Boolean);
    expanded.push(...parts);
  }

  const result = expanded.filter(Boolean);
  if (result.length >= 2) {
    return result.slice(0, 8);
  }

  const moras = splitKanaMoras(cleaned);
  return moras.length > 0 ? moras : [cleaned];
}

export function tokenizeIndonesianSentence(text: string): string[] {
  const cleaned = text
    .replace(/\(.*?\)/g, ' ')
    .replace(/[.,?!:;/"“”']/g, ' ')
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
  return sentences;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildCharMcqQuestion(item: KanaItem, allItems: KanaItem[]): QuizQuestion {
  const scriptName = item.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const categoryName =
    item.category === 'basic'
      ? 'Huruf Dasar'
      : item.category === 'dakuten'
        ? 'Dakuten'
        : item.category === 'handakuten'
          ? 'Handakuten'
          : 'Yōon';

  const isKanaToRomaji = Math.random() < 0.7;

  if (isKanaToRomaji) {
    const candidatePool = allItems.filter(
      (x) => x.romaji !== item.romaji && !item.altRomaji?.includes(x.romaji)
    );
    const distractors: string[] = [];

    if (item.confusables) {
      for (const c of shuffleArray(item.confusables)) {
        if (c !== item.romaji && !distractors.includes(c) && distractors.length < 2) {
          distractors.push(c);
        }
      }
    }

    for (const candidate of shuffleArray(candidatePool)) {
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
      questionLabel: `Pilihan Ganda · ${scriptName} · ${categoryName}`,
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

  if (item.confusables) {
    for (const confRomaji of shuffleArray(item.confusables)) {
      const match = sameScriptPool.find((x) => x.romaji === confRomaji);
      if (match && !distractors.includes(match.char) && distractors.length < 2) {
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
    questionLabel: `Pilihan Ganda · ${scriptName} · ${categoryName}`,
    instruction: `Pilih huruf ${scriptName} yang tepat untuk bunyi romaji:`,
    prompt: item.romaji,
    options,
    correctAnswer: item.char,
    explanation: `Bunyi "${item.romaji}" dalam ${scriptName} ditulis ${item.char}. ${item.pronunciationTip}`,
    speakText: item.char,
  };
}

function buildWordMcqQuestion(word: KanaWord): QuizQuestion {
  const scriptName = word.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const options = shuffleArray([word.romaji, ...word.distractorRomajis]);

  return {
    id: makeId(`q-word-${word.id}`),
    format: 'multiple_choice',
    questionType: 'word',
    script: word.script,
    category: word.category,
    questionLabel: `Pilihan Ganda · Kata ${scriptName}`,
    instruction: 'Pilih pelafalan romaji yang tepat untuk kata berikut:',
    prompt: word.kana,
    promptSub: `Arti: "${word.meaning}"`,
    options,
    correctAnswer: word.romaji,
    explanation: `${word.kana} dibaca "${word.romaji}" yang berarti "${word.meaning}". ${word.tip}`,
    speakText: word.kana,
  };
}

function buildSentenceMcqQuestion(sentence: KanaSentence): QuizQuestion {
  const scriptName =
    sentence.script === 'hiragana'
      ? 'Hiragana'
      : sentence.script === 'katakana'
        ? 'Katakana'
        : 'Hiragana & Katakana';

  const askMeaning = Math.random() < 0.65;

  if (askMeaning) {
    const options = shuffleArray([sentence.meaning, ...sentence.distractorMeanings]);
    return {
      id: makeId(`q-sent-${sentence.id}`),
      format: 'multiple_choice',
      questionType: 'sentence',
      script: sentence.script,
      category: sentence.category,
      questionLabel: `Pilihan Ganda · Kalimat ${scriptName}`,
      instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kalimat ini:',
      prompt: sentence.kana,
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
    questionLabel: `Pilihan Ganda · Kalimat ${scriptName}`,
    instruction: 'Pilih cara baca romaji yang tepat untuk kalimat ini:',
    prompt: sentence.kana,
    promptSub: `Arti: "${sentence.meaning}"`,
    options,
    correctAnswer: sentence.romaji,
    explanation: `${sentence.kana} dibaca "${sentence.romaji}" ("${sentence.meaning}"). ${sentence.tip}`,
    speakText: sentence.kana,
  };
}

function buildKanaMatchPairsQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  charPool: KanaItem[],
  wordPool: KanaWord[],
  config: QuizConfig
): QuizQuestion {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();

  if (chosenType === 'char' && charPool.length >= 4) {
    for (const item of shuffleArray(charPool)) {
      if (pairs.length >= 4) break;
      if (usedLeft.has(item.char) || usedRight.has(item.romaji)) continue;
      usedLeft.add(item.char);
      usedRight.add(item.romaji);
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
    usedLeft.clear();
    usedRight.clear();
    const askRomaji = Math.random() < 0.5;
    for (const w of shuffleArray(wordPool.length >= 4 ? wordPool : KANA_WORDS)) {
      if (pairs.length >= 4) break;
      const rightVal = askRomaji ? w.romaji : w.meaning;
      if (usedLeft.has(w.kana) || usedRight.has(rightVal)) continue;
      usedLeft.add(w.kana);
      usedRight.add(rightVal);
      pairs.push({
        id: w.id,
        left: w.kana,
        right: rightVal,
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
    questionLabel: `Match the Pairs · ${isWordPairs ? 'Kata Kana' : 'Huruf Kana'}`,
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
  charPool: KanaItem[],
  wordPool: KanaWord[],
  allKana: KanaItem[]
): QuizQuestion {
  if (chosenType === 'char' && charPool.length > 0) {
    const target = charPool[Math.floor(Math.random() * charPool.length)];
    const scriptName = target.script === 'hiragana' ? 'Hiragana' : 'Katakana';
    const sameScript = allKana.filter(
      (x) => x.script === target.script && x.char !== target.char && x.romaji !== target.romaji
    );
    const distractors = shuffleArray(sameScript)
      .slice(0, 5)
      .map((d) => ({ text: d.char, speak: d.char }));
    const choices = shuffleArray([{ text: target.char, speak: target.char }, ...distractors]);

    return {
      id: makeId(`q-ws-${target.id}`),
      format: 'word_selection',
      questionType: 'char',
      script: target.script,
      category: target.category,
      questionLabel: `Word Selection · ${scriptName}`,
      instruction: `Pilih kartu huruf ${scriptName} yang berbunyi:`,
      prompt: target.romaji,
      promptSub: `Contoh kata: "${target.exampleWord.meaning}"`,
      options: choices.map((c) => c.text),
      correctAnswer: target.char,
      explanation: `Bunyi "${target.romaji}" ditulis ${target.char} (${scriptName}). ${target.pronunciationTip}`,
      speakText: target.char,
      wordChoices: choices,
    };
  }

  const target = wordPool[Math.floor(Math.random() * wordPool.length)] ?? KANA_WORDS[0];
  const others = shuffleArray(
    KANA_WORDS.filter((w) => w.id !== target.id && w.kana !== target.kana)
  ).slice(0, 3);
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
    questionLabel: `Word Selection · Kata ${target.script === 'hiragana' ? 'Hiragana' : 'Katakana'}`,
    instruction: 'Pilih kartu kata bahasa Jepang yang sesuai dengan arti berikut:',
    prompt: target.meaning,
    promptSub: `Pelafalan: [${target.romaji}]`,
    options: choices.map((c) => c.text),
    correctAnswer: target.kana,
    explanation: `"${target.meaning}" ditulis ${target.kana} (${target.romaji}). ${target.tip}`,
    speakText: target.kana,
    wordChoices: choices,
  };
}

function buildKanaWordBankQuestion(
  chosenType: 'char' | 'word' | 'sentence',
  wordPool: KanaWord[],
  sentencePool: KanaSentence[],
  allKana: KanaItem[]
): QuizQuestion {
  if (chosenType === 'sentence' && sentencePool.length > 0) {
    const sent = sentencePool[Math.floor(Math.random() * sentencePool.length)];
    const correctTokens = tokenizeJapaneseSentence(sent.kana);
    const distractorSource = sentencePool
      .filter((s) => s.id !== sent.id)
      .flatMap((s) => tokenizeJapaneseSentence(s.kana));
    const bankTokens = createBankTokens(correctTokens, distractorSource, 3);

    return {
      id: makeId(`q-wb-${sent.id}`),
      format: 'word_bank',
      questionType: 'sentence',
      script: sent.script,
      category: sent.category,
      questionLabel: 'Word Bank / Sentence Building · Kalimat Kana',
      instruction: 'Susun kalimat bahasa Jepang berikut dari blok kata yang tersedia:',
      prompt: sent.meaning,
      promptSub: `Petunjuk bunyi: ${sent.romaji}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `Kalimat yang benar: ${sent.kana} (${sent.romaji}) — "${sent.meaning}". ${sent.tip}`,
      speakText: sent.kana,
      bankTokens,
      correctTokens,
    };
  }

  const word = wordPool[Math.floor(Math.random() * wordPool.length)] ?? KANA_WORDS[0];
  const correctTokens = splitKanaMoras(word.kana);
  const sameScriptChars = allKana
    .filter((k) => k.script === word.script)
    .map((k) => k.char);
  const bankTokens = createBankTokens(correctTokens, sameScriptChars, 3);

  return {
    id: makeId(`q-wb-${word.id}`),
    format: 'word_bank',
    questionType: 'word',
    script: word.script,
    category: word.category,
    questionLabel: `Word Bank · Susun Kata ${word.script === 'hiragana' ? 'Hiragana' : 'Katakana'}`,
    instruction: 'Susun huruf Kana menjadi kata yang tepat untuk arti dan pelafalan berikut:',
    prompt: word.meaning,
    promptSub: `Bacaan: "${word.romaji}"`,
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
  wordPool: KanaWord[],
  sentencePool: KanaSentence[],
  allKana: KanaItem[]
): QuizQuestion {
  if (chosenType === 'char' || (chosenType === 'word' && Math.random() < 0.5)) {
    const candidates = wordPool.filter((w) => splitKanaMoras(w.kana).length >= 2);
    const word = candidates[Math.floor(Math.random() * candidates.length)] ?? KANA_WORDS[0];
    const moras = splitKanaMoras(word.kana);
    const blankIdx = Math.floor(Math.random() * moras.length);
    const targetMora = moras[blankIdx];
    const before = moras.slice(0, blankIdx).join('');
    const after = moras.slice(blankIdx + 1).join('');

    const distractorChars = shuffleArray(
      allKana.filter((k) => k.script === word.script && k.char !== targetMora)
    )
      .slice(0, 3)
      .map((k) => k.char);
    const options = shuffleArray([targetMora, ...distractorChars]);

    return {
      id: makeId(`q-fb-${word.id}`),
      format: 'fill_blank',
      questionType: 'word',
      script: word.script,
      category: word.category,
      questionLabel: 'Fill in the Blanks · Lengkapi Kata Kana',
      instruction: 'Pilih huruf yang tepat untuk mengisi bagian yang rumpang:',
      prompt: `${before}(   )${after}`,
      promptSub: `${word.romaji} · Arti: "${word.meaning}"`,
      options,
      correctAnswer: targetMora,
      explanation: `Kata lengkapnya adalah ${word.kana} (${word.romaji} — "${word.meaning}"). ${word.tip}`,
      speakText: word.kana,
      sentenceParts: [before, after],
    };
  }

  const sent = sentencePool[Math.floor(Math.random() * sentencePool.length)] ?? KANA_SENTENCES[0];
  const tokens = tokenizeJapaneseSentence(sent.kana);
  const blankIdx = tokens.length >= 3 ? Math.min(tokens.length - 2, 1) : 0;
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
    questionLabel: 'Fill in the Blanks · Kalimat Kana',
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
  sentencePool: KanaSentence[],
  wordPool: KanaWord[]
): QuizQuestion {
  const usable = sentencePool.filter((s) => tokenizeJapaneseSentence(s.kana).length >= 2);
  if (usable.length > 0) {
    const sent = usable[Math.floor(Math.random() * usable.length)];
    const tokens = tokenizeJapaneseSentence(sent.kana);
    const splitAt = Math.max(1, tokens.length - 2);
    const prefix = tokens.slice(0, splitAt).join(' ');
    const ending = tokens.slice(splitAt).join(' ');

    const otherEndings = usable
      .filter((s) => s.id !== sent.id)
      .map((s) => {
        const t = tokenizeJapaneseSentence(s.kana);
        return t.slice(Math.max(1, t.length - 2)).join(' ');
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
      questionLabel: 'Complete the Sentence · Lengkapi Kalimat',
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

  return buildWordMcqQuestion(wordPool[0] ?? KANA_WORDS[0]);
}

function buildKanaSentenceTranslationQuestion(sentencePool: KanaSentence[]): QuizQuestion {
  const sent = sentencePool[Math.floor(Math.random() * sentencePool.length)] ?? KANA_SENTENCES[0];
  const correctTokens = tokenizeIndonesianSentence(sent.meaning);
  const distractorWords = sentencePool
    .filter((s) => s.id !== sent.id)
    .flatMap((s) => tokenizeIndonesianSentence(s.meaning));
  const bankTokens = createBankTokens(correctTokens, distractorWords, 3);

  return {
    id: makeId(`q-st-${sent.id}`),
    format: 'sentence_translation',
    questionType: 'sentence',
    script: sent.script,
    category: sent.category,
    questionLabel: 'Sentence Translation · Terjemahkan Kalimat',
    instruction: 'Susun terjemahan bahasa Indonesia yang tepat dari kalimat Jepang berikut:',
    prompt: sent.kana,
    promptSub: `Bacaan: ${sent.romaji}`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: correctTokens.join(' '),
    explanation: `"${sent.kana}" (${sent.romaji}) berarti "${sent.meaning}". ${sent.tip}`,
    speakText: sent.kana,
    bankTokens,
    correctTokens,
  };
}

export class QuestionDeckGenerator {
  private config: QuizConfig;
  private charDeck: KanaItem[] = [];
  private wordDeck: KanaWord[] = [];
  private sentenceDeck: KanaSentence[] = [];
  private lastPrompt = '';
  private lastFormat: ExerciseFormat | null = null;

  constructor(config: QuizConfig) {
    this.config = config;
    this.refillCharDeck();
    this.refillWordDeck();
    this.refillSentenceDeck();
  }

  private refillCharDeck() {
    this.charDeck = shuffleArray(getAllKanaPool(this.config));
  }

  private refillWordDeck() {
    this.wordDeck = shuffleArray(getWordPool(this.config));
  }

  private refillSentenceDeck() {
    this.sentenceDeck = shuffleArray(getSentencePool(this.config));
  }

  public nextQuestion(): QuizQuestion {
    const enabledFormats = normalizeExerciseFormats(this.config.exerciseFormats);
    const allKana = [...HIRAGANA_ITEMS, ...KATAKANA_ITEMS];
    const charPool = getAllKanaPool(this.config);
    const wordPool = getWordPool(this.config);
    const sentencePool = getSentencePool(this.config);

    let question: QuizQuestion | null = null;

    for (let attempt = 0; attempt < 4; attempt++) {
      const chosenFormat = pickNextFormat(enabledFormats, this.lastFormat);
      let chosenType: 'char' | 'word' | 'sentence';

      if (
        this.config.questionType === 'char' ||
        this.config.questionType === 'word' ||
        this.config.questionType === 'sentence'
      ) {
        chosenType = this.config.questionType;
      } else if (this.config.category === 'special') {
        chosenType = Math.random() < 0.7 ? 'word' : 'sentence';
      } else {
        const roll = Math.random();
        if (roll < 0.45) chosenType = 'char';
        else if (roll < 0.8) chosenType = 'word';
        else chosenType = 'sentence';
      }

      if (chosenType === 'char' && this.charDeck.length === 0) {
        chosenType = 'word';
      }

      if (chosenFormat === 'match_pairs') {
        question = buildKanaMatchPairsQuestion(chosenType, charPool, wordPool, this.config);
      } else if (chosenFormat === 'word_selection') {
        question = buildKanaWordSelectionQuestion(chosenType, charPool, wordPool, allKana);
      } else if (chosenFormat === 'word_bank') {
        question = buildKanaWordBankQuestion(chosenType, wordPool, sentencePool, allKana);
      } else if (chosenFormat === 'fill_blank') {
        question = buildKanaFillBlankQuestion(chosenType, wordPool, sentencePool, allKana);
      } else if (chosenFormat === 'complete_sentence') {
        question = buildKanaCompleteSentenceQuestion(sentencePool, wordPool);
      } else if (chosenFormat === 'sentence_translation') {
        question = buildKanaSentenceTranslationQuestion(sentencePool);
      } else {
        if (chosenType === 'char') {
          if (this.charDeck.length === 0) this.refillCharDeck();
          question = buildCharMcqQuestion(this.charDeck.pop()!, allKana);
        } else if (chosenType === 'word') {
          if (this.wordDeck.length === 0) this.refillWordDeck();
          question = buildWordMcqQuestion(this.wordDeck.pop()!);
        } else {
          if (this.sentenceDeck.length === 0) this.refillSentenceDeck();
          question = buildSentenceMcqQuestion(this.sentenceDeck.pop()!);
        }
      }

      if (question && question.prompt !== this.lastPrompt) {
        this.lastPrompt = question.prompt;
        this.lastFormat = question.format;
        return question;
      }
    }

    const fallback = question!;
    this.lastPrompt = fallback.prompt;
    this.lastFormat = fallback.format;
    return fallback;
  }
}

export { ALL_EXERCISE_FORMATS };
