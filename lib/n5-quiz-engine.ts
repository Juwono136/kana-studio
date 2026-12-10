import {
  ExerciseFormat,
  QuizConfig,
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
import {
  BankToken,
  ConcreteDifficulty,
  DeckInitSeed,
  MatchPairItem,
  QuizQuestion,
  createBankTokens,
  getDifficultyParams,
  pickNextFormat,
  resolveQuestionDifficulty,
  splitKanaMoras,
  tokenizeIndonesianSentence,
  tokenizeJapaneseSentence,
  withDifficultyLabel,
} from './quiz-engine';
import { N5_VOCAB_ITEMS, N5VocabItem } from './n5-vocab-data';
import { N5_KANJI_ITEMS, N5KanjiItem } from './n5-kanji-data';
import {
  N5GrammarExample,
  N5GrammarItem,
  N5GrammarQuizPrompt,
} from './n5-grammar-data';
import { EXPANDED_N5_GRAMMAR_ITEMS } from './n5-grammar-bank';
import {
  ContextualSentence,
  EXTRA_KANJI_EXAMPLES,
  EXTRA_KANJI_SENTENCES,
  EXTRA_VOCAB_EXAMPLES,
} from './n5-vocab-kanji-bank';
import { generateDynamicWaktuAngkaPool } from './n5-number-time-generator';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// ==========================================
// ENRICHED DATA POOLS (LAZY-LOADED BY ENGINE ONLY)
// ==========================================

const EXPANDED_VOCAB_ITEMS: N5VocabItem[] = N5_VOCAB_ITEMS.map((v) => {
  if (v.example) return v;
  const extra = EXTRA_VOCAB_EXAMPLES[v.id];
  return extra ? { ...v, example: extra } : v;
});

const EXPANDED_KANJI_ITEMS: N5KanjiItem[] = N5_KANJI_ITEMS.map((k) => {
  const extras = EXTRA_KANJI_EXAMPLES[k.id] ?? [];
  if (extras.length === 0) return k;
  const seenWords = new Set(k.examples.map((e) => e.word));
  const merged = [...k.examples];
  for (const ex of extras) {
    if (!seenWords.has(ex.word)) {
      seenWords.add(ex.word);
      merged.push(ex);
    }
  }
  return { ...k, examples: merged };
});

function primaryKana(v: N5VocabItem): string {
  return v.kana.split(/[・\/]/)[0].trim();
}

function primaryKanji(v: N5VocabItem): string | undefined {
  if (!v.kanji) return undefined;
  return v.kanji.split(/[・\/]/)[0].trim();
}

// Precomputed Kana moras pool for vocab mora fill-blank distractors
const KANA_MORA_POOL: string[] = Array.from(
  new Set(
    EXPANDED_VOCAB_ITEMS.flatMap((v) => splitKanaMoras(primaryKana(v))).filter(
      (m) => m.length >= 1 && m.length <= 2
    )
  )
);

// Precompute Kanji -> all contextual Japanese sentences containing that Kanji
const KANJI_CONTEXT_SENTENCES_MAP = new Map<string, ContextualSentence[]>();
for (const kanji of EXPANDED_KANJI_ITEMS) {
  const collected: ContextualSentence[] = [];
  const seenJp = new Set<string>();

  for (const extraSent of EXTRA_KANJI_SENTENCES[kanji.id] ?? []) {
    if (!seenJp.has(extraSent.jp)) {
      seenJp.add(extraSent.jp);
      collected.push(extraSent);
    }
  }

  for (const v of EXPANDED_VOCAB_ITEMS) {
    if (v.example && v.kanji && v.kanji.includes(kanji.char) && !seenJp.has(v.example.jp)) {
      seenJp.add(v.example.jp);
      collected.push(v.example);
    }
  }

  if (collected.length > 0) {
    KANJI_CONTEXT_SENTENCES_MAP.set(kanji.char, collected);
  }
}

function isKatakanaMora(mora: string): boolean {
  return /[\u30A0-\u30FF]/.test(mora);
}

// Flattened Bunpou prompt entries so SmartDeck tracks every single exercise (~50/topic)
interface FlatGrammarQuizEntry {
  entryId: string;
  topic: N5GrammarItem;
  quiz: N5GrammarQuizPrompt;
}

interface FlatGrammarExampleEntry {
  entryId: string;
  topic: N5GrammarItem;
  example: N5GrammarExample;
}

interface BuiltN5Question {
  question: QuizQuestion;
  conceptKeys: string[];
  vocabIds?: string[];
  kanjiIds?: string[];
  grammarQuizIds?: string[];
  grammarExampleIds?: string[];
  topicIds?: string[];
}

function vocabConceptKeys(item: N5VocabItem, extra: Array<string | undefined | null> = []): string[] {
  return [
    `vocab:${item.id}`,
    `surf:${primaryKana(item)}`,
    item.kanji ? `surf:${primaryKanji(item)}` : null,
    `mean:${normalizePromptKey(item.meaning)}`,
    ...extra,
  ].filter((x): x is string => Boolean(x));
}

function kanjiConceptKeys(item: N5KanjiItem, extra: Array<string | undefined | null> = []): string[] {
  return [
    `kanji:${item.id}`,
    `surf:${item.char}`,
    `mean:${normalizePromptKey(item.meaning)}`,
    ...extra,
  ].filter((x): x is string => Boolean(x));
}

// ==========================================
// 1. KOSAKATA JLPT N5 BUILDERS (7 FORMATS)
// ==========================================

function buildVocabMcq(
  item: N5VocabItem,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator,
  vocabPool: N5VocabItem[] = EXPANDED_VOCAB_ITEMS
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const combinedSource =
    vocabPool === EXPANDED_VOCAB_ITEMS
      ? EXPANDED_VOCAB_ITEMS
      : [...vocabPool, ...EXPANDED_VOCAB_ITEMS];
  const sameCategoryPool = combinedSource.filter(
    (v) => v.id !== item.id && v.meaning !== item.meaning
  );
  const prioritized = sameCategoryPool.filter(
    (v) => v.category === item.category && v.pos === item.pos
  );
  const sameCat = sameCategoryPool.filter((v) => v.category === item.category);
  const pool =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(prioritized), ...shuffleArray(sameCat), ...shuffleArray(sameCategoryPool)]
      : [...shuffleArray(sameCat), ...shuffleArray(sameCategoryPool)];

  const anglePatterns: Array<'jp_to_id' | 'id_to_jp' | 'kanji_to_kana' | 'kana_to_kanji'> =
    item.kanji
      ? diff === 'hard' || diff === 'very_hard'
        ? ['kanji_to_kana', 'jp_to_id']
        : ['jp_to_id', 'id_to_jp']
      : diff === 'easy'
        ? ['jp_to_id', 'jp_to_id', 'id_to_jp']
        : ['jp_to_id', 'id_to_jp'];

  const angle = anglePatterns[rotator.nextIndex(`v-angle:${item.id}`, anglePatterns.length)];
  const displayWord = item.kanji ? `${item.kanji}（${item.kana}）` : item.kana;
  const yenNote =
    item.id.startsWith('v-dyn-yen-') && item.kana.endsWith('よえん')
      ? ' Catatan: angka 4 sebelum 円 dibaca "yoen" (よえん).'
      : '';
  const conceptKeys = vocabConceptKeys(item);

  if (angle === 'kanji_to_kana' && item.kanji) {
    const useAltDisplay =
      Boolean(item.quizHints?.altDisplayForReading) &&
      rotator.nextIndex(`v-alt-disp:${item.id}`, 2) === 1;
    const promptWord = useAltDisplay
      ? item.quizHints!.altDisplayForReading!
      : item.kanji;

    const distractors: string[] = [];
    for (const trap of item.quizHints?.confusableKana ?? []) {
      if (distractors.length >= 3) break;
      if (trap !== item.kana && !distractors.includes(trap)) {
        distractors.push(trap);
      }
    }
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (candidate.kana !== item.kana && !distractors.includes(candidate.kana)) {
        distractors.push(candidate.kana);
      }
    }
    const options = shuffleArray([item.kana, ...distractors]);
    return {
      question: {
        id: makeId(`q-n5v-${item.id}`),
        format: 'multiple_choice',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Pilihan Ganda · Bacaan Kosakata N5 (${item.pos})`, diff),
        instruction: 'Pilih cara baca Hiragana/Katakana yang tepat untuk kosakata berikut:',
        prompt: promptWord,
        promptSub: params.hideHints ? undefined : `Arti: "${item.meaning}"`,
        options,
        correctAnswer: item.kana,
        explanation: `${promptWord} dibaca "${item.kana}" [${item.romaji}] dan berarti "${item.meaning}".${yenNote}`,
        speakText: item.kana,
      },
      conceptKeys,
      vocabIds: [item.id],
    };
  }

  if (angle === 'kana_to_kanji' && item.kanji) {
    const distractors: string[] = [];
    for (const trap of item.quizHints?.confusableKanji ?? []) {
      if (distractors.length >= 3) break;
      if (trap !== item.kanji && !distractors.includes(trap)) {
        distractors.push(trap);
      }
    }
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (candidate.kanji && candidate.kanji !== item.kanji && !distractors.includes(candidate.kanji)) {
        distractors.push(candidate.kanji);
      }
    }
    if (distractors.length === 3) {
      const options = shuffleArray([item.kanji, ...distractors]);
      return {
        question: {
          id: makeId(`q-n5v-${item.id}`),
          format: 'multiple_choice',
          questionType: 'vocab',
          script: 'n5',
          category: item.category,
          questionLabel: withDifficultyLabel(`Pilihan Ganda · Penulisan Kanji Kosakata N5`, diff),
          instruction: 'Pilih penulisan Kanji yang tepat untuk kosakata berikut:',
          prompt: `${item.kana} (${item.meaning})`,
          promptSub: params.hideHints ? undefined : `Kelas kata: ${item.pos}`,
          options,
          correctAnswer: item.kanji,
          explanation: `"${item.kana}" (${item.meaning}) ditulis dengan Kanji ${item.kanji} [${item.romaji}].${yenNote}`,
          speakText: item.kana,
        },
        conceptKeys,
        vocabIds: [item.id],
      };
    }
  }

  if (angle === 'jp_to_id') {
    const distractors: string[] = [];
    for (const trap of item.quizHints?.confusableMeanings ?? []) {
      if (distractors.length >= 3) break;
      if (trap !== item.meaning && !distractors.includes(trap)) {
        distractors.push(trap);
      }
    }
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(candidate.meaning)) distractors.push(candidate.meaning);
    }
    const options = shuffleArray([item.meaning, ...distractors]);

    return {
      question: {
        id: makeId(`q-n5v-${item.id}`),
        format: 'multiple_choice',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Pilihan Ganda · Kosakata N5 (${item.pos})`, diff),
        instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kosakata berikut:',
        prompt: item.kanji ?? item.kana,
        promptSub: params.hideHints
          ? undefined
          : item.kanji
            ? `${item.kana} · [${item.romaji}]`
            : `[${item.romaji}]`,
        options,
        correctAnswer: item.meaning,
        explanation: `${displayWord} (${item.romaji}) berarti "${item.meaning}".${yenNote}${
          item.example ? ` Contoh: ${item.example.jp} (${item.example.id}).` : ''
        }`,
        speakText: item.kana,
      },
      conceptKeys,
      vocabIds: [item.id],
    };
  }

  const distractors: string[] = [];
  const targetIsKanji = (diff === 'very_hard' || diff === 'hard') && Boolean(item.kanji);
  const targetAnswer = targetIsKanji && item.kanji ? item.kanji : item.kana;
  const hintList = targetIsKanji
    ? item.quizHints?.confusableKanji ?? []
    : item.quizHints?.confusableKana ?? [];

  for (const trap of hintList) {
    if (distractors.length >= 3) break;
    if (trap !== targetAnswer && !distractors.includes(trap)) {
      distractors.push(trap);
    }
  }
  for (const candidate of pool) {
    if (distractors.length >= 3) break;
    const candText =
      targetIsKanji && candidate.kanji
        ? candidate.kanji
        : candidate.kana;
    if (candText !== targetAnswer && !distractors.includes(candText)) {
      distractors.push(candText);
    }
  }
  const options = shuffleArray([targetAnswer, ...distractors]);
  return {
    question: {
      id: makeId(`q-n5v-${item.id}`),
      format: 'multiple_choice',
      questionType: 'vocab',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda · Kosakata N5 (${item.pos})`, diff),
      instruction: 'Pilih kosakata bahasa Jepang yang tepat untuk arti berikut:',
      prompt: item.meaning,
      promptSub: params.hideHints ? undefined : item.pos,
      options,
      correctAnswer: targetAnswer,
      explanation: `"${item.meaning}" dalam bahasa Jepang adalah ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} [${item.romaji}].${yenNote}`,
      speakText: item.kana,
    },
    conceptKeys,
    vocabIds: [item.id],
  };
}

function buildVocabMatchPairs(
  vocabDeck: SmartDeck<N5VocabItem>,
  vocabPool: N5VocabItem[],
  category: string,
  diff: ConcreteDifficulty,
  turn: number,
  hotVocabIds: Set<string>,
  masteredOnly = false
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const coolPairsAvailable = vocabDeck.coolCount(turn, hotVocabIds);
  const picked =
    vocabDeck.remainingInCycle >= 4 || vocabDeck.size >= 4
      ? vocabDeck.drawBatch(4, turn, {
          excludeIds: coolPairsAvailable >= 4 ? hotVocabIds : undefined,
          softDeprioritizeIds: hotVocabIds,
          canAdd: (v, soFar) => {
            const lt =
              params.hideHints && v.kanji
                ? v.kanji
                : v.kanji
                  ? `${v.kanji} (${v.kana})`
                  : v.kana;
            return !soFar.some((p) => {
              const pLt =
                params.hideHints && p.kanji
                  ? p.kanji
                  : p.kanji
                    ? `${p.kanji} (${p.kana})`
                    : p.kana;
              return pLt === lt || p.meaning === v.meaning;
            });
          },
        })
      : shuffleArray(vocabPool.length >= 4 || masteredOnly ? vocabPool : EXPANDED_VOCAB_ITEMS).slice(0, 4);

  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  const pickedItems: N5VocabItem[] = [];

  for (const v of picked) {
    const leftText =
      params.hideHints && v.kanji
        ? v.kanji
        : v.kanji
          ? `${v.kanji} (${v.kana})`
          : v.kana;
    if (usedLeft.has(leftText) || usedRight.has(v.meaning)) {
      vocabDeck.deferBackToCycle(v);
      continue;
    }
    usedLeft.add(leftText);
    usedRight.add(v.meaning);
    pickedItems.push(v);
    pairs.push({
      id: v.id,
      left: leftText,
      right: v.meaning,
      speak: v.kana,
    });
  }

  if (!masteredOnly && pairs.length < 4) {
    for (const v of shuffleArray(EXPANDED_VOCAB_ITEMS)) {
      if (pairs.length >= 4) break;
      const leftText =
        params.hideHints && v.kanji
          ? v.kanji
          : v.kanji
            ? `${v.kanji} (${v.kana})`
            : v.kana;
      if (usedLeft.has(leftText) || usedRight.has(v.meaning)) continue;
      usedLeft.add(leftText);
      usedRight.add(v.meaning);
      pickedItems.push(v);
      pairs.push({
        id: v.id,
        left: leftText,
        right: v.meaning,
        speak: v.kana,
      });
    }
  }

  const vocabIds = pickedItems.map((v) => v.id);
  const conceptKeys = pickedItems.flatMap((v) => vocabConceptKeys(v));

  return {
    question: {
      id: makeId('q-n5v-mp'),
      format: 'match_pairs',
      questionType: 'vocab',
      script: 'n5',
      category,
      questionLabel: withDifficultyLabel('Match the Pairs · Kosakata JLPT N5', diff),
      instruction: 'Pasangkan kosakata bahasa Jepang di kiri dengan arti yang tepat di kanan:',
      prompt: pairs.map((p) => p.left).join(' · '),
      promptSub: `Cocokkan ${pairs.length} pasangan kosakata N5`,
      options: pairs.map((p) => `${p.left} = ${p.right}`),
      correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
      explanation: `Pasangan tepat: ${pairs.map((p) => `${p.left} = ${p.right}`).join(' · ')}.`,
      speakText: pairs[0]?.speak ?? '',
      matchPairs: pairs,
    },
    conceptKeys,
    vocabIds,
  };
}

function buildVocabWordSelection(
  item: N5VocabItem,
  pool: N5VocabItem[],
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const targetText = item.kanji ?? item.kana;
  const source = pool.length >= params.wordChoiceCount ? pool : EXPANDED_VOCAB_ITEMS;
  const samePos = source.filter(
    (v) =>
      v.id !== item.id &&
      v.kana !== item.kana &&
      v.meaning !== item.meaning &&
      (v.kanji ?? v.kana) !== targetText &&
      v.category === item.category &&
      v.pos === item.pos
  );
  const sameCat = source.filter(
    (v) =>
      v.id !== item.id &&
      v.kana !== item.kana &&
      v.meaning !== item.meaning &&
      (v.kanji ?? v.kana) !== targetText &&
      v.category === item.category
  );
  const anyOther = source.filter(
    (v) =>
      v.id !== item.id &&
      v.kana !== item.kana &&
      v.meaning !== item.meaning &&
      (v.kanji ?? v.kana) !== targetText
  );
  const conceptKeys = vocabConceptKeys(item);

  if (params.hideHints && item.quizHints) {
    const trapPool = item.kanji
      ? item.quizHints.confusableKanji ?? []
      : item.quizHints.confusableKana ?? [];
    const trapChoices: Array<{ text: string; sub?: string; speak: string }> = [];
    const usedText = new Set<string>([targetText]);

    for (const t of trapPool) {
      if (trapChoices.length >= params.wordChoiceCount - 1) break;
      if (!usedText.has(t)) {
        usedText.add(t);
        trapChoices.push({ text: t, speak: t });
      }
    }
    for (const cand of [...shuffleArray(samePos), ...shuffleArray(sameCat), ...shuffleArray(anyOther)]) {
      if (trapChoices.length >= params.wordChoiceCount - 1) break;
      const candText = cand.kanji ?? cand.kana;
      if (!usedText.has(candText)) {
        usedText.add(candText);
        trapChoices.push({ text: candText, speak: cand.kana });
      }
    }

    if (trapChoices.length >= 3) {
      const choices = shuffleArray([
        { text: targetText, speak: item.kana },
        ...trapChoices,
      ]);
      return {
        question: {
          id: makeId(`q-n5v-ws-${item.id}`),
          format: 'word_selection',
          questionType: 'vocab',
          script: 'n5',
          category: item.category,
          questionLabel: withDifficultyLabel(`Word Selection · Kosakata N5 (${item.pos})`, diff),
          instruction: 'Pilih kartu kosakata bahasa Jepang yang sesuai dengan arti berikut:',
          prompt: item.meaning,
          promptSub: undefined,
          options: choices.map((c) => c.text),
          correctAnswer: targetText,
          explanation: `"${item.meaning}" dalam bahasa Jepang adalah ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} [${item.romaji}].`,
          speakText: item.kana,
          wordChoices: choices,
        },
        conceptKeys,
        vocabIds: [item.id],
      };
    }
  }

  const candidates =
    samePos.length >= params.wordChoiceCount - 1
      ? [...shuffleArray(samePos), ...shuffleArray(sameCat), ...shuffleArray(anyOther)]
      : [...shuffleArray(sameCat), ...shuffleArray(anyOther)];

  const others: N5VocabItem[] = [];
  const usedDisplay = new Set<string>([targetText]);
  for (const cand of candidates) {
    if (others.length >= params.wordChoiceCount - 1) break;
    const candText = cand.kanji ?? cand.kana;
    if (usedDisplay.has(candText)) continue;
    usedDisplay.add(candText);
    others.push(cand);
  }

  const choices = shuffleArray([
    {
      text: targetText,
      sub: !params.hideHints && item.kanji ? item.kana : undefined,
      speak: item.kana,
    },
    ...others.map((o) => ({
      text: o.kanji ?? o.kana,
      sub: !params.hideHints && o.kanji ? o.kana : undefined,
      speak: o.kana,
    })),
  ]);

  return {
    question: {
      id: makeId(`q-n5v-ws-${item.id}`),
      format: 'word_selection',
      questionType: 'vocab',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(`Word Selection · Kosakata N5 (${item.pos})`, diff),
      instruction: 'Pilih kartu kosakata bahasa Jepang yang sesuai dengan arti berikut:',
      prompt: item.meaning,
      promptSub: params.hideHints ? undefined : `Kelas kata: ${item.pos}`,
      options: choices.map((c) => c.text),
      correctAnswer: targetText,
      explanation: `"${item.meaning}" dalam bahasa Jepang adalah ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} [${item.romaji}].`,
      speakText: item.kana,
      wordChoices: choices,
    },
    conceptKeys,
    vocabIds: [item.id],
  };
}

function buildVocabWordBank(
  item: N5VocabItem,
  pool: N5VocabItem[],
  diff: ConcreteDifficulty,
  promptGuard: PromptGuard,
  conceptTracker: ConceptTracker,
  turn: number,
  rotator: SubVariantRotator
): BuiltN5Question {
  const params = getDifficultyParams(diff);

  if (
    item.example &&
    !promptGuard.hasSeenRecently(item.example.id) &&
    !conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(item.example.jp)}`, turn) &&
    !conceptTracker.isKeyHot(`mean:${normalizePromptKey(item.example.id)}`, turn)
  ) {
    const correctTokens = tokenizeJapaneseSentence(item.example.jp);
    if (correctTokens.length >= 2) {
      const poolExamples = pool.filter((v) => v.id !== item.id && v.example);
      const sourceForDistractors =
        poolExamples.length >= 6
          ? [...shuffleArray(poolExamples), ...shuffleArray(EXPANDED_VOCAB_ITEMS.filter((v) => v.id !== item.id && v.example))]
          : shuffleArray(EXPANDED_VOCAB_ITEMS.filter((v) => v.id !== item.id && v.example));

      const distractorTokens = sourceForDistractors
        .slice(0, 14)
        .flatMap((v) => tokenizeJapaneseSentence(v.example!.jp));
      const bankTokens = createBankTokens(
        correctTokens,
        distractorTokens,
        params.bankDistractors
      );

      return {
        question: {
          id: makeId(`q-n5v-wb-${item.id}`),
          format: 'word_bank',
          questionType: 'vocab',
          script: 'n5',
          category: item.category,
          questionLabel: withDifficultyLabel('Word Bank / Sentence Building · Kosakata N5', diff),
          instruction: 'Susun kalimat bahasa Jepang untuk arti berikut dari blok kata yang tersedia:',
          prompt: item.example.id,
          promptSub: params.hideHints
            ? undefined
            : `Kosakata inti: ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} — ${item.meaning}`,
          options: bankTokens.map((t) => t.text),
          correctAnswer: correctTokens.join(' '),
          explanation: `Kalimat lengkap: ${item.example.jp} (${item.example.romaji}) berarti "${item.example.id}".`,
          speakText: item.example.jp,
          bankTokens,
          correctTokens,
        },
        conceptKeys: vocabConceptKeys(item, [
          `stem:${normalizeSurfaceKey(item.example.jp)}`,
          `mean:${normalizePromptKey(item.example.id)}`,
        ]),
        vocabIds: [item.id],
      };
    }
  }

  if (item.quizHints?.wordBankChunks && item.quizHints.wordBankChunks.length >= 2) {
    const correctTokens = item.quizHints.wordBankChunks;
    const poolChunks = shuffleArray(pool.filter((v) => v.id !== item.id && v.quizHints?.wordBankChunks))
      .slice(0, 10)
      .flatMap((v) => v.quizHints!.wordBankChunks!);
    const bankTokens = createBankTokens(
      correctTokens,
      [
        ...poolChunks,
        'いちまん',
        'さんびゃく',
        'ろっぴゃく',
        'はっぴゃく',
        'さんぜん',
        'はっせん',
        'ごぜん',
        'ごご',
        'よじ',
        'くじ',
        'はん',
      ],
      params.bankDistractors
    );

    return {
      question: {
        id: makeId(`q-n5v-wb-${item.id}`),
        format: 'word_bank',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Word Bank · Susun Kosakata N5 (${item.pos})`, diff),
        instruction: 'Susun pelafalan bahasa Jepang yang tepat dari potongan kata berikut:',
        prompt: item.meaning,
        promptSub: params.hideHints
          ? undefined
          : `Pelafalan: [${item.romaji}]${item.kanji ? ` · Kanji: ${item.kanji}` : ''}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: correctTokens.join(' '),
        explanation: `"${item.meaning}" dalam bahasa Jepang dibaca ${item.kana}${item.kanji ? ` (${item.kanji})` : ''} [${item.romaji}].`,
        speakText: item.kana,
        bankTokens,
        correctTokens,
      },
      conceptKeys: vocabConceptKeys(item),
      vocabIds: [item.id],
    };
  }

  const pKana = primaryKana(item);
  const pKanji = primaryKanji(item);
  const correctTokens = splitKanaMoras(pKana);
  if (correctTokens.length >= 2) {
    const distractorMoras = shuffleArray(pool.length >= 6 ? pool : EXPANDED_VOCAB_ITEMS)
      .slice(0, 10)
      .flatMap((v) => splitKanaMoras(primaryKana(v)));
    const bankTokens = createBankTokens(
      correctTokens,
      distractorMoras,
      params.bankDistractors
    );

    return {
      question: {
        id: makeId(`q-n5v-wb-${item.id}`),
        format: 'word_bank',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Word Bank · Susun Kosakata N5 (${item.pos})`, diff),
        instruction: 'Susun ejaan Kana yang tepat untuk kosakata berikut:',
        prompt: item.meaning,
        promptSub: params.hideHints
          ? undefined
          : `Pelafalan: [${item.romaji}]${pKanji ? ` · Kanji: ${pKanji}` : ''}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: pKana,
        explanation: `"${item.meaning}" ditulis ${pKana}${pKanji ? ` (${pKanji})` : ''} [${item.romaji}].`,
        speakText: pKana,
        bankTokens,
        correctTokens,
      },
      conceptKeys: vocabConceptKeys(item),
      vocabIds: [item.id],
    };
  }

  return buildVocabMcq(item, diff, rotator, pool);
}

