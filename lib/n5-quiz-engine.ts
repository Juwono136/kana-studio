import { ExerciseFormat, QuizConfig, normalizeExerciseFormats } from './cookie-session';
import {
  BankToken,
  MatchPairItem,
  QuizQuestion,
  createBankTokens,
  pickNextFormat,
  shuffleArray,
  splitKanaMoras,
  tokenizeIndonesianSentence,
  tokenizeJapaneseSentence,
} from './quiz-engine';
import { N5_VOCAB_ITEMS, N5VocabItem } from './n5-vocab-data';
import { N5_KANJI_ITEMS, N5KanjiItem } from './n5-kanji-data';
import { N5_GRAMMAR_ITEMS, N5GrammarItem } from './n5-grammar-data';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

// ==========================================
// 1. KOSAKATA JLPT N5 BUILDERS (7 FORMATS)
// ==========================================

function buildVocabMcq(item: N5VocabItem): QuizQuestion {
  const sameCategoryPool = N5_VOCAB_ITEMS.filter(
    (v) => v.id !== item.id && v.meaning !== item.meaning
  );
  const prioritized = sameCategoryPool.filter((v) => v.category === item.category);
  const pool = [...shuffleArray(prioritized), ...shuffleArray(sameCategoryPool)];
  const askMeaning = Math.random() < 0.7;

  if (askMeaning) {
    const distractors: string[] = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(candidate.meaning)) distractors.push(candidate.meaning);
    }
    const options = shuffleArray([item.meaning, ...distractors]);
    const displayWord = item.kanji ? `${item.kanji}（${item.kana}）` : item.kana;

    return {
      id: makeId(`q-n5v-${item.id}`),
      format: 'multiple_choice',
      questionType: 'vocab',
      script: 'n5',
      category: item.category,
      questionLabel: `Pilihan Ganda · Kosakata N5 (${item.pos})`,
      instruction: 'Pilih arti bahasa Indonesia yang tepat untuk kosakata berikut:',
      prompt: item.kanji ?? item.kana,
      promptSub: item.kanji ? `${item.kana} · [${item.romaji}]` : `[${item.romaji}]`,
      options,
      correctAnswer: item.meaning,
      explanation: `${displayWord} (${item.romaji}) berarti "${item.meaning}".${
        item.example ? ` Contoh: ${item.example.jp} (${item.example.id}).` : ''
      }`,
      speakText: item.kana,
    };
  }

  const distractors: string[] = [];
  for (const candidate of pool) {
    if (distractors.length >= 3) break;
    if (candidate.kana !== item.kana && !distractors.includes(candidate.kana)) {
      distractors.push(candidate.kana);
    }
  }
  const options = shuffleArray([item.kana, ...distractors]);
  return {
    id: makeId(`q-n5v-${item.id}`),
    format: 'multiple_choice',
    questionType: 'vocab',
    script: 'n5',
    category: item.category,
    questionLabel: `Pilihan Ganda · Kosakata N5 (${item.pos})`,
    instruction: 'Pilih kosakata bahasa Jepang yang tepat untuk arti berikut:',
    prompt: item.meaning,
    promptSub: item.pos,
    options,
    correctAnswer: item.kana,
    explanation: `"${item.meaning}" dalam bahasa Jepang adalah ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} [${item.romaji}].`,
    speakText: item.kana,
  };
}

function buildVocabMatchPairs(pool: N5VocabItem[], category: string): QuizQuestion {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();

  for (const v of shuffleArray(pool.length >= 4 ? pool : N5_VOCAB_ITEMS)) {
    if (pairs.length >= 4) break;
    const leftText = v.kanji ? `${v.kanji} (${v.kana})` : v.kana;
    if (usedLeft.has(leftText) || usedRight.has(v.meaning)) continue;
    usedLeft.add(leftText);
    usedRight.add(v.meaning);
    pairs.push({
      id: v.id,
      left: leftText,
      right: v.meaning,
      speak: v.kana,
    });
  }

  return {
    id: makeId('q-n5v-mp'),
    format: 'match_pairs',
    questionType: 'vocab',
    script: 'n5',
    category,
    questionLabel: 'Match the Pairs · Kosakata JLPT N5',
    instruction: 'Pasangkan kosakata bahasa Jepang di kiri dengan arti yang tepat di kanan:',
    prompt: pairs.map((p) => p.left).join(' · '),
    promptSub: 'Cocokkan 4 pasangan kosakata N5',
    options: pairs.map((p) => `${p.left} = ${p.right}`),
    correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
    explanation: `Pasangan tepat: ${pairs.map((p) => `${p.left} = ${p.right}`).join(' · ')}.`,
    speakText: pairs[0]?.speak ?? '',
    matchPairs: pairs,
  };
}

