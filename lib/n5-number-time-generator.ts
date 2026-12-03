import { QuizDifficulty, normalizeDifficulty } from './cookie-session';
import { shuffleArray } from './deck-scheduler';
import type { N5VocabItem, N5VocabQuizHints } from './n5-vocab-data';

// ==========================================
// JAPANESE NUMBER, YEN & CLOCK CONVERTERS
// ==========================================

const ONE_KANA = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const ONE_KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const ONE_ROMAJI = ['', 'ichi', 'ni', 'san', 'yon', 'go', 'roku', 'nana', 'hachi', 'kyuu'];

const JUU_KANA = [
  '',
  'じゅう',
  'にじゅう',
  'さんじゅう',
  'よんじゅう',
  'ごじゅう',
  'ろくじゅう',
  'ななじゅう',
  'はちじゅう',
  'きゅうじゅう',
];
const JUU_KANJI = ['', '十', '二十', '三十', '四十', '五十', '六十', '七十', '八十', '九十'];
const JUU_ROMAJI = [
  '',
  'juu',
  'nijuu',
  'sanjuu',
  'yonjuu',
  'gojuu',
  'rokujuu',
  'nanajuu',
  'hachijuu',
  'kyuujuu',
];

const HYAKU_KANA = [
  '',
  'ひゃく',
  'にひゃく',
  'さんびゃく',
  'よんひゃく',
  'ごひゃく',
  'ろっぴゃく',
  'ななひゃく',
  'はっぴゃく',
  'きゅうひゃく',
];
const HYAKU_KANJI = ['', '百', '二百', '三百', '四百', '五百', '六百', '七百', '八百', '九百'];
const HYAKU_ROMAJI = [
  '',
  'hyaku',
  'nihyaku',
  'sanbyaku',
  'yonhyaku',
  'gohyaku',
  'roppyaku',
  'nanahyaku',
  'happyaku',
  'kyuuhyaku',
];

const SEN_KANA = [
  '',
  'せん',
  'にせん',
  'さんぜん',
  'よんせん',
  'ごせん',
  'ろくせん',
  'ななせん',
  'はっせん',
  'きゅうせん',
];
const SEN_KANJI = ['', '千', '二千', '三千', '四千', '五千', '六千', '七千', '八千', '九千'];
const SEN_ROMAJI = [
  '',
  'sen',
  'nisen',
  'sanzen',
  'yonsen',
  'gosen',
  'rokusen',
  'nanasen',
  'hassen',
  'kyuusen',
];

const MAN_KANA = [
  '',
  'いちまん',
  'にまん',
  'さんまん',
  'よんまん',
  'ごまん',
  'ろくまん',
  'ななまん',
  'はちまん',
  'きゅうまん',
];
const MAN_KANJI = ['', '一万', '二万', '三万', '四万', '五万', '六万', '七万', '八万', '九万'];
const MAN_ROMAJI = [
  '',
  'ichiman',
  'niman',
  'sanman',
  'yonman',
  'goman',
  'rokuman',
  'nanaman',
  'hachiman',
  'kyuuman',
];

const HOUR_KANA = [
  'じゅうにじ',
  'いちじ',
  'にじ',
  'さんじ',
  'よじ',
  'ごじ',
  'ろくじ',
  'しちじ',
  'はちじ',
  'くじ',
  'じゅうじ',
  'じゅういちじ',
  'じゅうにじ',
];
const HOUR_KANJI = [
  '十二時',
  '一時',
  '二時',
  '三時',
  '四時',
  '五時',
  '六時',
  '七時',
  '八時',
  '九時',
  '十時',
  '十一時',
  '十二時',
];
const HOUR_ROMAJI = [
  'juuniji',
  'ichiji',
  'niji',
  'sanji',
  'yoji',
  'goji',
  'rokuji',
  'shichiji',
  'hachiji',
  'kuji',
  'juuji',
  'juuichiji',
  'juuniji',
];

const MIN_TENS_KANA = ['', 'じゅう', 'にじゅう', 'さんじゅう', 'よんじゅう', 'ごじゅう'];
const MIN_TENS_ROMAJI = ['', 'juu', 'nijuu', 'sanjuu', 'yonjuu', 'gojuu'];
const MIN_EXACT_TENS_KANA = [
  '',
  'じゅっぷん',
  'にじゅっぷん',
  'さんじゅっぷん',
  'よんじゅっぷん',
  'ごじゅっぷん',
];
const MIN_EXACT_TENS_ROMAJI = [
  '',
  'juppun',
  'nijuppun',
  'sanjuppun',
  'yonjuppun',
  'gojuppun',
];
const MIN_ONES_KANA = [
  '',
  'いっぷん',
  'にふん',
  'さんぷん',
  'よんぷん',
  'ごふん',
  'ろっぷん',
  'ななふん',
  'はっぷん',
  'きゅうふん',
];
const MIN_ONES_ROMAJI = [
  '',
  'ippun',
  'nifun',
  'sanpun',
  'yonpun',
  'gofun',
  'roppun',
  'nanafun',
  'happun',
  'kyuufun',
];