function buildVocabFillBlank(
  item: N5VocabItem,
  pool: N5VocabItem[],
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator,
  promptGuard: PromptGuard,
  conceptTracker: ConceptTracker,
  turn: number
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const pKana = primaryKana(item);
  const pKanji = primaryKanji(item);

  const bc = item.quizHints?.blankChallenge;
  if (
    bc &&
    (diff === 'hard' || diff === 'very_hard' || rotator.nextIndex(`v-fb-bc:${item.id}`, 2) === 1) &&
    !promptGuard.hasSeenRecently(bc.prompt)
  ) {
    const options = shuffleArray([bc.correct, ...bc.distractors]);
    return {
      question: {
        id: makeId(`q-n5v-fb-${item.id}`),
        format: 'fill_blank',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Fill in the Blanks · ${item.pos}`, diff),
        instruction: 'Lengkapi bagian bacaan bahasa Jepang yang rumpang berikut:',
        prompt: bc.prompt,
        promptSub: bc.sub,
        options,
        correctAnswer: bc.correct,
        explanation: `Bacaan lengkap: ${item.kana}${item.kanji ? ` (${item.kanji})` : ''} [${item.romaji}] — ${item.meaning}.`,
        speakText: item.kana,
        sentenceParts: [bc.before, bc.after],
      },
      conceptKeys: vocabConceptKeys(item),
      vocabIds: [item.id],
    };
  }

  if (
    item.example &&
    !conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(item.example.jp)}`, turn) &&
    !conceptTracker.isKeyHot(`mean:${normalizePromptKey(item.example.id)}`, turn)
  ) {
    const jp = item.example.jp;
    const kanjiVariants = item.kanji
      ? item.kanji.split(/[・\/]/).map((s) => s.trim()).filter(Boolean)
      : [];
    const kanaVariants = item.kana
      .split(/[・\/]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const matchedKanji = kanjiVariants.find((kv) => jp.includes(kv)) ?? null;
    const matchedKana = !matchedKanji ? (kanaVariants.find((kn) => jp.includes(kn)) ?? null) : null;
    const matchTarget = matchedKanji ?? matchedKana;
    const matchedByKanji = Boolean(matchedKanji);

    if (matchTarget) {
      const idx = jp.indexOf(matchTarget);
      const before = jp.slice(0, idx);
      const after = jp.slice(idx + matchTarget.length);
      const blankPrompt = `${before}(   )${after}`;

      if (!promptGuard.hasSeenRecently(blankPrompt)) {
        const distractors: string[] = [];
        const hintDistractors = matchedByKanji
          ? item.quizHints?.confusableKanji ?? []
          : item.quizHints?.confusableKana ?? [];
        for (const h of hintDistractors) {
          if (distractors.length >= 3) break;
          if (h && h !== matchTarget && !distractors.includes(h)) {
            distractors.push(h);
          }
        }

        const combinedSource = pool === EXPANDED_VOCAB_ITEMS ? EXPANDED_VOCAB_ITEMS : [...pool, ...EXPANDED_VOCAB_ITEMS];
        const sameCatDistractors = combinedSource.filter((v) => {
          if (v.id === item.id || v.category !== item.category) return false;
          const candText = matchedByKanji ? primaryKanji(v) : primaryKana(v);
          return Boolean(candText && candText !== matchTarget);
        });
        const anyDistractors = combinedSource.filter((v) => {
          if (v.id === item.id) return false;
          const candText = matchedByKanji ? primaryKanji(v) : primaryKana(v);
          return Boolean(candText && candText !== matchTarget);
        });
        const sourcePool = [...shuffleArray(sameCatDistractors), ...shuffleArray(anyDistractors)];

        for (const cand of sourcePool) {
          if (distractors.length >= 3) break;
          const text = matchedByKanji ? primaryKanji(cand) : primaryKana(cand);
          if (text && text !== matchTarget && !distractors.includes(text)) {
            distractors.push(text);
          }
        }
        if (distractors.length === 3) {
          const options = shuffleArray([matchTarget, ...distractors]);

          return {
            question: {
              id: makeId(`q-n5v-fb-${item.id}`),
              format: 'fill_blank',
              questionType: 'vocab',
              script: 'n5',
              category: item.category,
              questionLabel: withDifficultyLabel('Fill in the Blanks · Kosakata N5', diff),
              instruction: 'Pilih kosakata yang tepat untuk melengkapi kalimat rumpang berikut:',
              prompt: blankPrompt,
              promptSub: `Arti: "${item.example.id}"`,
              options,
              correctAnswer: matchTarget,
              explanation: `Kalimat lengkap: ${jp} (${item.example.romaji}). "${matchTarget}" berarti "${item.meaning}".`,
              speakText: jp,
              sentenceParts: [before, after],
            },
            conceptKeys: vocabConceptKeys(item, [
              `stem:${normalizeSurfaceKey(jp)}`,
              `mean:${normalizePromptKey(item.example.id)}`,
            ]),
            vocabIds: [item.id],
          };
        }
      }
    }
  }

  const moras = splitKanaMoras(pKana);
  if (moras.length >= 2) {
    const blankIdx = rotator.nextIndex(`v-fb-mora:${item.id}`, moras.length);
    const missingMora = moras[blankIdx];
    const before = moras.slice(0, blankIdx).join('');
    const after = moras.slice(blankIdx + 1).join('');
    const wantKatakana = isKatakanaMora(missingMora);

    const candidateMoras = shuffleArray(
      (pool.length >= 6 ? pool : EXPANDED_VOCAB_ITEMS)
        .flatMap((v) => splitKanaMoras(primaryKana(v)))
        .concat(KANA_MORA_POOL)
    ).filter(
      (m) =>
        m !== missingMora &&
        m.length <= 2 &&
        isKatakanaMora(m) === wantKatakana
    );

    const distractors: string[] = [];
    for (const m of candidateMoras) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(m)) distractors.push(m);
    }
    while (distractors.length < 3) {
      const fb = (wantKatakana ? ['ア', 'カ', 'サ', 'タ', 'ン'] : ['あ', 'か', 'さ', 'た', 'ん'])[
        distractors.length
      ];
      if (fb && fb !== missingMora && !distractors.includes(fb)) {
        distractors.push(fb);
      } else {
        break;
      }
    }

    const options = shuffleArray([missingMora, ...distractors]);
    return {
      question: {
        id: makeId(`q-n5v-fb-${item.id}`),
        format: 'fill_blank',
        questionType: 'vocab',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Fill in the Blanks · Ejaan Kosakata N5`, diff),
        instruction: 'Lengkapi suku kata Kana yang hilang untuk kosakata berikut:',
        prompt: `${before}(   )${after}`,
        promptSub: params.hideHints
          ? `Arti: "${item.meaning}"`
          : `Arti: "${item.meaning}"${pKanji ? ` · Kanji: ${pKanji}` : ''}`,
        options,
        correctAnswer: missingMora,
        explanation: `Ejaan lengkapnya adalah ${pKana}${pKanji ? ` (${pKanji})` : ''} [${item.romaji}] yang berarti "${item.meaning}".`,
        speakText: pKana,
        sentenceParts: [before, after],
      },
      conceptKeys: vocabConceptKeys(item),
      vocabIds: [item.id],
    };
  }

  return buildVocabMcq(item, diff, rotator, pool);
}

function buildVocabCompleteSentence(
  vocabExampleDeck: SmartDeck<N5VocabItem>,
  vocabDeck: SmartDeck<N5VocabItem>,
  vocabPool: N5VocabItem[],
  diff: ConcreteDifficulty,
  turn: number,
  rotator: SubVariantRotator,
  hotVocabIds: Set<string>,
  conceptTracker: ConceptTracker,
  promptGuard: PromptGuard,
  masteredOnly = false
): BuiltN5Question {
  const chosen = vocabExampleDeck.draw(turn, {
    excludeIds: hotVocabIds,
    prefer: (v) =>
      Boolean(
        v.example &&
          !conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(v.example.jp)}`, turn) &&
          !conceptTracker.isKeyHot(`mean:${normalizePromptKey(v.example.id)}`, turn) &&
          !promptGuard.hasSeenRecently(v.example.jp)
      ),
  });
  if (chosen && chosen.example) {
    const tokens = tokenizeJapaneseSentence(chosen.example.jp);
    if (tokens.length >= 2) {
      const tailLen =
        diff === 'hard' || diff === 'very_hard'
          ? Math.min(3, Math.max(2, tokens.length - 1))
          : 2;
      const splitAt = Math.max(1, tokens.length - tailLen);
      const prefix = tokens.slice(0, splitAt).join(' ');
      const ending = tokens.slice(splitAt).join(' ');

      const samePosExamples = vocabPool.filter(
        (v) => v.id !== chosen.id && v.example && v.pos === chosen.pos
      );
      const poolExamples = vocabPool.filter((v) => v.id !== chosen.id && v.example);
      const fallbackExamples = EXPANDED_VOCAB_ITEMS.filter(
        (v) => v.id !== chosen.id && v.example
      );
      const orderedPool = [
        ...shuffleArray(samePosExamples),
        ...shuffleArray(poolExamples),
        ...shuffleArray(fallbackExamples),
      ];

      const otherEndings = orderedPool
        .slice(0, 32)
        .map((v) => {
          const t = tokenizeJapaneseSentence(v.example!.jp);
          return t.slice(Math.max(1, t.length - tailLen)).join(' ');
        })
        .filter((e) => e && e !== ending);

      const distractors = Array.from(new Set(otherEndings)).slice(0, 3);
      while (distractors.length < 3) {
        const fb = ['です', 'あります', 'いきます', 'すきです'][distractors.length];
        if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
        else break;
      }

      return {
        question: {
          id: makeId(`q-n5v-cs-${chosen.id}`),
          format: 'complete_sentence',
          questionType: 'vocab',
          script: 'n5',
          category: chosen.category,
          questionLabel: withDifficultyLabel('Complete the Sentence · Kosakata N5', diff),
          instruction: 'Pilih bagian penutup yang tepat untuk melengkapi kalimat:',
          prompt: `${prefix} ＿＿＿`,
          promptSub: `Target arti: "${chosen.example.id}"`,
          options: shuffleArray([ending, ...distractors]),
          correctAnswer: ending,
          explanation: `Kalimat lengkap: ${chosen.example.jp} (${chosen.example.romaji}) — "${chosen.example.id}".`,
          speakText: chosen.example.jp,
          sentenceParts: [`${prefix} `, ''],
        },
        conceptKeys: vocabConceptKeys(chosen, [
          `stem:${normalizeSurfaceKey(chosen.example.jp)}`,
          `mean:${normalizePromptKey(chosen.example.id)}`,
        ]),
        vocabIds: [chosen.id],
      };
    }
  }

  const fbItem =
    vocabDeck.draw(turn, { excludeIds: hotVocabIds }) ??
    (masteredOnly ? vocabPool[0] : (vocabPool[0] ?? EXPANDED_VOCAB_ITEMS[0]));
  return buildVocabMcq(fbItem, diff, rotator, vocabPool);
}

