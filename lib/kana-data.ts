export type KanaScript = 'hiragana' | 'katakana';
export type KanaCategory = 'basic' | 'dakuten' | 'handakuten' | 'yoon' | 'special';

export interface KanaItem {
  id: string;
  char: string;
  romaji: string;
  altRomaji?: string[];
  script: KanaScript;
  category: KanaCategory;
  row: string;
  col: number; // 0..4 for a, i, u, e, o
  pronunciationTip: string;
  exampleWord: {
    kana: string;
    romaji: string;
    meaning: string;
  };
  confusables?: string[]; // romaji of commonly confused characters for smart quiz distractors
}

export interface KanaWord {
  id: string;
  kana: string;
  romaji: string;
  meaning: string;
  script: KanaScript;
  category: KanaCategory;
  tip: string;
  distractorRomajis: [string, string, string];
}

export interface KanaSentence {
  id: string;
  kana: string;
  romaji: string;
  meaning: string;
  script: KanaScript | 'mixed';
  category: KanaCategory;
  tip: string;
  distractorMeanings: [string, string, string];
  distractorRomajis: [string, string, string];
}

export interface SpecialRuleExample {
  id: string;
  title: string;
  script: KanaScript;
  ruleType: 'sokuon' | 'long_vowel' | 'katakana_ext';
  symbol: string;
  shortDesc: string;
  examples: {
    kana: string;
    romaji: string;
    meaning: string;
    highlight: string;
  }[];
}