export function formatDotNumber(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatCommaNumber(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface ConvertedNumber {
  value: number;
  kana: string;
  kanji: string;
  romaji: string;
  chunks: string[];
  idDisplay: string;
}

export function numberToJapanese(n: number): ConvertedNumber {
  const safe = Math.max(0, Math.min(99999, Math.floor(n)));
  if (safe === 0) {
    return {
      value: 0,
      kana: 'ゼロ',
      kanji: '零',
      romaji: 'zero',
      chunks: ['ゼロ'],
      idDisplay: '0',
    };
  }

  const man = Math.floor(safe / 10000);
  const sen = Math.floor((safe % 10000) / 1000);
  const hyaku = Math.floor((safe % 1000) / 100);
  const juu = Math.floor((safe % 100) / 10);
  const one = safe % 10;

  const chunks: string[] = [];
  const romajiChunks: string[] = [];

  if (man > 0) {
    chunks.push(MAN_KANA[man]);
    romajiChunks.push(MAN_ROMAJI[man]);
  }
  if (sen > 0) {
    chunks.push(SEN_KANA[sen]);
    romajiChunks.push(SEN_ROMAJI[sen]);
  }
  if (hyaku > 0) {
    chunks.push(HYAKU_KANA[hyaku]);
    romajiChunks.push(HYAKU_ROMAJI[hyaku]);
  }

  if (safe < 100 && juu > 0 && one > 0) {
    chunks.push(JUU_KANA[juu], ONE_KANA[one]);
    romajiChunks.push(JUU_ROMAJI[juu], ONE_ROMAJI[one]);
  } else if (juu > 0 || one > 0) {
    chunks.push(`${JUU_KANA[juu]}${ONE_KANA[one]}`);
    romajiChunks.push(`${JUU_ROMAJI[juu]}${ONE_ROMAJI[one]}`);
  }

  const kanji = `${MAN_KANJI[man]}${SEN_KANJI[sen]}${HYAKU_KANJI[hyaku]}${JUU_KANJI[juu]}${ONE_KANJI[one]}`;

  return {
    value: safe,
    kana: chunks.join(' '),
    kanji,
    romaji: romajiChunks.join(' '),
    chunks,
    idDisplay: formatDotNumber(safe),
  };
}

export interface ConvertedYen {
  amount: number;
  kana: string;
  kanji: string;
  digitKanji: string;
  romaji: string;
  chunks: string[];
  idDisplay: string;
  hasFourYenRule: boolean;
}

export function yenToJapanese(amount: number): ConvertedYen {
  const safe = Math.max(1, Math.min(99999, Math.floor(amount)));
  const man = Math.floor(safe / 10000);
  const sen = Math.floor((safe % 10000) / 1000);
  const hyaku = Math.floor((safe % 1000) / 100);
  const juu = Math.floor((safe % 100) / 10);
  const one = safe % 10;

  const chunks: string[] = [];
  const romajiChunks: string[] = [];

  if (man > 0) {
    chunks.push(MAN_KANA[man]);
    romajiChunks.push(MAN_ROMAJI[man]);
  }
  if (sen > 0) {
    chunks.push(SEN_KANA[sen]);
    romajiChunks.push(SEN_ROMAJI[sen]);
  }
  if (hyaku > 0) {
    chunks.push(HYAKU_KANA[hyaku]);
    romajiChunks.push(HYAKU_ROMAJI[hyaku]);
  }

  const hasFourYenRule = one === 4;

  if (juu > 0 || one > 0) {
    const oneKana = one === 4 ? 'よ' : ONE_KANA[one];
    const oneRomaji = one === 4 ? 'yo' : ONE_ROMAJI[one];
    chunks.push(`${JUU_KANA[juu]}${oneKana}えん`);
    romajiChunks.push(`${JUU_ROMAJI[juu]}${oneRomaji}en`);
  } else if (chunks.length > 0) {
    const lastIdx = chunks.length - 1;
    chunks[lastIdx] = `${chunks[lastIdx]}えん`;
    romajiChunks[lastIdx] = `${romajiChunks[lastIdx]}en`;
  }

  const kanji = `${MAN_KANJI[man]}${SEN_KANJI[sen]}${HYAKU_KANJI[hyaku]}${JUU_KANJI[juu]}${ONE_KANJI[one]}円`;

  return {
    amount: safe,
    kana: chunks.join(' '),
    kanji,
    digitKanji: `${formatCommaNumber(safe)}円`,
    romaji: romajiChunks.join(' '),
    chunks,
    idDisplay: `${formatDotNumber(safe)} Yen`,
    hasFourYenRule,
  };
}

export interface ConvertedClockTime {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
  kana: string;
  kanji: string;
  digitKanji: string;
  romaji: string;
  chunks: string[];
  idDisplay: string;
}

export function clockTimeToJapanese(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM',
  useHanFor30 = true
): ConvertedClockTime {
  const safeHour = ((Math.floor(hour12) - 1 + 12) % 12) + 1;
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));

  const periodKana = period === 'AM' ? 'ごぜん' : 'ごご';
  const periodKanji = period === 'AM' ? '午前' : '午後';
  const periodRomaji = period === 'AM' ? 'gozen' : 'gogo';

  const hourKana = HOUR_KANA[safeHour];
  const hourKanji = HOUR_KANJI[safeHour];
  const hourRomaji = HOUR_ROMAJI[safeHour];

  let minKana = '';
  let minKanji = '';
  let minDigitKanji = '';
  let minRomaji = '';

  if (safeMin === 30 && useHanFor30) {
    minKana = 'はん';
    minKanji = '半';
    minDigitKanji = '半';
    minRomaji = 'han';
  } else if (safeMin > 0) {
    const tens = Math.floor(safeMin / 10);
    const ones = safeMin % 10;
    if (ones === 0) {
      minKana = MIN_EXACT_TENS_KANA[tens];
      minRomaji = MIN_EXACT_TENS_ROMAJI[tens];
    } else {
      minKana = `${MIN_TENS_KANA[tens]}${MIN_ONES_KANA[ones]}`;
      minRomaji = `${MIN_TENS_ROMAJI[tens]}${MIN_ONES_ROMAJI[ones]}`;
    }
    minKanji = `${JUU_KANJI[tens]}${ONE_KANJI[ones]}分`;
    minDigitKanji = `${safeMin}分`;
  }

  const chunks = [periodKana, hourKana];
  const romajiChunks = [periodRomaji, hourRomaji];
  if (minKana) {
    chunks.push(minKana);
    romajiChunks.push(minRomaji);
  }

  const hh = String(safeHour).padStart(2, '0');
  const mm = String(safeMin).padStart(2, '0');

  return {
    hour12: safeHour,
    minute: safeMin,
    period,
    kana: chunks.join(' '),
    kanji: `${periodKanji}${hourKanji}${minKanji}`,
    digitKanji: `${periodKanji}${safeHour}時${minDigitKanji}`,
    romaji: romajiChunks.join(' '),
    chunks,
    idDisplay: `jam ${hh}:${mm} ${period}`,
  };
}