function buildVocabSentenceTranslation(
  vocabExampleDeck: SmartDeck<N5VocabItem>,
  vocabDeck: SmartDeck<N5VocabItem>,
  vocabPool: N5VocabItem[],
  diff: ConcreteDifficulty,
  turn: number,
  rotator: SubVariantRotator,
  hotVocabIds: Set<string>,
  conceptTracker: ConceptTracker,
  promptGuard: PromptGuard,
  masteredOnly = false
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const chosen = vocabExampleDeck.draw(turn, {
    excludeIds: hotVocabIds,
    prefer: (v) =>
      Boolean(
        v.example &&
          !conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(v.example.jp)}`, turn) &&
          !conceptTracker.isKeyHot(`mean:${normalizePromptKey(v.example.id)}`, turn) &&
          !promptGuard.hasSeenRecently(v.example.jp)
      ),
  });

  if (chosen && chosen.example) {
    const correctTokens = tokenizeIndonesianSentence(chosen.example.id);
    const samePosExamples = vocabPool.filter(
      (v) => v.id !== chosen.id && v.example && v.pos === chosen.pos
    );
    const poolExamples = vocabPool.filter((v) => v.id !== chosen.id && v.example);
    const orderedDistractorSource =
      samePosExamples.length >= 6
        ? shuffleArray(samePosExamples)
        : poolExamples.length >= 8
          ? shuffleArray(poolExamples)
          : shuffleArray(EXPANDED_VOCAB_ITEMS.filter((v) => v.id !== chosen.id && v.example));

    const distractorWords = orderedDistractorSource
      .slice(0, 14)
      .flatMap((v) => tokenizeIndonesianSentence(v.example!.id));
    const bankTokens = createBankTokens(
      correctTokens,
      distractorWords,
      params.bankDistractors
    );

    return {
      question: {
        id: makeId(`q-n5v-st-${chosen.id}`),
        format: 'sentence_translation',
        questionType: 'vocab',
        script: 'n5',
        category: chosen.category,
        questionLabel: withDifficultyLabel('Sentence Translation · Kosakata N5', diff),
        instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Jepang berikut:',
        prompt: chosen.example.jp,
        promptSub: params.hideHints ? undefined : `Bacaan: ${chosen.example.romaji}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: correctTokens.join(' '),
        explanation: `"${chosen.example.jp}" (${chosen.example.romaji}) berarti "${chosen.example.id}".`,
        speakText: chosen.example.jp,
        bankTokens,
        correctTokens,
      },
      conceptKeys: vocabConceptKeys(chosen, [
        `stem:${normalizeSurfaceKey(chosen.example.jp)}`,
        `mean:${normalizePromptKey(chosen.example.id)}`,
      ]),
      vocabIds: [chosen.id],
    };
  }

  const fbItem =
    vocabDeck.draw(turn, { excludeIds: hotVocabIds }) ??
    (masteredOnly ? vocabPool[0] : (vocabPool[0] ?? EXPANDED_VOCAB_ITEMS[0]));
  return buildVocabMcq(fbItem, diff, rotator, vocabPool);
}

// ==========================================
// 2. KANJI JLPT N5 BUILDERS (7 FORMATS)
// ==========================================

function buildKanjiMcq(
  item: N5KanjiItem,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const allOther = EXPANDED_KANJI_ITEMS.filter(
    (k) => k.id !== item.id && k.meaning !== item.meaning
  );
  const sameCat = allOther.filter((k) => k.category === item.category);
  const pool =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(sameCat), ...shuffleArray(allOther)]
      : shuffleArray(allOther);

  const anglePatterns: Array<'kanji_to_meaning' | 'word_to_reading' | 'meaning_to_kanji' | 'word_to_meaning'> =
    diff === 'hard' || diff === 'very_hard'
      ? ['word_to_reading', 'meaning_to_kanji']
      : ['kanji_to_meaning', 'word_to_reading'];

  const angle = anglePatterns[rotator.nextIndex(`k-angle:${item.id}`, anglePatterns.length)];
  const exIdx = rotator.nextIndex(`k-ex:${item.id}`, item.examples.length);
  const ex = item.examples[exIdx] ?? item.examples[0];
  const baseConceptKeys = kanjiConceptKeys(item, ex ? [`surf:${ex.word}`] : []);

  if (angle === 'kanji_to_meaning') {
    const distractors: string[] = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(candidate.meaning)) distractors.push(candidate.meaning);
    }
    const options = shuffleArray([item.meaning, ...distractors]);
    return {
      question: {
        id: makeId(`q-n5k-${item.id}`),
        format: 'multiple_choice',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(
          `Pilihan Ganda · Arti Kanji N5 (${item.strokes} Goresan)`,
          diff
        ),
        instruction: 'Pilih arti yang tepat untuk huruf Kanji berikut:',
        prompt: item.char,
        promptSub: params.hideHints ? undefined : `Onyomi: ${item.onyomi} · Kunyomi: ${item.kunyomi}`,
        options,
        correctAnswer: item.meaning,
        explanation: `Kanji ${item.char} berarti "${item.meaning}" (On: ${item.onyomi}, Kun: ${item.kunyomi}). Contoh: ${ex ? `${ex.word} (${ex.reading} — ${ex.meaning})` : ''}.`,
        speakText: ex?.reading ?? item.char,
      },
      conceptKeys: baseConceptKeys,
      kanjiIds: [item.id],
    };
  }

  if (angle === 'meaning_to_kanji') {
    const distractors: string[] = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (candidate.char !== item.char && !distractors.includes(candidate.char)) {
        distractors.push(candidate.char);
      }
    }
    const options = shuffleArray([item.char, ...distractors]);
    return {
      question: {
        id: makeId(`q-n5k-${item.id}`),
        format: 'multiple_choice',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(
          `Pilihan Ganda · Identifikasi Kanji N5 (${item.strokes} Goresan)`,
          diff
        ),
        instruction: 'Pilih huruf Kanji yang tepat untuk arti dan bacaan berikut:',
        prompt: item.meaning,
        promptSub: params.hideHints
          ? `Contoh: ${ex.reading}`
          : `On: ${item.onyomi} · Kun: ${item.kunyomi}`,
        options,
        correctAnswer: item.char,
        explanation: `"${item.meaning}" ditulis dengan Kanji ${item.char} (On: ${item.onyomi}, Kun: ${item.kunyomi}). Contoh kata: ${ex.word} (${ex.reading}).`,
        speakText: ex.reading,
      },
      conceptKeys: baseConceptKeys,
      kanjiIds: [item.id],
    };
  }

  if (angle === 'word_to_meaning') {
    const distractors: string[] = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      const candEx = candidate.examples[0];
      if (candEx && candEx.meaning !== ex.meaning && !distractors.includes(candEx.meaning)) {
        distractors.push(candEx.meaning);
      }
    }
    if (distractors.length === 3) {
      const options = shuffleArray([ex.meaning, ...distractors]);
      return {
        question: {
          id: makeId(`q-n5k-${item.id}`),
          format: 'multiple_choice',
          questionType: 'kanji',
          script: 'n5',
          category: item.category,
          questionLabel: withDifficultyLabel(
            `Pilihan Ganda · Kosakata Kanji ${item.char}`,
            diff
          ),
          instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kata Kanji berikut:',
          prompt: ex.word,
          promptSub: params.hideHints ? undefined : `Bacaan: ${ex.reading}`,
          options,
          correctAnswer: ex.meaning,
          explanation: `${ex.word} (${ex.reading}) berarti "${ex.meaning}" (memakai Kanji ${item.char}: ${item.meaning}).`,
          speakText: ex.reading,
        },
        conceptKeys: baseConceptKeys,
        kanjiIds: [item.id],
      };
    }
  }

  const distractors: string[] = [];
  for (const candidate of pool) {
    if (distractors.length >= 3) break;
    const candEx = candidate.examples[rotator.nextIndex(`k-dist:${candidate.id}`, candidate.examples.length)] ?? candidate.examples[0];
    if (candEx?.reading && candEx.reading !== ex.reading && !distractors.includes(candEx.reading)) {
      distractors.push(candEx.reading);
    }
  }
  const options = shuffleArray([ex.reading, ...distractors]);
  return {
    question: {
      id: makeId(`q-n5k-${item.id}`),
      format: 'multiple_choice',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(
        `Pilihan Ganda · Bacaan Kanji N5 (${item.strokes} Goresan)`,
        diff
      ),
      instruction: 'Pilih cara baca Hiragana yang tepat untuk kata Kanji berikut:',
      prompt: ex.word,
      promptSub: params.hideHints ? undefined : `Arti: "${ex.meaning}"`,
      options,
      correctAnswer: ex.reading,
      explanation: `${ex.word} dibaca "${ex.reading}" yang berarti "${ex.meaning}" (Kanji ${item.char}: ${item.meaning}).`,
      speakText: ex.reading,
    },
    conceptKeys: baseConceptKeys,
    kanjiIds: [item.id],
  };
}

