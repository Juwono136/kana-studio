import { KanaScript } from './kana-data';

// SVG stroke paths defined in a 100x100 viewBox following standard Japanese stroke order.
// Each path string is one continuous stroke from start to end in writing direction.
type StrokeList = string[];

const HIRAGANA_STROKES: Record<string, StrokeList> = {
  // Vowels
  'あ': [
    'M 22 30 Q 48 26 74 26',
    'M 46 14 Q 42 46 46 82',
    'M 64 42 Q 56 76 30 82 Q 16 82 22 64 Q 32 46 60 48 Q 82 52 78 72 Q 74 86 58 88',
  ],
  'い': [
    'M 26 24 Q 24 56 32 76 Q 35 80 42 68',
    'M 66 30 Q 76 48 76 72',
  ],
  'う': [
    'M 40 16 Q 50 20 58 26',
    'M 26 42 Q 54 30 68 42 Q 76 56 60 76 Q 48 86 36 88',
  ],
  'え': [
    'M 38 16 Q 50 20 60 26',
    'M 24 40 L 64 34 L 24 80 Q 44 62 56 68 Q 62 78 78 78',
  ],
  'お': [
    'M 22 32 Q 44 30 62 28',
    'M 42 15 L 42 78 Q 42 86 30 82 Q 18 76 26 62 Q 40 48 66 52 Q 82 56 78 74 Q 74 86 58 86',
    'M 68 22 Q 76 28 82 36',
  ],

  // KA row
  'か': [
    'M 18 38 Q 46 32 54 44 Q 58 64 48 82 Q 42 86 34 76',
    'M 42 18 Q 36 52 20 82',
    'M 68 30 Q 78 44 82 60',
  ],
  'き': [
    'M 24 30 Q 48 28 72 24',
    'M 22 48 Q 48 45 74 40',
    'M 44 15 Q 50 38 58 60 Q 52 64 42 62',
    'M 30 66 Q 28 84 62 84',
  ],
  'く': [
    'M 62 16 Q 42 36 28 50 Q 44 66 66 86',
  ],
  'け': [
    'M 26 20 Q 20 52 26 80 Q 28 82 34 70',
    'M 46 36 Q 64 34 78 32',
    'M 64 16 Q 66 56 48 84',
  ],
  'こ': [
    'M 28 28 Q 52 24 72 30 Q 66 35 60 38',
    'M 26 64 Q 32 80 74 76',
  ],

  // SA row
  'さ': [
    'M 22 34 Q 48 32 76 26',
    'M 44 16 Q 52 38 62 56 Q 46 60 34 56',
    'M 28 66 Q 32 84 66 84',
  ],
  'し': [
    'M 34 18 L 32 66 Q 32 84 56 82 Q 72 80 78 64',
  ],
  'す': [
    'M 20 32 Q 52 28 80 28',
    'M 54 14 L 54 56 Q 54 66 42 66 Q 34 62 38 50 Q 46 42 54 50 Q 60 66 44 88',
  ],
  'せ': [
    'M 18 44 Q 50 40 82 36',
    'M 64 18 Q 66 42 62 56 Q 58 60 52 54',
    'M 36 22 L 36 72 Q 36 84 72 82',
  ],
  'そ': [
    'M 30 22 L 66 20 L 24 52 L 76 46 Q 48 56 44 72 Q 46 86 68 84',
  ],

  // TA row
  'た': [
    'M 20 32 Q 38 30 52 28',
    'M 38 16 Q 32 52 22 84',
    'M 52 48 Q 66 44 76 48',
    'M 50 70 Q 58 82 78 80',
  ],
  'ち': [
    'M 22 32 Q 48 30 74 26',
    'M 44 16 Q 40 38 34 56 Q 56 46 72 56 Q 78 72 60 82 Q 46 86 34 84',
  ],
  'つ': [
    'M 18 42 Q 54 24 76 42 Q 84 60 64 76 Q 50 82 38 82',
  ],
  'て': [
    'M 20 28 Q 52 22 76 24 Q 44 40 42 64 Q 44 82 68 82',
  ],
  'と': [
    'M 38 18 L 46 48',
    'M 72 34 Q 40 50 32 68 Q 34 84 74 80',
  ],

  // NA row
  'な': [
    'M 18 32 Q 36 30 50 28',
    'M 36 16 Q 30 46 20 72',
    'M 64 26 Q 74 32 80 38',
    'M 58 44 L 58 76 Q 56 86 42 84 Q 32 80 38 70 Q 52 64 76 76',
  ],
  'に': [
    'M 26 20 Q 22 52 26 82 Q 28 84 34 72',
    'M 48 34 Q 62 32 76 34',
    'M 46 68 Q 56 80 80 76',
  ],
  'ぬ': [
    'M 28 24 Q 32 56 46 78',
    'M 60 20 Q 52 62 30 76 Q 16 78 20 62 Q 30 42 62 42 Q 82 44 80 66 Q 78 82 66 82 Q 56 80 60 70 Q 68 64 84 78',
  ],
  'ね': [
    'M 32 16 L 32 86',
    'M 18 36 L 42 32 L 18 68 Q 48 36 68 38 Q 80 42 78 68 Q 76 82 64 82 Q 54 80 58 70 Q 66 64 84 78',
  ],
  'の': [
    'M 54 26 Q 48 64 28 74 Q 16 74 20 56 Q 28 30 58 28 Q 82 30 80 58 Q 78 78 56 84',
  ],

  // HA row
  'は': [
    'M 26 20 Q 20 52 26 82 Q 28 84 34 72',
    'M 44 36 Q 62 34 76 32',
    'M 64 16 L 64 76 Q 62 86 48 84 Q 38 80 44 70 Q 56 64 80 76',
  ],
  'ひ': [
    'M 20 32 L 36 28 Q 28 56 32 74 Q 40 84 56 80 Q 70 72 68 42 Q 74 58 84 68',
  ],
  'ふ': [
    'M 44 16 Q 52 22 58 26',
    'M 46 38 Q 58 50 56 68 Q 52 80 40 74',
    'M 22 54 Q 18 68 16 76',
    'M 72 48 Q 80 58 84 72',
  ],
  'へ': [
    'M 14 58 Q 32 34 40 36 Q 56 50 86 70',
  ],
  'ほ': [
    'M 26 20 Q 20 52 26 82 Q 28 84 34 72',
    'M 46 28 Q 62 26 76 26',
    'M 46 46 Q 62 44 76 44',
    'M 64 26 L 64 76 Q 62 86 48 84 Q 38 80 44 70 Q 56 64 80 76',
  ],

  // MA row
  'ま': [
    'M 24 30 Q 48 28 74 26',
    'M 26 48 Q 48 46 72 44',
    'M 52 16 L 52 76 Q 50 86 34 84 Q 24 80 30 70 Q 44 64 76 76',
  ],
  'み': [
    'M 26 26 L 52 24 Q 44 58 34 74 Q 24 80 22 70 Q 24 58 46 58 Q 70 60 82 72',
    'M 72 42 Q 68 68 54 84',
  ],
  'む': [
    'M 22 32 Q 44 30 62 28',
    'M 40 16 L 40 58 Q 38 68 28 66 Q 22 60 28 50 Q 36 44 40 52 L 40 76 Q 42 86 68 84 Q 80 82 78 66',
    'M 68 26 Q 76 32 82 40',
  ],
  'め': [
    'M 28 26 Q 34 56 48 76',
    'M 60 20 Q 52 62 30 76 Q 16 78 20 62 Q 30 42 62 42 Q 82 44 80 66 Q 76 80 58 84',
  ],
  'も': [
    'M 46 16 L 40 66 Q 40 84 62 84 Q 76 82 78 66',
    'M 24 34 Q 46 34 66 32',
    'M 24 54 Q 46 54 66 52',
  ],

  // YA row
  'や': [
    'M 18 48 Q 52 30 74 40 Q 82 50 72 62 Q 64 66 56 60',
    'M 54 18 Q 62 24 68 32',
    'M 34 22 L 50 84',
  ],
  'ゆ': [
    'M 24 26 Q 20 56 26 78 Q 36 40 64 36 Q 82 38 80 60 Q 76 78 52 78',
    'M 54 18 Q 58 56 44 86',
  ],
  'よ': [
    'M 52 32 Q 66 30 76 30',
    'M 50 16 L 50 76 Q 48 86 34 84 Q 24 80 30 70 Q 44 64 76 76',
  ],

  // RA row
  'ら': [
    'M 38 16 Q 50 20 60 26',
    'M 32 34 L 28 60 Q 52 46 68 56 Q 76 70 58 82 Q 44 86 34 86',
  ],
  'り': [
    'M 30 22 Q 26 48 32 64 Q 36 66 42 54',
    'M 66 20 Q 72 54 52 84',
  ],
  'る': [
    'M 30 22 L 64 20 L 24 62 Q 52 44 72 52 Q 82 64 72 78 Q 60 86 44 84 Q 34 80 40 70 Q 50 66 58 78',
  ],
  'れ': [
    'M 32 16 L 32 86',
    'M 18 36 L 42 32 L 18 68 Q 48 36 66 38 Q 72 46 68 72 Q 68 84 82 78',
  ],
  'ろ': [
    'M 30 22 L 66 20 L 24 62 Q 54 44 74 56 Q 82 74 58 84 Q 44 86 36 84',
  ],

  // WA row & N
  'わ': [
    'M 32 16 L 32 86',
    'M 18 36 L 42 32 L 18 68 Q 48 36 72 40 Q 84 48 80 68 Q 74 82 54 84',
  ],
  'を': [
    'M 22 30 Q 46 28 70 24',
    'M 44 16 Q 38 36 28 48 Q 48 42 56 54 L 56 70',
    'M 74 44 Q 38 56 32 72 Q 36 86 76 82',
  ],
  'ん': [
    'M 48 16 Q 34 52 20 82 Q 36 56 52 54 Q 58 58 58 76 Q 60 86 72 82 Q 80 76 84 62',
  ],
};