// ==========================================
// SMART DISTRACTOR & CONTEXT BUILDERS
// ==========================================

function dedupeExcluding<T>(items: T[], exclude: T): T[] {
  const seen = new Set<T>([exclude]);
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function buildNumberItem(n: number, diff: Exclude<QuizDifficulty, 'mixed'>, idx: number): N5VocabItem {
  const conv = numberToJapanese(n);
  const man = Math.floor(n / 10000);
  const sen = Math.floor((n % 10000) / 1000);
  const hyaku = Math.floor((n % 1000) / 100);
  const juu = Math.floor((n % 100) / 10);
  const one = n % 10;

  // Generate phonetically tricky traps for hard/very_hard, and close digit variations
  const phoneticTrapKana: string[] = [];
  if (hyaku === 3) {
    phoneticTrapKana.push(conv.kana.replace('さんびゃく', 'さんひゃく'));
    phoneticTrapKana.push(conv.kana.replace('さんびゃく', 'さんぴゃく'));
  }
  if (hyaku === 6) {
    phoneticTrapKana.push(conv.kana.replace('ろっぴゃく', 'ろくひゃく'));
    phoneticTrapKana.push(conv.kana.replace('ろっぴゃく', 'ろくびゃく'));
  }
  if (hyaku === 8) {
    phoneticTrapKana.push(conv.kana.replace('はっぴゃく', 'はちひゃく'));
    phoneticTrapKana.push(conv.kana.replace('はっぴゃく', 'はちびゃく'));
  }
  if (sen === 3) {
    phoneticTrapKana.push(conv.kana.replace('さんぜん', 'さんせん'));
  }
  if (sen === 8) {
    phoneticTrapKana.push(conv.kana.replace('はっせん', 'はちせん'));
  }
  if (hyaku === 1) {
    phoneticTrapKana.push(conv.kana.replace('ひゃく', 'いちひゃく'));
  }
  if (sen === 1 && man === 0) {
    phoneticTrapKana.push(conv.kana.replace('せん', 'いちせん'));
  }

  // Generate genuinely different close numeric mutations
  const candidateNums = new Set<number>();
  const tryAdd = (v: number) => {
    if (v >= 1 && v <= 99999 && v !== n) candidateNums.add(v);
  };

  // Swap adjacent place values when distinct
  if (man > 0 && sen !== man) tryAdd(sen * 10000 + man * 1000 + (n % 1000));
  if (sen > 0 && hyaku !== sen) tryAdd(man * 10000 + hyaku * 1000 + sen * 100 + (n % 100));
  if (hyaku > 0 && juu !== hyaku) tryAdd(man * 10000 + sen * 1000 + juu * 100 + hyaku * 10 + one);
  if (juu > 0 && one !== juu) tryAdd(Math.floor(n / 100) * 100 + one * 10 + juu);

  // Small deltas matching magnitude
  if (n >= 10000) {
    tryAdd(n + 1000);
    tryAdd(n - 1000);
    tryAdd(n + 100);
    tryAdd(n + 10000);
    tryAdd(n - 10000);
    tryAdd(n + 2);
  } else if (n >= 1000) {
    tryAdd(n + 100);
    tryAdd(n - 100);
    tryAdd(n + 1000);
    tryAdd(n - 1000);
    tryAdd(n + 10);
  } else if (n >= 100) {
    tryAdd(n + 10);
    tryAdd(n - 10);
    tryAdd(n + 100);
    tryAdd(n - 100);
    tryAdd(n + 2);
  } else {
    tryAdd(n + 1);
    tryAdd(n - 1);
    tryAdd(n + 10);
    tryAdd(n + 2);
  }

  const nearbyConvs = shuffleArray(Array.from(candidateNums)).map((v) => numberToJapanese(v));
  const rawKanaDistractors =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(phoneticTrapKana), ...nearbyConvs.map((c) => c.kana)]
      : [...nearbyConvs.map((c) => c.kana), ...shuffleArray(phoneticTrapKana)];

  const confusableKana = dedupeExcluding(rawKanaDistractors, conv.kana).slice(0, 6);
  const confusableKanji = dedupeExcluding(
    nearbyConvs.map((c) => c.kanji),
    conv.kanji
  ).slice(0, 6);
  const confusableMeanings = dedupeExcluding(
    nearbyConvs.map((c) => c.idDisplay),
    conv.idDisplay
  ).slice(0, 6);

  // Contextual Japanese sentence
  const sentenceTemplates: Array<{ jp: string; romaji: string; id: string }> =
    n <= 100
      ? [
          {
            jp: `テスト の てんすう は ${conv.kana} です。`,
            romaji: `Tesuto no tensuu wa ${conv.romaji} desu.`,
            id: `Nilai ujiannya adalah ${conv.idDisplay}.`,
          },
          {
            jp: `ページ は ${conv.kana} です。`,
            romaji: `Peeji wa ${conv.romaji} desu.`,
            id: `Halamannya adalah ${conv.idDisplay}.`,
          },
        ]
      : [
          {
            jp: `すうじ は ${conv.kana} です。`,
            romaji: `Suuji wa ${conv.romaji} desu.`,
            id: `Angkanya adalah ${conv.idDisplay}.`,
          },
          {
            jp: `ぜんぶ で ${conv.kana} あります。`,
            romaji: `Zenbu de ${conv.romaji} arimasu.`,
            id: `Semuanya ada ${conv.idDisplay}.`,
          },
          {
            jp: `こたえ は ${conv.kana} です。`,
            romaji: `Kotae wa ${conv.romaji} desu.`,
            id: `Jawabannya adalah ${conv.idDisplay}.`,
          },
          {
            jp: `きっぷ の ばんごう は ${conv.kana} です。`,
            romaji: `Kippu no bangou wa ${conv.romaji} desu.`,
            id: `Nomor tiketnya adalah ${conv.idDisplay}.`,
          },
        ];

  const example = pickRandom(sentenceTemplates);

  // Build targeted internal phonetic blankChallenge when number has multi-chunks + special reading
  let blankChallenge: N5VocabQuizHints['blankChallenge'] = undefined;

  if (conv.chunks.length >= 2) {
    const specialIdx = conv.chunks.findIndex((c) =>
      /(びゃく|ぴゃく|ぜん|っせん)/.test(c)
    );
    const targetIdx = specialIdx !== -1 ? specialIdx : Math.floor(conv.chunks.length / 2);
    const targetChunk = conv.chunks[targetIdx];
    const before = conv.chunks.slice(0, targetIdx).join(' ');
    const after = conv.chunks.slice(targetIdx + 1).join(' ');

    const chunkTraps: string[] = [];
    if (hyaku === 3 && targetChunk === 'さんびゃく') {
      chunkTraps.push('さんひゃく', 'さんぴゃく', 'にひゃく');
    } else if (hyaku === 6 && targetChunk === 'ろっぴゃく') {
      chunkTraps.push('ろくひゃく', 'ろくびゃく', 'はっぴゃく');
    } else if (hyaku === 8 && targetChunk === 'はっぴゃく') {
      chunkTraps.push('はちひゃく', 'はちびゃく', 'ろっぴゃく');
    } else if (sen === 3 && targetChunk === 'さんぜん') {
      chunkTraps.push('さんせん', 'はっせん', 'よんせん');
    } else if (sen === 8 && targetChunk === 'はっせん') {
      chunkTraps.push('はちせん', 'さんぜん', 'ろくせん');
    } else {
      for (const c of nearbyConvs) {
        const alt = c.chunks[targetIdx];
        if (alt && alt !== targetChunk) chunkTraps.push(alt);
      }
    }

    const fallbackPool = ['ひゃく', 'さんびゃく', 'ろっぴゃく', 'はっぴゃく', 'さんぜん', 'はっせん', 'よんせん'];
    const distractors = dedupeExcluding([...chunkTraps, ...fallbackPool], targetChunk).slice(0, 3);

    if (distractors.length === 3) {
      const prompt = `${before ? `${before} ` : ''}(   )${after ? ` ${after}` : ''}`;
      blankChallenge = {
        prompt,
        before: before ? `${before} ` : '',
        after: after ? ` ${after}` : '',
        correct: targetChunk,
        distractors,
        sub: `Angka: ${conv.idDisplay}`,
      };
    }
  }

  const endingTail =
    conv.chunks.length >= 2
      ? `${conv.chunks.slice(-1)[0]} です`
      : `${conv.kana} です`;
  const confusableEndings = dedupeExcluding(
    nearbyConvs.map((c) =>
      c.chunks.length >= 2 ? `${c.chunks.slice(-1)[0]} です` : `${c.kana} です`
    ),
    endingTail
  ).slice(0, 4);

  return {
    id: `v-dyn-num-${n}-${idx}`,
    kana: conv.kana,
    kanji: conv.kanji,
    romaji: conv.romaji,
    meaning: conv.idDisplay,
    category: 'waktu_angka',
    pos: 'Angka',
    example,
    quizHints: {
      confusableKana,
      confusableKanji,
      confusableMeanings,
      confusableEndings,
      wordBankChunks: conv.chunks,
      blankChallenge,
    },
  };
}