function buildKanjiMatchPairs(
  kanjiDeck: SmartDeck<N5KanjiItem>,
  pool: N5KanjiItem[],
  category: string,
  diff: ConcreteDifficulty,
  turn: number,
  rotator: SubVariantRotator,
  hotKanjiIds: Set<string>,
  masteredOnly = false
): BuiltN5Question {
  const coolPairsAvailable = kanjiDeck.coolCount(turn, hotKanjiIds);
  const picked =
    kanjiDeck.remainingInCycle >= 4 || kanjiDeck.size >= 4
      ? kanjiDeck.drawBatch(4, turn, {
          excludeIds: coolPairsAvailable >= 4 ? hotKanjiIds : undefined,
          softDeprioritizeIds: hotKanjiIds,
          canAdd: (k, soFar) =>
            !soFar.some((p) => p.char === k.char || p.meaning === k.meaning),
        })
      : shuffleArray(pool.length >= 4 || masteredOnly ? pool : EXPANDED_KANJI_ITEMS).slice(0, 4);

  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  const pickedItems: N5KanjiItem[] = [];

  for (const k of picked) {
    const ex = k.examples[rotator.nextIndex(`k-mp-ex:${k.id}`, k.examples.length)] ?? k.examples[0];
    const useCompound = rotator.nextIndex(`k-mp-mode:${k.id}`, 3) === 2 && ex?.word && ex.word.length >= 2;
    const leftText = useCompound ? ex.word : k.char;
    const rightText = useCompound
      ? `${ex.reading} (${ex.meaning})`
      : diff === 'very_hard' && ex?.reading
        ? `${ex.reading} (${k.meaning})`
        : k.meaning;

    if (usedLeft.has(leftText) || usedRight.has(rightText)) {
      kanjiDeck.deferBackToCycle(k);
      continue;
    }
    usedLeft.add(leftText);
    usedRight.add(rightText);
    pickedItems.push(k);
    pairs.push({
      id: k.id,
      left: leftText,
      right: rightText,
      speak: ex?.reading ?? k.char,
    });
  }

  if (!masteredOnly && pairs.length < 4) {
    for (const k of shuffleArray(EXPANDED_KANJI_ITEMS)) {
      if (pairs.length >= 4) break;
      if (pairs.some((p) => p.id === k.id)) continue;
      const ex = k.examples[0];
      const leftText = k.char;
      const rightText = k.meaning;
      if (usedLeft.has(leftText) || usedRight.has(rightText)) continue;
      usedLeft.add(leftText);
      usedRight.add(rightText);
      pickedItems.push(k);
      pairs.push({
        id: k.id,
        left: leftText,
        right: rightText,
        speak: ex?.reading ?? k.char,
      });
    }
  }

  return {
    question: {
      id: makeId('q-n5k-mp'),
      format: 'match_pairs',
      questionType: 'kanji',
      script: 'n5',
      category,
      questionLabel: withDifficultyLabel('Match the Pairs · 103 Kanji N5', diff),
      instruction: 'Cocokkan huruf/kata Kanji di sebelah kiri dengan arti atau bacaannya di sebelah kanan:',
      prompt: pairs.map((p) => p.left).join(' · '),
      promptSub: `Cocokkan semua ${pairs.length} pasangan Kanji`,
      options: pairs.map((p) => `${p.left} = ${p.right}`),
      correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
      explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
      speakText: pairs[0]?.speak ?? '',
      matchPairs: pairs,
    },
    conceptKeys: pickedItems.flatMap((k) => kanjiConceptKeys(k)),
    kanjiIds: pickedItems.map((k) => k.id),
  };
}

function buildKanjiWordSelection(
  item: N5KanjiItem,
  pool: N5KanjiItem[],
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const source = pool.length >= params.wordChoiceCount ? pool : EXPANDED_KANJI_ITEMS;
  const sameCat = source.filter(
    (k) => k.id !== item.id && k.char !== item.char && k.category === item.category
  );
  const anyOther = source.filter((k) => k.id !== item.id && k.char !== item.char);
  const ordered =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(sameCat), ...shuffleArray(anyOther)]
      : shuffleArray(anyOther);

  const seenChars = new Set<string>([item.char]);
  const others: N5KanjiItem[] = [];
  for (const cand of ordered) {
    if (others.length >= params.wordChoiceCount - 1) break;
    if (seenChars.has(cand.char)) continue;
    seenChars.add(cand.char);
    others.push(cand);
  }

  const useWordMode = rotator.nextIndex(`k-ws-mode:${item.id}`, 2) === 1;
  const targetEx = item.examples[rotator.nextIndex(`k-ws-ex:${item.id}`, item.examples.length)] ?? item.examples[0];

  if (useWordMode && targetEx) {
    const usedWords = new Set<string>([targetEx.word]);
    const wordChoices = [
      { text: targetEx.word, sub: params.hideHints ? undefined : targetEx.reading, speak: targetEx.reading },
    ];
    for (const o of ordered) {
      if (wordChoices.length >= params.wordChoiceCount) break;
      const oEx = o.examples.find((ex) => !usedWords.has(ex.word));
      if (!oEx) continue;
      usedWords.add(oEx.word);
      wordChoices.push({
        text: oEx.word,
        sub: params.hideHints ? undefined : oEx.reading,
        speak: oEx.reading,
      });
    }
    const shuffledChoices = shuffleArray(wordChoices);
    return {
      question: {
        id: makeId(`q-n5k-ws-${item.id}`),
        format: 'word_selection',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Word Selection · Kosakata Kanji ${item.char}`, diff),
        instruction: 'Pilih kata Kanji yang tepat untuk arti berikut:',
        prompt: targetEx.meaning,
        promptSub: params.hideHints ? undefined : `Bacaan: ${targetEx.reading}`,
        options: shuffledChoices.map((c) => c.text),
        correctAnswer: targetEx.word,
        explanation: `"${targetEx.meaning}" ditulis ${targetEx.word} (${targetEx.reading}).`,
        speakText: targetEx.reading,
        wordChoices: shuffledChoices,
      },
      conceptKeys: kanjiConceptKeys(item, [`surf:${targetEx.word}`, `mean:${normalizePromptKey(targetEx.meaning)}`]),
      kanjiIds: [item.id],
    };
  }

  const choices = shuffleArray([
    { text: item.char, speak: item.examples[0]?.reading ?? item.char },
    ...others.map((o) => ({ text: o.char, speak: o.examples[0]?.reading ?? o.char })),
  ]);

  return {
    question: {
      id: makeId(`q-n5k-ws-${item.id}`),
      format: 'word_selection',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(
        `Word Selection · Kanji N5 (${item.strokes} Goresan)`,
        diff
      ),
      instruction: 'Pilih huruf Kanji yang tepat untuk arti berikut:',
      prompt: item.meaning,
      promptSub: params.hideHints ? undefined : `Onyomi: ${item.onyomi} · Kunyomi: ${item.kunyomi}`,
      options: choices.map((c) => c.text),
      correctAnswer: item.char,
      explanation: `Arti "${item.meaning}" ditulis dengan Kanji ${item.char} (${item.strokes} goresan). Contoh: ${item.examples[0]?.word} (${item.examples[0]?.reading}).`,
      speakText: item.examples[0]?.reading ?? item.char,
      wordChoices: choices,
    },
    conceptKeys: kanjiConceptKeys(item),
    kanjiIds: [item.id],
  };
}

function buildKanjiWordBank(
  item: N5KanjiItem,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const exIdx = rotator.nextIndex(`k-wb-ex:${item.id}`, item.examples.length);
  const ex = item.examples[exIdx] ?? item.examples[0];
  const correctTokens = splitKanaMoras(ex.reading);
  const distractorMoras = shuffleArray(EXPANDED_KANJI_ITEMS.filter((k) => k.id !== item.id))
    .slice(0, 8)
    .flatMap((k) => splitKanaMoras(k.examples[0]?.reading ?? ''));
  const bankTokens = createBankTokens(
    correctTokens,
    distractorMoras,
    params.bankDistractors
  );

  return {
    question: {
      id: makeId(`q-n5k-wb-${item.id}`),
      format: 'word_bank',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(`Word Bank · Bacaan Kanji ${item.char}`, diff),
      instruction: 'Susun cara baca Hiragana yang tepat untuk kata Kanji berikut:',
      prompt: ex.word,
      promptSub: params.hideHints ? undefined : `Arti: "${ex.meaning}"`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: ex.reading,
      explanation: `${ex.word} dibaca "${ex.reading}" (${ex.meaning}).`,
      speakText: ex.reading,
      bankTokens,
      correctTokens,
    },
    conceptKeys: kanjiConceptKeys(item, [`surf:${ex.word}`, `mean:${normalizePromptKey(ex.meaning)}`]),
    kanjiIds: [item.id],
  };
}

function buildKanjiFillBlank(
  item: N5KanjiItem,
  pool: N5KanjiItem[],
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const validExamples = item.examples.filter(
    (e) => e.word.includes(item.char) && e.word.length >= 2
  );
  const chosenPool = validExamples.length > 0 ? validExamples : item.examples;
  const chosenEx = chosenPool[rotator.nextIndex(`k-fb-ex:${item.id}`, chosenPool.length)];
  const word = chosenEx.word;

  if (word.includes(item.char)) {
    const idx = word.indexOf(item.char);
    const before = word.slice(0, idx);
    const after = word.slice(idx + item.char.length);
    const distractors = shuffleArray(
      (pool.length >= 4 ? pool : EXPANDED_KANJI_ITEMS).filter((k) => k.id !== item.id)
    )
      .slice(0, 3)
      .map((k) => k.char);
    const options = shuffleArray([item.char, ...distractors]);

    return {
      question: {
        id: makeId(`q-n5k-fb-${item.id}`),
        format: 'fill_blank',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel('Fill in the Blanks · Kata Kanji N5', diff),
        instruction: 'Pilih huruf Kanji yang tepat untuk melengkapi kata berikut:',
        prompt: `${before}(   )${after}`,
        promptSub: params.hideHints
          ? `Arti: "${chosenEx.meaning}"`
          : `Bacaan: ${chosenEx.reading} · Arti: "${chosenEx.meaning}"`,
        options,
        correctAnswer: item.char,
        explanation: `Kata lengkapnya adalah ${chosenEx.word} (${chosenEx.reading}) yang berarti "${chosenEx.meaning}".`,
        speakText: chosenEx.reading,
        sentenceParts: [before, after],
      },
      conceptKeys: kanjiConceptKeys(item, [`surf:${chosenEx.word}`, `mean:${normalizePromptKey(chosenEx.meaning)}`]),
      kanjiIds: [item.id],
    };
  }

  return buildKanjiMcq(item, diff, rotator);
}

function pickCoolContextualSentence(
  item: N5KanjiItem,
  rotator: SubVariantRotator,
  rotatorKey: string,
  conceptTracker: ConceptTracker,
  promptGuard: PromptGuard,
  turn: number
): ContextualSentence | undefined {
  const sentenceList = KANJI_CONTEXT_SENTENCES_MAP.get(item.char) ?? [];
  if (sentenceList.length === 0) return undefined;
  const startIdx = rotator.nextIndex(rotatorKey, sentenceList.length);
  for (let offset = 0; offset < sentenceList.length; offset++) {
    const sent = sentenceList[(startIdx + offset) % sentenceList.length];
    if (
      !conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(sent.jp)}`, turn) &&
      !conceptTracker.isKeyHot(`mean:${normalizePromptKey(sent.id)}`, turn) &&
      !promptGuard.hasSeenRecently(sent.jp)
    ) {
      return sent;
    }
  }
  return undefined;
}

function buildKanjiCompleteSentence(
  item: N5KanjiItem,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator,
  conceptTracker: ConceptTracker,
  promptGuard: PromptGuard,
  turn: number
): BuiltN5Question {
  const sent = pickCoolContextualSentence(
    item,
    rotator,
    `k-ctx-cs:${item.id}`,
    conceptTracker,
    promptGuard,
    turn
  );

  if (sent) {
    const tokens = tokenizeJapaneseSentence(sent.jp);
    if (tokens.length >= 2) {
      const tailLen =
        diff === 'hard' || diff === 'very_hard'
          ? Math.min(3, Math.max(2, tokens.length - 1))
          : 2;
      const splitAt = Math.max(1, tokens.length - tailLen);
      const prefix = tokens.slice(0, splitAt).join(' ');
      const ending = tokens.slice(splitAt).join(' ');

      const otherEndings = shuffleArray(
        EXPANDED_VOCAB_ITEMS.filter((v) => v.example && v.example.jp !== sent.jp)
      )
        .slice(0, 18)
        .map((v) => {
          const t = tokenizeJapaneseSentence(v.example!.jp);
          return t.slice(Math.max(1, t.length - tailLen)).join(' ');
        })
        .filter((e) => e && e !== ending);

      const distractors = Array.from(new Set(otherEndings)).slice(0, 3);
      while (distractors.length < 3) {
        const fb = ['です', 'あります', 'いきます', 'すきです'][distractors.length];
        if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
        else break;
      }

      return {
        question: {
          id: makeId(`q-n5k-cs-${item.id}`),
          format: 'complete_sentence',
          questionType: 'kanji',
          script: 'n5',
          category: item.category,
          questionLabel: withDifficultyLabel(`Complete the Sentence · Kanji ${item.char}`, diff),
          instruction: 'Pilih lanjutan frasa yang tepat untuk melengkapi kalimat berkanji berikut:',
          prompt: `${prefix} ＿＿＿`,
          promptSub: `Arti: "${sent.id}"`,
          options: shuffleArray([ending, ...distractors]),
          correctAnswer: ending,
          explanation: `Kalimat lengkap: ${sent.jp} (${sent.romaji}) — "${sent.id}".`,
          speakText: sent.jp,
          sentenceParts: [`${prefix} `, ''],
        },
        conceptKeys: kanjiConceptKeys(item, [
          `stem:${normalizeSurfaceKey(sent.jp)}`,
          `mean:${normalizePromptKey(sent.id)}`,
        ]),
        kanjiIds: [item.id],
      };
    }
  }

  return buildKanjiMcq(item, diff, rotator);
}