const KATAKANA_STROKES: Record<string, StrokeList> = {
  // Vowels
  'ア': [
    'M 20 26 L 78 24 L 54 48',
    'M 48 38 Q 48 64 28 84',
  ],
  'イ': [
    'M 68 18 Q 46 42 20 60',
    'M 52 40 L 52 86',
  ],
  'ウ': [
    'M 50 14 L 50 28',
    'M 24 30 L 24 50',
    'M 24 30 L 76 28 Q 72 64 38 86',
  ],
  'エ': [
    'M 26 28 L 74 28',
    'M 50 28 L 50 74',
    'M 18 74 L 82 74',
  ],
  'オ': [
    'M 20 34 L 80 34',
    'M 56 16 L 56 82 Q 56 86 42 80',
    'M 54 36 Q 38 58 18 74',
  ],

  // KA row
  'カ': [
    'M 22 34 L 74 32 Q 72 68 62 82 Q 56 86 48 76',
    'M 48 16 Q 44 54 22 82',
  ],
  'キ': [
    'M 24 34 L 74 28',
    'M 18 56 L 82 48',
    'M 44 16 L 58 86',
  ],
  'ク': [
    'M 46 16 Q 36 36 22 50',
    'M 40 28 L 74 26 Q 66 64 30 86',
  ],
  'ケ': [
    'M 42 18 Q 34 40 20 56',
    'M 34 36 L 80 34',
    'M 60 36 Q 56 64 34 86',
  ],
  'コ': [
    'M 24 28 L 74 28 L 72 74',
    'M 22 74 L 74 74',
  ],

  // SA row
  'サ': [
    'M 18 40 L 82 38',
    'M 36 20 L 36 56',
    'M 64 16 L 64 52 Q 62 74 36 86',
  ],
  'シ': [
    'M 26 24 Q 36 30 42 36',
    'M 20 44 Q 30 50 36 56',
    'M 26 82 Q 58 68 82 36',
  ],
  'ス': [
    'M 24 26 L 72 26 Q 56 58 20 82',
    'M 52 54 Q 68 66 82 82',
  ],
  'セ': [
    'M 18 44 L 80 34 Q 72 48 60 58',
    'M 38 18 L 38 72 Q 38 82 76 80',
  ],
  'ソ': [
    'M 26 24 Q 34 36 38 48',
    'M 76 22 Q 64 60 28 84',
  ],

  // TA row
  'タ': [
    'M 44 16 Q 34 36 20 50',
    'M 38 28 L 72 26 Q 64 64 26 86',
    'M 38 44 Q 48 50 56 58',
  ],
  'チ': [
    'M 68 18 Q 48 26 26 28',
    'M 18 48 L 82 48',
    'M 52 26 L 52 54 Q 50 74 30 86',
  ],
  'ツ': [
    'M 22 24 Q 28 36 32 48',
    'M 46 20 Q 50 32 54 44',
    'M 78 24 Q 68 62 32 84',
  ],
  'テ': [
    'M 26 24 L 74 24',
    'M 18 44 L 82 44',
    'M 54 44 Q 52 68 34 86',
  ],
  'ト': [
    'M 38 16 L 38 86',
    'M 38 44 Q 58 52 74 62',
  ],

  // NA row
  'ナ': [
    'M 18 40 L 82 38',
    'M 52 16 Q 50 60 28 84',
  ],
  'ニ': [
    'M 28 32 L 72 32',
    'M 18 72 L 82 72',
  ],
  'ヌ': [
    'M 26 26 L 74 26 Q 60 62 20 84',
    'M 38 44 Q 58 58 76 76',
  ],
  'ネ': [
    'M 44 14 Q 52 20 56 26',
    'M 22 36 L 74 34 Q 50 54 20 72',
    'M 50 52 L 50 86',
    'M 54 54 Q 68 62 80 72',
  ],
  'ノ': [
    'M 70 20 Q 54 58 24 82',
  ],

  // HA row
  'ハ': [
    'M 38 28 Q 30 56 18 78',
    'M 60 28 Q 70 54 84 78',
  ],
  'ヒ': [
    'M 74 34 Q 52 44 32 48',
    'M 30 20 L 30 70 Q 30 82 76 78',
  ],
  'フ': [
    'M 22 28 L 76 26 Q 66 64 28 84',
  ],
  'ヘ': [
    'M 14 58 L 40 34 L 86 70',
  ],
  'ホ': [
    'M 20 36 L 80 36',
    'M 50 16 L 50 82 Q 50 86 40 80',
    'M 32 52 Q 24 66 18 76',
    'M 68 52 Q 76 64 82 76',
  ],

  // MA row
  'マ': [
    'M 20 30 L 78 28 Q 64 46 48 60',
    'M 38 52 Q 52 64 64 78',
  ],
  'ミ': [
    'M 30 22 Q 54 26 70 34',
    'M 28 46 Q 52 50 68 58',
    'M 24 70 Q 54 74 76 84',
  ],
  'ム': [
    'M 54 20 Q 38 50 22 76 L 74 70',
    'M 62 52 Q 74 66 82 82',
  ],
  'メ': [
    'M 68 20 Q 52 58 24 82',
    'M 32 36 Q 54 50 74 68',
  ],
  'モ': [
    'M 26 28 L 72 28',
    'M 18 50 L 82 50',
    'M 46 28 L 46 72 Q 46 82 78 78',
  ],

  // YA row
  'ヤ': [
    'M 18 44 L 82 32 Q 72 48 60 58',
    'M 38 18 L 54 86',
  ],
  'ユ': [
    'M 26 30 L 68 30 L 62 74',
    'M 18 74 L 82 74',
  ],
  'ヨ': [
    'M 24 26 L 74 26 L 72 78',
    'M 24 52 L 72 52',
    'M 20 78 L 74 78',
  ],

  // RA row
  'ラ': [
    'M 28 24 L 70 24',
    'M 20 44 L 78 42 Q 68 68 32 86',
  ],
  'リ': [
    'M 30 22 L 30 56',
    'M 68 18 L 68 54 Q 66 74 42 86',
  ],
  'ル': [
    'M 34 24 Q 32 60 18 82',
    'M 56 20 L 56 80 Q 68 74 84 56',
  ],
  'レ': [
    'M 32 20 L 32 80 Q 56 72 82 48',
  ],
  'ロ': [
    'M 24 28 L 24 78',
    'M 24 28 L 76 28 L 76 76',
    'M 24 76 L 76 76',
  ],

  // WA row & N
  'ワ': [
    'M 24 26 L 24 50',
    'M 24 26 L 76 24 Q 72 64 36 86',
  ],
  'ヲ': [
    'M 22 26 L 76 26 Q 72 42 68 52',
    'M 24 48 L 70 48',
    'M 68 48 Q 56 72 32 86',
  ],
  'ン': [
    'M 24 26 Q 36 34 44 42',
    'M 24 80 Q 58 68 82 36',
  ],
};