function buildVocabWordSelection(item: N5VocabItem, pool: N5VocabItem[]): QuizQuestion {
  const others = shuffleArray(
    (pool.length >= 4 ? pool : N5_VOCAB_ITEMS).filter(
      (v) => v.id !== item.id && v.kana !== item.kana && v.meaning !== item.meaning
    )
  ).slice(0, 3);

  const choices = shuffleArray([
    { text: item.kanji ?? item.kana, sub: item.kanji ? item.kana : undefined, speak: item.kana },
    ...others.map((o) => ({
      text: o.kanji ?? o.kana,
      sub: o.kanji ? o.kana : undefined,
      speak: o.kana,
    })),
  ]);

  const targetText = item.kanji ?? item.kana;
  return {
    id: makeId(`q-n5v-ws-${item.id}`),
    format: 'word_selection',
    questionType: 'vocab',
    script: 'n5',
    category: item.category,
    questionLabel: `Word Selection · Kosakata N5 (${item.pos})`,
    instruction: 'Pilih kartu kosakata bahasa Jepang yang sesuai dengan arti berikut:',
    prompt: item.meaning,
    promptSub: `Kelas kata: ${item.pos}`,
    options: choices.map((c) => c.text),
    correctAnswer: targetText,
    explanation: `"${item.meaning}" dalam bahasa Jepang adalah ${item.kanji ? `${item.kanji} (${item.kana})` : item.kana} [${item.romaji}].`,
    speakText: item.kana,
    wordChoices: choices,
  };
}

function buildVocabWordBank(item: N5VocabItem, pool: N5VocabItem[]): QuizQuestion {
  const withEx = item.example
    ? item
    : shuffleArray(pool.filter((v) => Boolean(v.example)))[0];

  if (withEx && withEx.example) {
    const correctTokens = tokenizeJapaneseSentence(withEx.example.jp);
    if (correctTokens.length >= 2) {
      const distractorTokens = N5_VOCAB_ITEMS.filter((v) => v.id !== withEx.id && v.example)
        .slice(0, 12)
        .flatMap((v) => tokenizeJapaneseSentence(v.example!.jp));
      const bankTokens = createBankTokens(correctTokens, distractorTokens, 3);

      return {
        id: makeId(`q-n5v-wb-${withEx.id}`),
        format: 'word_bank',
        questionType: 'vocab',
        script: 'n5',
        category: withEx.category,
        questionLabel: 'Word Bank / Sentence Building · Kosakata N5',
        instruction: 'Susun kalimat bahasa Jepang untuk arti berikut dari blok kata yang tersedia:',
        prompt: withEx.example.id,
        promptSub: `Kosakata inti: ${withEx.kanji ? `${withEx.kanji} (${withEx.kana})` : withEx.kana} — ${withEx.meaning}`,
        options: bankTokens.map((t) => t.text),
        correctAnswer: correctTokens.join(' '),
        explanation: `Kalimat lengkap: ${withEx.example.jp} (${withEx.example.romaji}) berarti "${withEx.example.id}".`,
        speakText: withEx.example.jp,
        bankTokens,
        correctTokens,
      };
    }
  }

  const correctTokens = splitKanaMoras(item.kana);
  const distractorMoras = shuffleArray(pool.length >= 4 ? pool : N5_VOCAB_ITEMS)
    .slice(0, 6)
    .flatMap((v) => splitKanaMoras(v.kana));
  const bankTokens = createBankTokens(correctTokens, distractorMoras, 3);

  return {
    id: makeId(`q-n5v-wb-${item.id}`),
    format: 'word_bank',
    questionType: 'vocab',
    script: 'n5',
    category: item.category,
    questionLabel: 'Word Bank · Susun Kosakata N5',
    instruction: 'Susun ejaan Kana yang tepat untuk kosakata berikut:',
    prompt: item.meaning,
    promptSub: `Pelafalan: [${item.romaji}]`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: item.kana,
    explanation: `"${item.meaning}" ditulis ${item.kana}${item.kanji ? ` (${item.kanji})` : ''} [${item.romaji}].`,
    speakText: item.kana,
    bankTokens,
    correctTokens,
  };
}

function buildVocabFillBlank(item: N5VocabItem, pool: N5VocabItem[]): QuizQuestion {
  const candidates = (item.example ? [item] : []).concat(
    shuffleArray(pool.filter((v) => Boolean(v.example)))
  );

  for (const cand of candidates) {
    if (!cand.example) continue;
    const jp = cand.example.jp;
    const matchTarget =
      cand.kanji && jp.includes(cand.kanji)
        ? cand.kanji
        : jp.includes(cand.kana)
          ? cand.kana
          : null;

    if (matchTarget) {
      const idx = jp.indexOf(matchTarget);
      const before = jp.slice(0, idx);
      const after = jp.slice(idx + matchTarget.length);
      const distractors = shuffleArray(
        N5_VOCAB_ITEMS.filter(
          (v) => v.id !== cand.id && (v.kanji ?? v.kana) !== matchTarget
        )
      )
        .slice(0, 3)
        .map((v) => (cand.kanji && v.kanji ? v.kanji : v.kana));
      const options = shuffleArray([matchTarget, ...distractors]);

      return {
        id: makeId(`q-n5v-fb-${cand.id}`),
        format: 'fill_blank',
        questionType: 'vocab',
        script: 'n5',
        category: cand.category,
        questionLabel: 'Fill in the Blanks · Kosakata N5',
        instruction: 'Pilih kosakata yang tepat untuk melengkapi kalimat rumpang berikut:',
        prompt: `${before}(   )${after}`,
        promptSub: `Arti: "${cand.example.id}"`,
        options,
        correctAnswer: matchTarget,
        explanation: `Kalimat lengkap: ${jp} (${cand.example.romaji}). "${matchTarget}" berarti "${cand.meaning}".`,
        speakText: jp,
        sentenceParts: [before, after],
      };
    }
  }

  return buildVocabMcq(item);
}