function buildKanjiSentenceTranslation(
  item: N5KanjiItem,
  diff: ConcreteDifficulty,
  rotator: SubVariantRotator,
  conceptTracker: ConceptTracker,
  promptGuard: PromptGuard,
  turn: number
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const sent = pickCoolContextualSentence(
    item,
    rotator,
    `k-ctx-st:${item.id}`,
    conceptTracker,
    promptGuard,
    turn
  );

  if (sent) {
    const correctTokens = tokenizeIndonesianSentence(sent.id);
    const distractorWords = shuffleArray(
      EXPANDED_VOCAB_ITEMS.filter((v) => v.example && v.example.jp !== sent.jp)
    )
      .slice(0, 14)
      .flatMap((v) => tokenizeIndonesianSentence(v.example!.id));
    const bankTokens = createBankTokens(
      correctTokens,
      distractorWords,
      params.bankDistractors
    );

    return {
      question: {
        id: makeId(`q-n5k-st-${item.id}`),
        format: 'sentence_translation',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: withDifficultyLabel(`Sentence Translation · Kanji ${item.char}`, diff),
        instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Kanji berikut:',
        prompt: sent.jp,
        promptSub: params.hideHints ? undefined : `Bacaan: ${sent.romaji}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: correctTokens.join(' '),
        explanation: `"${sent.jp}" (${sent.romaji}) berarti "${sent.id}" (Kanji ${item.char}: ${item.meaning}).`,
        speakText: sent.jp,
        bankTokens,
        correctTokens,
      },
      conceptKeys: kanjiConceptKeys(item, [
        `stem:${normalizeSurfaceKey(sent.jp)}`,
        `mean:${normalizePromptKey(sent.id)}`,
      ]),
      kanjiIds: [item.id],
    };
  }

  const startEx = rotator.nextIndex(`k-st-ex:${item.id}`, item.examples.length);
  let ex = item.examples[startEx] ?? item.examples[0];
  for (let offset = 0; offset < item.examples.length; offset++) {
    const cand = item.examples[(startEx + offset) % item.examples.length];
    if (
      !conceptTracker.isKeyHot(`surf:${cand.word}`, turn) &&
      !promptGuard.hasSeenRecently(cand.word)
    ) {
      ex = cand;
      break;
    }
  }

  const correctTokens = tokenizeIndonesianSentence(ex.meaning);
  const distractorWords = shuffleArray(EXPANDED_KANJI_ITEMS.filter((k) => k.id !== item.id))
    .slice(0, 14)
    .flatMap((k) => tokenizeIndonesianSentence(k.meaning));
  const bankTokens = createBankTokens(
    correctTokens,
    distractorWords,
    params.bankDistractors
  );

  return {
    question: {
      id: makeId(`q-n5k-st-${item.id}`),
      format: 'sentence_translation',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: withDifficultyLabel(`Sentence Translation · Kata Kanji ${item.char}`, diff),
      instruction: 'Susun arti bahasa Indonesia yang tepat dari kata Kanji berikut:',
      prompt: ex.word,
      promptSub: params.hideHints ? undefined : `Bacaan: ${ex.reading}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `${ex.word} (${ex.reading}) berarti "${ex.meaning}".`,
      speakText: ex.reading,
      bankTokens,
      correctTokens,
    },
    conceptKeys: kanjiConceptKeys(item, [
      `surf:${ex.word}`,
      `mean:${normalizePromptKey(ex.meaning)}`,
    ]),
    kanjiIds: [item.id],
  };
}

// ==========================================
// 3. BUNPOU JLPT N5 BUILDERS (FLATTENED ~50/TOPIC ACROSS 7 FORMATS)
// ==========================================

function buildGrammarMcqFromQuiz(
  entry: FlatGrammarQuizEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, quiz } = entry;
  const options = shuffleArray([quiz.correct, ...quiz.distractors]);

  return {
    question: {
      id: makeId(`q-n5g-${entry.entryId}`),
      format: 'multiple_choice',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda · ${topic.title}`, diff),
      instruction: 'Pilih kata atau partikel yang tepat untuk melengkapi kalimat:',
      prompt: quiz.sentenceWithBlank,
      promptSub: params.hideHints ? undefined : `Arti: "${quiz.translation}"`,
      options,
      correctAnswer: quiz.correct,
      explanation: `${quiz.note} Arti: "${quiz.translation}". Pola: ${topic.pattern} (${topic.structure}).`,
      speakText: quiz.sentenceWithBlank.replace(/\(\s*\)/g, quiz.correct),
    },
    conceptKeys: [
      `gramQ:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(quiz.sentenceWithBlank)}`,
      `mean:${normalizePromptKey(quiz.translation)}`,
    ],
    grammarQuizIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

function buildGrammarMcqFromExample(
  entry: FlatGrammarExampleEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, example } = entry;

  const otherTopicExamples = shuffleArray(
    EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.id !== topic.id).map((g) => {
      const idx = Math.floor(Math.random() * g.examples.length);
      return g.examples[idx] ?? g.examples[0];
    })
  ).filter((ex) => ex && ex.jp !== example.jp && ex.id !== example.id);

  const distractors: string[] = [];
  for (const candidate of otherTopicExamples) {
    if (distractors.length >= 3) break;
    if (!distractors.includes(candidate.jp)) {
      distractors.push(candidate.jp);
    }
  }
  const options = shuffleArray([example.jp, ...distractors]);

  return {
    question: {
      id: makeId(`q-n5g-${entry.entryId}`),
      format: 'multiple_choice',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Pilihan Ganda Kalimat · ${topic.pattern}`, diff),
      instruction: 'Pilih kalimat bahasa Jepang dengan pola tata bahasa yang sesuai untuk arti ini:',
      prompt: example.id,
      promptSub: params.hideHints ? undefined : `Pola: ${topic.pattern} (${topic.title})`,
      options,
      correctAnswer: example.jp,
      explanation: `"${example.id}" dalam bahasa Jepang adalah ${example.jp} (${example.romaji}). Pola: ${topic.pattern}.`,
      speakText: example.jp,
    },
    conceptKeys: [
      `gramE:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(example.jp)}`,
      `mean:${normalizePromptKey(example.id)}`,
    ],
    grammarExampleIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

function buildGrammarFillBlank(
  entry: FlatGrammarQuizEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, quiz } = entry;
  const options = shuffleArray([quiz.correct, ...quiz.distractors]);

  const splitMatch = quiz.sentenceWithBlank.split(/\(\s*\)/);
  const sentenceParts: [string, string] =
    splitMatch.length >= 2
      ? [splitMatch[0], splitMatch.slice(1).join('(   )')]
      : [quiz.sentenceWithBlank, ''];

  return {
    question: {
      id: makeId(`q-n5g-fb-${entry.entryId}`),
      format: 'fill_blank',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Fill in the Blanks · ${topic.pattern}`, diff),
      instruction: 'Ketuk kepingan kata/partikel yang tepat untuk mengisi bagian kosong di kalimat:',
      prompt: quiz.sentenceWithBlank,
      promptSub: params.hideHints ? undefined : `Arti: "${quiz.translation}"`,
      options,
      correctAnswer: quiz.correct,
      explanation: `${quiz.note} Arti: "${quiz.translation}". Pola: ${topic.pattern} (${topic.structure}).`,
      speakText: quiz.sentenceWithBlank.replace(/\(\s*\)/g, quiz.correct),
      sentenceParts,
    },
    conceptKeys: [
      `gramQ:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(quiz.sentenceWithBlank)}`,
      `mean:${normalizePromptKey(quiz.translation)}`,
    ],
    grammarQuizIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

function buildGrammarMatchPairsFromTopics(
  grammarTopicDeck: SmartDeck<N5GrammarItem>,
  grammarPool: N5GrammarItem[],
  rotator: SubVariantRotator,
  category: string,
  diff: ConcreteDifficulty,
  turn: number,
  hotTopicIds: Set<string>,
  masteredOnly = false
): BuiltN5Question {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  const pickedEntries: FlatGrammarExampleEntry[] = [];
  const extraTopicIds: string[] = [];

  const coolTopicCount = grammarTopicDeck.coolCount(turn, hotTopicIds);
  const topics =
    grammarTopicDeck.remainingInCycle >= 4 || grammarTopicDeck.size >= 4
      ? grammarTopicDeck.drawBatch(4, turn, {
          excludeIds: coolTopicCount >= 4 ? hotTopicIds : undefined,
          softDeprioritizeIds: hotTopicIds,
        })
      : shuffleArray(grammarPool).slice(0, 4);

  for (const topic of topics) {
    if (pairs.length >= 4) {
      grammarTopicDeck.deferBackToCycle(topic);
      continue;
    }
    if (topic.examples.length === 0) {
      grammarTopicDeck.deferBackToCycle(topic);
      continue;
    }
    const startIdx = rotator.nextIndex(`g-mp-ex:${topic.id}`, topic.examples.length);
    let addedTopic = false;
    for (let offset = 0; offset < topic.examples.length; offset++) {
      const idx = (startIdx + offset) % topic.examples.length;
      const ex = topic.examples[idx];
      if (!ex || usedLeft.has(ex.jp) || usedRight.has(ex.id)) continue;
      usedLeft.add(ex.jp);
      usedRight.add(ex.id);
      const entryId = `${topic.id}-e-${idx}`;
      pickedEntries.push({ entryId, topic, example: ex });
      pairs.push({
        id: entryId,
        left: ex.jp,
        right: ex.id,
        speak: ex.jp,
      });
      addedTopic = true;
      break;
    }
    if (!addedTopic) {
      grammarTopicDeck.deferBackToCycle(topic);
    }
  }

  if (!masteredOnly && pairs.length < 4) {
    for (const g of shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS)) {
      if (pairs.length >= 4) break;
      const ex = g.examples[0];
      if (!ex || usedLeft.has(ex.jp) || usedRight.has(ex.id)) continue;
      usedLeft.add(ex.jp);
      usedRight.add(ex.id);
      extraTopicIds.push(g.id);
      pairs.push({
        id: g.id,
        left: ex.jp,
        right: ex.id,
        speak: ex.jp,
      });
    }
  }

  const conceptKeys = [
    ...pickedEntries.flatMap((e) => [
      `gramE:${e.entryId}`,
      `topic:${e.topic.id}`,
      `stem:${normalizeSurfaceKey(e.example.jp)}`,
      `mean:${normalizePromptKey(e.example.id)}`,
    ]),
    ...extraTopicIds.map((tid) => `topic:${tid}`),
  ];

  return {
    question: {
      id: makeId('q-n5g-mp'),
      format: 'match_pairs',
      questionType: 'bunpou',
      script: 'n5',
      category,
      questionLabel: withDifficultyLabel('Match the Pairs · Bunpou JLPT N5', diff),
      instruction: 'Pasangkan kalimat/pola Bunpou di kiri dengan arti yang sesuai di kanan:',
      prompt: pairs.map((p) => p.left).join(' · '),
      promptSub: `Cocokkan ${pairs.length} pasangan tata bahasa`,
      options: pairs.map((p) => `${p.left} = ${p.right}`),
      correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
      explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
      speakText: pairs[0]?.speak ?? '',
      matchPairs: pairs,
    },
    conceptKeys,
    grammarExampleIds: pickedEntries.map((e) => e.entryId),
    topicIds: Array.from(new Set([...pickedEntries.map((e) => e.topic.id), ...extraTopicIds])),
  };
}

function buildGrammarMatchPairs(
  grammarExampleDeck: SmartDeck<FlatGrammarExampleEntry>,
  flatExamples: FlatGrammarExampleEntry[],
  grammarPoolCount: number,
  category: string,
  diff: ConcreteDifficulty,
  turn: number,
  excludeExIds: Set<string>,
  softSkipExIds: Set<string>,
  masteredOnly = false
): BuiltN5Question {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  const pickedEntries: FlatGrammarExampleEntry[] = [];
  const extraTopicIds: string[] = [];

  const coolPairsAvailable = grammarExampleDeck.coolCount(turn, excludeExIds);
  const drawn =
    grammarExampleDeck.remainingInCycle >= 4 || grammarExampleDeck.size >= 4
      ? grammarExampleDeck.drawBatch(4, turn, {
          excludeIds: coolPairsAvailable >= 4 ? excludeExIds : undefined,
          softDeprioritizeIds: softSkipExIds,
          canAdd: (e, soFar) =>
            !soFar.some((p) => p.example.jp === e.example.jp || p.example.id === e.example.id) &&
            (grammarPoolCount < 4 || !soFar.some((p) => p.topic.id === e.topic.id)),
        })
      : shuffleArray(flatExamples).slice(0, 4);

  for (const entry of drawn) {
    if (pairs.length >= 4) break;
    if (usedLeft.has(entry.example.jp) || usedRight.has(entry.example.id)) continue;
    usedLeft.add(entry.example.jp);
    usedRight.add(entry.example.id);
    pickedEntries.push(entry);
    pairs.push({
      id: entry.entryId,
      left: entry.example.jp,
      right: entry.example.id,
      speak: entry.example.jp,
    });
  }

  if (!masteredOnly && pairs.length < 4) {
    for (const g of shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS)) {
      if (pairs.length >= 4) break;
      const ex = g.examples[0];
      if (!ex || usedLeft.has(ex.jp) || usedRight.has(ex.id)) continue;
      usedLeft.add(ex.jp);
      usedRight.add(ex.id);
      extraTopicIds.push(g.id);
      pairs.push({
        id: g.id,
        left: ex.jp,
        right: ex.id,
        speak: ex.jp,
      });
    }
  }

  const conceptKeys = [
    ...pickedEntries.flatMap((e) => [
      `gramE:${e.entryId}`,
      `topic:${e.topic.id}`,
      `stem:${normalizeSurfaceKey(e.example.jp)}`,
      `mean:${normalizePromptKey(e.example.id)}`,
    ]),
    ...extraTopicIds.map((tid) => `topic:${tid}`),
  ];

  return {
    question: {
      id: makeId('q-n5g-mp'),
      format: 'match_pairs',
      questionType: 'bunpou',
      script: 'n5',
      category,
      questionLabel: withDifficultyLabel('Match the Pairs · Bunpou JLPT N5', diff),
      instruction: 'Pasangkan kalimat/pola Bunpou di kiri dengan arti yang sesuai di kanan:',
      prompt: pairs.map((p) => p.left).join(' · '),
      promptSub: `Cocokkan ${pairs.length} pasangan tata bahasa`,
      options: pairs.map((p) => `${p.left} = ${p.right}`),
      correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
      explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
      speakText: pairs[0]?.speak ?? '',
      matchPairs: pairs,
    },
    conceptKeys,
    grammarExampleIds: pickedEntries.map((e) => e.entryId),
    topicIds: Array.from(new Set([...pickedEntries.map((e) => e.topic.id), ...extraTopicIds])),
  };
}

function buildGrammarWordSelection(
  entry: FlatGrammarExampleEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, example } = entry;
  const seenJp = new Set<string>([example.jp]);
  const others: N5GrammarExample[] = [];
  for (const g of shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.id !== topic.id))) {
    if (others.length >= params.wordChoiceCount - 1) break;
    const idx = Math.floor(Math.random() * g.examples.length);
    const ex = g.examples[idx] ?? g.examples[0];
    if (!ex || seenJp.has(ex.jp)) continue;
    seenJp.add(ex.jp);
    others.push(ex);
  }

  const choices = shuffleArray([
    { text: example.jp, speak: example.jp },
    ...others.map((o) => ({ text: o.jp, speak: o.jp })),
  ]);

  return {
    question: {
      id: makeId(`q-n5g-ws-${entry.entryId}`),
      format: 'word_selection',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Word Selection · Bunpou ${topic.pattern}`, diff),
      instruction: 'Pilih kalimat bahasa Jepang dengan struktur tata bahasa yang tepat untuk arti ini:',
      prompt: example.id,
      promptSub: params.hideHints ? undefined : `Pola: ${topic.pattern} (${topic.title})`,
      options: choices.map((c) => c.text),
      correctAnswer: example.jp,
      explanation: `"${example.id}" menggunakan pola ${topic.pattern}: ${example.jp} (${example.romaji}).`,
      speakText: example.jp,
      wordChoices: choices,
    },
    conceptKeys: [
      `gramE:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(example.jp)}`,
      `mean:${normalizePromptKey(example.id)}`,
    ],
    grammarExampleIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