// Base map for Dakuten & Handakuten composition
const DIACRITIC_BASE_MAP: Record<string, { base: string; type: 'dakuten' | 'handakuten' }> = {
  // Hiragana Dakuten
  'が': { base: 'か', type: 'dakuten' }, 'ぎ': { base: 'き', type: 'dakuten' }, 'ぐ': { base: 'く', type: 'dakuten' }, 'げ': { base: 'け', type: 'dakuten' }, 'ご': { base: 'こ', type: 'dakuten' },
  'ざ': { base: 'さ', type: 'dakuten' }, 'じ': { base: 'し', type: 'dakuten' }, 'ず': { base: 'す', type: 'dakuten' }, 'ぜ': { base: 'せ', type: 'dakuten' }, 'ぞ': { base: 'そ', type: 'dakuten' },
  'だ': { base: 'た', type: 'dakuten' }, 'ぢ': { base: 'ち', type: 'dakuten' }, 'づ': { base: 'つ', type: 'dakuten' }, 'で': { base: 'て', type: 'dakuten' }, 'ど': { base: 'と', type: 'dakuten' },
  'ば': { base: 'は', type: 'dakuten' }, 'び': { base: 'ひ', type: 'dakuten' }, 'ぶ': { base: 'ふ', type: 'dakuten' }, 'べ': { base: 'へ', type: 'dakuten' }, 'ぼ': { base: 'ほ', type: 'dakuten' },
  // Hiragana Handakuten
  'ぱ': { base: 'は', type: 'handakuten' }, 'ぴ': { base: 'ひ', type: 'handakuten' }, 'ぷ': { base: 'ふ', type: 'handakuten' }, 'ぺ': { base: 'へ', type: 'handakuten' }, 'ぽ': { base: 'ほ', type: 'handakuten' },
  // Katakana Dakuten
  'ガ': { base: 'カ', type: 'dakuten' }, 'ギ': { base: 'キ', type: 'dakuten' }, 'グ': { base: 'ク', type: 'dakuten' }, 'ゲ': { base: 'ケ', type: 'dakuten' }, 'ゴ': { base: 'コ', type: 'dakuten' },
  'ザ': { base: 'サ', type: 'dakuten' }, 'ジ': { base: 'シ', type: 'dakuten' }, 'ズ': { base: 'ス', type: 'dakuten' }, 'ゼ': { base: 'セ', type: 'dakuten' }, 'ゾ': { base: 'ソ', type: 'dakuten' },
  'ダ': { base: 'タ', type: 'dakuten' }, 'ヂ': { base: 'チ', type: 'dakuten' }, 'ヅ': { base: 'ツ', type: 'dakuten' }, 'デ': { base: 'テ', type: 'dakuten' }, 'ド': { base: 'ト', type: 'dakuten' },
  'バ': { base: 'ハ', type: 'dakuten' }, 'ビ': { base: 'ヒ', type: 'dakuten' }, 'ブ': { base: 'フ', type: 'dakuten' }, 'ベ': { base: 'ヘ', type: 'dakuten' }, 'ボ': { base: 'ホ', type: 'dakuten' },
  // Katakana Handakuten
  'パ': { base: 'ハ', type: 'handakuten' }, 'ピ': { base: 'ヒ', type: 'handakuten' }, 'プ': { base: 'フ', type: 'handakuten' }, 'ペ': { base: 'ヘ', type: 'handakuten' }, 'ポ': { base: 'ホ', type: 'handakuten' },
};