function buildVocabCompleteSentence(item: N5VocabItem, pool: N5VocabItem[]): QuizQuestion {
  const withExPool = shuffleArray(
    (pool.length >= 4 ? pool : N5_VOCAB_ITEMS).filter(
      (v) => v.example && tokenizeJapaneseSentence(v.example.jp).length >= 2
    )
  );
  const chosen =
    item.example && tokenizeJapaneseSentence(item.example.jp).length >= 2 ? item : withExPool[0];

  if (chosen && chosen.example) {
    const tokens = tokenizeJapaneseSentence(chosen.example.jp);
    const splitAt = Math.max(1, tokens.length - 2);
    const prefix = tokens.slice(0, splitAt).join(' ');
    const ending = tokens.slice(splitAt).join(' ');

    const otherEndings = withExPool
      .filter((v) => v.id !== chosen.id && v.example)
      .map((v) => {
        const t = tokenizeJapaneseSentence(v.example!.jp);
        return t.slice(Math.max(1, t.length - 2)).join(' ');
      })
      .filter((e) => e && e !== ending);

    const distractors = Array.from(new Set(shuffleArray(otherEndings))).slice(0, 3);
    while (distractors.length < 3) {
      const fb = ['です', 'あります', 'いきます', 'すきです'][distractors.length];
      if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
      else break;
    }

    return {
      id: makeId(`q-n5v-cs-${chosen.id}`),
      format: 'complete_sentence',
      questionType: 'vocab',
      script: 'n5',
      category: chosen.category,
      questionLabel: 'Complete the Sentence · Kosakata N5',
      instruction: 'Pilih bagian penutup yang tepat untuk melengkapi kalimat:',
      prompt: `${prefix} ＿＿＿`,
      promptSub: `Target arti: "${chosen.example.id}"`,
      options: shuffleArray([ending, ...distractors]),
      correctAnswer: ending,
      explanation: `Kalimat lengkap: ${chosen.example.jp} (${chosen.example.romaji}) — "${chosen.example.id}".`,
      speakText: chosen.example.jp,
      sentenceParts: [`${prefix} `, ''],
    };
  }

  return buildVocabMcq(item);
}