export const HIRAGANA_ITEMS: KanaItem[] = [
  // === BASIC (Gojuon) ===
  {
    id: 'h-a', char: 'あ', romaji: 'a', script: 'hiragana', category: 'basic', row: 'a', col: 0,
    pronunciationTip: 'Dibaca seperti "a" pada kata "ayah". Mulut terbuka santai.',
    exampleWord: { kana: 'あさ', romaji: 'asa', meaning: 'pagi' },
    confusables: ['o', 'na', 'me'],
  },
  {
    id: 'h-i', char: 'い', romaji: 'i', script: 'hiragana', category: 'basic', row: 'a', col: 1,
    pronunciationTip: 'Dibaca seperti "i" pada kata "ikan". Dua goresan pendek.',
    exampleWord: { kana: 'いぬ', romaji: 'inu', meaning: 'anjing' },
    confusables: ['ri', 'ko', 'u'],
  },
  {
    id: 'h-u', char: 'う', romaji: 'u', script: 'hiragana', category: 'basic', row: 'a', col: 2,
    pronunciationTip: 'Dibaca "u" ringan tanpa memonyongkan bibir terlalu jauh.',
    exampleWord: { kana: 'うみ', romaji: 'umi', meaning: 'laut' },
    confusables: ['tsu', 'ra', 'chi'],
  },
  {
    id: 'h-e', char: 'え', romaji: 'e', script: 'hiragana', category: 'basic', row: 'a', col: 3,
    pronunciationTip: 'Dibaca seperti "e" pada kata "ember" atau "enak".',
    exampleWord: { kana: 'えき', romaji: 'eki', meaning: 'stasiun' },
    confusables: ['n', 'ke', 'se'],
  },
  {
    id: 'h-o', char: 'お', romaji: 'o', script: 'hiragana', category: 'basic', row: 'a', col: 4,
    pronunciationTip: 'Dibaca bulat seperti "o" pada kata "obat". Mirip あ tetapi ada titik kanan atas.',
    exampleWord: { kana: 'おちゃ', romaji: 'ocha', meaning: 'teh' },
    confusables: ['a', 'mu', 'su'],
  },

  // Row KA
  {
    id: 'h-ka', char: 'か', romaji: 'ka', script: 'hiragana', category: 'basic', row: 'ka', col: 0,
    pronunciationTip: 'Gabungan konsonan k + a. Dibaca tegas seperti "ka" pada "kaki".',
    exampleWord: { kana: 'かさ', romaji: 'kasa', meaning: 'payung' },
    confusables: ['ga', 'ya', 'ki'],
  },
  {
    id: 'h-ki', char: 'き', romaji: 'ki', script: 'hiragana', category: 'basic', row: 'ka', col: 1,
    pronunciationTip: 'Dibaca "ki" seperti "kita". Mempunyai dua garis horizontal sejajar.',
    exampleWord: { kana: 'きって', romaji: 'kitte', meaning: 'perangko' },
    confusables: ['sa', 'chi', 'gi'],
  },
  {
    id: 'h-ku', char: 'く', romaji: 'ku', script: 'hiragana', category: 'basic', row: 'ka', col: 2,
    pronunciationTip: 'Bentuknya seperti paruh burung (<). Dibaca "ku".',
    exampleWord: { kana: 'くつ', romaji: 'kutsu', meaning: 'sepatu' },
    confusables: ['he', 'gu', 'shi'],
  },
  {
    id: 'h-ke', char: 'け', romaji: 'ke', script: 'hiragana', category: 'basic', row: 'ka', col: 3,
    pronunciationTip: 'Dibaca "ke" seperti pada kata "kelas".',
    exampleWord: { kana: 'けいたい', romaji: 'keitai', meaning: 'ponsel' },
    confusables: ['ha', 'ho', 'ge'],
  },
  {
    id: 'h-ko', char: 'こ', romaji: 'ko', script: 'hiragana', category: 'basic', row: 'ka', col: 4,
    pronunciationTip: 'Dua garis melengkung atas dan bawah. Dibaca "ko".',
    exampleWord: { kana: 'こども', romaji: 'kodomo', meaning: 'anak-anak' },
    confusables: ['i', 'ni', 'go'],
  },

  // Row SA
  {
    id: 'h-sa', char: 'さ', romaji: 'sa', script: 'hiragana', category: 'basic', row: 'sa', col: 0,
    pronunciationTip: 'Mirip き tetapi hanya punya satu garis horizontal. Dibaca "sa".',
    exampleWord: { kana: 'さかな', romaji: 'sakana', meaning: 'ikan' },
    confusables: ['ki', 'chi', 'za'],
  },
  {
    id: 'h-shi', char: 'し', romaji: 'shi', script: 'hiragana', category: 'basic', row: 'sa', col: 1,
    pronunciationTip: 'Tidak ada bunyi "si" murni di Jepang; dibaca "syi" lembut. Bentuknya seperti kail pancing.',
    exampleWord: { kana: 'しろ', romaji: 'shiro', meaning: 'putih' },
    confusables: ['tsu', 'ji', 'ri'],
  },
  {
    id: 'h-su', char: 'す', romaji: 'su', script: 'hiragana', category: 'basic', row: 'sa', col: 2,
    pronunciationTip: 'Mempunyai simpul bulat kecil di tengah. Dibaca "su".',
    exampleWord: { kana: 'すし', romaji: 'sushi', meaning: 'sushi' },
    confusables: ['mu', 'zu', 'ru'],
  },
  {
    id: 'h-se', char: 'せ', romaji: 'se', script: 'hiragana', category: 'basic', row: 'sa', col: 3,
    pronunciationTip: 'Dibaca "se" seperti pada kata "sehat".',
    exampleWord: { kana: 'せんせい', romaji: 'sensei', meaning: 'guru' },
    confusables: ['sa', 'ze', 'te'],
  },
  {
    id: 'h-so', char: 'そ', romaji: 'so', script: 'hiragana', category: 'basic', row: 'sa', col: 4,
    pronunciationTip: 'Satu goresan zig-zag berkelanjutan. Dibaca "so".',
    exampleWord: { kana: 'そら', romaji: 'sora', meaning: 'langit' },
    confusables: ['ro', 'ru', 'zo'],
  },

  // Row TA
  {
    id: 'h-ta', char: 'た', romaji: 'ta', script: 'hiragana', category: 'basic', row: 'ta', col: 0,
    pronunciationTip: 'Bagian kiri mirip tanda tambah (+), kanan mirip こ. Dibaca "ta".',
    exampleWord: { kana: 'たまご', romaji: 'tamago', meaning: 'telur' },
    confusables: ['na', 'ni', 'da'],
  },
  {
    id: 'h-chi', char: 'ち', romaji: 'chi', script: 'hiragana', category: 'basic', row: 'ta', col: 1,
    pronunciationTip: 'Tidak ada bunyi "ti"; dibaca "ci" seperti "cinta". Mirip angka 5.',
    exampleWord: { kana: 'ちず', romaji: 'chizu', meaning: 'peta' },
    confusables: ['sa', 'ra', 'tsu'],
  },
  {
    id: 'h-tsu', char: 'つ', romaji: 'tsu', script: 'hiragana', category: 'basic', row: 'ta', col: 2,
    pronunciationTip: 'Dibaca "tsu" (gabungan cepat t+s+u). Jangan tertukar dengan し.',
    exampleWord: { kana: 'つくえ', romaji: 'tsukue', meaning: 'meja' },
    confusables: ['shi', 'u', 'chi'],
  },
  {
    id: 'h-te', char: 'て', romaji: 'te', script: 'hiragana', category: 'basic', row: 'ta', col: 3,
    pronunciationTip: 'Satu goresan seperti huruf T yang melengkung. Dibaca "te".',
    exampleWord: { kana: 'てがみ', romaji: 'tegami', meaning: 'surat' },
    confusables: ['to', 'de', 'he'],
  },
  {
    id: 'h-to', char: 'と', romaji: 'to', script: 'hiragana', category: 'basic', row: 'ta', col: 4,
    pronunciationTip: 'Dibaca "to" seperti pada kata "toko".',
    exampleWord: { kana: 'とけい', romaji: 'tokei', meaning: 'jam' },
    confusables: ['te', 'do', 'ko'],
  },

  // Row NA
  {
    id: 'h-na', char: 'な', romaji: 'na', script: 'hiragana', category: 'basic', row: 'na', col: 0,
    pronunciationTip: 'Dibaca "na". Bagian kiri mirip た.',
    exampleWord: { kana: 'なまえ', romaji: 'namae', meaning: 'nama' },
    confusables: ['ta', 'ha', 'ho'],
  },
  {
    id: 'h-ni', char: 'に', romaji: 'ni', script: 'hiragana', category: 'basic', row: 'na', col: 1,
    pronunciationTip: 'Garis vertikal di kiri dan bentuk こ di kanan. Dibaca "ni".',
    exampleWord: { kana: 'にほん', romaji: 'nihon', meaning: 'Jepang' },
    confusables: ['ko', 'ta', 'ke'],
  },
  {
    id: 'h-nu', char: 'ぬ', romaji: 'nu', script: 'hiragana', category: 'basic', row: 'na', col: 2,
    pronunciationTip: 'Berujung simpul kecil di kanan bawah, mirip め tetapi punya ekor simpul.',
    exampleWord: { kana: 'いぬ', romaji: 'inu', meaning: 'anjing' },
    confusables: ['me', 'ne', 'wa'],
  },
  {
    id: 'h-ne', char: 'ね', romaji: 'ne', script: 'hiragana', category: 'basic', row: 'na', col: 3,
    pronunciationTip: 'Mempunyai simpul bulat di kanan bawah, mirip れ dan わ.',
    exampleWord: { kana: 'ねこ', romaji: 'neko', meaning: 'kucing' },
    confusables: ['re', 'wa', 'nu'],
  },
  {
    id: 'h-no', char: 'の', romaji: 'no', script: 'hiragana', category: 'basic', row: 'na', col: 4,
    pronunciationTip: 'Satu goresan melingkar ke dalam. Sering dipakai sebagai partikel kepemilikan.',
    exampleWord: { kana: 'のみもの', romaji: 'nomimono', meaning: 'minuman' },
    confusables: ['me', 'nu', 'a'],
  },

  // Row HA
  {
    id: 'h-ha', char: 'は', romaji: 'ha', script: 'hiragana', category: 'basic', row: 'ha', col: 0,
    pronunciationTip: 'Dibaca "ha" (atau "wa" jika berfungsi sebagai partikel subjek).',
    exampleWord: { kana: 'はな', romaji: 'hana', meaning: 'bunga' },
    confusables: ['ho', 'ma', 'ba'],
  },
  {
    id: 'h-hi', char: 'ひ', romaji: 'hi', script: 'hiragana', category: 'basic', row: 'ha', col: 1,
    pronunciationTip: 'Bentuknya seperti mulut tersenyum lebar. Dibaca "hi".',
    exampleWord: { kana: 'ひと', romaji: 'hito', meaning: 'orang' },
    confusables: ['bi', 'pi', 'shi'],
  },
  {
    id: 'h-fu', char: 'ふ', romaji: 'fu', altRomaji: ['hu'], script: 'hiragana', category: 'basic', row: 'ha', col: 2,
    pronunciationTip: 'Hembusan lembut di antara "fu" dan "hu" (bibir tidak menyentuh gigi).',
    exampleWord: { kana: 'ふゆ', romaji: 'fuyu', meaning: 'musim dingin' },
    confusables: ['bu', 'pu', 'u'],
  },
  {
    id: 'h-he', char: 'へ', romaji: 'he', script: 'hiragana', category: 'basic', row: 'ha', col: 3,
    pronunciationTip: 'Bentuknya mirip gunung kecil. Sama dengan huruf Katakana ヘ!',
    exampleWord: { kana: 'へや', romaji: 'heya', meaning: 'kamar' },
    confusables: ['ku', 'be', 'pe'],
  },
  {
    id: 'h-ho', char: 'ほ', romaji: 'ho', script: 'hiragana', category: 'basic', row: 'ha', col: 4,
    pronunciationTip: 'Mirip は tetapi memiliki dua garis atas dan tidak menembus ke atas.',
    exampleWord: { kana: 'ほん', romaji: 'hon', meaning: 'buku' },
    confusables: ['ha', 'ma', 'bo'],
  },

  // Row MA
  {
    id: 'h-ma', char: 'ま', romaji: 'ma', script: 'hiragana', category: 'basic', row: 'ma', col: 0,
    pronunciationTip: 'Dua garis horizontal dengan simpul di bawah. Dibaca "ma".',
    exampleWord: { kana: 'まど', romaji: 'mado', meaning: 'jendela' },
    confusables: ['ho', 'ha', 'mo'],
  },
  {
    id: 'h-mi', char: 'み', romaji: 'mi', script: 'hiragana', category: 'basic', row: 'ma', col: 1,
    pronunciationTip: 'Mirip angka 21 bersambung. Dibaca "mi".',
    exampleWord: { kana: 'みず', romaji: 'mizu', meaning: 'air' },
    confusables: ['mu', 'me', 'ni'],
  },
  {
    id: 'h-mu', char: 'む', romaji: 'mu', script: 'hiragana', category: 'basic', row: 'ma', col: 2,
    pronunciationTip: 'Memiliki titik kecil di kanan atas, mirip す namun berbelok ke kanan.',
    exampleWord: { kana: 'むし', romaji: 'mushi', meaning: 'serangga' },
    confusables: ['su', 'o', 'mi'],
  },
  {
    id: 'h-me', char: 'め', romaji: 'me', script: 'hiragana', category: 'basic', row: 'ma', col: 3,
    pronunciationTip: 'Mirip ぬ tetapi ujung kanannya terbuka tanpa simpul kecil.',
    exampleWord: { kana: 'めがね', romaji: 'megane', meaning: 'kacamata' },
    confusables: ['nu', 'no', 'a'],
  },
  {
    id: 'h-mo', char: 'も', romaji: 'mo', script: 'hiragana', category: 'basic', row: 'ma', col: 4,
    pronunciationTip: 'Seperti kail し dengan dua garis melintang. Dibaca "mo".',
    exampleWord: { kana: 'もり', romaji: 'mori', meaning: 'hutan' },
    confusables: ['ma', 'shi', 'chi'],
  },

  // Row YA
  {
    id: 'h-ya', char: 'や', romaji: 'ya', script: 'hiragana', category: 'basic', row: 'ya', col: 0,
    pronunciationTip: 'Dibaca "ya". Juga muncul dalam bentuk kecil ゃ untuk huruf gabungan.',
    exampleWord: { kana: 'やま', romaji: 'yama', meaning: 'gunung' },
    confusables: ['ka', 'yu', 'yo'],
  },
  {
    id: 'h-yu', char: 'ゆ', romaji: 'yu', script: 'hiragana', category: 'basic', row: 'ya', col: 2,
    pronunciationTip: 'Bentuknya mirip ikan yang berenang. Dibaca "yu".',
    exampleWord: { kana: 'ゆき', romaji: 'yuki', meaning: 'salju' },
    confusables: ['ya', 'yo', 'nu'],
  },
  {
    id: 'h-yo', char: 'よ', romaji: 'yo', script: 'hiragana', category: 'basic', row: 'ya', col: 4,
    pronunciationTip: 'Dibaca "yo". Memiliki satu garis pendek di kanan atas dan simpul di bawah.',
    exampleWord: { kana: 'よる', romaji: 'yoru', meaning: 'malam' },
    confusables: ['ya', 'yu', 'ma'],
  },

  // Row RA
  {
    id: 'h-ra', char: 'ら', romaji: 'ra', script: 'hiragana', category: 'basic', row: 'ra', col: 0,
    pronunciationTip: 'Huruf R Jepang dibaca ringan antara R dan L. Mirip angka 5 yang miring.',
    exampleWord: { kana: 'らいねん', romaji: 'rainen', meaning: 'tahun depan' },
    confusables: ['chi', 'u', 'ri'],
  },
  {
    id: 'h-ri', char: 'り', romaji: 'ri', script: 'hiragana', category: 'basic', row: 'ra', col: 1,
    pronunciationTip: 'Dua garis vertikal, sisi kanan lebih panjang melengkung ke bawah.',
    exampleWord: { kana: 'りんご', romaji: 'ringo', meaning: 'apel' },
    confusables: ['i', 'ra', 'ru'],
  },
  {
    id: 'h-ru', char: 'る', romaji: 'ru', script: 'hiragana', category: 'basic', row: 'ra', col: 2,
    pronunciationTip: 'Mirip ろ tetapi berujung simpul bulat kecil di bawah.',
    exampleWord: { kana: 'くるま', romaji: 'kuruma', meaning: 'mobil' },
    confusables: ['ro', 'so', 're'],
  },
  {
    id: 'h-re', char: 'れ', romaji: 're', script: 'hiragana', category: 'basic', row: 'ra', col: 3,
    pronunciationTip: 'Mirip ね dan わ, namun ujung kanannya melengkung ke luar tanpa simpul.',
    exampleWord: { kana: 'れきし', romaji: 'rekishi', meaning: 'sejarah' },
    confusables: ['ne', 'wa', 'ru'],
  },
  {
    id: 'h-ro', char: 'ろ', romaji: 'ro', script: 'hiragana', category: 'basic', row: 'ra', col: 4,
    pronunciationTip: 'Mirip angka 3, tanpa simpul di ujung bawah seperti る.',
    exampleWord: { kana: 'ろく', romaji: 'roku', meaning: 'enam (6)' },
    confusables: ['ru', 'so', 'ra'],
  },

  // Row WA & N
  {
    id: 'h-wa', char: 'わ', romaji: 'wa', script: 'hiragana', category: 'basic', row: 'wa', col: 0,
    pronunciationTip: 'Mirip ね dan れ, melengkung penuh ke dalam di sisi kanan.',
    exampleWord: { kana: 'わたし', romaji: 'watashi', meaning: 'saya' },
    confusables: ['ne', 're', 'wo'],
  },
  {
    id: 'h-wo', char: 'を', romaji: 'wo', altRomaji: ['o'], script: 'hiragana', category: 'basic', row: 'wa', col: 4,
    pronunciationTip: 'Umumnya diucapkan "o" dan dipakai khusus sebagai partikel objek dalam kalimat.',
    exampleWord: { kana: 'みずを のむ', romaji: 'mizu wo nomu', meaning: 'minum air' },
    confusables: ['o', 'wa', 'n'],
  },
  {
    id: 'h-n', char: 'ん', romaji: 'n', script: 'hiragana', category: 'basic', row: 'n', col: 0,
    pronunciationTip: 'Satu-satunya konsonan berdiri sendiri (n/m/ng tergantung huruf setelahnya). Mirip huruf "h".',
    exampleWord: { kana: 'ほん', romaji: 'hon', meaning: 'buku' },
    confusables: ['e', 'so', 'wa'],
  },

  // === DAKUTEN ===
  // GA
  { id: 'h-ga', char: 'が', romaji: 'ga', script: 'hiragana', category: 'dakuten', row: 'ga', col: 0, pronunciationTip: 'か + dakuten (゛) menjadi "ga".', exampleWord: { kana: 'がっこう', romaji: 'gakkou', meaning: 'sekolah' }, confusables: ['ka', 'za', 'da'] },
  { id: 'h-gi', char: 'ぎ', romaji: 'gi', script: 'hiragana', category: 'dakuten', row: 'ga', col: 1, pronunciationTip: 'き + dakuten (゛) menjadi "gi" (seperti "gigi").', exampleWord: { kana: 'ぎんこう', romaji: 'ginkou', meaning: 'bank' }, confusables: ['ki', 'ji', 'bi'] },
  { id: 'h-gu', char: 'ぐ', romaji: 'gu', script: 'hiragana', category: 'dakuten', row: 'ga', col: 2, pronunciationTip: 'く + dakuten (゛) menjadi "gu".', exampleWord: { kana: 'ぐあい', romaji: 'guai', meaning: 'kondisi' }, confusables: ['ku', 'zu', 'bu'] },
  { id: 'h-ge', char: 'げ', romaji: 'ge', script: 'hiragana', category: 'dakuten', row: 'ga', col: 3, pronunciationTip: 'け + dakuten (゛) menjadi "ge" (seperti "gelas").', exampleWord: { kana: 'げんき', romaji: 'genki', meaning: 'sehat/bersemangat' }, confusables: ['ke', 'ze', 'de'] },
  { id: 'h-go', char: 'ご', romaji: 'go', script: 'hiragana', category: 'dakuten', row: 'ga', col: 4, pronunciationTip: 'こ + dakuten (゛) menjadi "go".', exampleWord: { kana: 'ごはん', romaji: 'gohan', meaning: 'nasi / makan' }, confusables: ['ko', 'zo', 'do'] },
  // ZA
  { id: 'h-za', char: 'ざ', romaji: 'za', script: 'hiragana', category: 'dakuten', row: 'za', col: 0, pronunciationTip: 'さ + dakuten (゛) menjadi "za".', exampleWord: { kana: 'ざっし', romaji: 'zasshi', meaning: 'majalah' }, confusables: ['sa', 'ga', 'da'] },
  { id: 'h-ji', char: 'じ', romaji: 'ji', script: 'hiragana', category: 'dakuten', row: 'za', col: 1, pronunciationTip: 'し + dakuten (゛) dibaca "ji" (seperti "jendela").', exampleWord: { kana: 'じかん', romaji: 'jikan', meaning: 'waktu' }, confusables: ['shi', 'gi', 'bi'] },
  { id: 'h-zu', char: 'ず', romaji: 'zu', script: 'hiragana', category: 'dakuten', row: 'za', col: 2, pronunciationTip: 'す + dakuten (゛) menjadi "zu".', exampleWord: { kana: 'ちず', romaji: 'chizu', meaning: 'peta' }, confusables: ['su', 'gu', 'bu'] },
  { id: 'h-ze', char: 'ぜ', romaji: 'ze', script: 'hiragana', category: 'dakuten', row: 'za', col: 3, pronunciationTip: 'せ + dakuten (゛) menjadi "ze".', exampleWord: { kana: 'ぜんぶ', romaji: 'zenbu', meaning: 'semuanya' }, confusables: ['se', 'ge', 'de'] },
  { id: 'h-zo', char: 'ぞ', romaji: 'zo', script: 'hiragana', category: 'dakuten', row: 'za', col: 4, pronunciationTip: 'そ + dakuten (゛) menjadi "zo".', exampleWord: { kana: 'かぞく', romaji: 'kazoku', meaning: 'keluarga' }, confusables: ['so', 'go', 'do'] },
  // DA
  { id: 'h-da', char: 'だ', romaji: 'da', script: 'hiragana', category: 'dakuten', row: 'da', col: 0, pronunciationTip: 'た + dakuten (゛) menjadi "da".', exampleWord: { kana: 'だいがく', romaji: 'daigaku', meaning: 'universitas' }, confusables: ['ta', 'ga', 'za'] },
  { id: 'h-di', char: 'ぢ', romaji: 'ji', altRomaji: ['di', 'dji'], script: 'hiragana', category: 'dakuten', row: 'da', col: 1, pronunciationTip: 'ち + dakuten (゛), umumnya berbunyi sama dengan じ ("ji"). Jarang dipakai kecuali kata majemuk.', exampleWord: { kana: 'はなぢ', romaji: 'hanaji', meaning: 'mimisan' }, confusables: ['chi', 'gi', 'bi'] },
  { id: 'h-du', char: 'づ', romaji: 'zu', altRomaji: ['du', 'dzu'], script: 'hiragana', category: 'dakuten', row: 'da', col: 2, pronunciationTip: 'つ + dakuten (゛), umumnya berbunyi "zu" seperti ず.', exampleWord: { kana: 'つづく', romaji: 'tsuzuku', meaning: 'berlanjut' }, confusables: ['tsu', 'gu', 'bu'] },
  { id: 'h-de', char: 'で', romaji: 'de', script: 'hiragana', category: 'dakuten', row: 'da', col: 3, pronunciationTip: 'て + dakuten (゛) menjadi "de". Sering muncul sebagai partikel dan akhiran です.', exampleWord: { kana: 'でんしゃ', romaji: 'densha', meaning: 'kereta' }, confusables: ['te', 'ge', 'ze'] },
  { id: 'h-do', char: 'ど', romaji: 'do', script: 'hiragana', category: 'dakuten', row: 'da', col: 4, pronunciationTip: 'と + dakuten (゛) menjadi "do".', exampleWord: { kana: 'どこ', romaji: 'doko', meaning: 'di mana' }, confusables: ['to', 'go', 'zo'] },
  // BA
  { id: 'h-ba', char: 'ば', romaji: 'ba', script: 'hiragana', category: 'dakuten', row: 'ba', col: 0, pronunciationTip: 'は + dakuten (゛) menjadi "ba".', exampleWord: { kana: 'かばん', romaji: 'kaban', meaning: 'tas' }, confusables: ['ha', 'pa', 'da'] },
  { id: 'h-bi', char: 'び', romaji: 'bi', script: 'hiragana', category: 'dakuten', row: 'ba', col: 1, pronunciationTip: 'ひ + dakuten (゛) menjadi "bi".', exampleWord: { kana: 'びょういん', romaji: 'byouin', meaning: 'rumah sakit' }, confusables: ['hi', 'pi', 'gi'] },
  { id: 'h-bu', char: 'ぶ', romaji: 'bu', script: 'hiragana', category: 'dakuten', row: 'ba', col: 2, pronunciationTip: 'ふ + dakuten (゛) menjadi "bu".', exampleWord: { kana: 'しんぶん', romaji: 'shinbun', meaning: 'koran' }, confusables: ['fu', 'pu', 'gu'] },
  { id: 'h-be', char: 'べ', romaji: 'be', script: 'hiragana', category: 'dakuten', row: 'ba', col: 3, pronunciationTip: 'へ + dakuten (゛) menjadi "be".', exampleWord: { kana: 'べんきょう', romaji: 'benkyou', meaning: 'belajar' }, confusables: ['he', 'pe', 'de'] },
  { id: 'h-bo', char: 'ぼ', romaji: 'bo', script: 'hiragana', category: 'dakuten', row: 'ba', col: 4, pronunciationTip: 'ほ + dakuten (゛) menjadi "bo".', exampleWord: { kana: 'ぼうし', romaji: 'boushi', meaning: 'topi' }, confusables: ['ho', 'po', 'go'] },

  // === HANDAKUTEN ===
  { id: 'h-pa', char: 'ぱ', romaji: 'pa', script: 'hiragana', category: 'handakuten', row: 'pa', col: 0, pronunciationTip: 'は + handakuten (゜ lingkaran kecil) menjadi "pa".', exampleWord: { kana: 'いっぱい', romaji: 'ippai', meaning: 'penuh' }, confusables: ['ha', 'ba', 'ma'] },
  { id: 'h-pi', char: 'ぴ', romaji: 'pi', script: 'hiragana', category: 'handakuten', row: 'pa', col: 1, pronunciationTip: 'ひ + handakuten (゜) menjadi "pi".', exampleWord: { kana: 'えんぴつ', romaji: 'enpitsu', meaning: 'pensil' }, confusables: ['hi', 'bi', 'mi'] },
  { id: 'h-pu', char: 'ぷ', romaji: 'pu', script: 'hiragana', category: 'handakuten', row: 'pa', col: 2, pronunciationTip: 'ふ + handakuten (゜) menjadi "pu".', exampleWord: { kana: 'てんぷら', romaji: 'tenpura', meaning: 'tempura' }, confusables: ['fu', 'bu', 'mu'] },
  { id: 'h-pe', char: 'ぺ', romaji: 'pe', script: 'hiragana', category: 'handakuten', row: 'pa', col: 3, pronunciationTip: 'へ + handakuten (゜) menjadi "pe".', exampleWord: { kana: 'ぺこぺこ', romaji: 'pekopeko', meaning: 'sangat lapar' }, confusables: ['he', 'be', 'me'] },
  { id: 'h-po', char: 'ぽ', romaji: 'po', script: 'hiragana', category: 'handakuten', row: 'pa', col: 4, pronunciationTip: 'ほ + handakuten (゜) menjadi "po".', exampleWord: { kana: 'さんぽ', romaji: 'sanpo', meaning: 'jalan-jalan' }, confusables: ['ho', 'bo', 'mo'] },

  // === YOON (Huruf Gabungan) ===
  { id: 'h-kya', char: 'きゃ', romaji: 'kya', script: 'hiragana', category: 'yoon', row: 'kya', col: 0, pronunciationTip: 'き + ゃ kecil dibaca satu ketukan "kya".', exampleWord: { kana: 'きゃく', romaji: 'kyaku', meaning: 'tamu' }, confusables: ['kiya', 'gya', 'sha'] },
  { id: 'h-kyu', char: 'きゅ', romaji: 'kyu', script: 'hiragana', category: 'yoon', row: 'kya', col: 2, pronunciationTip: 'き + ゅ kecil dibaca satu ketukan "kyu".', exampleWord: { kana: 'きゅうり', romaji: 'kyuuri', meaning: 'timun' }, confusables: ['kiyu', 'gyu', 'shu'] },
  { id: 'h-kyo', char: 'きょ', romaji: 'kyo', script: 'hiragana', category: 'yoon', row: 'kya', col: 4, pronunciationTip: 'き + ょ kecil dibaca satu ketukan "kyo".', exampleWord: { kana: 'きょう', romaji: 'kyou', meaning: 'hari ini' }, confusables: ['kiyo', 'gyo', 'sho'] },

  { id: 'h-sha', char: 'しゃ', romaji: 'sha', script: 'hiragana', category: 'yoon', row: 'sha', col: 0, pronunciationTip: 'し + ゃ kecil dibaca "sya/sha".', exampleWord: { kana: 'しゃしん', romaji: 'shashin', meaning: 'foto' }, confusables: ['shiya', 'cha', 'ja'] },
  { id: 'h-shu', char: 'しゅ', romaji: 'shu', script: 'hiragana', category: 'yoon', row: 'sha', col: 2, pronunciationTip: 'し + ゅ kecil dibaca "syu/shu".', exampleWord: { kana: 'しゅくだい', romaji: 'shukudai', meaning: 'pekerjaan rumah (PR)' }, confusables: ['shiyu', 'chu', 'ju'] },
  { id: 'h-sho', char: 'しょ', romaji: 'sho', script: 'hiragana', category: 'yoon', row: 'sha', col: 4, pronunciationTip: 'し + ょ kecil dibaca "syo/sho".', exampleWord: { kana: 'しょうゆ', romaji: 'shouyu', meaning: 'kecap asin' }, confusables: ['shiyo', 'cho', 'jo'] },

  { id: 'h-cha', char: 'ちゃ', romaji: 'cha', script: 'hiragana', category: 'yoon', row: 'cha', col: 0, pronunciationTip: 'ち + ゃ kecil dibaca "ca/cha".', exampleWord: { kana: 'おちゃ', romaji: 'ocha', meaning: 'teh' }, confusables: ['chiya', 'sha', 'ja'] },
  { id: 'h-chu', char: 'ちゅ', romaji: 'chu', script: 'hiragana', category: 'yoon', row: 'cha', col: 2, pronunciationTip: 'ち + ゅ kecil dibaca "cu/chu".', exampleWord: { kana: 'ちゅうごく', romaji: 'chuugoku', meaning: 'Tiongkok' }, confusables: ['chiyu', 'shu', 'ju'] },
  { id: 'h-cho', char: 'ちょ', romaji: 'cho', script: 'hiragana', category: 'yoon', row: 'cha', col: 4, pronunciationTip: 'ち + ょ kecil dibaca "co/cho".', exampleWord: { kana: 'ちょっと', romaji: 'chotto', meaning: 'sebentar / sedikit' }, confusables: ['chiyo', 'sho', 'jo'] },

  { id: 'h-nya', char: 'にゃ', romaji: 'nya', script: 'hiragana', category: 'yoon', row: 'nya', col: 0, pronunciationTip: 'に + ゃ kecil dibaca "nya".', exampleWord: { kana: 'にゃんこ', romaji: 'nyanko', meaning: 'kucing (ungkapan imut)' }, confusables: ['niya', 'mya', 'rya'] },
  { id: 'h-nyu', char: 'にゅ', romaji: 'nyu', script: 'hiragana', category: 'yoon', row: 'nya', col: 2, pronunciationTip: 'に + ゅ kecil dibaca "nyu".', exampleWord: { kana: 'ぎゅうにゅう', romaji: 'gyuunyuu', meaning: 'susu sapi' }, confusables: ['niyu', 'myu', 'ryu'] },
  { id: 'h-nyo', char: 'にょ', romaji: 'nyo', script: 'hiragana', category: 'yoon', row: 'nya', col: 4, pronunciationTip: 'に + ょ kecil dibaca "nyo".', exampleWord: { kana: 'にょうぼう', romaji: 'nyoubou', meaning: 'istri' }, confusables: ['niyo', 'myo', 'ryo'] },

  { id: 'h-hya', char: 'ひゃ', romaji: 'hya', script: 'hiragana', category: 'yoon', row: 'hya', col: 0, pronunciationTip: 'ひ + ゃ kecil dibaca "hya".', exampleWord: { kana: 'ひゃく', romaji: 'hyaku', meaning: 'seratus (100)' }, confusables: ['hiya', 'bya', 'pya'] },
  { id: 'h-hyu', char: 'ひゅ', romaji: 'hyu', script: 'hiragana', category: 'yoon', row: 'hya', col: 2, pronunciationTip: 'ひ + ゅ kecil dibaca "hyu".', exampleWord: { kana: 'ひゅうが', romaji: 'hyuuga', meaning: 'nama tempat (Hyuga)' }, confusables: ['hiyu', 'byu', 'pyu'] },
  { id: 'h-hyo', char: 'ひょ', romaji: 'hyo', script: 'hiragana', category: 'yoon', row: 'hya', col: 4, pronunciationTip: 'ひ + ょ kecil dibaca "hyo".', exampleWord: { kana: 'ひょう', romaji: 'hyou', meaning: 'tabel / macan tutul' }, confusables: ['hiyo', 'byo', 'pyo'] },

  { id: 'h-mya', char: 'みゃ', romaji: 'mya', script: 'hiragana', category: 'yoon', row: 'mya', col: 0, pronunciationTip: 'み + ゃ kecil dibaca "mya".', exampleWord: { kana: 'みゃく', romaji: 'myaku', meaning: 'denyut nadi' }, confusables: ['miya', 'nya', 'rya'] },
  { id: 'h-myu', char: 'みゅ', romaji: 'myu', script: 'hiragana', category: 'yoon', row: 'mya', col: 2, pronunciationTip: 'み + ゅ kecil dibaca "myu".', exampleWord: { kana: 'みゅーじっく', romaji: 'myuujikku', meaning: 'musik' }, confusables: ['miyu', 'nyu', 'ryu'] },
  { id: 'h-myo', char: 'みょ', romaji: 'myo', script: 'hiragana', category: 'yoon', row: 'mya', col: 4, pronunciationTip: 'み + ょ kecil dibaca "myo".', exampleWord: { kana: 'みょうじ', romaji: 'myouji', meaning: 'nama keluarga (marga)' }, confusables: ['miyo', 'nyo', 'ryo'] },

  { id: 'h-rya', char: 'りゃ', romaji: 'rya', script: 'hiragana', category: 'yoon', row: 'rya', col: 0, pronunciationTip: 'り + ゃ kecil dibaca "rya".', exampleWord: { kana: 'りゃくご', romaji: 'ryakugo', meaning: 'singkatan kata' }, confusables: ['riya', 'nya', 'mya'] },
  { id: 'h-ryu', char: 'りゅ', romaji: 'ryu', script: 'hiragana', category: 'yoon', row: 'rya', col: 2, pronunciationTip: 'り + ゅ kecil dibaca "ryu".', exampleWord: { kana: 'りゅうがく', romaji: 'ryuugaku', meaning: 'kuliah di luar negeri' }, confusables: ['riyu', 'nyu', 'myu'] },
  { id: 'h-ryo', char: 'りょ', romaji: 'ryo', script: 'hiragana', category: 'yoon', row: 'rya', col: 4, pronunciationTip: 'り + ょ kecil dibaca "ryo".', exampleWord: { kana: 'りょうり', romaji: 'ryouri', meaning: 'masakan' }, confusables: ['riyo', 'nyo', 'myo'] },

  { id: 'h-gya', char: 'ぎゃ', romaji: 'gya', script: 'hiragana', category: 'yoon', row: 'gya', col: 0, pronunciationTip: 'ぎ + ゃ kecil dibaca "gya".', exampleWord: { kana: 'ぎゃく', romaji: 'gyaku', meaning: 'kebalikan' }, confusables: ['kya', 'ja', 'bya'] },
  { id: 'h-gyu', char: 'ぎゅ', romaji: 'gyu', script: 'hiragana', category: 'yoon', row: 'gya', col: 2, pronunciationTip: 'ぎ + ゅ kecil dibaca "gyu".', exampleWord: { kana: 'ぎゅうにく', romaji: 'gyuuniku', meaning: 'daging sapi' }, confusables: ['kyu', 'ju', 'byu'] },
  { id: 'h-gyo', char: 'ぎょ', romaji: 'gyo', script: 'hiragana', category: 'yoon', row: 'gya', col: 4, pronunciationTip: 'ぎ + ょ kecil dibaca "gyo".', exampleWord: { kana: 'ぎょうざ', romaji: 'gyouza', meaning: 'gyoza' }, confusables: ['kyo', 'jo', 'byo'] },

  { id: 'h-ja', char: 'じゃ', romaji: 'ja', script: 'hiragana', category: 'yoon', row: 'ja', col: 0, pronunciationTip: 'じ + ゃ kecil dibaca "ja".', exampleWord: { kana: 'じゃあね', romaji: 'jaa ne', meaning: 'sampai jumpa' }, confusables: ['sha', 'cha', 'gya'] },
  { id: 'h-ju', char: 'じゅ', romaji: 'ju', script: 'hiragana', category: 'yoon', row: 'ja', col: 2, pronunciationTip: 'じ + ゅ kecil dibaca "ju".', exampleWord: { kana: 'じゅぎょう', romaji: 'jugyou', meaning: 'pelajaran kelas' }, confusables: ['shu', 'chu', 'gyu'] },
  { id: 'h-jo', char: 'じょ', romaji: 'jo', script: 'hiragana', category: 'yoon', row: 'ja', col: 4, pronunciationTip: 'じ + ょ kecil dibaca "jo".', exampleWord: { kana: 'じょうず', romaji: 'jouzu', meaning: 'mahir / pandai' }, confusables: ['sho', 'cho', 'gyo'] },

  { id: 'h-bya', char: 'びゃ', romaji: 'bya', script: 'hiragana', category: 'yoon', row: 'bya', col: 0, pronunciationTip: 'び + ゃ kecil dibaca "bya".', exampleWord: { kana: 'さんびゃく', romaji: 'sanbyaku', meaning: 'tiga ratus (300)' }, confusables: ['hya', 'pya', 'gya'] },
  { id: 'h-byu', char: 'びゅ', romaji: 'byu', script: 'hiragana', category: 'yoon', row: 'bya', col: 2, pronunciationTip: 'び + ゅ kecil dibaca "byu".', exampleWord: { kana: 'びゅうびゅう', romaji: 'byuubyuu', meaning: 'deru angin kencang' }, confusables: ['hyu', 'pyu', 'gyu'] },
  { id: 'h-byo', char: 'びょ', romaji: 'byo', script: 'hiragana', category: 'yoon', row: 'bya', col: 4, pronunciationTip: 'び + ょ kecil dibaca "byo".', exampleWord: { kana: 'びょういん', romaji: 'byouin', meaning: 'rumah sakit' }, confusables: ['hyo', 'pyo', 'gyo'] },

  { id: 'h-pya', char: 'ぴゃ', romaji: 'pya', script: 'hiragana', category: 'yoon', row: 'pya', col: 0, pronunciationTip: 'ぴ + ゃ kecil dibaca "pya".', exampleWord: { kana: 'ろっぴゃく', romaji: 'roppyaku', meaning: 'enam ratus (600)' }, confusables: ['bya', 'hya', 'kya'] },
  { id: 'h-pyu', char: 'ぴゅ', romaji: 'pyu', script: 'hiragana', category: 'yoon', row: 'pya', col: 2, pronunciationTip: 'ぴ + ゅ kecil dibaca "pyu".', exampleWord: { kana: 'ぴゅうぴゅう', romaji: 'pyuupyuu', meaning: 'suara angin bertiup' }, confusables: ['byu', 'hyu', 'kyu'] },
  { id: 'h-pyo', char: 'ぴょ', romaji: 'pyo', script: 'hiragana', category: 'yoon', row: 'pya', col: 4, pronunciationTip: 'ぴ + ょ kecil dibaca "pyo".', exampleWord: { kana: 'はっぴょう', romaji: 'happyou', meaning: 'presentasi / pengumuman' }, confusables: ['byo', 'hyo', 'kyo'] },
];