const SMALL_YOON_BASE: Record<string, string> = {
  'ゃ': 'や',
  'ゅ': 'ゆ',
  'ょ': 'よ',
  'ャ': 'ヤ',
  'ュ': 'ユ',
  'ョ': 'ヨ',
};

const SMALL_KANA_BASE: Record<string, string> = {
  'っ': 'つ',
  'ゃ': 'や',
  'ゅ': 'ゆ',
  'ょ': 'よ',
  'ぁ': 'あ',
  'ぃ': 'い',
  'ぅ': 'う',
  'ぇ': 'え',
  'ぉ': 'お',
  'ゎ': 'わ',
  'ッ': 'ツ',
  'ャ': 'ヤ',
  'ュ': 'ユ',
  'ョ': 'ヨ',
  'ァ': 'ア',
  'ィ': 'イ',
  'ゥ': 'ウ',
  'ェ': 'エ',
  'ォ': 'オ',
  'ヮ': 'ワ',
};

const CHOONPU_STROKES: StrokeList = ['M 18 50 Q 50 48 82 50'];

export function detectKanaScript(ch: string): KanaScript {
  return /[\u30A0-\u30FF]/.test(ch) ? 'katakana' : 'hiragana';
}

const DAKUTEN_STROKES: StrokeList = [
  'M 78 14 Q 82 20 84 26',
  'M 88 12 Q 92 18 94 24',
];

