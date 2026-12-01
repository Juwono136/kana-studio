import {
  HIRAGANA_ITEMS,
  KATAKANA_ITEMS,
  KANA_WORDS,
  KANA_SENTENCES,
  KanaCategory,
  KanaItem,
  KanaScript,
  KanaSentence,
  KanaWord,
} from './kana-data';
import { QuizConfig } from './cookie-session';

export interface QuizQuestion {
  id: string;
  questionType: 'char' | 'word' | 'sentence';
  script: KanaScript | 'mixed';
  category: KanaCategory;
  questionLabel: string;
  instruction: string;
  prompt: string;
  promptSub?: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  speakText: string;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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
  if (config.script !== 'mixed') {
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
    // Katakana sentences naturally include basic Hiragana particles (mixed)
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

function buildCharQuestion(item: KanaItem, allItems: KanaItem[]): QuizQuestion {
  const scriptName = item.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const categoryName =
    item.category === 'basic'
      ? 'Huruf Dasar'
      : item.category === 'dakuten'
        ? 'Dakuten'
        : item.category === 'handakuten'
          ? 'Handakuten'
          : 'Yōon';

  // Flip randomly between:
  // Mode A (70%): Kana -> pilih Romaji
  // Mode B (30%): Romaji -> pilih Kana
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
      id: `q-char-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      questionType: 'char',
      script: item.script,
      category: item.category,
      questionLabel: `Tebak Huruf · ${scriptName} · ${categoryName}`,
      instruction: 'Pilih bacaan romaji yang tepat untuk huruf berikut:',
      prompt: item.char,
      options,
      correctAnswer: item.romaji,
      explanation: `${item.char} (${scriptName}) dibaca "${item.romaji}". ${item.pronunciationTip} Contoh: ${item.exampleWord.kana} (${item.exampleWord.romaji} — ${item.exampleWord.meaning}).`,
      speakText: item.char,
    };
  } else {
    // Romaji -> choose Kana of same script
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
      id: `q-char-${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      questionType: 'char',
      script: item.script,
      category: item.category,
      questionLabel: `Tebak Huruf · ${scriptName} · ${categoryName}`,
      instruction: `Pilih huruf ${scriptName} yang tepat untuk bunyi romaji:`,
      prompt: item.romaji,
      options,
      correctAnswer: item.char,
      explanation: `Bunyi "${item.romaji}" dalam ${scriptName} ditulis ${item.char}. ${item.pronunciationTip}`,
      speakText: item.char,
    };
  }
}

function buildWordQuestion(word: KanaWord): QuizQuestion {
  const scriptName = word.script === 'hiragana' ? 'Hiragana' : 'Katakana';
  const options = shuffleArray([word.romaji, ...word.distractorRomajis]);

  return {
    id: `q-word-${word.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    questionType: 'word',
    script: word.script,
    category: word.category,
    questionLabel: `Tebak Kata · ${scriptName}`,
    instruction: 'Pilih pelafalan romaji yang tepat untuk kata berikut:',
    prompt: word.kana,
    promptSub: `Arti: "${word.meaning}"`,
    options,
    correctAnswer: word.romaji,
    explanation: `${word.kana} dibaca "${word.romaji}" yang berarti "${word.meaning}". ${word.tip}`,
    speakText: word.kana,
  };
}

function buildSentenceQuestion(sentence: KanaSentence): QuizQuestion {
  const scriptName =
    sentence.script === 'hiragana'
      ? 'Hiragana'
      : sentence.script === 'katakana'
        ? 'Katakana'
        : 'Hiragana & Katakana';

  // Alternate between asking meaning and asking romaji reading
  const askMeaning = Math.random() < 0.65;

  if (askMeaning) {
    const options = shuffleArray([sentence.meaning, ...sentence.distractorMeanings]);
    return {
      id: `q-sent-${sentence.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      questionType: 'sentence',
      script: sentence.script,
      category: sentence.category,
      questionLabel: `Tebak Kalimat · ${scriptName}`,
      instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kalimat ini:',
      prompt: sentence.kana,
      options,
      correctAnswer: sentence.meaning,
      explanation: `${sentence.kana} (${sentence.romaji}) berarti "${sentence.meaning}". ${sentence.tip}`,
      speakText: sentence.kana,
    };
  } else {
    const options = shuffleArray([sentence.romaji, ...sentence.distractorRomajis]);
    return {
      id: `q-sent-${sentence.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      questionType: 'sentence',
      script: sentence.script,
      category: sentence.category,
      questionLabel: `Tebak Kalimat · ${scriptName}`,
      instruction: 'Pilih cara baca romaji yang tepat untuk kalimat ini:',
      prompt: sentence.kana,
      promptSub: `Arti: "${sentence.meaning}"`,
      options,
      correctAnswer: sentence.romaji,
      explanation: `${sentence.kana} dibaca "${sentence.romaji}" ("${sentence.meaning}"). ${sentence.tip}`,
      speakText: sentence.kana,
    };
  }
}

export class QuestionDeckGenerator {
  private config: QuizConfig;
  private charDeck: KanaItem[] = [];
  private wordDeck: KanaWord[] = [];
  private sentenceDeck: KanaSentence[] = [];
  private lastPrompt = '';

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
    let chosenType: 'char' | 'word' | 'sentence';

    if (this.config.questionType !== 'all') {
      chosenType = this.config.questionType;
    } else if (this.config.category === 'special') {
      // Special rules (sokuon & long vowels) are best tested via words & sentences
      chosenType = Math.random() < 0.7 ? 'word' : 'sentence';
    } else {
      // Balanced mix: 50% char, 32% word, 18% sentence
      const roll = Math.random();
      if (roll < 0.5) chosenType = 'char';
      else if (roll < 0.82) chosenType = 'word';
      else chosenType = 'sentence';
    }

    // Fallback if charDeck is empty (e.g. category === 'special' & questionType === 'char')
    if (chosenType === 'char' && this.charDeck.length === 0) {
      chosenType = 'word';
    }

    let question: QuizQuestion;
    const allKana = [...HIRAGANA_ITEMS, ...KATAKANA_ITEMS];

    for (let attempt = 0; attempt < 3; attempt++) {
      if (chosenType === 'char') {
        if (this.charDeck.length === 0) this.refillCharDeck();
        const item = this.charDeck.pop()!;
        question = buildCharQuestion(item, allKana);
      } else if (chosenType === 'word') {
        if (this.wordDeck.length === 0) this.refillWordDeck();
        const word = this.wordDeck.pop()!;
        question = buildWordQuestion(word);
      } else {
        if (this.sentenceDeck.length === 0) this.refillSentenceDeck();
        const sent = this.sentenceDeck.pop()!;
        question = buildSentenceQuestion(sent);
      }

      if (question!.prompt !== this.lastPrompt) {
        this.lastPrompt = question!.prompt;
        return question!;
      }
    }

    // Fallback return
    this.lastPrompt = question!.prompt;
    return question!;
  }
}