function buildGrammarWordBank(
  entry: FlatGrammarExampleEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, example } = entry;
  const correctTokens = tokenizeJapaneseSentence(example.jp);
  const distractorTokens = shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.id !== topic.id))
    .slice(0, 8)
    .flatMap((g) => {
      const idx = Math.floor(Math.random() * g.examples.length);
      return tokenizeJapaneseSentence((g.examples[idx] ?? g.examples[0]).jp);
    });
  const bankTokens = createBankTokens(
    correctTokens,
    distractorTokens,
    params.bankDistractors
  );

  return {
    question: {
      id: makeId(`q-n5g-wb-${entry.entryId}`),
      format: 'word_bank',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Word Bank / Sentence Building · ${topic.pattern}`, diff),
      instruction: 'Susun kalimat bahasa Jepang berikut menggunakan blok kata dan partikel:',
      prompt: example.id,
      promptSub: params.hideHints ? undefined : `Pola tata bahasa: ${topic.pattern}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `Susunan benar: ${example.jp} (${example.romaji}). ${topic.explanation}`,
      speakText: example.jp,
      bankTokens,
      correctTokens,
    },
    conceptKeys: [
      `gramE:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(example.jp)}`,
      `mean:${normalizePromptKey(example.id)}`,
    ],
    grammarExampleIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

function buildGrammarCompleteSentence(
  entry: FlatGrammarExampleEntry,
  drawFallbackQuiz: () => FlatGrammarQuizEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const { topic, example } = entry;
  const tokens = tokenizeJapaneseSentence(example.jp);

  if (tokens.length >= 2) {
    const tailLen =
      diff === 'hard' || diff === 'very_hard'
        ? Math.min(3, Math.max(2, tokens.length - 1))
        : 2;
    const splitAt = Math.max(1, tokens.length - tailLen);
    const prefix = tokens.slice(0, splitAt).join(' ');
    const ending = tokens.slice(splitAt).join(' ');

    const otherEndings = shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.id !== topic.id))
      .slice(0, 20)
      .map((g) => {
        const idx = Math.floor(Math.random() * g.examples.length);
        const t = tokenizeJapaneseSentence((g.examples[idx] ?? g.examples[0]).jp);
        return t.slice(Math.max(1, t.length - tailLen)).join(' ');
      })
      .filter((e) => e && e !== ending);

    const distractors = Array.from(new Set(otherEndings)).slice(0, 3);
    while (distractors.length < 3) {
      const fb = ['ます', 'ました', 'ください', 'でしょう'][distractors.length];
      if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
      else break;
    }

    return {
      question: {
        id: makeId(`q-n5g-cs-${entry.entryId}`),
        format: 'complete_sentence',
        questionType: 'bunpou',
        script: 'n5',
        category: topic.category,
        questionLabel: withDifficultyLabel(`Complete the Sentence · ${topic.pattern}`, diff),
        instruction: 'Pilih kelanjutan kalimat yang tepat sesuai pola tata bahasa & arti:',
        prompt: `${prefix} ＿＿＿`,
        promptSub: `Target arti: "${example.id}"`,
        options: shuffleArray([ending, ...distractors]),
        correctAnswer: ending,
        explanation: `Kalimat lengkap: ${example.jp} (${example.romaji}). ${topic.explanation}`,
        speakText: example.jp,
        sentenceParts: [`${prefix} `, ''],
      },
      conceptKeys: [
        `gramE:${entry.entryId}`,
        `topic:${topic.id}`,
        `stem:${normalizeSurfaceKey(example.jp)}`,
        `mean:${normalizePromptKey(example.id)}`,
      ],
      grammarExampleIds: [entry.entryId],
      topicIds: [topic.id],
    };
  }

  return buildGrammarFillBlank(drawFallbackQuiz(), diff);
}