export const KATAKANA_ITEMS: KanaItem[] = [
  // === BASIC ===
  { id: 'k-a', char: 'ア', romaji: 'a', script: 'katakana', category: 'basic', row: 'a', col: 0, pronunciationTip: 'Dibaca "a". Sudut kanan atas tajam dengan satu garis turun melengkung.', exampleWord: { kana: 'アイス', romaji: 'aisu', meaning: 'es krim' }, confusables: ['ma', 'ya', 'o'] },
  { id: 'k-i', char: 'イ', romaji: 'i', script: 'katakana', category: 'basic', row: 'a', col: 1, pronunciationTip: 'Dibaca "i". Dua goresan miring dan tegak lurus.', exampleWord: { kana: 'インク', romaji: 'inku', meaning: 'tinta' }, confusables: ['to', 'ri', 'te'] },
  { id: 'k-u', char: 'ウ', romaji: 'u', script: 'katakana', category: 'basic', row: 'a', col: 2, pronunciationTip: 'Dibaca "u". Bentuknya mirip mahkota dengan garis tegak di atas.', exampleWord: { kana: 'ウサギ', romaji: 'usagi', meaning: 'kelinci' }, confusables: ['wa', 'fu', 'ra'] },
  { id: 'k-e', char: 'エ', romaji: 'e', script: 'katakana', category: 'basic', row: 'a', col: 3, pronunciationTip: 'Dibaca "e". Bentuknya persis seperti huruf kapital I.', exampleWord: { kana: 'エレベーター', romaji: 'erebeetaa', meaning: 'lift' }, confusables: ['ko', 'ni', 'yu'] },
  { id: 'k-o', char: 'オ', romaji: 'o', script: 'katakana', category: 'basic', row: 'a', col: 4, pronunciationTip: 'Dibaca "o". Mirip tanda plus dengan garis miring ke kiri.', exampleWord: { kana: 'オレンジ', romaji: 'orenji', meaning: 'jeruk' }, confusables: ['ho', 'a', 'na'] },

  // KA
  { id: 'k-ka', char: 'カ', romaji: 'ka', script: 'katakana', category: 'basic', row: 'ka', col: 0, pronunciationTip: 'Dibaca "ka". Sangat mirip Hiragana か tetapi lebih bersudut dan tanpa titik.', exampleWord: { kana: 'カメラ', romaji: 'kamera', meaning: 'kamera' }, confusables: ['ku', 'ke', 'ga'] },
  { id: 'k-ki', char: 'キ', romaji: 'ki', script: 'katakana', category: 'basic', row: 'ka', col: 1, pronunciationTip: 'Dibaca "ki". Dua garis miring sejajar dipotong satu garis diagonal.', exampleWord: { kana: 'キロ', romaji: 'kiro', meaning: 'kilogram / kilometer' }, confusables: ['sa', 'gi', 'chi'] },
  { id: 'k-ku', char: 'ク', romaji: 'ku', script: 'katakana', category: 'basic', row: 'ka', col: 2, pronunciationTip: 'Dibaca "ku". Mirip タ tetapi tanpa garis melintang di dalam.', exampleWord: { kana: 'クラス', romaji: 'kurasu', meaning: 'kelas' }, confusables: ['ta', 'ke', 'wa'] },
  { id: 'k-ke', char: 'ケ', romaji: 'ke', script: 'katakana', category: 'basic', row: 'ka', col: 3, pronunciationTip: 'Dibaca "ke".', exampleWord: { kana: 'ケーキ', romaji: 'keeki', meaning: 'kue' }, confusables: ['ku', 'ta', 'te'] },
  { id: 'k-ko', char: 'コ', romaji: 'ko', script: 'katakana', category: 'basic', row: 'ka', col: 4, pronunciationTip: 'Dibaca "ko". Bentuknya seperti kurung siku kanan ].', exampleWord: { kana: 'コーヒー', romaji: 'koohii', meaning: 'kopi' }, confusables: ['yu', 'yo', 'ni'] },

  // SA
  { id: 'k-sa', char: 'サ', romaji: 'sa', script: 'katakana', category: 'basic', row: 'sa', col: 0, pronunciationTip: 'Dibaca "sa". Garis kanan lebih panjang dan melengkung ke kiri.', exampleWord: { kana: 'サラダ', romaji: 'sarada', meaning: 'salad' }, confusables: ['se', 'ki', 'za'] },
  { id: 'k-shi', char: 'シ', romaji: 'shi', script: 'katakana', category: 'basic', row: 'sa', col: 1, pronunciationTip: 'Hati-hati! シ punya dua titik miring ke bawah dan goresan panjang naik dari bawah ke atas (senyum miring).', exampleWord: { kana: 'シャツ', romaji: 'shatsu', meaning: 'kemeja' }, confusables: ['tsu', 'n', 'so'] },
  { id: 'k-su', char: 'ス', romaji: 'su', script: 'katakana', category: 'basic', row: 'sa', col: 2, pronunciationTip: 'Dibaca "su".', exampleWord: { kana: 'スプーン', romaji: 'supuun', meaning: 'sendok' }, confusables: ['nu', 'fu', 'zu'] },
  { id: 'k-se', char: 'セ', romaji: 'se', script: 'katakana', category: 'basic', row: 'sa', col: 3, pronunciationTip: 'Dibaca "se". Bentuknya sangat mirip Hiragana せ dengan sudut lebih tegas.', exampleWord: { kana: 'セーター', romaji: 'seetaa', meaning: 'sweter' }, confusables: ['sa', 'ze', 'te'] },
  { id: 'k-so', char: 'ソ', romaji: 'so', script: 'katakana', category: 'basic', row: 'sa', col: 4, pronunciationTip: 'Hati-hati! ソ punya satu titik tegak di kiri dan garis panjang turun dari kanan atas. Jangan tertukar dengan ン.', exampleWord: { kana: 'ソファー', romaji: 'sofaa', meaning: 'sofa' }, confusables: ['n', 'shi', 'tsu'] },

  // TA
  { id: 'k-ta', char: 'タ', romaji: 'ta', script: 'katakana', category: 'basic', row: 'ta', col: 0, pronunciationTip: 'Dibaca "ta". Seperti ク dengan tambahan satu garis kecil di tengah.', exampleWord: { kana: 'タクシー', romaji: 'takushii', meaning: 'taksi' }, confusables: ['ku', 'nu', 'da'] },
  { id: 'k-chi', char: 'チ', romaji: 'chi', script: 'katakana', category: 'basic', row: 'ta', col: 1, pronunciationTip: 'Dibaca "chi". Garis vertikal di tengah melengkung ke kiri di bawah.', exampleWord: { kana: 'チーズ', romaji: 'chiizu', meaning: 'keju' }, confusables: ['te', 'ki', 'na'] },
  { id: 'k-tsu', char: 'ツ', romaji: 'tsu', script: 'katakana', category: 'basic', row: 'ta', col: 2, pronunciationTip: 'Hati-hati! ツ punya dua titik hampir tegak sejajar di atas dan garis panjang turun dari kanan atas ke kiri bawah.', exampleWord: { kana: 'ツアー', romaji: 'tsuaa', meaning: 'tur wisata' }, confusables: ['shi', 'so', 'n'] },
  { id: 'k-te', char: 'テ', romaji: 'te', script: 'katakana', category: 'basic', row: 'ta', col: 3, pronunciationTip: 'Dibaca "te".', exampleWord: { kana: 'テレビ', romaji: 'terebi', meaning: 'televisi' }, confusables: ['chi', 'ra', 'de'] },
  { id: 'k-to', char: 'ト', romaji: 'to', script: 'katakana', category: 'basic', row: 'ta', col: 4, pronunciationTip: 'Dibaca "to". Garis tegak lurus dengan cabang kecil miring ke kanan.', exampleWord: { kana: 'トマト', romaji: 'tomato', meaning: 'tomat' }, confusables: ['i', 'do', 're'] },

  // NA
  { id: 'k-na', char: 'ナ', romaji: 'na', script: 'katakana', category: 'basic', row: 'na', col: 0, pronunciationTip: 'Dibaca "na". Seperti tanda tambah yang sedikit melengkung di bawah.', exampleWord: { kana: 'ナイフ', romaji: 'naifu', meaning: 'pisau' }, confusables: ['me', 'o', 'chi'] },
  { id: 'k-ni', char: 'ニ', romaji: 'ni', script: 'katakana', category: 'basic', row: 'na', col: 1, pronunciationTip: 'Dibaca "ni". Dua garis horizontal (bawah lebih panjang).', exampleWord: { kana: 'ニュース', romaji: 'nyuusu', meaning: 'berita' }, confusables: ['ko', 'e', 'mi'] },
  { id: 'k-nu', char: 'ヌ', romaji: 'nu', script: 'katakana', category: 'basic', row: 'na', col: 2, pronunciationTip: 'Dibaca "nu". Mirip フ tetapi ada garis menyilang.', exampleWord: { kana: 'カヌー', romaji: 'kanuu', meaning: 'kano' }, confusables: ['su', 'ta', 'fu'] },
  { id: 'k-ne', char: 'ネ', romaji: 'ne', script: 'katakana', category: 'basic', row: 'na', col: 3, pronunciationTip: 'Dibaca "ne".', exampleWord: { kana: 'ネクタイ', romaji: 'nekutai', meaning: 'dasi' }, confusables: ['ho', 'o', 'nu'] },
  { id: 'k-no', char: 'ノ', romaji: 'no', script: 'katakana', category: 'basic', row: 'na', col: 4, pronunciationTip: 'Dibaca "no". Satu garis diagonal miring dari kanan atas ke kiri bawah.', exampleWord: { kana: 'ノート', romaji: 'nooto', meaning: 'buku catatan' }, confusables: ['me', 'ku', 'so'] },

  // HA
  { id: 'k-ha', char: 'ハ', romaji: 'ha', script: 'katakana', category: 'basic', row: 'ha', col: 0, pronunciationTip: 'Dibaca "ha". Dua garis miring membuka ke luar seperti atap.', exampleWord: { kana: 'ハンバーガー', romaji: 'hanbaagaa', meaning: 'hamburger' }, confusables: ['ba', 'pa', 'ho'] },
  { id: 'k-hi', char: 'ヒ', romaji: 'hi', script: 'katakana', category: 'basic', row: 'ha', col: 1, pronunciationTip: 'Dibaca "hi".', exampleWord: { kana: 'ヒント', romaji: 'hinto', meaning: 'petunjuk' }, confusables: ['bi', 'pi', 'se'] },
  { id: 'k-fu', char: 'フ', romaji: 'fu', altRomaji: ['hu'], script: 'katakana', category: 'basic', row: 'ha', col: 2, pronunciationTip: 'Dibaca "fu". Satu sudut tegas di kanan atas.', exampleWord: { kana: 'フォーク', romaji: 'fooku', meaning: 'garpu' }, confusables: ['wa', 'u', 'ra'] },
  { id: 'k-he', char: 'ヘ', romaji: 'he', script: 'katakana', category: 'basic', row: 'ha', col: 3, pronunciationTip: 'Dibaca "he". Bentuknya identik dengan Hiragana へ.', exampleWord: { kana: 'ヘリコプター', romaji: 'herikoputaa', meaning: 'helikopter' }, confusables: ['be', 'pe', 'ha'] },
  { id: 'k-ho', char: 'ホ', romaji: 'ho', script: 'katakana', category: 'basic', row: 'ha', col: 4, pronunciationTip: 'Dibaca "ho". Bentuknya seperti salib dengan dua kaki di kiri-kanan.', exampleWord: { kana: 'ホテル', romaji: 'hoteru', meaning: 'hotel' }, confusables: ['o', 'ne', 'bo'] },

  // MA
  { id: 'k-ma', char: 'マ', romaji: 'ma', script: 'katakana', category: 'basic', row: 'ma', col: 0, pronunciationTip: 'Dibaca "ma".', exampleWord: { kana: 'マップ', romaji: 'mappu', meaning: 'peta' }, confusables: ['a', 'mu', 'ya'] },
  { id: 'k-mi', char: 'ミ', romaji: 'mi', script: 'katakana', category: 'basic', row: 'ma', col: 1, pronunciationTip: 'Dibaca "mi". Tiga garis sejajar miring ke bawah kanan.', exampleWord: { kana: 'ミルク', romaji: 'miruku', meaning: 'susu' }, confusables: ['ni', 'shi', 'ko'] },
  { id: 'k-mu', char: 'ム', romaji: 'mu', script: 'katakana', category: 'basic', row: 'ma', col: 2, pronunciationTip: 'Dibaca "mu". Bentuknya mirip segitiga tidak lengkap.', exampleWord: { kana: 'ゲーム', romaji: 'geemu', meaning: 'permainan (game)' }, confusables: ['ma', 'ro', 'fu'] },
  { id: 'k-me', char: 'メ', romaji: 'me', script: 'katakana', category: 'basic', row: 'ma', col: 3, pronunciationTip: 'Dibaca "me". Seperti tanda silang X miring.', exampleWord: { kana: 'メモ', romaji: 'memo', meaning: 'catatan memo' }, confusables: ['na', 'no', 'nu'] },
  { id: 'k-mo', char: 'モ', romaji: 'mo', script: 'katakana', category: 'basic', row: 'ma', col: 4, pronunciationTip: 'Dibaca "mo". Sangat mirip Hiragana も tetapi bersudut kotak.', exampleWord: { kana: 'モデル', romaji: 'moderu', meaning: 'model' }, confusables: ['ma', 'ni', 'te'] },

  // YA
  { id: 'k-ya', char: 'ヤ', romaji: 'ya', script: 'katakana', category: 'basic', row: 'ya', col: 0, pronunciationTip: 'Dibaca "ya". Mirip Hiragana や tanpa titik di kanan.', exampleWord: { kana: 'ヤシ', romaji: 'yashi', meaning: 'pohon kelapa' }, confusables: ['a', 'ma', 'ka'] },
  { id: 'k-yu', char: 'ユ', romaji: 'yu', script: 'katakana', category: 'basic', row: 'ya', col: 2, pronunciationTip: 'Dibaca "yu". Mirip コ dengan garis bawah memanjang ke kanan.', exampleWord: { kana: 'ユニフォーム', romaji: 'yunifoomu', meaning: 'seragam' }, confusables: ['ko', 'yo', 'e'] },
  { id: 'k-yo', char: 'ヨ', romaji: 'yo', script: 'katakana', category: 'basic', row: 'ya', col: 4, pronunciationTip: 'Dibaca "yo". Seperti huruf E terbalik menghadap kiri.', exampleWord: { kana: 'ヨーグルト', romaji: 'yooguruto', meaning: 'yogurt' }, confusables: ['ko', 'yu', 'e'] },

  // RA
  { id: 'k-ra', char: 'ラ', romaji: 'ra', script: 'katakana', category: 'basic', row: 'ra', col: 0, pronunciationTip: 'Dibaca "ra". Garis horizontal pendek di atas sudut フ.', exampleWord: { kana: 'ラジオ', romaji: 'rajio', meaning: 'radio' }, confusables: ['fu', 'u', 'te'] },
  { id: 'k-ri', char: 'リ', romaji: 'ri', script: 'katakana', category: 'basic', row: 'ra', col: 1, pronunciationTip: 'Dibaca "ri". Sangat mirip Hiragana り, garis kanan lurus turun melengkung.', exampleWord: { kana: 'リスト', romaji: 'risuto', meaning: 'daftar' }, confusables: ['i', 're', 'ru'] },
  { id: 'k-ru', char: 'ル', romaji: 'ru', script: 'katakana', category: 'basic', row: 'ra', col: 2, pronunciationTip: 'Dibaca "ru". Dua kaki membuka di bawah.', exampleWord: { kana: 'ルール', romaji: 'ruuru', meaning: 'aturan' }, confusables: ['re', 'ri', 'ha'] },
  { id: 'k-re', char: 'レ', romaji: 're', script: 'katakana', category: 'basic', row: 'ra', col: 3, pronunciationTip: 'Dibaca "re". Satu goresan tajam seperti tanda centang.', exampleWord: { kana: 'レストラン', romaji: 'resutoran', meaning: 'restoran' }, confusables: ['ru', 'ro', 'ri'] },
  { id: 'k-ro', char: 'ロ', romaji: 'ro', script: 'katakana', category: 'basic', row: 'ra', col: 4, pronunciationTip: 'Dibaca "ro". Bentuk persegi sederhana.', exampleWord: { kana: 'ロボット', romaji: 'robotto', meaning: 'robot' }, confusables: ['ko', 'mu', 'ru'] },

  // WA & N
  { id: 'k-wa', char: 'ワ', romaji: 'wa', script: 'katakana', category: 'basic', row: 'wa', col: 0, pronunciationTip: 'Dibaca "wa". Mirip ウ tetapi tanpa garis tegak kecil di atas.', exampleWord: { kana: 'ワイン', romaji: 'wain', meaning: 'anggur (wine)' }, confusables: ['u', 'fu', 'ku'] },
  { id: 'k-wo', char: 'ヲ', romaji: 'wo', altRomaji: ['o'], script: 'katakana', category: 'basic', row: 'wa', col: 4, pronunciationTip: 'Dibaca "wo/o". Jarang dipakai dalam Katakana sehari-hari.', exampleWord: { kana: 'ヲタク', romaji: 'wotaku', meaning: 'otaku (gaya lama)' }, confusables: ['ra', 'wa', 'n'] },
  { id: 'k-n', char: 'ン', romaji: 'n', script: 'katakana', category: 'basic', row: 'n', col: 0, pronunciationTip: 'Hati-hati! ン punya satu titik horizontal dan garis naik dari bawah ke atas. Jangan tertukar dengan ソ.', exampleWord: { kana: 'パン', romaji: 'pan', meaning: 'roti' }, confusables: ['so', 'shi', 'tsu'] },

  // === DAKUTEN ===
  { id: 'k-ga', char: 'ガ', romaji: 'ga', script: 'katakana', category: 'dakuten', row: 'ga', col: 0, pronunciationTip: 'カ + dakuten (゛) menjadi "ga".', exampleWord: { kana: 'ガラス', romaji: 'garasu', meaning: 'kaca' }, confusables: ['ka', 'za', 'da'] },
  { id: 'k-gi', char: 'ギ', romaji: 'gi', script: 'katakana', category: 'dakuten', row: 'ga', col: 1, pronunciationTip: 'キ + dakuten (゛) menjadi "gi".', exampleWord: { kana: 'ギター', romaji: 'gitaa', meaning: 'gitar' }, confusables: ['ki', 'ji', 'bi'] },
  { id: 'k-gu', char: 'グ', romaji: 'gu', script: 'katakana', category: 'dakuten', row: 'ga', col: 2, pronunciationTip: 'ク + dakuten (゛) menjadi "gu".', exampleWord: { kana: 'グラス', romaji: 'gurasu', meaning: 'gelas' }, confusables: ['ku', 'zu', 'bu'] },
  { id: 'k-ge', char: 'ゲ', romaji: 'ge', script: 'katakana', category: 'dakuten', row: 'ga', col: 3, pronunciationTip: 'ケ + dakuten (゛) menjadi "ge".', exampleWord: { kana: 'ゲーム', romaji: 'geemu', meaning: 'permainan' }, confusables: ['ke', 'ze', 'de'] },
  { id: 'k-go', char: 'ゴ', romaji: 'go', script: 'katakana', category: 'dakuten', row: 'ga', col: 4, pronunciationTip: 'コ + dakuten (゛) menjadi "go".', exampleWord: { kana: 'ゴミ', romaji: 'gomi', meaning: 'sampah' }, confusables: ['ko', 'zo', 'do'] },

  { id: 'k-za', char: 'ザ', romaji: 'za', script: 'katakana', category: 'dakuten', row: 'za', col: 0, pronunciationTip: 'サ + dakuten (゛) menjadi "za".', exampleWord: { kana: 'ピザ', romaji: 'piza', meaning: 'pizza' }, confusables: ['sa', 'ga', 'da'] },
  { id: 'k-ji', char: 'ジ', romaji: 'ji', script: 'katakana', category: 'dakuten', row: 'za', col: 1, pronunciationTip: 'シ + dakuten (゛) menjadi "ji".', exampleWord: { kana: 'ジュース', romaji: 'juusu', meaning: 'jus' }, confusables: ['shi', 'gi', 'bi'] },
  { id: 'k-zu', char: 'ズ', romaji: 'zu', script: 'katakana', category: 'dakuten', row: 'za', col: 2, pronunciationTip: 'ス + dakuten (゛) menjadi "zu".', exampleWord: { kana: 'チーズ', romaji: 'chiizu', meaning: 'keju' }, confusables: ['su', 'gu', 'bu'] },
  { id: 'k-ze', char: 'ゼ', romaji: 'ze', script: 'katakana', category: 'dakuten', row: 'za', col: 3, pronunciationTip: 'セ + dakuten (゛) menjadi "ze".', exampleWord: { kana: 'ゼロ', romaji: 'zero', meaning: 'nol (0)' }, confusables: ['se', 'ge', 'de'] },
  { id: 'k-zo', char: 'ゾ', romaji: 'zo', script: 'katakana', category: 'dakuten', row: 'za', col: 4, pronunciationTip: 'ソ + dakuten (゛) menjadi "zo".', exampleWord: { kana: 'ゾーン', romaji: 'zoon', meaning: 'zona' }, confusables: ['so', 'go', 'do'] },

  { id: 'k-da', char: 'ダ', romaji: 'da', script: 'katakana', category: 'dakuten', row: 'da', col: 0, pronunciationTip: 'タ + dakuten (゛) menjadi "da".', exampleWord: { kana: 'ダンス', romaji: 'dansu', meaning: 'tarian' }, confusables: ['ta', 'ga', 'za'] },
  { id: 'k-di', char: 'ヂ', romaji: 'ji', altRomaji: ['di', 'dji'], script: 'katakana', category: 'dakuten', row: 'da', col: 1, pronunciationTip: 'チ + dakuten (゛), dibaca "ji". Sangat jarang dipakai.', exampleWord: { kana: 'ハナヂ', romaji: 'hanaji', meaning: 'mimisan' }, confusables: ['chi', 'gi', 'bi'] },
  { id: 'k-du', char: 'ヅ', romaji: 'zu', altRomaji: ['du', 'dzu'], script: 'katakana', category: 'dakuten', row: 'da', col: 2, pronunciationTip: 'ツ + dakuten (゛), dibaca "zu".', exampleWord: { kana: 'カンヅメ', romaji: 'kanzume', meaning: 'makanan kaleng' }, confusables: ['tsu', 'gu', 'bu'] },
  { id: 'k-de', char: 'デ', romaji: 'de', script: 'katakana', category: 'dakuten', row: 'da', col: 3, pronunciationTip: 'テ + dakuten (゛) menjadi "de".', exampleWord: { kana: 'データ', romaji: 'deeta', meaning: 'data' }, confusables: ['te', 'ge', 'ze'] },
  { id: 'k-do', char: 'ド', romaji: 'do', script: 'katakana', category: 'dakuten', row: 'da', col: 4, pronunciationTip: 'ト + dakuten (゛) menjadi "do".', exampleWord: { kana: 'ドア', romaji: 'doa', meaning: 'pintu' }, confusables: ['to', 'go', 'zo'] },

  { id: 'k-ba', char: 'バ', romaji: 'ba', script: 'katakana', category: 'dakuten', row: 'ba', col: 0, pronunciationTip: 'ハ + dakuten (゛) menjadi "ba".', exampleWord: { kana: 'バス', romaji: 'basu', meaning: 'bus' }, confusables: ['ha', 'pa', 'da'] },
  { id: 'k-bi', char: 'ビ', romaji: 'bi', script: 'katakana', category: 'dakuten', row: 'ba', col: 1, pronunciationTip: 'ヒ + dakuten (゛) menjadi "bi".', exampleWord: { kana: 'ビール', romaji: 'biiru', meaning: 'bir' }, confusables: ['hi', 'pi', 'gi'] },
  { id: 'k-bu', char: 'ブ', romaji: 'bu', script: 'katakana', category: 'dakuten', row: 'ba', col: 2, pronunciationTip: 'フ + dakuten (゛) menjadi "bu".', exampleWord: { kana: 'テーブル', romaji: 'teeburu', meaning: 'meja' }, confusables: ['fu', 'pu', 'gu'] },
  { id: 'k-be', char: 'ベ', romaji: 'be', script: 'katakana', category: 'dakuten', row: 'ba', col: 3, pronunciationTip: 'ヘ + dakuten (゛) menjadi "be".', exampleWord: { kana: 'ベッド', romaji: 'beddo', meaning: 'tempat tidur' }, confusables: ['he', 'pe', 'de'] },
  { id: 'k-bo', char: 'ボ', romaji: 'bo', script: 'katakana', category: 'dakuten', row: 'ba', col: 4, pronunciationTip: 'ホ + dakuten (゛) menjadi "bo".', exampleWord: { kana: 'ボール', romaji: 'booru', meaning: 'bola' }, confusables: ['ho', 'po', 'go'] },

  // === HANDAKUTEN ===
  { id: 'k-pa', char: 'パ', romaji: 'pa', script: 'katakana', category: 'handakuten', row: 'pa', col: 0, pronunciationTip: 'ハ + handakuten (゜) menjadi "pa".', exampleWord: { kana: 'パン', romaji: 'pan', meaning: 'roti' }, confusables: ['ha', 'ba', 'ma'] },
  { id: 'k-pi', char: 'ピ', romaji: 'pi', script: 'katakana', category: 'handakuten', row: 'pa', col: 1, pronunciationTip: 'ヒ + handakuten (゜) menjadi "pi".', exampleWord: { kana: 'ピアノ', romaji: 'piano', meaning: 'piano' }, confusables: ['hi', 'bi', 'mi'] },
  { id: 'k-pu', char: 'プ', romaji: 'pu', script: 'katakana', category: 'handakuten', row: 'pa', col: 2, pronunciationTip: 'フ + handakuten (゜) menjadi "pu".', exampleWord: { kana: 'プレゼント', romaji: 'purezento', meaning: 'hadiah' }, confusables: ['fu', 'bu', 'mu'] },
  { id: 'k-pe', char: 'ペ', romaji: 'pe', script: 'katakana', category: 'handakuten', row: 'pa', col: 3, pronunciationTip: 'ヘ + handakuten (゜) menjadi "pe".', exampleWord: { kana: 'ペン', romaji: 'pen', meaning: 'pulpen' }, confusables: ['he', 'be', 'me'] },
  { id: 'k-po', char: 'ポ', romaji: 'po', script: 'katakana', category: 'handakuten', row: 'pa', col: 4, pronunciationTip: 'ホ + handakuten (゜) menjadi "po".', exampleWord: { kana: 'ポスト', romaji: 'posuto', meaning: 'kotak pos' }, confusables: ['ho', 'bo', 'mo'] },

  // === YOON ===
  { id: 'k-kya', char: 'キャ', romaji: 'kya', script: 'katakana', category: 'yoon', row: 'kya', col: 0, pronunciationTip: 'キ + ャ kecil dibaca "kya".', exampleWord: { kana: 'キャンプ', romaji: 'kyanpu', meaning: 'berkemah' }, confusables: ['kiya', 'gya', 'sha'] },
  { id: 'k-kyu', char: 'キュ', romaji: 'kyu', script: 'katakana', category: 'yoon', row: 'kya', col: 2, pronunciationTip: 'キ + ュ kecil dibaca "kyu".', exampleWord: { kana: 'キュー', romaji: 'kyuu', meaning: 'antrean / isyarat' }, confusables: ['kiyu', 'gyu', 'shu'] },
  { id: 'k-kyo', char: 'キョ', romaji: 'kyo', script: 'katakana', category: 'yoon', row: 'kya', col: 4, pronunciationTip: 'キ + ョ kecil dibaca "kyo".', exampleWord: { kana: 'キョウ', romaji: 'kyou', meaning: 'hari ini (gaya katakana)' }, confusables: ['kiyo', 'gyo', 'sho'] },

  { id: 'k-sha', char: 'シャ', romaji: 'sha', script: 'katakana', category: 'yoon', row: 'sha', col: 0, pronunciationTip: 'シ + ャ kecil dibaca "sha".', exampleWord: { kana: 'シャツ', romaji: 'shatsu', meaning: 'kemeja' }, confusables: ['shiya', 'cha', 'ja'] },
  { id: 'k-shu', char: 'シュ', romaji: 'shu', script: 'katakana', category: 'yoon', row: 'sha', col: 2, pronunciationTip: 'シ + ュ kecil dibaca "shu".', exampleWord: { kana: 'ジュース', romaji: 'juusu', meaning: 'jus' }, confusables: ['shiyu', 'chu', 'ju'] },
  { id: 'k-sho', char: 'ショ', romaji: 'sho', script: 'katakana', category: 'yoon', row: 'sha', col: 4, pronunciationTip: 'シ + ョ kecil dibaca "sho".', exampleWord: { kana: 'ショッピング', romaji: 'shoppingu', meaning: 'belanja' }, confusables: ['shiyo', 'cho', 'jo'] },

  { id: 'k-cha', char: 'チャ', romaji: 'cha', script: 'katakana', category: 'yoon', row: 'cha', col: 0, pronunciationTip: 'チ + ャ kecil dibaca "cha".', exampleWord: { kana: 'チャンス', romaji: 'chansu', meaning: 'kesempatan' }, confusables: ['chiya', 'sha', 'ja'] },
  { id: 'k-chu', char: 'チュ', romaji: 'chu', script: 'katakana', category: 'yoon', row: 'cha', col: 2, pronunciationTip: 'チ + ュ kecil dibaca "chu".', exampleWord: { kana: 'チューリップ', romaji: 'chuurippu', meaning: 'bunga tulip' }, confusables: ['chiyu', 'shu', 'ju'] },
  { id: 'k-cho', char: 'チョ', romaji: 'cho', script: 'katakana', category: 'yoon', row: 'cha', col: 4, pronunciationTip: 'チ + ョ kecil dibaca "cho".', exampleWord: { kana: 'チョコレート', romaji: 'chokoreeto', meaning: 'cokelat' }, confusables: ['chiyo', 'sho', 'jo'] },

  { id: 'k-nya', char: 'ニャ', romaji: 'nya', script: 'katakana', category: 'yoon', row: 'nya', col: 0, pronunciationTip: 'ニ + ャ kecil dibaca "nya".', exampleWord: { kana: 'ニャー', romaji: 'nyaa', meaning: 'suara kucing' }, confusables: ['niya', 'mya', 'rya'] },
  { id: 'k-nyu', char: 'ニュ', romaji: 'nyu', script: 'katakana', category: 'yoon', row: 'nya', col: 2, pronunciationTip: 'ニ + ュ kecil dibaca "nyu".', exampleWord: { kana: 'ニュース', romaji: 'nyuusu', meaning: 'berita' }, confusables: ['niyu', 'myu', 'ryu'] },
  { id: 'k-nyo', char: 'ニョ', romaji: 'nyo', script: 'katakana', category: 'yoon', row: 'nya', col: 4, pronunciationTip: 'ニ + ョ kecil dibaca "nyo".', exampleWord: { kana: 'ニョッキ', romaji: 'nyokki', meaning: 'gnocchi' }, confusables: ['niyo', 'myo', 'ryo'] },

  { id: 'k-hya', char: 'ヒャ', romaji: 'hya', script: 'katakana', category: 'yoon', row: 'hya', col: 0, pronunciationTip: 'ヒ + ャ kecil dibaca "hya".', exampleWord: { kana: 'ヒャク', romaji: 'hyaku', meaning: 'seratus' }, confusables: ['hiya', 'bya', 'pya'] },
  { id: 'k-hyu', char: 'ヒュ', romaji: 'hyu', script: 'katakana', category: 'yoon', row: 'hya', col: 2, pronunciationTip: 'ヒ + ュ kecil dibaca "hyu".', exampleWord: { kana: 'ヒューマン', romaji: 'hyuuman', meaning: 'manusia' }, confusables: ['hiyu', 'byu', 'pyu'] },
  { id: 'k-hyo', char: 'ヒョ', romaji: 'hyo', script: 'katakana', category: 'yoon', row: 'hya', col: 4, pronunciationTip: 'ヒ + ョ kecil dibaca "hyo".', exampleWord: { kana: 'ヒョウ', romaji: 'hyou', meaning: 'macan tutul' }, confusables: ['hiyo', 'byo', 'pyo'] },

  { id: 'k-mya', char: 'ミャ', romaji: 'mya', script: 'katakana', category: 'yoon', row: 'mya', col: 0, pronunciationTip: 'ミ + ャ kecil dibaca "mya".', exampleWord: { kana: 'ミャンマー', romaji: 'myanmaa', meaning: 'Myanmar' }, confusables: ['miya', 'nya', 'rya'] },
  { id: 'k-myu', char: 'ミュ', romaji: 'myu', script: 'katakana', category: 'yoon', row: 'mya', col: 2, pronunciationTip: 'ミ + ュ kecil dibaca "myu".', exampleWord: { kana: 'ミュージック', romaji: 'myuujikku', meaning: 'musik' }, confusables: ['miyu', 'nyu', 'ryu'] },
  { id: 'k-myo', char: 'ミョ', romaji: 'myo', script: 'katakana', category: 'yoon', row: 'mya', col: 4, pronunciationTip: 'ミ + ョ kecil dibaca "myo".', exampleWord: { kana: 'ミョウガ', romaji: 'myouga', meaning: 'jahe Jepang' }, confusables: ['miyo', 'nyo', 'ryo'] },

  { id: 'k-rya', char: 'リャ', romaji: 'rya', script: 'katakana', category: 'yoon', row: 'rya', col: 0, pronunciationTip: 'リ + ャ kecil dibaca "rya".', exampleWord: { kana: 'リャク', romaji: 'ryaku', meaning: 'singkatan' }, confusables: ['riya', 'nya', 'mya'] },
  { id: 'k-ryu', char: 'リュ', romaji: 'ryu', script: 'katakana', category: 'yoon', row: 'rya', col: 2, pronunciationTip: 'リ + ュ kecil dibaca "ryu".', exampleWord: { kana: 'リュック', romaji: 'ryukku', meaning: 'ransel' }, confusables: ['riyu', 'nyu', 'myu'] },
  { id: 'k-ryo', char: 'リョ', romaji: 'ryo', script: 'katakana', category: 'yoon', row: 'rya', col: 4, pronunciationTip: 'リ + ョ kecil dibaca "ryo".', exampleWord: { kana: 'リョウリ', romaji: 'ryouri', meaning: 'masakan' }, confusables: ['riyo', 'nyo', 'myo'] },

  { id: 'k-gya', char: 'ギャ', romaji: 'gya', script: 'katakana', category: 'yoon', row: 'gya', col: 0, pronunciationTip: 'ギ + ャ kecil dibaca "gya".', exampleWord: { kana: 'ギャラリー', romaji: 'gyararii', meaning: 'galeri' }, confusables: ['kya', 'ja', 'bya'] },
  { id: 'k-gyu', char: 'ギュ', romaji: 'gyu', script: 'katakana', category: 'yoon', row: 'gya', col: 2, pronunciationTip: 'ギ + ュ kecil dibaca "gyu".', exampleWord: { kana: 'ギュウニュウ', romaji: 'gyuunyuu', meaning: 'susu' }, confusables: ['kyu', 'ju', 'byu'] },
  { id: 'k-gyo', char: 'ギョ', romaji: 'gyo', script: 'katakana', category: 'yoon', row: 'gya', col: 4, pronunciationTip: 'ギ + ョ kecil dibaca "gyo".', exampleWord: { kana: 'ギョウザ', romaji: 'gyouza', meaning: 'gyoza' }, confusables: ['kyo', 'jo', 'byo'] },

  { id: 'k-ja', char: 'ジャ', romaji: 'ja', script: 'katakana', category: 'yoon', row: 'ja', col: 0, pronunciationTip: 'ジ + ャ kecil dibaca "ja".', exampleWord: { kana: 'ジャム', romaji: 'jamu', meaning: 'selai' }, confusables: ['sha', 'cha', 'gya'] },
  { id: 'k-ju', char: 'ジュ', romaji: 'ju', script: 'katakana', category: 'yoon', row: 'ja', col: 2, pronunciationTip: 'ジ + ュ kecil dibaca "ju".', exampleWord: { kana: 'ジュース', romaji: 'juusu', meaning: 'jus' }, confusables: ['shu', 'chu', 'gyu'] },
  { id: 'k-jo', char: 'ジョ', romaji: 'jo', script: 'katakana', category: 'yoon', row: 'ja', col: 4, pronunciationTip: 'ジ + ョ kecil dibaca "jo".', exampleWord: { kana: 'ジョギング', romaji: 'jogingu', meaning: 'jogging' }, confusables: ['sho', 'cho', 'gyo'] },

  { id: 'k-bya', char: 'ビャ', romaji: 'bya', script: 'katakana', category: 'yoon', row: 'bya', col: 0, pronunciationTip: 'ビ + ャ kecil dibaca "bya".', exampleWord: { kana: 'サンビャク', romaji: 'sanbyaku', meaning: 'tiga ratus' }, confusables: ['hya', 'pya', 'gya'] },
  { id: 'k-byu', char: 'ビュ', romaji: 'byu', script: 'katakana', category: 'yoon', row: 'bya', col: 2, pronunciationTip: 'ビ + ュ kecil dibaca "byu".', exampleWord: { kana: 'ビュー', romaji: 'byuu', meaning: 'pemandangan (view)' }, confusables: ['hyu', 'pyu', 'gyu'] },
  { id: 'k-byo', char: 'ビョ', romaji: 'byo', script: 'katakana', category: 'yoon', row: 'bya', col: 4, pronunciationTip: 'ビ + ョ kecil dibaca "byo".', exampleWord: { kana: 'ビョウキ', romaji: 'byouki', meaning: 'sakit' }, confusables: ['hyo', 'pyo', 'gyo'] },

  { id: 'k-pya', char: 'ピャ', romaji: 'pya', script: 'katakana', category: 'yoon', row: 'pya', col: 0, pronunciationTip: 'ピ + ャ kecil dibaca "pya".', exampleWord: { kana: 'ロッピャク', romaji: 'roppyaku', meaning: 'enam ratus' }, confusables: ['bya', 'hya', 'kya'] },
  { id: 'k-pyu', char: 'ピュ', romaji: 'pyu', script: 'katakana', category: 'yoon', row: 'pya', col: 2, pronunciationTip: 'ピ + ュ kecil dibaca "pyu".', exampleWord: { kana: 'コンピュータ', romaji: 'konpyuuta', meaning: 'komputer' }, confusables: ['byu', 'hyu', 'kyu'] },
  { id: 'k-pyo', char: 'ピョ', romaji: 'pyo', script: 'katakana', category: 'yoon', row: 'pya', col: 4, pronunciationTip: 'ピ + ょ kecil dibaca "pyo".', exampleWord: { kana: 'ピョンヤン', romaji: 'pyonyan', meaning: 'Pyongyang' }, confusables: ['byo', 'hyo', 'kyo'] },
];