const HANDAKUTEN_STROKES: StrokeList = [
  'M 86 12 A 7 7 0 1 1 85.9 12 Z',
];

// Scale & translate an SVG path inside 100x100 space (for composing yoon pairs cleanly)
function transformSvgPath(d: string, scale: number, dx: number, dy: number): string {
  return d.replace(/([MLQAZ])\s*([^MLQAZ]*)/gi, (_, cmd: string, argsStr: string) => {
    const upper = cmd.toUpperCase();
    if (upper === 'Z') return 'Z';
    const nums = argsStr
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);

    if (upper === 'A' && nums.length >= 7) {
      // Arc: rx ry x-axis-rotation large-arc sweep x y
      const out: number[] = [];
      for (let i = 0; i < nums.length; i += 7) {
        out.push(
          Math.round((nums[i] * scale) * 10) / 10,
          Math.round((nums[i + 1] * scale) * 10) / 10,
          nums[i + 2],
          nums[i + 3],
          nums[i + 4],
          Math.round((nums[i + 5] * scale + dx) * 10) / 10,
          Math.round((nums[i + 6] * scale + dy) * 10) / 10
        );
      }
      return `${cmd} ${out.join(' ')}`;
    }

    const transformed: number[] = [];
    for (let i = 0; i < nums.length; i += 2) {
      if (i + 1 < nums.length) {
        transformed.push(
          Math.round((nums[i] * scale + dx) * 10) / 10,
          Math.round((nums[i + 1] * scale + dy) * 10) / 10
        );
      }
    }
    return `${cmd} ${transformed.join(' ')}`;
  });
}