function buildGrammarSentenceTranslation(
  entry: FlatGrammarExampleEntry,
  diff: ConcreteDifficulty
): BuiltN5Question {
  const params = getDifficultyParams(diff);
  const { topic, example } = entry;
  const correctTokens = tokenizeIndonesianSentence(example.id);
  const distractorWords = shuffleArray(EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.id !== topic.id))
    .slice(0, 12)
    .flatMap((g) => {
      const idx = Math.floor(Math.random() * g.examples.length);
      return tokenizeIndonesianSentence((g.examples[idx] ?? g.examples[0]).id);
    });
  const bankTokens: BankToken[] = createBankTokens(
    correctTokens,
    distractorWords,
    params.bankDistractors
  );

  return {
    question: {
      id: makeId(`q-n5g-st-${entry.entryId}`),
      format: 'sentence_translation',
      questionType: 'bunpou',
      script: 'n5',
      category: topic.category,
      questionLabel: withDifficultyLabel(`Sentence Translation · ${topic.pattern}`, diff),
      instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Bunpou berikut:',
      prompt: example.jp,
      promptSub: params.hideHints ? undefined : `Bacaan: ${example.romaji}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `"${example.jp}" (${example.romaji}) berarti "${example.id}". Pola: ${topic.pattern}.`,
      speakText: example.jp,
      bankTokens,
      correctTokens,
    },
    conceptKeys: [
      `gramE:${entry.entryId}`,
      `topic:${topic.id}`,
      `stem:${normalizeSurfaceKey(example.jp)}`,
      `mean:${normalizePromptKey(example.id)}`,
    ],
    grammarExampleIds: [entry.entryId],
    topicIds: [topic.id],
  };
}

// ==========================================
// SEED EXTRACTION HELPER
// ==========================================

function extractSeedIds<T>(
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

  const priorSet = new Set<string>(
    (seed?.priorPrompts ?? []).map(normalizePromptKey).filter(Boolean)
  );
  for (const r of priorRecords) {
    const pk = normalizePromptKey(r.prompt);
    if (pk) priorSet.add(pk);
    if (r.correctAnswer) {
      const ca = normalizePromptKey(r.correctAnswer);
      if (ca) priorSet.add(ca);
      if (ca.includes('=')) {
        for (const pair of ca.split(',')) {
          for (const side of pair.split('=')) {
            const s = normalizePromptKey(side);
            if (s) priorSet.add(s);
          }
        }
      }
    }
  }

  const priorRecordIds = priorRecords.map((r) => r.id);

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
        priorRecordIds.some((rid) => rid.includes(idToken)) ||
        prompts.some((p) => priorSet.has(p))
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

// ==========================================
// UNIFIED N5 DECK GENERATOR
// ==========================================

export class N5DeckGenerator {
  private config: QuizConfig;
  private masteredOnly = false;
  private masteredIdSet = new Set<string>();
  private vocabPool: N5VocabItem[] = [];
  private vocabExamplePool: N5VocabItem[] = [];
  private kanjiPool: N5KanjiItem[] = [];
  private grammarPool: N5GrammarItem[] = [];
  private flatGrammarQuizzes: FlatGrammarQuizEntry[] = [];
  private flatGrammarExamples: FlatGrammarExampleEntry[] = [];

  private vocabDeck!: SmartDeck<N5VocabItem>;
  private vocabExampleDeck!: SmartDeck<N5VocabItem>;
  private kanjiDeck!: SmartDeck<N5KanjiItem>;
  private grammarTopicDeck!: SmartDeck<N5GrammarItem>;
  private grammarQuizDeck!: SmartDeck<FlatGrammarQuizEntry>;
  private grammarExampleDeck!: SmartDeck<FlatGrammarExampleEntry>;

  private subRotator = new SubVariantRotator();
  private promptGuard: PromptGuard;
  private conceptTracker = new ConceptTracker();
  private formatBag = new FormatBag<ExerciseFormat>();
  private questionMetaMap = new Map<
    string,
    {
      vocabIds?: string[];
      kanjiIds?: string[];
      grammarQuizIds?: string[];
      grammarExampleIds?: string[];
      topicIds?: string[];
    }
  >();
  private turn = 0;

  constructor(config: QuizConfig, seed?: DeckInitSeed) {
    this.config = config;
    const mod = config.module ?? 'n5_vocab';
    this.masteredOnly = Boolean(config.masteredOnly && mod.startsWith('n5_'));
    this.masteredIdSet = new Set(
      (seed?.masteredIds ?? [])
        .map((id) => String(id).trim().slice(0, 64))
        .filter((id) => id.length > 0 && /^[a-zA-Z0-9_-]+$/.test(id))
    );

    const excludedPrompts = new Set<string>();
    for (const p of seed?.priorPrompts ?? []) {
      const pk = normalizePromptKey(p);
      if (pk) excludedPrompts.add(pk);
    }
    for (const r of seed?.priorRecords ?? []) {
      const pk = normalizePromptKey(r.prompt);
      if (pk) excludedPrompts.add(pk);
      if (r.correctAnswer) {
        const ca = normalizePromptKey(r.correctAnswer);
        if (ca) excludedPrompts.add(ca);
      }
    }
    for (const r of seed?.answeredRecords ?? []) {
      const pk = normalizePromptKey(r.prompt);
      if (pk) excludedPrompts.add(pk);
    }

    this.buildPools(excludedPrompts);

    const vocabSeed = extractSeedIds(
      this.vocabPool,
      (v) => v.id,
      (v) => [
        v.kanji ?? '',
        v.kana,
        v.meaning,
        v.example?.jp ?? '',
        v.example?.id ?? '',
      ],
      seed
    );
    const vocabExSeed = extractSeedIds(
      this.vocabExamplePool,
      (v) => v.id,
      (v) => [v.example?.jp ?? '', v.example?.id ?? '', v.kanji ?? '', v.kana],
      seed
    );
    const kanjiSeed = extractSeedIds(
      this.kanjiPool,
      (k) => k.id,
      (k) => [
        k.char,
        k.meaning,
        ...k.examples.flatMap((e) => [e.word, e.reading, e.meaning]),
      ],
      seed
    );
    const grammarTopicSeed = extractSeedIds(
      this.grammarPool,
      (g) => g.id,
      (g) => [
        ...g.examples.flatMap((e) => [e.jp, e.id]),
        ...g.quizItems.map((q) => q.sentenceWithBlank),
      ],
      seed
    );
    const grammarQuizSeed = extractSeedIds(
      this.flatGrammarQuizzes,
      (e) => e.entryId,
      (e) => [e.quiz.sentenceWithBlank],
      seed
    );
    const grammarExampleSeed = extractSeedIds(
      this.flatGrammarExamples,
      (e) => e.entryId,
      (e) => [e.example.jp, e.example.id],
      seed
    );

    // Sync cross-deck vocab seeds while preserving right vs wrong outcomes accurately
    const wrongVocabSet = new Set<string>([
      ...vocabSeed.seedWrongIds,
      ...vocabExSeed.seedWrongIds,
    ]);
    const solvedVocabSet = new Set<string>(
      [...vocabSeed.seedUsedIds, ...vocabExSeed.seedUsedIds].filter((id) => !wrongVocabSet.has(id))
    );
    const mergedVocabSoftIds = new Set<string>([
      ...vocabSeed.softDeprioritizeIds,
      ...vocabExSeed.softDeprioritizeIds,
    ]);

    this.vocabDeck = new SmartDeck(this.vocabPool, {
      getId: (v) => v.id,
      seedUsedIds: Array.from(solvedVocabSet),
      seedWrongIds: Array.from(wrongVocabSet),
      softDeprioritizeIds: mergedVocabSoftIds,
    });
    // Keep wrong retries centered in vocabDeck and block already-solved/wrong items from repeating inside vocabExampleDeck
    this.vocabExampleDeck = new SmartDeck(this.vocabExamplePool, {
      getId: (v) => v.id,
      seedUsedIds: Array.from(new Set([...solvedVocabSet, ...wrongVocabSet])),
      softDeprioritizeIds: mergedVocabSoftIds,
    });
    this.kanjiDeck = new SmartDeck(this.kanjiPool, {
      getId: (k) => k.id,
      seedUsedIds: kanjiSeed.seedUsedIds,
      seedWrongIds: kanjiSeed.seedWrongIds,
      softDeprioritizeIds: kanjiSeed.softDeprioritizeIds,
    });
    this.grammarTopicDeck = new SmartDeck(this.grammarPool, {
      getId: (g) => g.id,
      seedUsedIds: grammarTopicSeed.seedUsedIds,
      seedWrongIds: grammarTopicSeed.seedWrongIds,
      softDeprioritizeIds: grammarTopicSeed.softDeprioritizeIds,
    });
    this.grammarQuizDeck = new SmartDeck(this.flatGrammarQuizzes, {
      getId: (e) => e.entryId,
      seedUsedIds: grammarQuizSeed.seedUsedIds,
      seedWrongIds: grammarQuizSeed.seedWrongIds,
      softDeprioritizeIds: grammarQuizSeed.softDeprioritizeIds,
    });
    this.grammarExampleDeck = new SmartDeck(this.flatGrammarExamples, {
      getId: (e) => e.entryId,
      seedUsedIds: grammarExampleSeed.seedUsedIds,
      seedWrongIds: grammarExampleSeed.seedWrongIds,
      softDeprioritizeIds: grammarExampleSeed.softDeprioritizeIds,
    });

    const initialPrompts = [
      ...(seed?.priorPrompts ?? []),
      ...(seed?.answeredRecords ?? []).map((r) => r.prompt),
    ];
    this.turn = (seed?.answeredRecords ?? []).length;

    const effectivePoolSize =
      mod === 'n5_bunpou'
        ? this.grammarPool.length >= 2
          ? this.grammarPool.length * 4
          : this.flatGrammarQuizzes.length + this.flatGrammarExamples.length
        : mod === 'n5_kanji'
          ? this.kanjiPool.length * 3
          : this.vocabPool.length;
    const guardWindow =
      this.masteredOnly && effectivePoolSize < 14
        ? Math.max(1, Math.floor(effectivePoolSize * 0.65))
        : Math.min(200, Math.max(18, Math.floor(effectivePoolSize * 0.75)));
    this.promptGuard = new PromptGuard(initialPrompts, guardWindow);

    this.seedConceptTracker(seed);
  }

  private seedConceptTracker(seed?: DeckInitSeed): void {
    const mod = this.config.module ?? 'n5_vocab';
    const priorTail = (seed?.priorRecords ?? []).slice(-18);
    priorTail.forEach((rec, idx) => {
      const t = idx - priorTail.length;
      const keys = this.extractConceptKeysFromRecord(rec.id, rec.prompt, mod);
      if (keys.length > 0) {
        this.conceptTracker.recordConcept(keys, t, 12);
      }
    });

    const answered = seed?.answeredRecords ?? [];
    answered.forEach((rec, idx) => {
      const t = idx + 1;
      const keys = this.extractConceptKeysFromRecord(rec.id, rec.prompt, mod);
      const cooldown =
        mod === 'n5_bunpou'
          ? Math.max(2, Math.min(18, this.grammarPool.length))
          : 22;
      if (keys.length > 0) {
        this.conceptTracker.recordConcept(keys, t, cooldown);
      }
    });
  }

  private extractConceptKeysFromRecord(id: string, prompt: string, mod: string): string[] {
    const keys: string[] = [`stem:${normalizeSurfaceKey(prompt)}`];
    if (mod === 'n5_vocab') {
      for (const v of this.vocabPool) {
        if (id.includes(`-${v.id}-`)) {
          keys.push(...vocabConceptKeys(v));
        }
      }
    } else if (mod === 'n5_kanji') {
      for (const k of this.kanjiPool) {
        if (id.includes(`-${k.id}-`)) {
          keys.push(...kanjiConceptKeys(k));
        }
      }
    } else if (mod === 'n5_bunpou') {
      for (const q of this.flatGrammarQuizzes) {
        if (id.includes(`-${q.entryId}-`)) {
          keys.push(
            `gramQ:${q.entryId}`,
            `topic:${q.topic.id}`,
            `stem:${normalizeSurfaceKey(q.quiz.sentenceWithBlank)}`,
            `mean:${normalizePromptKey(q.quiz.translation)}`
          );
        }
      }
      for (const e of this.flatGrammarExamples) {
        if (id.includes(`-${e.entryId}-`)) {
          keys.push(
            `gramE:${e.entryId}`,
            `topic:${e.topic.id}`,
            `stem:${normalizeSurfaceKey(e.example.jp)}`,
            `mean:${normalizePromptKey(e.example.id)}`
          );
        }
      }
    }
    return keys;
  }

  public recordOutcome(question: QuizQuestion, isCorrect: boolean): void {
    const mod = this.config.module ?? 'n5_vocab';
    const meta = this.questionMetaMap.get(question.id);

    if (mod === 'n5_vocab') {
      const vids = meta?.vocabIds ?? question.matchPairs?.map((p) => p.id) ?? [];
      if (question.format === 'match_pairs' && !isCorrect) {
        vids.forEach((vid, i) => {
          if (i < 2) {
            this.vocabDeck.reportOutcome(vid, false, this.turn);
            this.vocabExampleDeck.markGraduated(vid);
          } else {
            this.vocabDeck.reportOutcome(vid, true, this.turn);
            this.vocabExampleDeck.markGraduated(vid);
          }
        });
        return;
      }
      for (const vid of vids) {
        if (isCorrect) {
          this.vocabDeck.reportOutcome(vid, true, this.turn);
          this.vocabExampleDeck.markGraduated(vid);
        } else {
          this.vocabDeck.reportOutcome(vid, false, this.turn);
          this.vocabExampleDeck.markExternalDraw(vid, this.turn);
        }
      }
      return;
    }

    if (mod === 'n5_kanji') {
      const kids = meta?.kanjiIds ?? question.matchPairs?.map((p) => p.id) ?? [];
      if (question.format === 'match_pairs' && !isCorrect) {
        kids.forEach((kid, i) => this.kanjiDeck.reportOutcome(kid, i >= 2, this.turn));
        return;
      }
      for (const kid of kids) {
        this.kanjiDeck.reportOutcome(kid, isCorrect, this.turn);
      }
      return;
    }

    // n5_bunpou
    if (this.grammarPool.length >= 2) {
      const tids = meta?.topicIds ?? [];
      if (question.format === 'match_pairs' && !isCorrect) {
        tids.forEach((tid, i) => this.grammarTopicDeck.reportOutcome(tid, i >= 2, this.turn));
      } else {
        for (const tid of tids) {
          this.grammarTopicDeck.reportOutcome(tid, isCorrect, this.turn);
        }
      }
    } else {
      for (const qid of meta?.grammarQuizIds ?? []) {
        this.grammarQuizDeck.reportOutcome(qid, isCorrect, this.turn);
      }
      for (const eid of meta?.grammarExampleIds ?? []) {
        this.grammarExampleDeck.reportOutcome(eid, isCorrect, this.turn);
      }
    }
  }

  public get hasQuestions(): boolean {
    const mod = this.config.module ?? 'n5_vocab';
    if (mod === 'n5_kanji') return this.kanjiPool.length > 0;
    if (mod === 'n5_bunpou') {
      return this.flatGrammarQuizzes.length > 0 || this.flatGrammarExamples.length > 0;
    }
    return this.vocabPool.length > 0;
  }

  public get activePoolCount(): number {
    const mod = this.config.module ?? 'n5_vocab';
    if (mod === 'n5_kanji') return this.kanjiPool.length;
    if (mod === 'n5_bunpou') return this.grammarPool.length;
    return this.vocabPool.length;
  }

  private buildPools(excludedPrompts: Set<string> = new Set()) {
    const cat = this.config.category;
    const diff = normalizeDifficulty(this.config.difficulty);

    if (this.masteredOnly) {
      const masteredVocabAll = EXPANDED_VOCAB_ITEMS.filter((v) => this.masteredIdSet.has(v.id));
      const vocabFiltered =
        cat === 'all' ? masteredVocabAll : masteredVocabAll.filter((v) => v.category === cat);
      this.vocabPool = vocabFiltered;
      this.vocabExamplePool = vocabFiltered.filter(
        (v) => v.example && tokenizeJapaneseSentence(v.example.jp).length >= 2
      );

      const masteredKanjiAll = EXPANDED_KANJI_ITEMS.filter((k) => this.masteredIdSet.has(k.id));
      this.kanjiPool =
        cat === 'all' ? masteredKanjiAll : masteredKanjiAll.filter((k) => k.category === cat);

      const masteredGrammarAll = EXPANDED_N5_GRAMMAR_ITEMS.filter((g) =>
        this.masteredIdSet.has(g.id)
      );
      const customIds = this.config.selectedGrammarIds;
      let grammarFiltered: N5GrammarItem[];
      if (Array.isArray(customIds) && customIds.length > 0) {
        const idSet = new Set(customIds);
        grammarFiltered = masteredGrammarAll.filter((g) => idSet.has(g.id));
      } else {
        grammarFiltered =
          cat === 'all'
            ? masteredGrammarAll
            : masteredGrammarAll.filter((g) => g.category === cat);
      }
      this.grammarPool = grammarFiltered;
      this.flatGrammarQuizzes = grammarFiltered.flatMap((topic) =>
        topic.quizItems.map((quiz, idx) => ({
          entryId: `${topic.id}-q-${idx}`,
          topic,
          quiz,
        }))
      );
      this.flatGrammarExamples = grammarFiltered.flatMap((topic) =>
        topic.examples.map((example, idx) => ({
          entryId: `${topic.id}-e-${idx}`,
          topic,
          example,
        }))
      );
      return;
    }

    const vocabBaseStatic =
      cat === 'all' ? EXPANDED_VOCAB_ITEMS : EXPANDED_VOCAB_ITEMS.filter((v) => v.category === cat);
    const dynamicWaktu =
      cat === 'waktu_angka'
        ? generateDynamicWaktuAngkaPool(this.config.difficulty, 140, excludedPrompts)
        : cat === 'all'
          ? generateDynamicWaktuAngkaPool(this.config.difficulty, 40, excludedPrompts)
          : [];

    const vocabBase = [...vocabBaseStatic, ...dynamicWaktu];
    const vocabCatSafe = vocabBase.length >= 4 ? vocabBase : EXPANDED_VOCAB_ITEMS;
    let vocabTier = vocabCatSafe;
    if (cat === 'all') {
      if (diff === 'easy') {
        const easySub = vocabCatSafe.filter((v) => !v.kanji || v.kana.length <= 4 || v.id.startsWith('v-dyn-'));
        if (easySub.length >= 60) vocabTier = easySub;
      } else if (diff === 'hard') {
        const hardSub = vocabCatSafe.filter((v) => Boolean(v.kanji) || v.kana.length >= 4);
        if (hardSub.length >= 60) vocabTier = hardSub;
      } else if (diff === 'very_hard') {
        const vhSub = vocabCatSafe.filter((v) => Boolean(v.kanji) || v.kana.length >= 5);
        if (vhSub.length >= 60) vocabTier = vhSub;
      }
    }
    this.vocabPool = vocabTier;

    const exInTier = vocabTier.filter(
      (v) => v.example && tokenizeJapaneseSentence(v.example.jp).length >= 2
    );
    const exInCat = vocabCatSafe.filter(
      (v) => v.example && tokenizeJapaneseSentence(v.example.jp).length >= 2
    );
    this.vocabExamplePool =
      exInTier.length >= 4
        ? exInTier
        : exInCat.length >= 4
          ? exInCat
          : EXPANDED_VOCAB_ITEMS.filter(
              (v) => v.example && tokenizeJapaneseSentence(v.example.jp).length >= 2
            );

    const kanjiBase =
      cat === 'all' ? EXPANDED_KANJI_ITEMS : EXPANDED_KANJI_ITEMS.filter((k) => k.category === cat);
    const kanjiCatSafe = kanjiBase.length >= 4 ? kanjiBase : EXPANDED_KANJI_ITEMS;
    let kanjiTier = kanjiCatSafe;
    if (cat === 'all') {
      if (diff === 'easy') {
        const easyK = kanjiCatSafe.filter((k) => k.strokes <= 6);
        if (easyK.length >= 35) kanjiTier = easyK;
      } else if (diff === 'medium') {
        const medK = kanjiCatSafe.filter((k) => k.strokes >= 3 && k.strokes <= 10);
        if (medK.length >= 35) kanjiTier = medK;
      } else if (diff === 'hard') {
        const hardK = kanjiCatSafe.filter((k) => k.strokes >= 5);
        if (hardK.length >= 35) kanjiTier = hardK;
      } else if (diff === 'very_hard') {
        const vhK = kanjiCatSafe.filter((k) => k.strokes >= 6);
        if (vhK.length >= 35) kanjiTier = vhK;
      }
    }
    this.kanjiPool = kanjiTier;

    const customIds = this.config.selectedGrammarIds;
    let grammarFiltered: N5GrammarItem[];
    if (Array.isArray(customIds) && customIds.length > 0) {
      const idSet = new Set(customIds);
      const byTopic = EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => idSet.has(g.id));
      grammarFiltered = byTopic.length > 0 ? byTopic : EXPANDED_N5_GRAMMAR_ITEMS;
    } else {
      const byCat =
        cat === 'all'
          ? EXPANDED_N5_GRAMMAR_ITEMS
          : EXPANDED_N5_GRAMMAR_ITEMS.filter((g) => g.category === cat);
      grammarFiltered = byCat.length >= 1 ? byCat : EXPANDED_N5_GRAMMAR_ITEMS;
    }
    this.grammarPool = grammarFiltered;

    this.flatGrammarQuizzes = grammarFiltered.flatMap((topic) =>
      topic.quizItems.map((quiz, idx) => ({
        entryId: `${topic.id}-q-${idx}`,
        topic,
        quiz,
      }))
    );

    this.flatGrammarExamples = grammarFiltered.flatMap((topic) =>
      topic.examples.map((example, idx) => ({
        entryId: `${topic.id}-e-${idx}`,
        topic,
        example,
      }))
    );
  }

  private pickQuizEntryForTopic(topic: N5GrammarItem): FlatGrammarQuizEntry {
    const startIdx = this.subRotator.nextIndex(`gt-q:${topic.id}`, topic.quizItems.length);
    for (let offset = 0; offset < topic.quizItems.length; offset++) {
      const idx = (startIdx + offset) % topic.quizItems.length;
      const quiz = topic.quizItems[idx];
      if (
        !this.promptGuard.hasSeenRecently(quiz.sentenceWithBlank) &&
        !this.conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(quiz.sentenceWithBlank)}`, this.turn)
      ) {
        return { entryId: `${topic.id}-q-${idx}`, topic, quiz };
      }
    }
    return {
      entryId: `${topic.id}-q-${startIdx}`,
      topic,
      quiz: topic.quizItems[startIdx] ?? topic.quizItems[0],
    };
  }

  private pickExampleEntryForTopic(topic: N5GrammarItem): FlatGrammarExampleEntry {
    const startIdx = this.subRotator.nextIndex(`gt-e:${topic.id}`, topic.examples.length);
    for (let offset = 0; offset < topic.examples.length; offset++) {
      const idx = (startIdx + offset) % topic.examples.length;
      const example = topic.examples[idx];
      if (
        !this.promptGuard.hasSeenRecently(example.jp) &&
        !this.promptGuard.hasSeenRecently(example.id) &&
        !this.conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(example.jp)}`, this.turn)
      ) {
        return { entryId: `${topic.id}-e-${idx}`, topic, example };
      }
    }
    return {
      entryId: `${topic.id}-e-${startIdx}`,
      topic,
      example: topic.examples[startIdx] ?? topic.examples[0],
    };
  }

  private getGrammarExclusions(): {
    excludeQuizIds: Set<string>;
    softQuizIds: Set<string>;
    excludeExampleIds: Set<string>;
    matchPairsExcludeIds: Set<string>;
    matchPairsSoftIds: Set<string>;
  } {
    const hotTopicIds = this.conceptTracker.getHotIdsByPrefix('topic:', this.turn);
    const hasCoolTopics = this.grammarPool.some((g) => !hotTopicIds.has(g.id));
    const hotGramQ = this.conceptTracker.getHotIdsByPrefix('gramQ:', this.turn);
    const hotGramE = this.conceptTracker.getHotIdsByPrefix('gramE:', this.turn);

    const excludeQuizIds = new Set<string>();
    const softQuizIds = new Set<string>();
    for (const e of this.flatGrammarQuizzes) {
      const stemHot =
        this.conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(e.quiz.sentenceWithBlank)}`, this.turn) ||
        this.conceptTracker.isKeyHot(`mean:${normalizePromptKey(e.quiz.translation)}`, this.turn);
      if (hotGramQ.has(e.entryId) || stemHot) {
        excludeQuizIds.add(e.entryId);
      } else if (hasCoolTopics && hotTopicIds.has(e.topic.id)) {
        excludeQuizIds.add(e.entryId);
      }
      if (hotTopicIds.has(e.topic.id)) {
        softQuizIds.add(e.entryId);
      }
    }

    const excludeExampleIds = new Set<string>();
    const matchPairsExcludeIds = new Set<string>();
    const matchPairsSoftIds = new Set<string>();
    for (const e of this.flatGrammarExamples) {
      const stemHot =
        this.conceptTracker.isKeyHot(`stem:${normalizeSurfaceKey(e.example.jp)}`, this.turn) ||
        this.conceptTracker.isKeyHot(`mean:${normalizePromptKey(e.example.id)}`, this.turn);
      if (hotGramE.has(e.entryId) || stemHot) {
        excludeExampleIds.add(e.entryId);
        matchPairsExcludeIds.add(e.entryId);
      } else if (hasCoolTopics && hotTopicIds.has(e.topic.id)) {
        excludeExampleIds.add(e.entryId);
      }
      if (hotTopicIds.has(e.topic.id)) {
        matchPairsSoftIds.add(e.entryId);
      }
    }

    return {
      excludeQuizIds,
      softQuizIds,
      excludeExampleIds,
      matchPairsExcludeIds,
      matchPairsSoftIds,
    };
  }

  private deferUnusedDraws(built: BuiltN5Question): void {
    const mod = this.config.module ?? 'n5_vocab';
    if (mod === 'n5_vocab') {
      for (const vid of built.vocabIds ?? []) {
        const v = this.vocabPool.find((x) => x.id === vid);
        if (v) this.vocabDeck.deferBackToCycle(v);
        const ve = this.vocabExamplePool.find((x) => x.id === vid);
        if (ve) this.vocabExampleDeck.deferBackToCycle(ve);
      }
    } else if (mod === 'n5_kanji') {
      for (const kid of built.kanjiIds ?? []) {
        const k = this.kanjiPool.find((x) => x.id === kid);
        if (k) this.kanjiDeck.deferBackToCycle(k);
      }
    } else {
      if (this.grammarPool.length >= 2) {
        for (const tid of built.topicIds ?? []) {
          const t = this.grammarPool.find((x) => x.id === tid);
          if (t) this.grammarTopicDeck.deferBackToCycle(t);
        }
      } else {
        for (const qid of built.grammarQuizIds ?? []) {
          const q = this.flatGrammarQuizzes.find((x) => x.entryId === qid);
          if (q) this.grammarQuizDeck.deferBackToCycle(q);
        }
        for (const eid of built.grammarExampleIds ?? []) {
          const e = this.flatGrammarExamples.find((x) => x.entryId === eid);
          if (e) this.grammarExampleDeck.deferBackToCycle(e);
        }
      }
    }
  }

  private commitBuiltQuestion(built: BuiltN5Question): QuizQuestion {
    const q = built.question;
    const mod = this.config.module ?? 'n5_vocab';
    this.promptGuard.record(q.prompt);

    if (this.questionMetaMap.size > 300) {
      const firstKey = this.questionMetaMap.keys().next().value;
      if (firstKey) this.questionMetaMap.delete(firstKey);
    }
    this.questionMetaMap.set(q.id, {
      vocabIds: built.vocabIds,
      kanjiIds: built.kanjiIds,
      grammarQuizIds: built.grammarQuizIds,
      grammarExampleIds: built.grammarExampleIds,
      topicIds: built.topicIds,
    });

    const allConceptKeys = [
      ...built.conceptKeys,
      `stem:${normalizeSurfaceKey(q.prompt)}`,
    ];

    if (mod === 'n5_vocab') {
      const vocabCooldown = Math.max(1, Math.min(24, Math.floor(this.vocabPool.length * 0.5)));
      for (const vid of built.vocabIds ?? []) {
        this.vocabDeck.markExternalDraw(vid, this.turn);
        this.vocabExampleDeck.markExternalDraw(vid, this.turn);
      }
      this.conceptTracker.recordConcept(allConceptKeys, this.turn, vocabCooldown);
    } else if (mod === 'n5_kanji') {
      const kanjiCooldown = Math.max(1, Math.min(24, Math.floor(this.kanjiPool.length * 0.5)));
      for (const kid of built.kanjiIds ?? []) {
        this.kanjiDeck.markExternalDraw(kid, this.turn);
      }
      this.conceptTracker.recordConcept(allConceptKeys, this.turn, kanjiCooldown);
    } else {
      const gramEntryCooldown = Math.max(
        2,
        Math.min(
          64,
          Math.floor(Math.max(this.flatGrammarQuizzes.length, this.flatGrammarExamples.length) * 0.5)
        )
      );
      const topicCooldown =
        this.grammarPool.length <= 1
          ? 0
          : Math.max(1, Math.min(18, this.grammarPool.length - 1));

      for (const qid of built.grammarQuizIds ?? []) {
        this.grammarQuizDeck.markExternalDraw(qid, this.turn);
      }
      for (const eid of built.grammarExampleIds ?? []) {
        this.grammarExampleDeck.markExternalDraw(eid, this.turn);
      }

      const nonTopicKeys = allConceptKeys.filter((k) => !k.startsWith('topic:'));
      const topicKeys = Array.from(
        new Set([
          ...allConceptKeys.filter((k) => k.startsWith('topic:')),
          ...(built.topicIds ?? []).map((tid) => `topic:${tid}`),
        ])
      );

      this.conceptTracker.recordConcept(nonTopicKeys, this.turn, gramEntryCooldown);
      if (topicCooldown > 0 && topicKeys.length > 0) {
        this.conceptTracker.recordConcept(topicKeys, this.turn, topicCooldown);
      }
    }

    return q;
  }

  public nextQuestion(): QuizQuestion {
    if (!this.hasQuestions) {
      throw new Error('MASTERED_POOL_EMPTY');
    }

    const mod = this.config.module ?? 'n5_vocab';
    let enabledFormats = normalizeExerciseFormats(this.config.exerciseFormats);
    const configuredDiff = normalizeDifficulty(this.config.difficulty);

    if (this.masteredOnly) {
      if (mod === 'n5_vocab') {
        if (this.vocabPool.length < 2) {
          enabledFormats = enabledFormats.filter((f) => f !== 'match_pairs');
        }
        if (this.vocabExamplePool.length === 0) {
          const nonSentenceFormats = enabledFormats.filter(
            (f) => f !== 'complete_sentence' && f !== 'sentence_translation'
          );
          if (nonSentenceFormats.length > 0) {
            enabledFormats = nonSentenceFormats;
          }
        }
      } else if (mod === 'n5_kanji') {
        if (this.kanjiPool.length < 2) {
          enabledFormats = enabledFormats.filter((f) => f !== 'match_pairs');
        }
      } else if (mod === 'n5_bunpou') {
        if (this.flatGrammarExamples.length < 2) {
          enabledFormats = enabledFormats.filter((f) => f !== 'match_pairs');
        }
      }

      if (enabledFormats.length === 0) {
        enabledFormats = ['multiple_choice'];
      }
    }

    let bestCandidate: BuiltN5Question | null = null;
    const rareFormats = new Set<ExerciseFormat>(['match_pairs']);

    const hasReadyForNextAttempt = (): boolean => {
      if (mod === 'n5_vocab') return this.vocabDeck.hasReadyInCycle(this.turn + 1);
      if (mod === 'n5_kanji') return this.kanjiDeck.hasReadyInCycle(this.turn + 1);
      if (this.grammarPool.length >= 2) {
        return this.grammarTopicDeck.hasReadyInCycle(this.turn + 1);
      }
      return (
        this.grammarQuizDeck.hasReadyInCycle(this.turn + 1) ||
        this.grammarExampleDeck.hasReadyInCycle(this.turn + 1)
      );
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      this.turn += 1;

      const hotVocabIds = this.conceptTracker.getHotIdsByPrefix('vocab:', this.turn);
      const hotKanjiIds = this.conceptTracker.getHotIdsByPrefix('kanji:', this.turn);
      const hotTopicIds = this.conceptTracker.getHotIdsByPrefix('topic:', this.turn);

      const chosenFormat = this.formatBag.next(
        enabledFormats,
        (fmt) => {
          if (mod === 'n5_vocab') {
            if (
              (fmt === 'complete_sentence' || fmt === 'sentence_translation') &&
              !this.vocabExampleDeck.hasReadyInCycle(this.turn)
            ) {
              return false;
            }
            if (fmt === 'match_pairs' && this.vocabDeck.remainingInCycle < 4) {
              return false;
            }
          } else if (mod === 'n5_kanji') {
            if (fmt === 'match_pairs' && this.kanjiDeck.remainingInCycle < 4) {
              return false;
            }
          } else if (mod === 'n5_bunpou') {
            if (this.grammarPool.length >= 4 && fmt === 'match_pairs' && this.grammarTopicDeck.remainingInCycle < 4) {
              return false;
            }
            if (this.grammarPool.length < 2 && fmt === 'match_pairs' && !this.masteredOnly && this.grammarPool.length === 1) {
              // Single topic uses exampleDeck
              if (this.grammarExampleDeck.remainingInCycle < 4) return false;
            }
          }
          return true;
        },
        rareFormats
      );

      const diff = resolveQuestionDifficulty(configuredDiff);
      let built: BuiltN5Question;

      if (mod === 'n5_kanji') {
        if (
          chosenFormat === 'match_pairs' &&
          (this.kanjiDeck.remainingInCycle >= 4 || (this.kanjiPool.length >= 2 && enabledFormats.length === 1))
        ) {
          built = buildKanjiMatchPairs(
            this.kanjiDeck,
            this.kanjiPool,
            this.config.category,
            diff,
            this.turn,
            this.subRotator,
            hotKanjiIds,
            this.masteredOnly
          );
        } else {
          const item =
            this.kanjiDeck.draw(this.turn, { excludeIds: hotKanjiIds }) ??
            (this.masteredOnly ? this.kanjiPool[0] : EXPANDED_KANJI_ITEMS[0]);
          switch (chosenFormat) {
            case 'word_selection':
              built = buildKanjiWordSelection(item, this.kanjiPool, diff, this.subRotator);
              break;
            case 'word_bank':
              built = buildKanjiWordBank(item, diff, this.subRotator);
              break;
            case 'fill_blank':
              built = buildKanjiFillBlank(item, this.kanjiPool, diff, this.subRotator);
              break;
            case 'complete_sentence':
              built = buildKanjiCompleteSentence(
                item,
                diff,
                this.subRotator,
                this.conceptTracker,
                this.promptGuard,
                this.turn
              );
              break;
            case 'sentence_translation':
              built = buildKanjiSentenceTranslation(
                item,
                diff,
                this.subRotator,
                this.conceptTracker,
                this.promptGuard,
                this.turn
              );
              break;
            default:
              built = buildKanjiMcq(item, diff, this.subRotator);
          }
        }
      } else if (mod === 'n5_bunpou') {
        if (this.grammarPool.length >= 2) {
          // Strict Topic-First Exhaustion: every topic in grammarPool is covered before ANY repeats!
          if (chosenFormat === 'match_pairs' && this.grammarTopicDeck.remainingInCycle >= 4) {
            built = buildGrammarMatchPairsFromTopics(
              this.grammarTopicDeck,
              this.grammarPool,
              this.subRotator,
              this.config.category,
              diff,
              this.turn,
              hotTopicIds,
              this.masteredOnly
            );
          } else {
            const topic =
              this.grammarTopicDeck.draw(this.turn, { excludeIds: hotTopicIds }) ??
              this.grammarPool[0];
            if (chosenFormat === 'fill_blank') {
              built = buildGrammarFillBlank(this.pickQuizEntryForTopic(topic), diff);
            } else if (chosenFormat === 'multiple_choice') {
              const useExampleMcq = this.subRotator.nextIndex('g-mcq-style', 2) === 1;
              if (useExampleMcq && topic.examples.length > 0) {
                built = buildGrammarMcqFromExample(this.pickExampleEntryForTopic(topic), diff);
              } else {
                built = buildGrammarMcqFromQuiz(this.pickQuizEntryForTopic(topic), diff);
              }
            } else {
              const exEntry = this.pickExampleEntryForTopic(topic);
              switch (chosenFormat) {
                case 'word_selection':
                  built = buildGrammarWordSelection(exEntry, diff);
                  break;
                case 'word_bank':
                  built = buildGrammarWordBank(exEntry, diff);
                  break;
                case 'complete_sentence':
                  built = buildGrammarCompleteSentence(
                    exEntry,
                    () => this.pickQuizEntryForTopic(topic),
                    diff
                  );
                  break;
                case 'sentence_translation':
                  built = buildGrammarSentenceTranslation(exEntry, diff);
                  break;
                default:
                  built = buildGrammarMcqFromQuiz(this.pickQuizEntryForTopic(topic), diff);
              }
            }
          }
        } else {
          // Single-topic Bunpou mode: exhaust all ~50 quizItems & examples of the chosen topic
          const {
            excludeQuizIds,
            softQuizIds,
            excludeExampleIds,
            matchPairsExcludeIds,
            matchPairsSoftIds,
          } = this.getGrammarExclusions();

          const drawQuiz = () =>
            this.grammarQuizDeck.draw(this.turn, {
              excludeIds: excludeQuizIds,
              softDeprioritizeIds: softQuizIds,
            }) ?? this.flatGrammarQuizzes[0];

          const drawExample = () =>
            this.grammarExampleDeck.draw(this.turn, {
              excludeIds: excludeExampleIds,
              softDeprioritizeIds: matchPairsSoftIds,
            }) ?? this.flatGrammarExamples[0];

          if (chosenFormat === 'match_pairs' && this.flatGrammarExamples.length >= 2) {
            built = buildGrammarMatchPairs(
              this.grammarExampleDeck,
              this.flatGrammarExamples,
              this.grammarPool.length,
              this.config.category,
              diff,
              this.turn,
              matchPairsExcludeIds,
              matchPairsSoftIds,
              this.masteredOnly
            );
          } else if (chosenFormat === 'fill_blank') {
            built = buildGrammarFillBlank(drawQuiz(), diff);
          } else if (chosenFormat === 'multiple_choice') {
            const useExampleMcq =
              this.grammarQuizDeck.freshAvailability() === 0 &&
              this.grammarExampleDeck.freshAvailability() > 0
                ? true
                : this.grammarExampleDeck.freshAvailability() === 0 &&
                    this.grammarQuizDeck.freshAvailability() > 0
                  ? false
                  : this.subRotator.nextIndex('g-mcq-style', 2) === 1;

            if (useExampleMcq && this.flatGrammarExamples.length > 0) {
              built = buildGrammarMcqFromExample(drawExample(), diff);
            } else {
              built = buildGrammarMcqFromQuiz(drawQuiz(), diff);
            }
          } else {
            const exEntry = drawExample();
            switch (chosenFormat) {
              case 'word_selection':
                built = buildGrammarWordSelection(exEntry, diff);
                break;
              case 'word_bank':
                built = buildGrammarWordBank(exEntry, diff);
                break;
              case 'complete_sentence':
                built = buildGrammarCompleteSentence(exEntry, drawQuiz, diff);
                break;
              case 'sentence_translation':
                built = buildGrammarSentenceTranslation(exEntry, diff);
                break;
              default:
                built = buildGrammarMcqFromQuiz(drawQuiz(), diff);
            }
          }
        }
      } else {
        // n5_vocab
        if (
          chosenFormat === 'match_pairs' &&
          (this.vocabDeck.remainingInCycle >= 4 || (this.vocabPool.length >= 2 && enabledFormats.length === 1))
        ) {
          built = buildVocabMatchPairs(
            this.vocabDeck,
            this.vocabPool,
            this.config.category,
            diff,
            this.turn,
            hotVocabIds,
            this.masteredOnly
          );
        } else if (chosenFormat === 'complete_sentence') {
          built = buildVocabCompleteSentence(
            this.vocabExampleDeck,
            this.vocabDeck,
            this.vocabPool,
            diff,
            this.turn,
            this.subRotator,
            hotVocabIds,
            this.conceptTracker,
            this.promptGuard,
            this.masteredOnly
          );
        } else if (chosenFormat === 'sentence_translation') {
          built = buildVocabSentenceTranslation(
            this.vocabExampleDeck,
            this.vocabDeck,
            this.vocabPool,
            diff,
            this.turn,
            this.subRotator,
            hotVocabIds,
            this.conceptTracker,
            this.promptGuard,
            this.masteredOnly
          );
        } else {
          const item =
            this.vocabDeck.draw(this.turn, { excludeIds: hotVocabIds }) ??
            (this.masteredOnly ? this.vocabPool[0] : EXPANDED_VOCAB_ITEMS[0]);
          switch (chosenFormat) {
            case 'word_selection':
              built = buildVocabWordSelection(item, this.vocabPool, diff);
              break;
            case 'word_bank':
              built = buildVocabWordBank(
                item,
                this.vocabPool,
                diff,
                this.promptGuard,
                this.conceptTracker,
                this.turn,
                this.subRotator
              );
              break;
            case 'fill_blank':
              built = buildVocabFillBlank(
                item,
                this.vocabPool,
                diff,
                this.subRotator,
                this.promptGuard,
                this.conceptTracker,
                this.turn
              );
              break;
            default:
              built = buildVocabMcq(item, diff, this.subRotator, this.vocabPool);
          }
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