export const SPECIAL_RULES: SpecialRuleExample[] = [
  {
    id: 'rule-h-sokuon',
    title: 'Konsonan Ganda (Sokuon っ)',
    script: 'hiragana',
    ruleType: 'sokuon',
    symbol: 'っ',
    shortDesc: 'Huruf "tsu" kecil (っ) menggandakan konsonan huruf berikutnya dan memberi jeda singkat sebelum diucapkan.',
    examples: [
      { kana: 'きって', romaji: 'kitte', meaning: 'perangko', highlight: 'っ + て = tte' },
      { kana: 'ざっし', romaji: 'zasshi', meaning: 'majalah', highlight: 'っ + し = sshi' },
      { kana: 'きっぷ', romaji: 'kippu', meaning: 'tiket', highlight: 'っ + ぷ = ppu' },
      { kana: 'がっこう', romaji: 'gakkou', meaning: 'sekolah', highlight: 'っ + こ = kko' },
    ],
  },
  {
    id: 'rule-h-long',
    title: 'Vokal Panjang Hiragana',
    script: 'hiragana',
    ruleType: 'long_vowel',
    symbol: 'あ / い / う / え / お',
    shortDesc: 'Tambahan vokal di belakang huruf memperpanjang bunyi vokal selama 2 ketukan. Bunyi "e" panjang biasa ditulis えい, dan "o" panjang biasa ditulis おう.',
    examples: [
      { kana: 'おかあさん', romaji: 'okaasan', meaning: 'ibu', highlight: 'か + あ = kaa' },
      { kana: 'おにいさん', romaji: 'oniisan', meaning: 'kakak laki-laki', highlight: 'に + い = nii' },
      { kana: 'くうこう', romaji: 'kuukou', meaning: 'bandara', highlight: 'く + う = kuu, こ + う = kou' },
      { kana: 'せんせい', romaji: 'sensei', meaning: 'guru', highlight: 'せ + い = sei (ee)' },
    ],
  },
  {
    id: 'rule-k-sokuon',
    title: 'Konsonan Ganda Katakana (Sokuon ッ)',
    script: 'katakana',
    ruleType: 'sokuon',
    symbol: 'ッ',
    shortDesc: 'Huruf "tsu" kecil Katakana (ッ) menggandakan huruf konsonan setelahnya, sangat sering dipakai pada kata serapan bahasa Inggris.',
    examples: [
      { kana: 'カップ', romaji: 'kappu', meaning: 'cangkir', highlight: 'ッ + プ = ppu' },
      { kana: 'ベッド', romaji: 'beddo', meaning: 'tempat tidur', highlight: 'ッ + ド = ddo' },
      { kana: 'サッカー', romaji: 'sakkaa', meaning: 'sepak bola', highlight: 'ッ + カ = kka' },
      { kana: 'チケット', romaji: 'chiketto', meaning: 'tiket', highlight: 'ッ + ト = tto' },
    ],
  },
  {
    id: 'rule-k-long',
    title: 'Vokal Panjang Katakana (Chōonpu ー)',
    script: 'katakana',
    ruleType: 'long_vowel',
    symbol: 'ー',
    shortDesc: 'Garis panjang (ー) memperpanjang huruf vokal tepat di depannya selama dua ketukan.',
    examples: [
      { kana: 'コーヒー', romaji: 'koohii', meaning: 'kopi', highlight: 'コ + ー = koo, ヒ + ー = hii' },
      { kana: 'ケーキ', romaji: 'keeki', meaning: 'kue', highlight: 'ケ + ー = kee' },
      { kana: 'スーパー', romaji: 'suupaa', meaning: 'supermarket', highlight: 'ス + ー = suu, パ + ー = paa' },
      { kana: 'タクシー', romaji: 'takushii', meaning: 'taksi', highlight: 'シ + ー = shii' },
    ],
  },
  {
    id: 'rule-k-ext',
    title: 'Katakana Serapan Modern',
    script: 'katakana',
    ruleType: 'katakana_ext',
    symbol: 'ティ / ファ / チェ',
    shortDesc: 'Kombinasi vokal kecil (ァ ィ ゥ ェ ォ) digunakan agar kata serapan asing terdengar mendekati pengucapan aslinya.',
    examples: [
      { kana: 'パーティー', romaji: 'paatii', meaning: 'pesta', highlight: 'テ + ィ = ti' },
      { kana: 'カフェ', romaji: 'kafe', meaning: 'kafe', highlight: 'フ + ェ = fe' },
      { kana: 'チェック', romaji: 'chekku', meaning: 'periksa (check)', highlight: 'チ + ェ = che' },
      { kana: 'ディズニー', romaji: 'dizunii', meaning: 'Disney', highlight: 'デ + ィ = di' },
    ],
  },
];