function getSingleCharStrokes(ch: string, script: KanaScript): StrokeList {
  if (ch === 'ー') return CHOONPU_STROKES;

  const resolvedScript: KanaScript =
    ch in KATAKANA_STROKES || (ch in DIACRITIC_BASE_MAP && /[\u30A0-\u30FF]/.test(ch))
      ? 'katakana'
      : ch in HIRAGANA_STROKES || (ch in DIACRITIC_BASE_MAP && /[\u3040-\u309F]/.test(ch))
        ? 'hiragana'
        : script;

  const dict = resolvedScript === 'katakana' ? KATAKANA_STROKES : HIRAGANA_STROKES;
  if (dict[ch]) return dict[ch];

  const smallBase = SMALL_KANA_BASE[ch];
  if (smallBase) {
    const baseDict = /[\u30A0-\u30FF]/.test(ch) ? KATAKANA_STROKES : HIRAGANA_STROKES;
    return (baseDict[smallBase] ?? []).map((p) => transformSvgPath(p, 0.66, 16, 22));
  }

  const diacritic = DIACRITIC_BASE_MAP[ch];
  if (diacritic) {
    const baseStrokes = dict[diacritic.base] ?? [];
    const extra = diacritic.type === 'dakuten' ? DAKUTEN_STROKES : HANDAKUTEN_STROKES;
    return [...baseStrokes, ...extra];
  }

  return [];
}

export function getKanaStrokes(char: string, script: KanaScript): StrokeList {
  if (char.length === 1) {
    return getSingleCharStrokes(char, script);
  }

  // Handle Yoon 2-char combination (e.g. きゃ, ぎょ, シャ, ピュ)
  if (char.length === 2 && SMALL_YOON_BASE[char[1]]) {
    const firstStrokes = getSingleCharStrokes(char[0], script).map((p) =>
      transformSvgPath(p, 0.56, 2, 16)
    );
    const smallBase = SMALL_YOON_BASE[char[1]];
    const dict = script === 'hiragana' ? HIRAGANA_STROKES : KATAKANA_STROKES;
    const secondStrokes = (dict[smallBase] ?? []).map((p) =>
      transformSvgPath(p, 0.44, 52, 42)
    );
    return [...firstStrokes, ...secondStrokes];
  }

  return [];
}

export function getStrokeStartPoint(pathD: string): { x: number; y: number } | null {
  const match = pathD.match(/^[mM]\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  return { x: Number(match[1]), y: Number(match[2]) };
}