function buildYenItem(amount: number, diff: Exclude<QuizDifficulty, 'mixed'>, idx: number): N5VocabItem {
  const conv = yenToJapanese(amount);
  const sen = Math.floor((amount % 10000) / 1000);
  const hyaku = Math.floor((amount % 1000) / 100);
  const juu = Math.floor((amount % 100) / 10);
  const one = amount % 10;

  const phoneticTrapKana: string[] = [];
  if (hyaku === 3) {
    phoneticTrapKana.push(conv.kana.replace('さんびゃく', 'さんひゃく'));
    phoneticTrapKana.push(conv.kana.replace('さんびゃく', 'さんぴゃく'));
  }
  if (hyaku === 6) {
    phoneticTrapKana.push(conv.kana.replace('ろっぴゃく', 'ろくひゃく'));
  }
  if (hyaku === 8) {
    phoneticTrapKana.push(conv.kana.replace('はっぴゃく', 'はちひゃく'));
  }
  if (sen === 3) {
    phoneticTrapKana.push(conv.kana.replace('さんぜん', 'さんせん'));
  }
  if (sen === 8) {
    phoneticTrapKana.push(conv.kana.replace('はっせん', 'はちせん'));
  }
  if (sen === 1 && amount < 10000) {
    phoneticTrapKana.push(conv.kana.replace('せん', 'いちせん'));
  }

  const candidateAmounts = new Set<number>();
  const tryAdd = (v: number) => {
    if (v >= 50 && v <= 99999 && v !== amount) candidateAmounts.add(v);
  };

  if (sen > 0 && hyaku !== sen) {
    tryAdd(Math.floor(amount / 10000) * 10000 + hyaku * 1000 + sen * 100 + (amount % 100));
  }
  if (hyaku > 0 && juu !== hyaku) {
    tryAdd(Math.floor(amount / 1000) * 1000 + juu * 100 + hyaku * 10 + one);
  }
  if (juu > 0 && one !== juu && one !== 0) {
    tryAdd(Math.floor(amount / 100) * 100 + one * 10 + juu);
  }

  if (amount >= 10000) {
    tryAdd(amount + 1000);
    tryAdd(amount - 1000);
    tryAdd(amount + 500);
    tryAdd(amount + 2000);
  } else if (amount >= 1000) {
    tryAdd(amount + 100);
    tryAdd(amount - 100);
    tryAdd(amount + 1000);
    tryAdd(amount - 500);
    tryAdd(amount + 10);
  } else {
    tryAdd(amount + 50);
    tryAdd(amount - 50);
    tryAdd(amount + 100);
    tryAdd(amount + 20);
  }

  const nearbyConvs = shuffleArray(Array.from(candidateAmounts)).map((v) => yenToJapanese(v));
  const rawKanaDistractors =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(phoneticTrapKana), ...nearbyConvs.map((c) => c.kana)]
      : [...nearbyConvs.map((c) => c.kana), ...shuffleArray(phoneticTrapKana)];

  const confusableKana = dedupeExcluding(rawKanaDistractors, conv.kana).slice(0, 6);
  const confusableKanji = dedupeExcluding(
    nearbyConvs.map((c) => c.kanji),
    conv.kanji
  ).slice(0, 6);
  const confusableMeanings = dedupeExcluding(
    nearbyConvs.map((c) => c.idDisplay),
    conv.idDisplay
  ).slice(0, 6);

  const itemNoun =
    amount < 500
      ? pickRandom([
          { jp: 'りんご', romaji: 'ringo', id: 'Apel' },
          { jp: 'ノート', romaji: 'nooto', id: 'Buku catatan' },
          { jp: 'ペン', romaji: 'pen', id: 'Pulpen' },
        ])
      : amount < 3000
        ? pickRandom([
            { jp: 'ほん', romaji: 'hon', id: 'Buku' },
            { jp: 'シャツ', romaji: 'shatsu', id: 'Kemeja' },
            { jp: 'おべんとう', romaji: 'obentou', id: 'Bekal' },
          ])
        : amount < 10000
          ? pickRandom([
              { jp: 'くつ', romaji: 'kutsu', id: 'Sepatu' },
              { jp: 'かばん', romaji: 'kaban', id: 'Tas' },
              { jp: 'かさ', romaji: 'kasa', id: 'Payung' },
            ])
          : pickRandom([
              { jp: 'とけい', romaji: 'tokei', id: 'Jam tangan' },
              { jp: 'カメラ', romaji: 'kamera', id: 'Kamera' },
              { jp: 'じてんしゃ', romaji: 'jitensha', id: 'Sepeda' },
            ]);

  const example = {
    jp: `この ${itemNoun.jp} は ${conv.kana} です。`,
    romaji: `Kono ${itemNoun.romaji} wa ${conv.romaji} desu.`,
    id: `${itemNoun.id} ini harganya ${conv.idDisplay}.`,
  };

  let blankChallenge: NonNullable<N5VocabItem['quizHints']>['blankChallenge'] = undefined;
  if (conv.chunks.length >= 2) {
    const specialIdx = conv.chunks.findIndex((c) =>
      /(びゃく|ぴゃく|ぜん|っせん|よえん)/.test(c)
    );
    const targetIdx = specialIdx !== -1 ? specialIdx : conv.chunks.length - 1;
    const targetChunk = conv.chunks[targetIdx];
    const before = conv.chunks.slice(0, targetIdx).join(' ');
    const after = conv.chunks.slice(targetIdx + 1).join(' ');

    const chunkTraps: string[] = [];
    if (hyaku === 3 && targetChunk === 'さんびゃく') chunkTraps.push('さんひゃく', 'さんぴゃく', 'にひゃく');
    if (hyaku === 6 && targetChunk === 'ろっぴゃく') chunkTraps.push('ろくひゃく', 'ろくびゃく', 'はっぴゃく');
    if (hyaku === 8 && targetChunk === 'はっぴゃく') chunkTraps.push('はちひゃく', 'はちびゃく', 'ろっぴゃく');
    if (sen === 3 && targetChunk === 'さんぜん') chunkTraps.push('さんせん', 'はっせん', 'よんせん');
    if (sen === 8 && targetChunk === 'はっせん') chunkTraps.push('はちせん', 'さんぜん', 'ろくせん');
    for (const c of nearbyConvs) {
      const alt = c.chunks[targetIdx];
      if (alt && alt !== targetChunk) chunkTraps.push(alt);
    }

    const fallbackPool = ['ひゃく', 'さんびゃく', 'ろっぴゃく', 'はっぴゃく', 'さんぜん', 'ごひゃくえん', 'さんじゅうごえん'];
    const distractors = dedupeExcluding([...chunkTraps, ...fallbackPool], targetChunk).slice(0, 3);
    if (distractors.length === 3) {
      blankChallenge = {
        prompt: `${before ? `${before} ` : ''}(   )${after ? ` ${after}` : ''}`,
        before: before ? `${before} ` : '',
        after: after ? ` ${after}` : '',
        correct: targetChunk,
        distractors,
        sub: `Harga: ${conv.idDisplay} (${conv.digitKanji})`,
      };
    }
  }

  return {
    id: `v-dyn-yen-${amount}-${idx}`,
    kana: conv.kana,
    kanji: conv.kanji,
    romaji: conv.romaji,
    meaning: conv.idDisplay,
    category: 'waktu_angka',
    pos: 'Harga / Mata Uang',
    example,
    quizHints: {
      altDisplayForReading: conv.digitKanji,
      confusableKana,
      confusableKanji,
      confusableMeanings,
      confusableEndings: dedupeExcluding(
        nearbyConvs.map((c) => `${c.chunks.slice(-1)[0]} です`),
        `${conv.chunks.slice(-1)[0]} です`
      ).slice(0, 4),
      wordBankChunks: conv.chunks,
      blankChallenge,
    },
  };
}