export const KANA_WORDS: KanaWord[] = [
  // Hiragana Basic
  { id: 'w-asa', kana: 'あさ', romaji: 'asa', meaning: 'pagi', script: 'hiragana', category: 'basic', tip: 'あ (a) + さ (sa).', distractorRomajis: ['aka', 'osa', 'ata'] },
  { id: 'w-inu', kana: 'いぬ', romaji: 'inu', meaning: 'anjing', script: 'hiragana', category: 'basic', tip: 'い (i) + ぬ (nu). Jangan tertukar ぬ (nu) dengan め (me).', distractorRomajis: ['ime', 'ine', 'unu'] },
  { id: 'w-neko', kana: 'ねこ', romaji: 'neko', meaning: 'kucing', script: 'hiragana', category: 'basic', tip: 'ね (ne) + こ (ko).', distractorRomajis: ['reko', 'wako', 'noko'] },
  { id: 'w-sakana', kana: 'さかな', romaji: 'sakana', meaning: 'ikan', script: 'hiragana', category: 'basic', tip: 'さ (sa) + か (ka) + な (na).', distractorRomajis: ['kikana', 'sakata', 'makana'] },
  { id: 'w-sushi', kana: 'すし', romaji: 'sushi', meaning: 'sushi', script: 'hiragana', category: 'basic', tip: 'す (su) + し (shi).', distractorRomajis: ['sutsu', 'mushi', 'suri'] },
  { id: 'w-yama', kana: 'やま', romaji: 'yama', meaning: 'gunung', script: 'hiragana', category: 'basic', tip: 'や (ya) + ま (ma).', distractorRomajis: ['kama', 'yaho', 'yuma'] },
  { id: 'w-kawa', kana: 'かわ', romaji: 'kawa', meaning: 'sungai', script: 'hiragana', category: 'basic', tip: 'か (ka) + わ (wa).', distractorRomajis: ['kane', 'kare', 'gawa'] },
  { id: 'w-umi', kana: 'うみ', romaji: 'umi', meaning: 'laut', script: 'hiragana', category: 'basic', tip: 'う (u) + み (mi).', distractorRomajis: ['tsumi', 'uni', 'uma'] },
  { id: 'w-sora', kana: 'そら', romaji: 'sora', meaning: 'langit', script: 'hiragana', category: 'basic', tip: 'そ (so) + ら (ra).', distractorRomajis: ['rora', 'sori', 'kora'] },
  { id: 'w-hana', kana: 'はな', romaji: 'hana', meaning: 'bunga / hidung', script: 'hiragana', category: 'basic', tip: 'は (ha) + な (na).', distractorRomajis: ['hona', 'mana', 'hata'] },
  { id: 'w-ame', kana: 'あめ', romaji: 'ame', meaning: 'hujan / permen', script: 'hiragana', category: 'basic', tip: 'あ (a) + め (me).', distractorRomajis: ['anu', 'ome', 'ama'] },
  { id: 'w-yuki', kana: 'ゆき', romaji: 'yuki', meaning: 'salju', script: 'hiragana', category: 'basic', tip: 'ゆ (yu) + き (ki).', distractorRomajis: ['yosa', 'yaki', 'tsuki'] },
  { id: 'w-kuruma', kana: 'くるま', romaji: 'kuruma', meaning: 'mobil', script: 'hiragana', category: 'basic', tip: 'く (ku) + る (ru) + ま (ma).', distractorRomajis: ['kuroma', 'heruma', 'kuraho'] },
  { id: 'w-kutsu', kana: 'くつ', romaji: 'kutsu', meaning: 'sepatu', script: 'hiragana', category: 'basic', tip: 'く (ku) + つ (tsu). Perhatikan つ berukuran penuh.', distractorRomajis: ['kushi', 'hetsu', 'kusu'] },
  { id: 'w-eki', kana: 'えき', romaji: 'eki', meaning: 'stasiun', script: 'hiragana', category: 'basic', tip: 'え (e) + き (ki).', distractorRomajis: ['esa', 'nki', 'oki'] },
  { id: 'w-hon', kana: 'ほん', romaji: 'hon', meaning: 'buku', script: 'hiragana', category: 'basic', tip: 'ほ (ho) + ん (n).', distractorRomajis: ['han', 'mon', 'hoe'] },
  { id: 'w-watashi', kana: 'わたし', romaji: 'watashi', meaning: 'saya', script: 'hiragana', category: 'basic', tip: 'わ (wa) + た (ta) + し (shi).', distractorRomajis: ['netashi', 'retashi', 'wanashi'] },
  { id: 'w-tsukue', kana: 'つくえ', romaji: 'tsukue', meaning: 'meja', script: 'hiragana', category: 'basic', tip: 'つ (tsu) + く (ku) + え (e).', distractorRomajis: ['shikue', 'tsukoe', 'tsukun'] },
  { id: 'w-namae', kana: 'なまえ', romaji: 'namae', meaning: 'nama', script: 'hiragana', category: 'basic', tip: 'な (na) + ま (ma) + え (e).', distractorRomajis: ['tamae', 'nahoe', 'namai'] },
  { id: 'w-yoru', kana: 'よる', romaji: 'yoru', meaning: 'malam', script: 'hiragana', category: 'basic', tip: 'よ (yo) + る (ru).', distractorRomajis: ['yoro', 'yuru', 'maru'] },

  // Hiragana Dakuten & Handakuten
  { id: 'w-mizu', kana: 'みず', romaji: 'mizu', meaning: 'air', script: 'hiragana', category: 'dakuten', tip: 'み (mi) + ず (su dengan dakuten).', distractorRomajis: ['misu', 'migu', 'nizu'] },
  { id: 'w-tamago', kana: 'たまご', romaji: 'tamago', meaning: 'telur', script: 'hiragana', category: 'dakuten', tip: 'た (ta) + ま (ma) + ご (ko + dakuten).', distractorRomajis: ['tamako', 'namago', 'tamado'] },
  { id: 'w-kazoku', kana: 'かぞく', romaji: 'kazoku', meaning: 'keluarga', script: 'hiragana', category: 'dakuten', tip: 'か (ka) + ぞ (so + dakuten) + く (ku).', distractorRomajis: ['kasoku', 'karoku', 'kagoku'] },
  { id: 'w-megane', kana: 'めがね', romaji: 'megane', meaning: 'kacamata', script: 'hiragana', category: 'dakuten', tip: 'め (me) + が (ga) + ね (ne).', distractorRomajis: ['mekane', 'nugane', 'megare'] },
  { id: 'w-genki', kana: 'げんき', romaji: 'genki', meaning: 'sehat / bugar', script: 'hiragana', category: 'dakuten', tip: 'げ (ke + dakuten) + ん (n) + き (ki).', distractorRomajis: ['kenki', 'denki', 'zenki'] },
  { id: 'w-kaban', kana: 'かばん', romaji: 'kaban', meaning: 'tas', script: 'hiragana', category: 'dakuten', tip: 'か (ka) + ば (ha + dakuten) + ん (n).', distractorRomajis: ['kapan', 'kahan', 'gaban'] },
  { id: 'w-ringo', kana: 'りんご', romaji: 'ringo', meaning: 'apel', script: 'hiragana', category: 'dakuten', tip: 'り (ri) + ん (n) + ご (go).', distractorRomajis: ['rinko', 'rindo', 'ingo'] },
  { id: 'w-gohan', kana: 'ごはん', romaji: 'gohan', meaning: 'nasi / makanan', script: 'hiragana', category: 'dakuten', tip: 'ご (go) + は (ha) + ん (n).', distractorRomajis: ['kohan', 'goban', 'dohan'] },
  { id: 'w-enpitsu', kana: 'えんぴつ', romaji: 'enpitsu', meaning: 'pensil', script: 'hiragana', category: 'handakuten', tip: 'え + ん + ぴ (hi + handakuten ゜) + つ.', distractorRomajis: ['enbitsu', 'enhitsu', 'enpishi'] },
  { id: 'w-tenpura', kana: 'てんぷら', romaji: 'tenpura', meaning: 'tempura', script: 'hiragana', category: 'handakuten', tip: 'て + ん + ぷ (fu + handakuten ゜) + ら.', distractorRomajis: ['tenbura', 'tenfura', 'denpura'] },
  { id: 'w-sanpo', kana: 'さんぽ', romaji: 'sanpo', meaning: 'jalan-jalan santai', script: 'hiragana', category: 'handakuten', tip: 'さ + ん + ぽ (ho + handakuten ゜).', distractorRomajis: ['sanbo', 'sanho', 'zanpo'] },

  // Hiragana Yoon
  { id: 'w-ocha', kana: 'おちゃ', romaji: 'ocha', meaning: 'teh', script: 'hiragana', category: 'yoon', tip: 'お (o) + ちゃ (chi + ゃ kecil = cha).', distractorRomajis: ['ochiya', 'osha', 'oja'] },
  { id: 'w-densha', kana: 'でんしゃ', romaji: 'densha', meaning: 'kereta listrik', script: 'hiragana', category: 'yoon', tip: 'で + ん + しゃ (shi + ゃ kecil = sha).', distractorRomajis: ['denshiya', 'tencha', 'denja'] },
  { id: 'w-shashin', kana: 'しゃしん', romaji: 'shashin', meaning: 'foto', script: 'hiragana', category: 'yoon', tip: 'しゃ (sha) + し (shi) + ん (n).', distractorRomajis: ['chashin', 'shiyashin', 'jashin'] },
  { id: 'w-ryouri', kana: 'りょうり', romaji: 'ryouri', meaning: 'masakan', script: 'hiragana', category: 'yoon', tip: 'りょ (ryo) + う (vokal panjang o) + り (ri).', distractorRomajis: ['riyouri', 'ryori', 'nyouri'] },
  { id: 'w-hyaku', kana: 'ひゃく', romaji: 'hyaku', meaning: 'seratus (100)', script: 'hiragana', category: 'yoon', tip: 'ひゃ (hya) + く (ku).', distractorRomajis: ['hiyaku', 'byaku', 'pyaku'] },
  { id: 'w-gyuuniku', kana: 'ぎゅうにゅう', romaji: 'gyuunyuu', meaning: 'susu sapi', script: 'hiragana', category: 'yoon', tip: 'ぎゅ (gyu) + う + にゅ (nyu) + う.', distractorRomajis: ['kyuuniku', 'gyunyu', 'gyuuniku'] },
  { id: 'w-shukudai', kana: 'しゅくだい', romaji: 'shukudai', meaning: 'tugas rumah (PR)', script: 'hiragana', category: 'yoon', tip: 'しゅ (shu) + く + だ + い.', distractorRomajis: ['chukudai', 'shiyukudai', 'jukudai'] },

  // Hiragana Special (Sokuon & Long Vowel)
  { id: 'w-kitte', kana: 'きって', romaji: 'kitte', meaning: 'perangko', script: 'hiragana', category: 'special', tip: 'っ kecil menggandakan huruf t berikutnya: ki + tte.', distractorRomajis: ['kite', 'kitsute', 'kide'] },
  { id: 'w-kippu', kana: 'きっぷ', romaji: 'kippu', meaning: 'tiket', script: 'hiragana', category: 'special', tip: 'っ kecil menggandakan p pada ぷ: ki + ppu.', distractorRomajis: ['kipu', 'kibbu', 'kitsupu'] },
  { id: 'w-zasshi', kana: 'ざっし', romaji: 'zasshi', meaning: 'majalah', script: 'hiragana', category: 'special', tip: 'ざ + っ + し dibaca zasshi.', distractorRomajis: ['zashi', 'sashi', 'zatsu'] },
  { id: 'w-gakkou', kana: 'がっこう', romaji: 'gakkou', meaning: 'sekolah', script: 'hiragana', category: 'special', tip: 'が + っ (ganda k) + こ + う (vokal panjang o) = gakkou.', distractorRomajis: ['gakou', 'gakkō', 'kakkou'] },
  { id: 'w-chotto', kana: 'ちょっと', romaji: 'chotto', meaning: 'sebentar / sedikit', script: 'hiragana', category: 'special', tip: 'ちょ (cho) + っ + と (to) = chotto.', distractorRomajis: ['choto', 'shotto', 'chotsuto'] },
  { id: 'w-okaasan', kana: 'おかあさん', romaji: 'okaasan', meaning: 'ibu', script: 'hiragana', category: 'special', tip: 'か + あ menghasilkan vokal "a" panjang (aa).', distractorRomajis: ['okasan', 'okaa', 'okousan'] },
  { id: 'w-sensei', kana: 'せんせい', romaji: 'sensei', meaning: 'guru', script: 'hiragana', category: 'special', tip: 'せ + い membentuk vokal "e" panjang (ei).', distractorRomajis: ['sense', 'zensai', 'senshi'] },
  { id: 'w-kuukou', kana: 'くうこう', romaji: 'kuukou', meaning: 'bandara', script: 'hiragana', category: 'special', tip: 'く + う (uu) dan こ + う (ou) adalah vokal panjang.', distractorRomajis: ['kuko', 'kukou', 'kuuko'] },
  { id: 'w-tokei', kana: 'とけい', romaji: 'tokei', meaning: 'jam', script: 'hiragana', category: 'special', tip: 'と (to) + け (ke) + い (i).', distractorRomajis: ['toke', 'dokei', 'tokee'] },
  { id: 'w-ohayou', kana: 'おはよう', romaji: 'ohayou', meaning: 'selamat pagi', script: 'hiragana', category: 'special', tip: 'よ + う memperpanjang bunyi "o" di akhir.', distractorRomajis: ['ohayo', 'ahayou', 'ohayuu'] },

  // Katakana Basic
  { id: 'w-kamera', kana: 'カメラ', romaji: 'kamera', meaning: 'kamera', script: 'katakana', category: 'basic', tip: 'カ (ka) + メ (me) + ラ (ra).', distractorRomajis: ['kamela', 'namera', 'gamera'] },
  { id: 'w-tomato', kana: 'トマト', romaji: 'tomato', meaning: 'tomat', script: 'katakana', category: 'basic', tip: 'ト (to) + マ (ma) + ト (to).', distractorRomajis: ['tomata', 'iomato', 'domato'] },
  { id: 'w-kurasu', kana: 'クラス', romaji: 'kurasu', meaning: 'kelas', script: 'katakana', category: 'basic', tip: 'ク (ku) + ラ (ra) + ス (su).', distractorRomajis: ['tarasu', 'kuraso', 'gurasu'] },
  { id: 'w-aisu', kana: 'アイス', romaji: 'aisu', meaning: 'es krim', script: 'katakana', category: 'basic', tip: 'ア (a) + イ (i) + ス (su).', distractorRomajis: ['maisu', 'atosu', 'aisu'] },
  { id: 'w-hoteru', kana: 'ホテル', romaji: 'hoteru', meaning: 'hotel', script: 'katakana', category: 'basic', tip: 'ホ (ho) + テ (te) + ル (ru).', distractorRomajis: ['oteru', 'hotere', 'boteru'] },
  { id: 'w-miruku', kana: 'ミルク', romaji: 'miruku', meaning: 'susu', script: 'katakana', category: 'basic', tip: 'ミ (mi) + ル (ru) + ク (ku).', distractorRomajis: ['niruku', 'mireku', 'miruta'] },
  { id: 'w-memo', kana: 'メモ', romaji: 'memo', meaning: 'catatan memo', script: 'katakana', category: 'basic', tip: 'メ (me) + モ (mo).', distractorRomajis: ['namo', 'nomo', 'mema'] },
  { id: 'w-resutoran', kana: 'レストラン', romaji: 'resutoran', meaning: 'restoran', script: 'katakana', category: 'basic', tip: 'レ (re) + ス (su) + ト (to) + ラ (ra) + ン (n).', distractorRomajis: ['rusutoran', 'resutoso', 'lesutoran'] },
  { id: 'w-naifu', kana: 'ナイフ', romaji: 'naifu', meaning: 'pisau', script: 'katakana', category: 'basic', tip: 'ナ (na) + イ (i) + フ (fu).', distractorRomajis: ['meifu', 'naiwa', 'naibu'] },
  { id: 'w-shatsu', kana: 'シャツ', romaji: 'shatsu', meaning: 'kemeja', script: 'katakana', category: 'yoon', tip: 'シャ (sha) + ツ (tsu). Perhatikan arah goresan シ vs ツ.', distractorRomajis: ['shashi', 'chatsu', 'jatsu'] },

  // Katakana Dakuten & Handakuten
  { id: 'w-terebi', kana: 'テレビ', romaji: 'terebi', meaning: 'televisi', script: 'katakana', category: 'dakuten', tip: 'テ (te) + レ (re) + ビ (hi + dakuten = bi).', distractorRomajis: ['terepi', 'derebi', 'terehi'] },
  { id: 'w-basu', kana: 'バス', romaji: 'basu', meaning: 'bus', script: 'katakana', category: 'dakuten', tip: 'バ (ha + dakuten = ba) + ス (su).', distractorRomajis: ['pasu', 'hasu', 'dasu'] },
  { id: 'w-piza', kana: 'ピザ', romaji: 'piza', meaning: 'pizza', script: 'katakana', category: 'handakuten', tip: 'ピ (hi + handakuten = pi) + ザ (sa + dakuten = za).', distractorRomajis: ['biza', 'pisa', 'hiza'] },
  { id: 'w-pan', kana: 'パン', romaji: 'pan', meaning: 'roti', script: 'katakana', category: 'handakuten', tip: 'パ (ha + handakuten = pa) + ン (n).', distractorRomajis: ['ban', 'paso', 'han'] },
  { id: 'w-pen', kana: 'ペン', romaji: 'pen', meaning: 'pulpen', script: 'katakana', category: 'handakuten', tip: 'ペ (he + handakuten = pe) + ン (n).', distractorRomajis: ['ben', 'peso', 'hen'] },
  { id: 'w-gurasu', kana: 'グラス', romaji: 'gurasu', meaning: 'gelas', script: 'katakana', category: 'dakuten', tip: 'グ (ku + dakuten = gu) + ラ (ra) + ス (su).', distractorRomajis: ['kurasu', 'burasu', 'guraso'] },
  { id: 'w-piano', kana: 'ピアノ', romaji: 'piano', meaning: 'piano', script: 'katakana', category: 'handakuten', tip: 'ピ (pi) + ア (a) + ノ (no).', distractorRomajis: ['biano', 'hiano', 'piamo'] },
  { id: 'w-doa', kana: 'ドア', romaji: 'doa', meaning: 'pintu', script: 'katakana', category: 'dakuten', tip: 'ド (to + dakuten = do) + ア (a).', distractorRomajis: ['toa', 'goa', 'doma'] },

  // Katakana Yoon
  { id: 'w-chokoreeto', kana: 'チョコレート', romaji: 'chokoreeto', meaning: 'cokelat', script: 'katakana', category: 'yoon', tip: 'チョ (cho) + コ + レ + ー (panjang) + ト.', distractorRomajis: ['shokoreeto', 'chokoreto', 'jokoreeto'] },
  { id: 'w-juusu', kana: 'ジュース', romaji: 'juusu', meaning: 'jus', script: 'katakana', category: 'yoon', tip: 'ジュ (ju) + ー (panjang) + ス (su).', distractorRomajis: ['jusu', 'shuusu', 'chuusu'] },
  { id: 'w-nyuusu', kana: 'ニュース', romaji: 'nyuusu', meaning: 'berita', script: 'katakana', category: 'yoon', tip: 'ニュ (nyu) + ー (panjang) + ス (su).', distractorRomajis: ['nyusu', 'myuusu', 'ryuusu'] },
  { id: 'w-kyanpu', kana: 'キャンプ', romaji: 'kyanpu', meaning: 'berkemah', script: 'katakana', category: 'yoon', tip: 'キャ (kya) + ン (n) + プ (pu).', distractorRomajis: ['kiyanpu', 'gyanpu', 'kyanbu'] },
  { id: 'w-shoppingu', kana: 'ショッピング', romaji: 'shoppingu', meaning: 'belanja', script: 'katakana', category: 'yoon', tip: 'ショ (sho) + ッ (ganda p) + ピ + ン + グ.', distractorRomajis: ['shopingu', 'choppingu', 'shobingu'] },

  // Katakana Special (Choonpu, Sokuon, Ext)
  { id: 'w-koohii', kana: 'コーヒー', romaji: 'koohii', meaning: 'kopi', script: 'katakana', category: 'special', tip: 'Simbol ー memperpanjang コ (koo) dan ヒ (hii).', distractorRomajis: ['kohi', 'koohi', 'goohii'] },
  { id: 'w-keeki', kana: 'ケーキ', romaji: 'keeki', meaning: 'kue', script: 'katakana', category: 'special', tip: 'ケ + ー dibaca kee panjang.', distractorRomajis: ['keki', 'kaaki', 'geeki'] },
  { id: 'w-takushii', kana: 'タクシー', romaji: 'takushii', meaning: 'taksi', script: 'katakana', category: 'special', tip: 'タ + ク + シ + ー (panjang i).', distractorRomajis: ['takushi', 'dakushii', 'kushii'] },
  { id: 'w-sakkaa', kana: 'サッカー', romaji: 'sakkaa', meaning: 'sepak bola', script: 'katakana', category: 'special', tip: 'ッ kecil menggandakan k, lalu ー memperpanjang a.', distractorRomajis: ['saka', 'sakka', 'zakkaa'] },
  { id: 'w-beddo', kana: 'ベッド', romaji: 'beddo', meaning: 'tempat tidur', script: 'katakana', category: 'special', tip: 'ベ + ッ (ganda d) + ド.', distractorRomajis: ['bedo', 'peddo', 'betto'] },
  { id: 'w-kappu', kana: 'カップ', romaji: 'kappu', meaning: 'cangkir', script: 'katakana', category: 'special', tip: 'カ + ッ (ganda p) + プ.', distractorRomajis: ['kapu', 'kabbu', 'kafupu'] },
  { id: 'w-suupaa', kana: 'スーパー', romaji: 'suupaa', meaning: 'supermarket', script: 'katakana', category: 'special', tip: 'ス + ー + パ + ー.', distractorRomajis: ['supa', 'suupa', 'zuupaa'] },
  { id: 'w-paatii', kana: 'パーティー', romaji: 'paatii', meaning: 'pesta', script: 'katakana', category: 'special', tip: 'パ + ー + ティ (ti serapan) + ー.', distractorRomajis: ['pati', 'baatii', 'paachi'] },
  { id: 'w-kafe', kana: 'カフェ', romaji: 'kafe', meaning: 'kafe', script: 'katakana', category: 'special', tip: 'カ + フェ (フ + ェ kecil = fe).', distractorRomajis: ['kafue', 'kahe', 'gafe'] },
];