function buildVocabSentenceTranslation(item: N5VocabItem, pool: N5VocabItem[]): QuizQuestion {
  const withExPool = shuffleArray(
    (pool.length >= 4 ? pool : N5_VOCAB_ITEMS).filter((v) => Boolean(v.example))
  );
  const chosen = item.example ? item : withExPool[0];

  if (chosen && chosen.example) {
    const correctTokens = tokenizeIndonesianSentence(chosen.example.id);
    const distractorWords = N5_VOCAB_ITEMS.filter((v) => v.id !== chosen.id && v.example)
      .slice(0, 14)
      .flatMap((v) => tokenizeIndonesianSentence(v.example!.id));
    const bankTokens = createBankTokens(correctTokens, distractorWords, 3);

    return {
      id: makeId(`q-n5v-st-${chosen.id}`),
      format: 'sentence_translation',
      questionType: 'vocab',
      script: 'n5',
      category: chosen.category,
      questionLabel: 'Sentence Translation · Kosakata N5',
      instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Jepang berikut:',
      prompt: chosen.example.jp,
      promptSub: `Bacaan: ${chosen.example.romaji}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `"${chosen.example.jp}" (${chosen.example.romaji}) berarti "${chosen.example.id}".`,
      speakText: chosen.example.jp,
      bankTokens,
      correctTokens,
    };
  }

  return buildVocabMcq(item);
}

// ==========================================
// 2. KANJI JLPT N5 BUILDERS (7 FORMATS)
// ==========================================

function buildKanjiMcq(item: N5KanjiItem): QuizQuestion {
  const pool = shuffleArray(
    N5_KANJI_ITEMS.filter((k) => k.id !== item.id && k.meaning !== item.meaning)
  );
  const roll = Math.random();

  if (roll < 0.6) {
    const distractors: string[] = [];
    for (const candidate of pool) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(candidate.meaning)) distractors.push(candidate.meaning);
    }
    const options = shuffleArray([item.meaning, ...distractors]);
    const ex = item.examples[0];
    return {
      id: makeId(`q-n5k-${item.id}`),
      format: 'multiple_choice',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: `Pilihan Ganda · Kanji N5 (${item.strokes} Goresan)`,
      instruction: 'Pilih arti yang tepat untuk huruf Kanji berikut:',
      prompt: item.char,
      promptSub: `Onyomi: ${item.onyomi} · Kunyomi: ${item.kunyomi}`,
      options,
      correctAnswer: item.meaning,
      explanation: `Kanji ${item.char} berarti "${item.meaning}" (On: ${item.onyomi}, Kun: ${item.kunyomi}). Contoh: ${ex ? `${ex.word} (${ex.reading} — ${ex.meaning})` : ''}.`,
      speakText: ex?.reading ?? item.char,
    };
  }

  const ex = item.examples[0];
  const distractors: string[] = [];
  for (const candidate of pool) {
    if (distractors.length >= 3) break;
    const candEx = candidate.examples[0]?.reading;
    if (candEx && candEx !== ex.reading && !distractors.includes(candEx)) {
      distractors.push(candEx);
    }
  }
  const options = shuffleArray([ex.reading, ...distractors]);
  return {
    id: makeId(`q-n5k-${item.id}`),
    format: 'multiple_choice',
    questionType: 'kanji',
    script: 'n5',
    category: item.category,
    questionLabel: `Pilihan Ganda · Bacaan Kanji N5 (${item.strokes} Goresan)`,
    instruction: 'Pilih cara baca Hiragana yang tepat untuk kata Kanji berikut:',
    prompt: ex.word,
    promptSub: `Arti: "${ex.meaning}"`,
    options,
    correctAnswer: ex.reading,
    explanation: `${ex.word} dibaca "${ex.reading}" yang berarti "${ex.meaning}" (Kanji ${item.char}: ${item.meaning}).`,
    speakText: ex.reading,
  };
}

function buildKanjiMatchPairs(pool: N5KanjiItem[], category: string): QuizQuestion {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();

  for (const k of shuffleArray(pool.length >= 4 ? pool : N5_KANJI_ITEMS)) {
    if (pairs.length >= 4) break;
    const ex = k.examples[0];
    if (usedLeft.has(k.char) || usedRight.has(k.meaning)) continue;
    usedLeft.add(k.char);
    usedRight.add(k.meaning);
    pairs.push({
      id: k.id,
      left: k.char,
      right: k.meaning,
      speak: ex?.reading ?? k.char,
    });
  }

  return {
    id: makeId('q-n5k-mp'),
    format: 'match_pairs',
    questionType: 'kanji',
    script: 'n5',
    category,
    questionLabel: 'Match the Pairs · 103 Kanji N5',
    instruction: 'Cocokkan huruf Kanji di sebelah kiri dengan artinya di sebelah kanan:',
    prompt: pairs.map((p) => p.left).join(' · '),
    promptSub: 'Cocokkan semua 4 pasangan Kanji',
    options: pairs.map((p) => `${p.left} = ${p.right}`),
    correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
    explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
    speakText: pairs[0]?.speak ?? '',
    matchPairs: pairs,
  };
}

function buildKanjiWordSelection(item: N5KanjiItem, pool: N5KanjiItem[]): QuizQuestion {
  const others = shuffleArray(
    (pool.length >= 4 ? pool : N5_KANJI_ITEMS).filter(
      (k) => k.id !== item.id && k.char !== item.char
    )
  ).slice(0, 5);

  const choices = shuffleArray([
    { text: item.char, speak: item.examples[0]?.reading ?? item.char },
    ...others.map((o) => ({ text: o.char, speak: o.examples[0]?.reading ?? o.char })),
  ]);

  return {
    id: makeId(`q-n5k-ws-${item.id}`),
    format: 'word_selection',
    questionType: 'kanji',
    script: 'n5',
    category: item.category,
    questionLabel: `Word Selection · Kanji N5 (${item.strokes} Goresan)`,
    instruction: 'Pilih huruf Kanji yang tepat untuk arti dan petunjuk bacaan berikut:',
    prompt: item.meaning,
    promptSub: `Onyomi: ${item.onyomi} · Kunyomi: ${item.kunyomi}`,
    options: choices.map((c) => c.text),
    correctAnswer: item.char,
    explanation: `Arti "${item.meaning}" ditulis dengan Kanji ${item.char} (${item.strokes} goresan). Contoh: ${item.examples[0]?.word} (${item.examples[0]?.reading}).`,
    speakText: item.examples[0]?.reading ?? item.char,
    wordChoices: choices,
  };
}

function buildKanjiWordBank(item: N5KanjiItem): QuizQuestion {
  const ex = item.examples[0];
  const correctTokens = splitKanaMoras(ex.reading);
  const distractorMoras = shuffleArray(N5_KANJI_ITEMS.filter((k) => k.id !== item.id))
    .slice(0, 6)
    .flatMap((k) => splitKanaMoras(k.examples[0]?.reading ?? ''));
  const bankTokens = createBankTokens(correctTokens, distractorMoras, 3);

  return {
    id: makeId(`q-n5k-wb-${item.id}`),
    format: 'word_bank',
    questionType: 'kanji',
    script: 'n5',
    category: item.category,
    questionLabel: `Word Bank · Bacaan Kanji ${item.char}`,
    instruction: 'Susun cara baca Hiragana yang tepat untuk kata Kanji berikut:',
    prompt: ex.word,
    promptSub: `Arti: "${ex.meaning}"`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: ex.reading,
    explanation: `${ex.word} dibaca "${ex.reading}" (${ex.meaning}).`,
    speakText: ex.reading,
    bankTokens,
    correctTokens,
  };
}

function buildKanjiFillBlank(item: N5KanjiItem, pool: N5KanjiItem[]): QuizQuestion {
  const exWithTwoOrMore =
    item.examples.find((e) => e.word.includes(item.char) && e.word.length >= 2) ?? item.examples[0];
  const word = exWithTwoOrMore.word;

  if (word.includes(item.char)) {
    const idx = word.indexOf(item.char);
    const before = word.slice(0, idx);
    const after = word.slice(idx + item.char.length);
    const distractors = shuffleArray(
      (pool.length >= 4 ? pool : N5_KANJI_ITEMS).filter((k) => k.id !== item.id)
    )
      .slice(0, 3)
      .map((k) => k.char);
    const options = shuffleArray([item.char, ...distractors]);

    return {
      id: makeId(`q-n5k-fb-${item.id}`),
      format: 'fill_blank',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: `Fill in the Blanks · Kata Kanji N5`,
      instruction: 'Pilih huruf Kanji yang tepat untuk melengkapi kata berikut:',
      prompt: `${before}(   )${after}`,
      promptSub: `Bacaan: ${exWithTwoOrMore.reading} · Arti: "${exWithTwoOrMore.meaning}"`,
      options,
      correctAnswer: item.char,
      explanation: `Kata lengkapnya adalah ${exWithTwoOrMore.word} (${exWithTwoOrMore.reading}) yang berarti "${exWithTwoOrMore.meaning}".`,
      speakText: exWithTwoOrMore.reading,
      sentenceParts: [before, after],
    };
  }

  return buildKanjiMcq(item);
}

function buildKanjiCompleteSentence(item: N5KanjiItem): QuizQuestion {
  const relatedVocab = N5_VOCAB_ITEMS.find(
    (v) => v.example && v.kanji && v.kanji.includes(item.char)
  );
  if (relatedVocab && relatedVocab.example) {
    const tokens = tokenizeJapaneseSentence(relatedVocab.example.jp);
    if (tokens.length >= 2) {
      const splitAt = Math.max(1, tokens.length - 2);
      const prefix = tokens.slice(0, splitAt).join(' ');
      const ending = tokens.slice(splitAt).join(' ');
      const otherEndings = N5_VOCAB_ITEMS.filter(
        (v) => v.id !== relatedVocab.id && v.example
      )
        .slice(0, 12)
        .map((v) => {
          const t = tokenizeJapaneseSentence(v.example!.jp);
          return t.slice(Math.max(1, t.length - 2)).join(' ');
        })
        .filter((e) => e && e !== ending);
      const distractors = Array.from(new Set(shuffleArray(otherEndings))).slice(0, 3);
      while (distractors.length < 3) {
        const fb = ['です', 'あります', 'いきます', 'すきです'][distractors.length];
        if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
        else break;
      }

      return {
        id: makeId(`q-n5k-cs-${item.id}`),
        format: 'complete_sentence',
        questionType: 'kanji',
        script: 'n5',
        category: item.category,
        questionLabel: `Complete the Sentence · Kanji ${item.char}`,
        instruction: 'Pilih lanjutan frasa yang tepat untuk melengkapi kalimat berkanji berikut:',
        prompt: `${prefix} ＿＿＿`,
        promptSub: `Arti: "${relatedVocab.example.id}"`,
        options: shuffleArray([ending, ...distractors]),
        correctAnswer: ending,
        explanation: `Kalimat lengkap: ${relatedVocab.example.jp} (${relatedVocab.example.romaji}) — "${relatedVocab.example.id}".`,
        speakText: relatedVocab.example.jp,
        sentenceParts: [`${prefix} `, ''],
      };
    }
  }

  return buildKanjiMcq(item);
}

function buildKanjiSentenceTranslation(item: N5KanjiItem): QuizQuestion {
  const relatedVocab = N5_VOCAB_ITEMS.find(
    (v) => v.example && v.kanji && v.kanji.includes(item.char)
  );
  if (relatedVocab && relatedVocab.example) {
    const correctTokens = tokenizeIndonesianSentence(relatedVocab.example.id);
    const distractorWords = N5_VOCAB_ITEMS.filter((v) => v.id !== relatedVocab.id && v.example)
      .slice(0, 14)
      .flatMap((v) => tokenizeIndonesianSentence(v.example!.id));
    const bankTokens = createBankTokens(correctTokens, distractorWords, 3);

    return {
      id: makeId(`q-n5k-st-${item.id}`),
      format: 'sentence_translation',
      questionType: 'kanji',
      script: 'n5',
      category: item.category,
      questionLabel: `Sentence Translation · Kanji ${item.char}`,
      instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Kanji berikut:',
      prompt: relatedVocab.example.jp,
      promptSub: `Bacaan: ${relatedVocab.example.romaji}`,
      options: bankTokens.map((t) => t.text),
      correctAnswer: correctTokens.join(' '),
      explanation: `"${relatedVocab.example.jp}" berarti "${relatedVocab.example.id}" (Kanji ${item.char}: ${item.meaning}).`,
      speakText: relatedVocab.example.jp,
      bankTokens,
      correctTokens,
    };
  }

  const ex = item.examples[0];
  const correctTokens = tokenizeIndonesianSentence(ex.meaning);
  const distractorWords = N5_KANJI_ITEMS.filter((k) => k.id !== item.id)
    .slice(0, 12)
    .flatMap((k) => tokenizeIndonesianSentence(k.meaning));
  const bankTokens = createBankTokens(correctTokens, distractorWords, 3);

  return {
    id: makeId(`q-n5k-st-${item.id}`),
    format: 'sentence_translation',
    questionType: 'kanji',
    script: 'n5',
    category: item.category,
    questionLabel: `Sentence Translation · Kata Kanji ${item.char}`,
    instruction: 'Susun arti bahasa Indonesia yang tepat dari kata Kanji berikut:',
    prompt: ex.word,
    promptSub: `Bacaan: ${ex.reading}`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: correctTokens.join(' '),
    explanation: `${ex.word} (${ex.reading}) berarti "${ex.meaning}".`,
    speakText: ex.reading,
    bankTokens,
    correctTokens,
  };
}

// ==========================================
// 3. BUNPOU JLPT N5 BUILDERS (7 FORMATS)
// ==========================================

function buildGrammarMcq(item: N5GrammarItem): QuizQuestion {
  const promptItem =
    item.quizItems[Math.floor(Math.random() * item.quizItems.length)] ?? item.quizItems[0];
  const options = shuffleArray([promptItem.correct, ...promptItem.distractors]);

  return {
    id: makeId(`q-n5g-${item.id}`),
    format: 'multiple_choice',
    questionType: 'bunpou',
    script: 'n5',
    category: item.category,
    questionLabel: `Pilihan Ganda · ${item.title}`,
    instruction: 'Pilih kata atau partikel yang tepat untuk melengkapi kalimat:',
    prompt: promptItem.sentenceWithBlank,
    promptSub: `Arti: "${promptItem.translation}"`,
    options,
    correctAnswer: promptItem.correct,
    explanation: `${promptItem.note} Pola: ${item.pattern} (${item.structure}).`,
    speakText: promptItem.sentenceWithBlank.replace(/\(\s*\)/g, promptItem.correct),
  };
}

function buildGrammarFillBlank(item: N5GrammarItem): QuizQuestion {
  const promptItem =
    item.quizItems[Math.floor(Math.random() * item.quizItems.length)] ?? item.quizItems[0];
  const options = shuffleArray([promptItem.correct, ...promptItem.distractors]);

  const splitMatch = promptItem.sentenceWithBlank.split(/\(\s*\)/);
  const sentenceParts: [string, string] =
    splitMatch.length >= 2
      ? [splitMatch[0], splitMatch.slice(1).join('(   )')]
      : [promptItem.sentenceWithBlank, ''];

  return {
    id: makeId(`q-n5g-fb-${item.id}`),
    format: 'fill_blank',
    questionType: 'bunpou',
    script: 'n5',
    category: item.category,
    questionLabel: `Fill in the Blanks · ${item.pattern}`,
    instruction: 'Ketuk kepingan kata/partikel yang tepat untuk mengisi bagian kosong di kalimat:',
    prompt: promptItem.sentenceWithBlank,
    promptSub: `Arti: "${promptItem.translation}"`,
    options,
    correctAnswer: promptItem.correct,
    explanation: `${promptItem.note} Pola: ${item.pattern} (${item.structure}).`,
    speakText: promptItem.sentenceWithBlank.replace(/\(\s*\)/g, promptItem.correct),
    sentenceParts,
  };
}

function buildGrammarMatchPairs(pool: N5GrammarItem[], category: string): QuizQuestion {
  const pairs: MatchPairItem[] = [];
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();

  // First try pairing 4 distinct examples from active Bunpou pool
  const exampleBank = shuffleArray(
    pool.flatMap((g) =>
      g.examples.map((ex, idx) => ({
        id: `${g.id}-ex-${idx}`,
        jp: ex.jp,
        idMeaning: ex.id,
      }))
    )
  );

  for (const ex of exampleBank) {
    if (pairs.length >= 4) break;
    if (usedLeft.has(ex.jp) || usedRight.has(ex.idMeaning)) continue;
    usedLeft.add(ex.jp);
    usedRight.add(ex.idMeaning);
    pairs.push({
      id: ex.id,
      left: ex.jp,
      right: ex.idMeaning,
      speak: ex.jp,
    });
  }

  // Fallback to pattern <-> title if filtered pool had < 4 distinct examples
  if (pairs.length < 4) {
    pairs.length = 0;
    usedLeft.clear();
    usedRight.clear();
    for (const g of shuffleArray(N5_GRAMMAR_ITEMS)) {
      if (pairs.length >= 4) break;
      if (usedLeft.has(g.pattern) || usedRight.has(g.title)) continue;
      usedLeft.add(g.pattern);
      usedRight.add(g.title);
      pairs.push({
        id: g.id,
        left: g.pattern,
        right: g.title,
        speak: g.examples[0]?.jp,
      });
    }
  }

  return {
    id: makeId('q-n5g-mp'),
    format: 'match_pairs',
    questionType: 'bunpou',
    script: 'n5',
    category,
    questionLabel: 'Match the Pairs · Bunpou JLPT N5',
    instruction: 'Pasangkan kalimat/pola Bunpou di kiri dengan arti yang sesuai di kanan:',
    prompt: pairs.map((p) => p.left).join(' · '),
    promptSub: 'Cocokkan 4 pasangan tata bahasa',
    options: pairs.map((p) => `${p.left} = ${p.right}`),
    correctAnswer: pairs.map((p) => `${p.left}=${p.right}`).join(', '),
    explanation: `Pasangan lengkap: ${pairs.map((p) => `${p.left} (${p.right})`).join(' · ')}.`,
    speakText: pairs[0]?.speak ?? '',
    matchPairs: pairs,
  };
}

function buildGrammarWordSelection(item: N5GrammarItem): QuizQuestion {
  const targetEx =
    item.examples[Math.floor(Math.random() * item.examples.length)] ?? item.examples[0];
  const others = shuffleArray(
    N5_GRAMMAR_ITEMS.filter((g) => g.id !== item.id).map((g) => g.examples[0])
  ).slice(0, 3);

  const choices = shuffleArray([
    { text: targetEx.jp, speak: targetEx.jp },
    ...others.map((o) => ({ text: o.jp, speak: o.jp })),
  ]);

  return {
    id: makeId(`q-n5g-ws-${item.id}`),
    format: 'word_selection',
    questionType: 'bunpou',
    script: 'n5',
    category: item.category,
    questionLabel: `Word Selection · Bunpou ${item.pattern}`,
    instruction: 'Pilih kalimat bahasa Jepang dengan struktur tata bahasa yang tepat untuk arti ini:',
    prompt: targetEx.id,
    promptSub: `Pola: ${item.pattern} (${item.title})`,
    options: choices.map((c) => c.text),
    correctAnswer: targetEx.jp,
    explanation: `"${targetEx.id}" menggunakan pola ${item.pattern}: ${targetEx.jp} (${targetEx.romaji}).`,
    speakText: targetEx.jp,
    wordChoices: choices,
  };
}

function buildGrammarWordBank(item: N5GrammarItem): QuizQuestion {
  const ex =
    item.examples[Math.floor(Math.random() * item.examples.length)] ?? item.examples[0];
  const correctTokens = tokenizeJapaneseSentence(ex.jp);
  const distractorTokens = shuffleArray(N5_GRAMMAR_ITEMS.filter((g) => g.id !== item.id))
    .slice(0, 6)
    .flatMap((g) => tokenizeJapaneseSentence(g.examples[0].jp));
  const bankTokens = createBankTokens(correctTokens, distractorTokens, 3);

  return {
    id: makeId(`q-n5g-wb-${item.id}`),
    format: 'word_bank',
    questionType: 'bunpou',
    script: 'n5',
    category: item.category,
    questionLabel: `Word Bank / Sentence Building · ${item.pattern}`,
    instruction: 'Susun kalimat bahasa Jepang berikut menggunakan blok kata dan partikel:',
    prompt: ex.id,
    promptSub: `Pola tata bahasa: ${item.pattern}`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: correctTokens.join(' '),
    explanation: `Susunan benar: ${ex.jp} (${ex.romaji}). ${item.explanation}`,
    speakText: ex.jp,
    bankTokens,
    correctTokens,
  };
}

function buildGrammarCompleteSentence(item: N5GrammarItem): QuizQuestion {
  const ex =
    item.examples[Math.floor(Math.random() * item.examples.length)] ?? item.examples[0];
  const tokens = tokenizeJapaneseSentence(ex.jp);

  if (tokens.length >= 2) {
    const splitAt = Math.max(1, tokens.length - 2);
    const prefix = tokens.slice(0, splitAt).join(' ');
    const ending = tokens.slice(splitAt).join(' ');

    const otherEndings = shuffleArray(N5_GRAMMAR_ITEMS.filter((g) => g.id !== item.id))
      .map((g) => {
        const t = tokenizeJapaneseSentence(g.examples[0].jp);
        return t.slice(Math.max(1, t.length - 2)).join(' ');
      })
      .filter((e) => e && e !== ending);

    const distractors = Array.from(new Set(otherEndings)).slice(0, 3);
    while (distractors.length < 3) {
      const fb = ['ます', 'ました', 'ください', 'でしょう'][distractors.length];
      if (!distractors.includes(fb) && fb !== ending) distractors.push(fb);
      else break;
    }

    return {
      id: makeId(`q-n5g-cs-${item.id}`),
      format: 'complete_sentence',
      questionType: 'bunpou',
      script: 'n5',
      category: item.category,
      questionLabel: `Complete the Sentence · ${item.pattern}`,
      instruction: 'Pilih kelanjutan kalimat yang tepat sesuai pola tata bahasa & arti:',
      prompt: `${prefix} ＿＿＿`,
      promptSub: `Target arti: "${ex.id}"`,
      options: shuffleArray([ending, ...distractors]),
      correctAnswer: ending,
      explanation: `Kalimat lengkap: ${ex.jp} (${ex.romaji}). ${item.explanation}`,
      speakText: ex.jp,
      sentenceParts: [`${prefix} `, ''],
    };
  }

  return buildGrammarFillBlank(item);
}

function buildGrammarSentenceTranslation(item: N5GrammarItem): QuizQuestion {
  const ex =
    item.examples[Math.floor(Math.random() * item.examples.length)] ?? item.examples[0];
  const correctTokens = tokenizeIndonesianSentence(ex.id);
  const distractorWords = shuffleArray(N5_GRAMMAR_ITEMS.filter((g) => g.id !== item.id))
    .slice(0, 10)
    .flatMap((g) => tokenizeIndonesianSentence(g.examples[0].id));
  const bankTokens: BankToken[] = createBankTokens(correctTokens, distractorWords, 3);

  return {
    id: makeId(`q-n5g-st-${item.id}`),
    format: 'sentence_translation',
    questionType: 'bunpou',
    script: 'n5',
    category: item.category,
    questionLabel: `Sentence Translation · ${item.pattern}`,
    instruction: 'Susun terjemahan bahasa Indonesia dari kalimat Bunpou berikut:',
    prompt: ex.jp,
    promptSub: `Bacaan: ${ex.romaji}`,
    options: bankTokens.map((t) => t.text),
    correctAnswer: correctTokens.join(' '),
    explanation: `"${ex.jp}" (${ex.romaji}) berarti "${ex.id}". Pola: ${item.pattern}.`,
    speakText: ex.jp,
    bankTokens,
    correctTokens,
  };
}

// ==========================================
// UNIFIED N5 DECK GENERATOR
// ==========================================

export class N5DeckGenerator {
  private config: QuizConfig;
  private vocabPool: N5VocabItem[] = [];
  private kanjiPool: N5KanjiItem[] = [];
  private grammarPool: N5GrammarItem[] = [];
  private vocabDeck: N5VocabItem[] = [];
  private kanjiDeck: N5KanjiItem[] = [];
  private grammarDeck: N5GrammarItem[] = [];
  private lastPrompt = '';
  private lastFormat: ExerciseFormat | null = null;

  constructor(config: QuizConfig) {
    this.config = config;
    this.refillDecks();
  }

  private refillDecks() {
    const cat = this.config.category;
    const vocabFiltered =
      cat === 'all' ? N5_VOCAB_ITEMS : N5_VOCAB_ITEMS.filter((v) => v.category === cat);
    this.vocabPool = vocabFiltered.length >= 4 ? vocabFiltered : N5_VOCAB_ITEMS;
    this.vocabDeck = shuffleArray(this.vocabPool);

    const kanjiFiltered =
      cat === 'all' ? N5_KANJI_ITEMS : N5_KANJI_ITEMS.filter((k) => k.category === cat);
    this.kanjiPool = kanjiFiltered.length >= 4 ? kanjiFiltered : N5_KANJI_ITEMS;
    this.kanjiDeck = shuffleArray(this.kanjiPool);

    const customIds = this.config.selectedGrammarIds;
    let grammarFiltered: N5GrammarItem[];
    if (Array.isArray(customIds) && customIds.length > 0) {
      const idSet = new Set(customIds);
      const byTopic = N5_GRAMMAR_ITEMS.filter((g) => idSet.has(g.id));
      grammarFiltered = byTopic.length > 0 ? byTopic : N5_GRAMMAR_ITEMS;
    } else {
      const byCat =
        cat === 'all' ? N5_GRAMMAR_ITEMS : N5_GRAMMAR_ITEMS.filter((g) => g.category === cat);
      grammarFiltered = byCat.length >= 1 ? byCat : N5_GRAMMAR_ITEMS;
    }
    this.grammarPool = grammarFiltered;
    this.grammarDeck = shuffleArray(grammarFiltered);
  }

  public nextQuestion(): QuizQuestion {
    const mod = this.config.module ?? 'n5_vocab';
    const enabledFormats = normalizeExerciseFormats(this.config.exerciseFormats);
    let q: QuizQuestion | null = null;

    for (let attempt = 0; attempt < 4; attempt++) {
      const chosenFormat = pickNextFormat(enabledFormats, this.lastFormat);

      if (mod === 'n5_kanji') {
        if (this.kanjiDeck.length === 0) this.kanjiDeck = shuffleArray(this.kanjiPool);
        const item = this.kanjiDeck.pop()!;
        switch (chosenFormat) {
          case 'match_pairs':
            q = buildKanjiMatchPairs(this.kanjiPool, this.config.category);
            break;
          case 'word_selection':
            q = buildKanjiWordSelection(item, this.kanjiPool);
            break;
          case 'word_bank':
            q = buildKanjiWordBank(item);
            break;
          case 'fill_blank':
            q = buildKanjiFillBlank(item, this.kanjiPool);
            break;
          case 'complete_sentence':
            q = buildKanjiCompleteSentence(item);
            break;
          case 'sentence_translation':
            q = buildKanjiSentenceTranslation(item);
            break;
          default:
            q = buildKanjiMcq(item);
        }
      } else if (mod === 'n5_bunpou') {
        if (this.grammarDeck.length === 0) this.grammarDeck = shuffleArray(this.grammarPool);
        const item = this.grammarDeck.pop()!;
        switch (chosenFormat) {
          case 'match_pairs':
            q = buildGrammarMatchPairs(this.grammarPool, this.config.category);
            break;
          case 'word_selection':
            q = buildGrammarWordSelection(item);
            break;
          case 'word_bank':
            q = buildGrammarWordBank(item);
            break;
          case 'fill_blank':
            q = buildGrammarFillBlank(item);
            break;
          case 'complete_sentence':
            q = buildGrammarCompleteSentence(item);
            break;
          case 'sentence_translation':
            q = buildGrammarSentenceTranslation(item);
            break;
          default:
            q = buildGrammarMcq(item);
        }
      } else {
        if (this.vocabDeck.length === 0) this.vocabDeck = shuffleArray(this.vocabPool);
        const item = this.vocabDeck.pop()!;
        switch (chosenFormat) {
          case 'match_pairs':
            q = buildVocabMatchPairs(this.vocabPool, this.config.category);
            break;
          case 'word_selection':
            q = buildVocabWordSelection(item, this.vocabPool);
            break;
          case 'word_bank':
            q = buildVocabWordBank(item, this.vocabPool);
            break;
          case 'fill_blank':
            q = buildVocabFillBlank(item, this.vocabPool);
            break;
          case 'complete_sentence':
            q = buildVocabCompleteSentence(item, this.vocabPool);
            break;
          case 'sentence_translation':
            q = buildVocabSentenceTranslation(item, this.vocabPool);
            break;
          default:
            q = buildVocabMcq(item);
        }
      }

      if (q && q.prompt !== this.lastPrompt) {
        this.lastPrompt = q.prompt;
        this.lastFormat = q.format;
        return q;
      }
    }

    const fallback = q!;
    this.lastPrompt = fallback.prompt;
    this.lastFormat = fallback.format;
    return fallback;
  }
}