function buildClockTimeItem(
  hour12: number,
  minute: number,
  period: 'AM' | 'PM',
  useHanFor30: boolean,
  diff: Exclude<QuizDifficulty, 'mixed'>,
  idx: number
): N5VocabItem {
  const conv = clockTimeToJapanese(hour12, minute, period, useHanFor30);
  const oppositePeriod: 'AM' | 'PM' = period === 'AM' ? 'PM' : 'AM';
  const flippedPeriod = clockTimeToJapanese(hour12, minute, oppositePeriod, useHanFor30);

  const phoneticTraps: string[] = [];
  // Irregular hour reading traps (note: avoid ななじ as distractor for しちじ since ななじ is colloquially valid)
  if (conv.hour12 === 4) {
    phoneticTraps.push(conv.kana.replace('よじ', 'よんじ'));
    phoneticTraps.push(conv.kana.replace('よじ', 'しじ'));
  }
  if (conv.hour12 === 9) {
    phoneticTraps.push(conv.kana.replace('くじ', 'きゅうじ'));
  }

  // Irregular minute rendaku traps
  if (conv.minute > 0 && !(conv.minute === 30 && useHanFor30)) {
    const ones = conv.minute % 10;
    if (ones === 1) phoneticTraps.push(conv.kana.replace('いっぷん', 'いちふん'));
    if (ones === 3) phoneticTraps.push(conv.kana.replace('さんぷん', 'さんふん'));
    if (ones === 4) phoneticTraps.push(conv.kana.replace('よんぷん', 'よんふん'));
    if (ones === 6) phoneticTraps.push(conv.kana.replace('ろっぷん', 'ろくふん'));
    if (ones === 8) phoneticTraps.push(conv.kana.replace('はっぷん', 'はちふん'));
    if (ones === 0) phoneticTraps.push(conv.kana.replace('じゅっぷん', 'じゅうふん'));
  }

  // Nearby valid clock times
  const candidateTimes: ConvertedClockTime[] = [flippedPeriod];
  const prevHour = ((conv.hour12 + 10) % 12) + 1;
  const nextHour = (conv.hour12 % 12) + 1;
  candidateTimes.push(clockTimeToJapanese(prevHour, conv.minute, period, useHanFor30));
  candidateTimes.push(clockTimeToJapanese(nextHour, conv.minute, period, useHanFor30));

  if (conv.minute >= 12) {
    const tens = Math.floor(conv.minute / 10);
    const ones = conv.minute % 10;
    if (ones !== 0 && ones !== tens) {
      candidateTimes.push(
        clockTimeToJapanese(conv.hour12, ones * 10 + tens, period, useHanFor30)
      );
    }
  }
  if (conv.minute === 0) {
    candidateTimes.push(clockTimeToJapanese(conv.hour12, 30, period, true));
    candidateTimes.push(clockTimeToJapanese(nextHour, 0, oppositePeriod, true));
  } else {
    const altMin1 = ((conv.minute + 5) % 55) + 1;
    const altMin2 = ((conv.minute + 11) % 55) + 1;
    if (altMin1 !== 30) {
      candidateTimes.push(clockTimeToJapanese(conv.hour12, altMin1, period, useHanFor30));
    }
    if (altMin2 !== 30) {
      candidateTimes.push(clockTimeToJapanese(conv.hour12, altMin2, period, useHanFor30));
    }
  }

  const shuffledNearby = shuffleArray(candidateTimes);
  const rawKanaDistractors =
    diff === 'hard' || diff === 'very_hard'
      ? [...shuffleArray(phoneticTraps), ...shuffledNearby.map((c) => c.kana)]
      : [...shuffledNearby.map((c) => c.kana), ...shuffleArray(phoneticTraps)];

  const confusableKana = dedupeExcluding(rawKanaDistractors, conv.kana).slice(0, 6);
  const confusableKanji = dedupeExcluding(
    shuffledNearby.map((c) => c.kanji),
    conv.kanji
  ).slice(0, 6);
  const confusableMeanings = dedupeExcluding(
    shuffledNearby.map((c) => c.idDisplay),
    conv.idDisplay
  ).slice(0, 6);

  // Semantically realistic contextual sentence based on AM/PM and hour
  const sentences: Array<{ jp: string; romaji: string; id: string }> = [
    {
      jp: `いま ${conv.kana} です。`,
      romaji: `Ima ${conv.romaji} desu.`,
      id: `Sekarang ${conv.idDisplay}.`,
    },
    {
      jp: `でんしゃ は ${conv.kana} に でます。`,
      romaji: `Densha wa ${conv.romaji} ni demasu.`,
      id: `Kereta berangkat pada ${conv.idDisplay}.`,
    },
  ];

  if (period === 'AM' && conv.hour12 >= 4 && conv.hour12 <= 8) {
    sentences.push({
      jp: `わたし は ${conv.kana} に おきます。`,
      romaji: `Watashi wa ${conv.romaji} ni okimasu.`,
      id: `Saya bangun tidur pada ${conv.idDisplay}.`,
    });
  } else if (period === 'AM' && conv.hour12 >= 8 && conv.hour12 <= 11) {
    sentences.push({
      jp: `じゅぎょう は ${conv.kana} から です。`,
      romaji: `Jugyou wa ${conv.romaji} kara desu.`,
      id: `Pelajaran dimulai dari ${conv.idDisplay}.`,
    });
  } else if (period === 'PM' && conv.hour12 >= 1 && conv.hour12 <= 6) {
    sentences.push({
      jp: `ともだち と ${conv.kana} に あいます。`,
      romaji: `Tomodachi to ${conv.romaji} ni aimasu.`,
      id: `Saya bertemu teman pada ${conv.idDisplay}.`,
    });
  } else if (period === 'PM' && conv.hour12 >= 8 && conv.hour12 <= 11) {
    sentences.push({
      jp: `まいばん ${conv.kana} に ねます。`,
      romaji: `Maiban ${conv.romaji} ni nemasu.`,
      id: `Setiap malam saya tidur pada ${conv.idDisplay}.`,
    });
  }

  const example = pickRandom(sentences);

  // Targeted phonetic blankChallenge on hour or minute chunk
  let blankChallenge: NonNullable<N5VocabItem['quizHints']>['blankChallenge'] = undefined;
  const targetIdx = conv.chunks.length >= 3 ? 2 : 1;
  const targetChunk = conv.chunks[targetIdx];
  const before = conv.chunks.slice(0, targetIdx).join(' ');
  const after = conv.chunks.slice(targetIdx + 1).join(' ');

  const chunkTraps: string[] = [];
  if (targetIdx === 1) {
    if (conv.hour12 === 4) chunkTraps.push('よんじ', 'しじ');
    if (conv.hour12 === 9) chunkTraps.push('きゅうじ');
    for (const c of shuffledNearby) {
      if (c.chunks[1] && c.chunks[1] !== targetChunk) chunkTraps.push(c.chunks[1]);
    }
  } else {
    const ones = conv.minute % 10;
    if (ones === 1) chunkTraps.push(targetChunk.replace('いっぷん', 'いちふん'));
    if (ones === 3) chunkTraps.push(targetChunk.replace('さんぷん', 'さんふん'));
    if (ones === 4) chunkTraps.push(targetChunk.replace('よんぷん', 'よんふん'));
    if (ones === 6) chunkTraps.push(targetChunk.replace('ろっぷん', 'ろくふん'));
    if (ones === 8) chunkTraps.push(targetChunk.replace('はっぷん', 'はちふん'));
    if (ones === 0) chunkTraps.push(targetChunk.replace('じゅっぷん', 'じゅうふん'));
    for (const c of shuffledNearby) {
      if (c.chunks[2] && c.chunks[2] !== targetChunk) chunkTraps.push(c.chunks[2]);
    }
  }
  const distractors = dedupeExcluding(
    [...chunkTraps, 'よじ', 'しちじ', 'くじ', 'じゅっぷん', 'はん'],
    targetChunk
  ).slice(0, 3);

  if (distractors.length === 3) {
    blankChallenge = {
      prompt: `${before ? `${before} ` : ''}(   )${after ? ` ${after}` : ''}`,
      before: before ? `${before} ` : '',
      after: after ? ` ${after}` : '',
      correct: targetChunk,
      distractors,
      sub: `Waktu: ${conv.idDisplay} (${conv.digitKanji})`,
    };
  }

  return {
    id: `v-dyn-time-${hour12}-${minute}-${period}-${idx}`,
    kana: conv.kana,
    kanji: conv.kanji,
    romaji: conv.romaji,
    meaning: conv.idDisplay,
    category: 'waktu_angka',
    pos: 'Waktu / Jam',
    example,
    quizHints: {
      altDisplayForReading: conv.digitKanji,
      confusableKana,
      confusableKanji,
      confusableMeanings,
      confusableEndings: dedupeExcluding(
        shuffledNearby.map((c) => `${c.chunks.slice(-1)[0]} です`),
        `${conv.chunks.slice(-1)[0]} です`
      ).slice(0, 4),
      wordBankChunks: conv.chunks,
      blankChallenge,
    },
  };
}