export const KANA_SENTENCES: KanaSentence[] = [
  // Hiragana Sentences
  {
    id: 's-ohayou',
    kana: 'おはようございます',
    romaji: 'ohayou gozaimasu',
    meaning: 'Selamat pagi (sopan)',
    script: 'hiragana',
    category: 'special',
    tip: 'Ungkapan salam pagi yang sopan. "よう" dibaca "you" (o panjang).',
    distractorMeanings: ['Selamat malam', 'Terima kasih banyak', 'Apa kabar?'],
    distractorRomajis: ['konnichiwa', 'oyasuminasai', 'arigatou gozaimasu'],
  },
  {
    id: 's-konnichiwa',
    kana: 'こんにちは',
    romaji: 'konnichiwa',
    meaning: 'Selamat siang / Halo',
    script: 'hiragana',
    category: 'basic',
    tip: 'は di akhir salam ini dibaca "wa", bukan "ha".',
    distractorMeanings: ['Selamat pagi', 'Selamat tidur', 'Sampai jumpa'],
    distractorRomajis: ['konnichiha', 'konbanwa', 'sayounara'],
  },
  {
    id: 's-arigatou',
    kana: 'ありがとうございます',
    romaji: 'arigatou gozaimasu',
    meaning: 'Terima kasih banyak',
    script: 'hiragana',
    category: 'dakuten',
    tip: 'とう dibaca panjang "tou".',
    distractorMeanings: ['Sama-sama', 'Maaf / Permisi', 'Selamat pagi'],
    distractorRomajis: ['sumimasen', 'douitashimashite', 'ohayou gozaimasu'],
  },
  {
    id: 's-sumimasen',
    kana: 'すみません',
    romaji: 'sumimasen',
    meaning: 'Permisi / Maaf',
    script: 'hiragana',
    category: 'basic',
    tip: 'Digunakan untuk meminta maaf ringan atau memanggil pelayan/orang lain.',
    distractorMeanings: ['Terima kasih', 'Selamat datang', 'Tidak apa-apa'],
    distractorRomajis: ['arigatou', 'irasshaimase', 'daijoubu desu'],
  },
  {
    id: 's-oyasumi',
    kana: 'おやすみなさい',
    romaji: 'oyasuminasai',
    meaning: 'Selamat tidur / Selamat malam',
    script: 'hiragana',
    category: 'basic',
    tip: 'Salam yang diucapkan sebelum tidur atau berpisah di malam hari.',
    distractorMeanings: ['Selamat pagi', 'Selamat makan', 'Hati-hati di jalan'],
    distractorRomajis: ['ohayou gozaimasu', 'itadakimasu', 'ki o tsukete'],
  },
  {
    id: 's-gakusei',
    kana: 'わたしは がくせいです',
    romaji: 'watashi wa gakusei desu',
    meaning: 'Saya adalah seorang pelajar',
    script: 'hiragana',
    category: 'dakuten',
    tip: 'Partikel は dibaca "wa". がくせい (gakusei) artinya pelajar.',
    distractorMeanings: ['Saya adalah seorang guru', 'Dia teman saya', 'Saya suka sekolah'],
    distractorRomajis: ['watashi wa sensei desu', 'watashi wa isha desu', 'watashi wa kaishain desu'],
  },
  {
    id: 's-nihongo',
    kana: 'にほんごが すきです',
    romaji: 'nihongo ga suki desu',
    meaning: 'Saya suka bahasa Jepang',
    script: 'hiragana',
    category: 'dakuten',
    tip: 'にほんご = bahasa Jepang, すき = suka.',
    distractorMeanings: ['Saya tinggal di Jepang', 'Saya belajar bahasa Jepang', 'Bahasa Jepang itu sulit'],
    distractorRomajis: ['nihon ni sundeimasu', 'nihongo o benkyou shimasu', 'nihongo wa muzukashii desu'],
  },
  {
    id: 's-mizu',
    kana: 'みずを のみます',
    romaji: 'mizu wo nomimasu',
    meaning: 'Minum air',
    script: 'hiragana',
    category: 'basic',
    tip: 'を adalah partikel objek (dibaca "o"), のみます = minum.',
    distractorMeanings: ['Makan nasi', 'Membeli buku', 'Melihat laut'],
    distractorRomajis: ['gohan wo tabemasu', 'hon wo kaimasu', 'umi wo mimasu'],
  },
  {
    id: 's-gohan',
    kana: 'あさごはんを たべます',
    romaji: 'asagohan wo tabemasu',
    meaning: 'Makan sarapan pagi',
    script: 'hiragana',
    category: 'dakuten',
    tip: 'あさ (pagi) + ごはん (makan) = sarapan. たべます = makan.',
    distractorMeanings: ['Minum teh pagi', 'Membuat makan malam', 'Pergi ke sekolah'],
    distractorRomajis: ['ocha wo nomimasu', 'bangohan wo tsukurimasu', 'gakkou ni ikimasu'],
  },
  {
    id: 's-ogenki',
    kana: 'おげんきですか',
    romaji: 'ogenki desu ka',
    meaning: 'Apa kabar?',
    script: 'hiragana',
    category: 'dakuten',
    tip: 'げんき = sehat/bersemangat. か di akhir menandakan kalimat tanya.',
    distractorMeanings: ['Siapa nama Anda?', 'Jam berapa sekarang?', 'Mau pergi ke mana?'],
    distractorRomajis: ['onamae wa nan desu ka', 'ima nanji desu ka', 'doko e ikimasu ka'],
  },
  {
    id: 's-densha',
    kana: 'でんしゃで いきます',
    romaji: 'densha de ikimasu',
    meaning: 'Pergi naik kereta',
    script: 'hiragana',
    category: 'yoon',
    tip: 'でんしゃ (kereta) menggunakan huruf gabungan しゃ. Partikel で menunjukkan alat transportasi.',
    distractorMeanings: ['Pulang dengan bus', 'Membeli tiket kereta', 'Menunggu di stasiun'],
    distractorRomajis: ['basu de kaerimasu', 'kippu wo kaimasu', 'eki de machimasu'],
  },
  {
    id: 's-shashin',
    kana: 'しゃしんを とります',
    romaji: 'shashin wo torimasu',
    meaning: 'Mengambil foto',
    script: 'hiragana',
    category: 'yoon',
    tip: 'しゃしん = foto, とります = mengambil (foto).',
    distractorMeanings: ['Menonton film', 'Membaca majalah', 'Menulis surat'],
    distractorRomajis: ['eiga wo mimasu', 'zasshi wo yomimasu', 'tegami wo kakimasu'],
  },
  {
    id: 's-gakkou',
    kana: 'がっこうへ いきます',
    romaji: 'gakkou e ikimasu',
    meaning: 'Pergi ke sekolah',
    script: 'hiragana',
    category: 'special',
    tip: 'がっこう memakai sokuon っ dan vokal panjang おう. Partikel arah へ dibaca "e".',
    distractorMeanings: ['Belajar di rumah', 'Pulang dari kantor', 'Bermain di taman'],
    distractorRomajis: ['ie de benkyou shimasu', 'kaisha kara kaerimasu', 'kouen de asobimasu'],
  },
  {
    id: 's-chotto',
    kana: 'ちょっと まってください',
    romaji: 'chotto matte kudasai',
    meaning: 'Tolong tunggu sebentar',
    script: 'hiragana',
    category: 'special',
    tip: 'ちょっと (sebentar) dan まって (tunggu) keduanya memakai konsonan ganda っ.',
    distractorMeanings: ['Tolong bicara pelan', 'Tolong lihat ke sini', 'Silakan duduk di sini'],
    distractorRomajis: ['yukkuri hanashite kudasai', 'koko wo mite kudasai', 'koko ni suwatte kudasai'],
  },
  {
    id: 's-ryouri',
    kana: 'りょうりが じょうずですね',
    romaji: 'ryouri ga jouzu desu ne',
    meaning: 'Masakannya pandai / enak sekali ya',
    script: 'hiragana',
    category: 'yoon',
    tip: 'りょうり (masakan) dan じょうず (mahir/pandai) keduanya memakai huruf gabungan yōon.',
    distractorMeanings: ['Cuacanya cerah sekali ya', 'Kamarnya luas sekali ya', 'Bukunya menarik sekali ya'],
    distractorRomajis: ['tenki ga ii desu ne', 'heya ga hiroi desu ne', 'hon ga omoshiroi desu ne'],
  },

  // Katakana & Mixed Sentences
  {
    id: 's-koohii',
    kana: 'コーヒーを ください',
    romaji: 'koohii wo kudasai',
    meaning: 'Tolong beri saya kopi',
    script: 'mixed',
    category: 'special',
    tip: 'コーヒー (kopi) dalam Katakana memakai ー panjang. ください = tolong berikan.',
    distractorMeanings: ['Tolong beri saya teh', 'Apakah ada menu jus?', 'Saya mau makan kue'],
    distractorRomajis: ['ocha wo kudasai', 'juusu ga arimasu ka', 'keeki wo tabemasu'],
  },
  {
    id: 's-toire',
    kana: 'トイレは どこですか',
    romaji: 'toire wa doko desu ka',
    meaning: 'Toiletnya ada di mana?',
    script: 'mixed',
    category: 'basic',
    tip: 'トイレ (toire) = toilet, どこ = di mana.',
    distractorMeanings: ['Stasiunnya ada di mana?', 'Berapa harga barang ini?', 'Kapan toko ini buka?'],
    distractorRomajis: ['eki wa doko desu ka', 'kore wa ikura desu ka', 'nanji ni akimasu ka'],
  },
  {
    id: 's-terebi',
    kana: 'テレビを みます',
    romaji: 'terebi wo mimasu',
    meaning: 'Menonton televisi',
    script: 'mixed',
    category: 'dakuten',
    tip: 'テレビ (terebi) = TV, みます = menonton/melihat.',
    distractorMeanings: ['Mendengarkan radio', 'Membaca koran', 'Bermain game'],
    distractorRomajis: ['rajio wo kikimasu', 'shinbun wo yomimasu', 'geemu wo shimasu'],
  },
  {
    id: 's-pan',
    kana: 'パンと チーズを かいます',
    romaji: 'pan to chiizu wo kaimasu',
    meaning: 'Membeli roti dan keju',
    script: 'mixed',
    category: 'handakuten',
    tip: 'パン (pan) = roti, チーズ (chiizu) = keju, かいます = membeli.',
    distractorMeanings: ['Membuat salad dan sup', 'Minum susu dan jus', 'Makan nasi dan telur'],
    distractorRomajis: ['sarada wo tsukurimasu', 'miruku wo nomimasu', 'tamago wo tabemasu'],
  },
  {
    id: 's-basu',
    kana: 'バスで ホテルへ いきます',
    romaji: 'basu de hoteru e ikimasu',
    meaning: 'Pergi ke hotel naik bus',
    script: 'mixed',
    category: 'dakuten',
    tip: 'バス (bus) dan ホテル (hotel) ditulis dengan Katakana.',
    distractorMeanings: ['Pergi ke bandara naik taksi', 'Pulang ke rumah naik sepeda', 'Menginap di kamar hotel'],
    distractorRomajis: ['takushii de kuukou e ikimasu', 'jitensha de kaerimasu', 'hoteru ni tomarimasu'],
  },
  {
    id: 's-keeki',
    kana: 'ケーキが おいしいです',
    romaji: 'keeki ga oishii desu',
    meaning: 'Kuenya enak',
    script: 'mixed',
    category: 'special',
    tip: 'ケーキ (keeki) = kue. おいしい = enak/lezat.',
    distractorMeanings: ['Kopi ini panas', 'Es krimnya dingin', 'Pizzanya besar'],
    distractorRomajis: ['koohii ga atsui desu', 'aisu ga tsumetai desu', 'piza ga ookii desu'],
  },
  {
    id: 's-kamera',
    kana: 'カメラが ほしいです',
    romaji: 'kamera ga hoshii desu',
    meaning: 'Saya ingin kamera',
    script: 'mixed',
    category: 'basic',
    tip: 'カメラ (kamera) = kamera, ほしい = ingin (benda).',
    distractorMeanings: ['Saya punya komputer', 'Saya suka musik', 'Saya mencari tas'],
    distractorRomajis: ['pasokon ga arimasu', 'ongaku ga suki desu', 'kaban wo sagashiteimasu'],
  },
  {
    id: 's-juusu',
    kana: 'オレンジジュースを のみます',
    romaji: 'orenji juusu wo nomimasu',
    meaning: 'Minum jus jeruk',
    script: 'mixed',
    category: 'yoon',
    tip: 'オレンジ (jeruk) + ジュース (jus) dengan huruf gabungan ジュ.',
    distractorMeanings: ['Makan es krim cokelat', 'Membeli kue stroberi', 'Memesan kopi susu'],
    distractorRomajis: ['choko aisu wo tabemasu', 'ichigo keeki wo kaimasu', 'miruku koohii wo tanomimasu'],
  },
  {
    id: 's-sakkaa',
    kana: 'サッカーが すきです',
    romaji: 'sakkaa ga suki desu',
    meaning: 'Saya suka sepak bola',
    script: 'mixed',
    category: 'special',
    tip: 'サッカー memakai konsonan ganda ッ dan vokal panjang ー.',
    distractorMeanings: ['Saya suka bermain tenis', 'Saya pandai berenang', 'Saya menonton film'],
    distractorRomajis: ['tenisu ga suki desu', 'suiei ga jouzu desu', 'eiga wo mimasu'],
  },
];

export const CATEGORY_LABELS: Record<KanaCategory | 'all', string> = {
  all: 'Semua Kategori',
  basic: 'Huruf Dasar (Gojūon)',
  dakuten: 'Dakuten (゛)',
  handakuten: 'Handakuten (゜)',
  yoon: 'Yōon (Huruf Gabungan)',
  special: 'Konsonan Ganda & Vokal Panjang',
};