// ==========================================
// PROCEDURAL POOL GENERATOR BY DIFFICULTY
// ==========================================

function sampleClockSpec(tier: Exclude<QuizDifficulty, 'mixed'>): {
  hour12: number;
  minute: number;
  period: 'AM' | 'PM';
  useHanFor30: boolean;
} {
  const period: 'AM' | 'PM' = Math.random() < 0.5 ? 'AM' : 'PM';
  if (tier === 'easy') {
    const hour12 = randInt(1, 12);
    const minute = Math.random() < 0.7 ? 0 : 30;
    return { hour12, minute, period, useHanFor30: true };
  }
  if (tier === 'medium') {
    const hour12 = randInt(1, 12);
    const minute = pickRandom([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    return { hour12, minute, period, useHanFor30: true };
  }
  if (tier === 'hard') {
    const hour12 = randInt(1, 12);
    let minute = randInt(1, 59);
    if (minute === 30) minute = 41;
    return { hour12, minute, period, useHanFor30: true };
  }
  // very_hard: emphasize irregular hours & tricky minute endings (1, 3, 4, 6, 8, 10)
  const hour12 = Math.random() < 0.6 ? pickRandom([4, 7, 9, 10, 11, 12]) : randInt(1, 12);
  const tens = pickRandom([0, 1, 2, 3, 4, 5]);
  const ones = pickRandom([1, 3, 4, 6, 8, 9, 0]);
  let minute = tens * 10 + ones;
  if (minute === 0) minute = 41;
  if (minute === 30) minute = 31;
  return { hour12, minute, period, useHanFor30: true };
}

function sampleNumberValue(tier: Exclude<QuizDifficulty, 'mixed'>): number {
  if (tier === 'easy') {
    const mode = Math.random();
    if (mode < 0.35) return randInt(11, 99);
    if (mode < 0.65) return pickRandom([100, 200, 300, 400, 500, 600, 700, 800, 900]);
    if (mode < 0.85) return randInt(1, 9) * 1000;
    return randInt(1, 9) * 100 + randInt(1, 9) * 10;
  }
  if (tier === 'medium') {
    const mode = Math.random();
    if (mode < 0.45) return randInt(101, 999);
    if (mode < 0.85) return randInt(1, 9) * 1000 + randInt(1, 9) * 100 + randInt(0, 9) * 10;
    return randInt(1, 9) * 10000 + randInt(1, 9) * 1000;
  }
  if (tier === 'hard') {
    const mode = Math.random();
    if (mode < 0.6) return randInt(1001, 9999);
    return randInt(10, 49) * 1000 + randInt(1, 9) * 100 + randInt(1, 99);
  }
  // very_hard: rich 5-digit numbers packed with phonetic shifts (300/600/800/3000/8000)
  const man = randInt(1, 9);
  const sen = Math.random() < 0.6 ? pickRandom([3, 6, 8, 4, 7]) : randInt(1, 9);
  const hyaku = Math.random() < 0.65 ? pickRandom([3, 6, 8, 4, 9]) : randInt(1, 9);
  const tail = randInt(11, 99);
  return man * 10000 + sen * 1000 + hyaku * 100 + tail;
}

function sampleYenValue(tier: Exclude<QuizDifficulty, 'mixed'>): number {
  if (tier === 'easy') {
    const mode = Math.random();
    if (mode < 0.45) return randInt(1, 9) * 100;
    if (mode < 0.75) return randInt(1, 9) * 1000;
    return randInt(10, 95) * 10;
  }
  if (tier === 'medium') {
    const mode = Math.random();
    if (mode < 0.45) return randInt(11, 99) * 10 + pickRandom([0, 5]);
    return randInt(1, 9) * 1000 + randInt(1, 9) * 100 + pickRandom([0, 50, 80]);
  }
  if (tier === 'hard') {
    return randInt(1001, 9999);
  }
  // very_hard: 4-5 digit prices including tricky 300/600/800/3000/8000 & 4円
  const man = Math.random() < 0.6 ? randInt(1, 8) : 0;
  const sen = pickRandom([1, 2, 3, 4, 6, 8, 9]);
  const hyaku = pickRandom([2, 3, 6, 7, 8]);
  const juu = randInt(1, 9);
  const one = Math.random() < 0.35 ? 4 : randInt(1, 9);
  return man * 10000 + sen * 1000 + hyaku * 100 + juu * 10 + one;
}

export function generateDynamicWaktuAngkaPool(
  configuredDifficulty?: QuizDifficulty,
  targetCount = 135,
  excludedPrompts: Set<string> = new Set()
): N5VocabItem[] {
  const diff = normalizeDifficulty(configuredDifficulty);
  const items: N5VocabItem[] = [];
  const seenMeanings = new Set<string>();
  const seenKana = new Set<string>();

  const tryPush = (item: N5VocabItem) => {
    const normMeaning = item.meaning.toLowerCase();
    const normKana = item.kana.toLowerCase();
    if (seenMeanings.has(normMeaning) || seenKana.has(normKana)) return false;
    if (excludedPrompts.has(normMeaning) || excludedPrompts.has(normKana)) return false;
    seenMeanings.add(normMeaning);
    seenKana.add(normKana);
    items.push(item);
    return true;
  };

  const resolveTier = (slot: number): Exclude<QuizDifficulty, 'mixed'> => {
    if (diff !== 'mixed') return diff;
    const mod = slot % 4;
    return mod === 0 ? 'easy' : mod === 1 ? 'medium' : mod === 2 ? 'hard' : 'very_hard';
  };

  // Seed a small random subset of canonical N5 benchmark archetypes (optional 20% chance each)
  // so they appear organically without causing predictable repeats across sessions.
  const canonicalSeeds: Array<() => N5VocabItem> = [
    () => buildClockTimeItem(5, 0, 'AM', true, 'easy', 0),
    () => buildClockTimeItem(10, 41, 'PM', true, 'hard', 1),
    () => buildYenItem(1234, 'hard', 2),
    () => buildNumberItem(14211, 'very_hard', 3),
    () => buildNumberItem(16879, 'very_hard', 4),
  ];
  for (const makeSeed of canonicalSeeds) {
    if (Math.random() < 0.45) {
      const candidate = makeSeed();
      if (diff === 'mixed' || Math.random() < 0.5) {
        tryPush(candidate);
      }
    }
  }

  let attempts = 0;
  let idx = 10;
  while (items.length < targetCount && attempts < targetCount * 6) {
    attempts += 1;
    idx += 1;
    const tier = resolveTier(attempts);
    const kind = attempts % 3;

    if (kind === 0) {
      const spec = sampleClockSpec(tier);
      tryPush(buildClockTimeItem(spec.hour12, spec.minute, spec.period, spec.useHanFor30, tier, idx));
    } else if (kind === 1) {
      const amount = sampleYenValue(tier);
      tryPush(buildYenItem(amount, tier, idx));
    } else {
      const num = sampleNumberValue(tier);
      tryPush(buildNumberItem(num, tier, idx));
    }
  }

  return shuffleArray(items);
}
