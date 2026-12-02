export type N5KanjiCategory = 'angka_waktu' | 'alam_orang' | 'aktivitas_sifat';

export interface N5KanjiExample {
  word: string;
  reading: string;
  meaning: string;
}

export interface N5KanjiItem {
  id: string;
  char: string;
  onyomi: string;
  kunyomi: string;
  meaning: string;
  strokes: number;
  category: N5KanjiCategory;
  examples: N5KanjiExample[];
}

export const N5_KANJI_CATEGORY_LABELS: Record<N5KanjiCategory | 'all', string> = {
  all: 'Semua Kanji N5',
  angka_waktu: 'Angka, Waktu & Arah',
  alam_orang: 'Alam, Orang & Tempat',
  aktivitas_sifat: 'Kata Kerja & Kata Sifat',
};

// Standar 103 Kanji JLPT N5
export const N5_KANJI_ITEMS: N5KanjiItem[] = [
  // Angka, Waktu & Arah (37)
  { id: 'k001', char: '一', onyomi: 'イチ・イツ', kunyomi: 'ひと(つ)', meaning: 'satu', strokes: 1, category: 'angka_waktu', examples: [{ word: '一つ', reading: 'ひとつ', meaning: 'satu buah' }, { word: '一月', reading: 'いちがつ', meaning: 'Januari' }] },
  { id: 'k002', char: '二', onyomi: 'ニ', kunyomi: 'ふた(つ)', meaning: 'dua', strokes: 2, category: 'angka_waktu', examples: [{ word: '二つ', reading: 'ふたつ', meaning: 'dua buah' }, { word: '二人', reading: 'ふたり', meaning: 'dua orang' }] },
  { id: 'k003', char: '三', onyomi: 'サン', kunyomi: 'みっ(つ)', meaning: 'tiga', strokes: 3, category: 'angka_waktu', examples: [{ word: '三つ', reading: 'みっつ', meaning: 'tiga buah' }, { word: '三月', reading: 'さんがつ', meaning: 'Maret' }] },
  { id: 'k004', char: '四', onyomi: 'シ', kunyomi: 'よん・よっ(つ)', meaning: 'empat', strokes: 5, category: 'angka_waktu', examples: [{ word: '四つ', reading: 'よっつ', meaning: 'empat buah' }, { word: '四月', reading: 'しがつ', meaning: 'April' }] },
  { id: 'k005', char: '五', onyomi: 'ゴ', kunyomi: 'いつ(つ)', meaning: 'lima', strokes: 4, category: 'angka_waktu', examples: [{ word: '五つ', reading: 'いつつ', meaning: 'lima buah' }, { word: '五月', reading: 'ごがつ', meaning: 'Mei' }] },
  { id: 'k006', char: '六', onyomi: 'ロク', kunyomi: 'むっ(つ)', meaning: 'enam', strokes: 4, category: 'angka_waktu', examples: [{ word: '六つ', reading: 'むっつ', meaning: 'enam buah' }, { word: '六月', reading: 'ろくがつ', meaning: 'Juni' }] },
  { id: 'k007', char: '七', onyomi: 'シチ', kunyomi: 'なな(つ)', meaning: 'tujuh', strokes: 2, category: 'angka_waktu', examples: [{ word: '七つ', reading: 'ななつ', meaning: 'tujuh buah' }, { word: '七月', reading: 'しちがつ', meaning: 'Juli' }] },
  { id: 'k008', char: '八', onyomi: 'ハチ', kunyomi: 'やっ(つ)', meaning: 'delapan', strokes: 2, category: 'angka_waktu', examples: [{ word: '八つ', reading: 'やっつ', meaning: 'delapan buah' }, { word: '八月', reading: 'はちがつ', meaning: 'Agustus' }] },
  { id: 'k009', char: '九', onyomi: 'キュウ・ク', kunyomi: 'ここの(つ)', meaning: 'sembilan', strokes: 2, category: 'angka_waktu', examples: [{ word: '九つ', reading: 'ここのつ', meaning: 'sembilan buah' }, { word: '九時', reading: 'くじ', meaning: 'pukul sembilan' }] },
  { id: 'k010', char: '十', onyomi: 'ジュウ', kunyomi: 'とお', meaning: 'sepuluh', strokes: 2, category: 'angka_waktu', examples: [{ word: '十月', reading: 'じゅうがつ', meaning: 'Oktober' }, { word: '十分', reading: 'じゅっぷん', meaning: '10 menit' }] },
  { id: 'k011', char: '百', onyomi: 'ヒャク', kunyomi: '-', meaning: 'seratus', strokes: 6, category: 'angka_waktu', examples: [{ word: '三百', reading: 'さんびゃく', meaning: 'tiga ratus' }, { word: '六百', reading: 'ろっぴゃく', meaning: 'enam ratus' }] },
  { id: 'k012', char: '千', onyomi: 'セン', kunyomi: 'ち', meaning: 'seribu', strokes: 3, category: 'angka_waktu', examples: [{ word: '千円', reading: 'せんえん', meaning: '1000 yen' }, { word: '三千', reading: 'さんぜん', meaning: 'tiga ribu' }] },
  { id: 'k013', char: '万', onyomi: 'マン・バン', kunyomi: '-', meaning: 'sepuluh ribu', strokes: 3, category: 'angka_waktu', examples: [{ word: '一万円', reading: 'いちまんえん', meaning: '10.000 yen' }] },
  { id: 'k014', char: '円', onyomi: 'エン', kunyomi: 'まる(い)', meaning: 'yen / lingkaran', strokes: 4, category: 'angka_waktu', examples: [{ word: '百円', reading: 'ひゃくえん', meaning: '100 yen' }] },
  { id: 'k015', char: '日', onyomi: 'ニチ・ジツ', kunyomi: 'ひ・か', meaning: 'hari / matahari', strokes: 4, category: 'angka_waktu', examples: [{ word: '日本', reading: 'にほん', meaning: 'Jepang' }, { word: '毎日', reading: 'まいにち', meaning: 'setiap hari' }] },
  { id: 'k016', char: '月', onyomi: 'ゲツ・ガツ', kunyomi: 'つき', meaning: 'bulan', strokes: 4, category: 'angka_waktu', examples: [{ word: '今月', reading: 'こんげつ', meaning: 'bulan ini' }, { word: '月曜日', reading: 'げつようび', meaning: 'hari Senin' }] },
  { id: 'k017', char: '年', onyomi: 'ネン', kunyomi: 'とし', meaning: 'tahun', strokes: 6, category: 'angka_waktu', examples: [{ word: '今年', reading: 'ことし', meaning: 'tahun ini' }, { word: '来年', reading: 'らいねん', meaning: 'tahun depan' }] },
  { id: 'k018', char: '時', onyomi: 'ジ', kunyomi: 'とき', meaning: 'jam / waktu', strokes: 10, category: 'angka_waktu', examples: [{ word: '何時', reading: 'なんじ', meaning: 'jam berapa' }, { word: '時計', reading: 'とけい', meaning: 'jam dinding/tangan' }] },
  { id: 'k019', char: '分', onyomi: 'フン・ブン', kunyomi: 'わ(かる)', meaning: 'menit / mengerti / bagian', strokes: 4, category: 'angka_waktu', examples: [{ word: '五分', reading: 'ごふん', meaning: 'lima menit' }, { word: '分かる', reading: 'わかる', meaning: 'mengerti' }] },
  { id: 'k020', char: '半', onyomi: 'ハン', kunyomi: 'なか(ば)', meaning: 'setengah', strokes: 5, category: 'angka_waktu', examples: [{ word: '一時半', reading: 'いちじはん', meaning: 'pukul 1:30' }, { word: '半分', reading: 'はんぶん', meaning: 'setengah bagian' }] },
  { id: 'k021', char: '今', onyomi: 'コン・キン', kunyomi: 'いま', meaning: 'sekarang', strokes: 4, category: 'angka_waktu', examples: [{ word: '今日', reading: 'きょう', meaning: 'hari ini' }, { word: '今週', reading: 'こんしゅう', meaning: 'minggu ini' }] },
  { id: 'k022', char: '午', onyomi: 'ゴ', kunyomi: '-', meaning: 'tengah hari', strokes: 4, category: 'angka_waktu', examples: [{ word: '午前', reading: 'ごぜん', meaning: 'pagi (AM)' }, { word: '午後', reading: 'ごご', meaning: 'siang/sore (PM)' }] },
  { id: 'k023', char: '週', onyomi: 'シュウ', kunyomi: '-', meaning: 'minggu', strokes: 11, category: 'angka_waktu', examples: [{ word: '来週', reading: 'らいしゅう', meaning: 'minggu depan' }, { word: '毎週', reading: 'まいしゅう', meaning: 'setiap minggu' }] },
  { id: 'k024', char: '毎', onyomi: 'マイ', kunyomi: '-', meaning: 'setiap', strokes: 6, category: 'angka_waktu', examples: [{ word: '毎日', reading: 'まいにち', meaning: 'setiap hari' }, { word: '毎朝', reading: 'まいあさ', meaning: 'setiap pagi' }] },
  { id: 'k025', char: '先', onyomi: 'セン', kunyomi: 'さき', meaning: 'sebelumnya / duluan', strokes: 6, category: 'angka_waktu', examples: [{ word: '先生', reading: 'せんせい', meaning: 'guru' }, { word: '先週', reading: 'せんしゅう', meaning: 'minggu lalu' }] },
  { id: 'k026', char: '前', onyomi: 'ゼン', kunyomi: 'まえ', meaning: 'depan / sebelum', strokes: 9, category: 'angka_waktu', examples: [{ word: '名前', reading: 'なまえ', meaning: 'nama' }, { word: '前', reading: 'まえ', meaning: 'di depan' }] },
  { id: 'k027', char: '後', onyomi: 'ゴ・コウ', kunyomi: 'うし(ろ)・あと', meaning: 'belakang / sesudah', strokes: 9, category: 'angka_waktu', examples: [{ word: '後ろ', reading: 'うしろ', meaning: 'di belakang' }, { word: '後で', reading: 'あとで', meaning: 'nanti' }] },
  { id: 'k028', char: '上', onyomi: 'ジョウ', kunyomi: 'うえ・あ(がる)', meaning: 'atas', strokes: 3, category: 'angka_waktu', examples: [{ word: '上手', reading: 'じょうず', meaning: 'mahir' }, { word: '上', reading: 'うえ', meaning: 'di atas' }] },
  { id: 'k029', char: '下', onyomi: 'カ・ゲ', kunyomi: 'した・さ(がる)', meaning: 'bawah', strokes: 3, category: 'angka_waktu', examples: [{ word: '下手', reading: 'へた', meaning: 'kurang mahir' }, { word: '地下鉄', reading: 'ちかてつ', meaning: 'kereta bawah tanah' }] },
  { id: 'k030', char: '左', onyomi: 'サ', kunyomi: 'ひだり', meaning: 'kiri', strokes: 5, category: 'angka_waktu', examples: [{ word: '左手', reading: 'ひだりて', meaning: 'tangan kiri' }] },
  { id: 'k031', char: '右', onyomi: 'ウ・ユウ', kunyomi: 'みぎ', meaning: 'kanan', strokes: 5, category: 'angka_waktu', examples: [{ word: '右手', reading: 'みぎて', meaning: 'tangan kanan' }] },
  { id: 'k032', char: '中', onyomi: 'チュウ', kunyomi: 'なか', meaning: 'tengah / dalam', strokes: 4, category: 'angka_waktu', examples: [{ word: '中国', reading: 'ちゅうごく', meaning: 'Tiongkok' }, { word: '中', reading: 'なか', meaning: 'di dalam' }] },
  { id: 'k033', char: '外', onyomi: 'ガイ・ゲ', kunyomi: 'そと・ほか', meaning: 'luar', strokes: 5, category: 'angka_waktu', examples: [{ word: '外国人', reading: 'がいこくじん', meaning: 'orang asing' }, { word: '外', reading: 'そと', meaning: 'di luar' }] },
  { id: 'k034', char: '東', onyomi: 'トウ', kunyomi: 'ひがし', meaning: 'timur', strokes: 8, category: 'angka_waktu', examples: [{ word: '東京', reading: 'とうきょう', meaning: 'Tokyo' }, { word: '東口', reading: 'ひがしぐち', meaning: 'pintu timur' }] },
  { id: 'k035', char: '西', onyomi: 'セイ・サイ', kunyomi: 'にし', meaning: 'barat', strokes: 6, category: 'angka_waktu', examples: [{ word: '西口', reading: 'にしぐち', meaning: 'pintu barat' }] },
  { id: 'k036', char: '南', onyomi: 'ナン', kunyomi: 'みなみ', meaning: 'selatan', strokes: 9, category: 'angka_waktu', examples: [{ word: '南口', reading: 'みなみぐち', meaning: 'pintu selatan' }] },
  { id: 'k037', char: '北', onyomi: 'ホク', kunyomi: 'きた', meaning: 'utara', strokes: 5, category: 'angka_waktu', examples: [{ word: '北海道', reading: 'ほっかいどう', meaning: 'Hokkaido' }] },

  // Alam, Orang & Tempat (36)
  { id: 'k038', char: '火', onyomi: 'カ', kunyomi: 'ひ', meaning: 'api', strokes: 4, category: 'alam_orang', examples: [{ word: '火曜日', reading: 'かようび', meaning: 'hari Selasa' }] },
  { id: 'k039', char: '水', onyomi: 'スイ', kunyomi: 'みず', meaning: 'air', strokes: 4, category: 'alam_orang', examples: [{ word: '水曜日', reading: 'すいようび', meaning: 'hari Rabu' }, { word: 'お水', reading: 'おみず', meaning: 'air minum' }] },
  { id: 'k040', char: '木', onyomi: 'モク・ボク', kunyomi: 'き', meaning: 'pohon / kayu', strokes: 4, category: 'alam_orang', examples: [{ word: '木曜日', reading: 'もくようび', meaning: 'hari Kamis' }] },
  { id: 'k041', char: '金', onyomi: 'キン・コン', kunyomi: 'かね', meaning: 'emas / uang', strokes: 8, category: 'alam_orang', examples: [{ word: 'お金', reading: 'おかね', meaning: 'uang' }, { word: '金曜日', reading: 'きんようび', meaning: 'hari Jumat' }] },
  { id: 'k042', char: '土', onyomi: 'ド・ト', kunyomi: 'つち', meaning: 'tanah', strokes: 3, category: 'alam_orang', examples: [{ word: '土曜日', reading: 'どようび', meaning: 'hari Sabtu' }] },
  { id: 'k043', char: '山', onyomi: 'サン', kunyomi: 'やま', meaning: 'gunung', strokes: 3, category: 'alam_orang', examples: [{ word: '富士山', reading: 'ふじさん', meaning: 'Gunung Fuji' }] },
  { id: 'k044', char: '川', onyomi: 'セン', kunyomi: 'かわ', meaning: 'sungai', strokes: 3, category: 'alam_orang', examples: [{ word: '川', reading: 'かわ', meaning: 'sungai' }] },
  { id: 'k045', char: '花', onyomi: 'カ', kunyomi: 'はな', meaning: 'bunga', strokes: 7, category: 'alam_orang', examples: [{ word: '花火', reading: 'はなび', meaning: 'kembang api' }] },
  { id: 'k046', char: '天', onyomi: 'テン', kunyomi: 'あま', meaning: 'langit / surga', strokes: 4, category: 'alam_orang', examples: [{ word: '天気', reading: 'てんき', meaning: 'cuaca' }] },
  { id: 'k047', char: '気', onyomi: 'キ・ケ', kunyomi: '-', meaning: 'semangat / udara', strokes: 6, category: 'alam_orang', examples: [{ word: '元気', reading: 'げんき', meaning: 'sehat' }, { word: '電気', reading: 'でんき', meaning: 'listrik / lampu' }] },
  { id: 'k048', char: '空', onyomi: 'クウ', kunyomi: 'そら・あ(く)', meaning: 'langit / kosong', strokes: 8, category: 'alam_orang', examples: [{ word: '空港', reading: 'くうこう', meaning: 'bandara' }, { word: '青空', reading: 'あおぞら', meaning: 'langit biru' }] },
  { id: 'k049', char: '雨', onyomi: 'ウ', kunyomi: 'あめ', meaning: 'hujan', strokes: 8, category: 'alam_orang', examples: [{ word: '大雨', reading: 'おおあめ', meaning: 'hujan deras' }] },
  { id: 'k050', char: '電', onyomi: 'デン', kunyomi: '-', meaning: 'listrik', strokes: 13, category: 'alam_orang', examples: [{ word: '電車', reading: 'でんしゃ', meaning: 'kereta listrik' }, { word: '電話', reading: 'でんわ', meaning: 'telepon' }] },
  { id: 'k051', char: '車', onyomi: 'シャ', kunyomi: 'くるま', meaning: 'mobil / kendaraan', strokes: 7, category: 'alam_orang', examples: [{ word: '自動車', reading: 'じどうしゃ', meaning: 'mobil' }, { word: '自転車', reading: 'じてんしゃ', meaning: 'sepeda' }] },
  { id: 'k052', char: '駅', onyomi: 'エキ', kunyomi: '-', meaning: 'stasiun', strokes: 14, category: 'alam_orang', examples: [{ word: '駅前', reading: 'えきまえ', meaning: 'depan stasiun' }] },
  { id: 'k053', char: '社', onyomi: 'シャ', kunyomi: 'やしろ', meaning: 'perusahaan / kuil Shinto', strokes: 7, category: 'alam_orang', examples: [{ word: '会社', reading: 'かいしゃ', meaning: 'perusahaan' }, { word: '社長', reading: 'しゃちょう', meaning: 'direktur' }] },
  { id: 'k054', char: '店', onyomi: 'テン', kunyomi: 'みせ', meaning: 'toko', strokes: 8, category: 'alam_orang', examples: [{ word: '店員', reading: 'てんいん', meaning: 'pegawai toko' }] },
  { id: 'k055', char: '国', onyomi: 'コク', kunyomi: 'くに', meaning: 'negara', strokes: 8, category: 'alam_orang', examples: [{ word: '外国', reading: 'がいこく', meaning: 'luar negeri' }, { word: '韓国', reading: 'かんこく', meaning: 'Korea Selatan' }] },
  { id: 'k056', char: '校', onyomi: 'コウ', kunyomi: '-', meaning: 'sekolah', strokes: 10, category: 'alam_orang', examples: [{ word: '学校', reading: 'がっこう', meaning: 'sekolah' }, { word: '高校', reading: 'こうこう', meaning: 'SMA' }] },
  { id: 'k057', char: '学', onyomi: 'ガク', kunyomi: 'まな(ぶ)', meaning: 'belajar / ilmu', strokes: 8, category: 'alam_orang', examples: [{ word: '学生', reading: 'がくせい', meaning: 'pelajar' }, { word: '大学', reading: 'だいがく', meaning: 'universitas' }] },
  { id: 'k058', char: '生', onyomi: 'セイ・ショウ', kunyomi: 'い(きる)・う(まれる)', meaning: 'hidup / lahir', strokes: 5, category: 'alam_orang', examples: [{ word: '先生', reading: 'せんせい', meaning: 'guru' }, { word: '生活', reading: 'せいかつ', meaning: 'kehidupan' }] },
  { id: 'k059', char: '人', onyomi: 'ジン・ニン', kunyomi: 'ひと', meaning: 'orang / manusia', strokes: 2, category: 'alam_orang', examples: [{ word: '日本人', reading: 'にほんじん', meaning: 'orang Jepang' }, { word: '三人', reading: 'さんにん', meaning: 'tiga orang' }] },
  { id: 'k060', char: '男', onyomi: 'ダン・ナン', kunyomi: 'おとこ', meaning: 'laki-laki', strokes: 7, category: 'alam_orang', examples: [{ word: '男の人', reading: 'おとこのひと', meaning: 'pria' }] },
  { id: 'k061', char: '女', onyomi: 'ジョ・ニョ', kunyomi: 'おんな', meaning: 'perempuan', strokes: 3, category: 'alam_orang', examples: [{ word: '女の人', reading: 'おんなのひと', meaning: 'wanita' }] },
  { id: 'k062', char: '子', onyomi: 'シ・ス', kunyomi: 'こ', meaning: 'anak', strokes: 3, category: 'alam_orang', examples: [{ word: '子ども', reading: 'こども', meaning: 'anak-anak' }, { word: '女の子', reading: 'おんなのこ', meaning: 'anak perempuan' }] },
  { id: 'k063', char: '父', onyomi: 'フ', kunyomi: 'ちち', meaning: 'ayah', strokes: 4, category: 'alam_orang', examples: [{ word: 'お父さん', reading: 'おとうさん', meaning: 'ayah (sopan)' }] },
  { id: 'k064', char: '母', onyomi: 'ボ', kunyomi: 'はは', meaning: 'ibu', strokes: 5, category: 'alam_orang', examples: [{ word: 'お母さん', reading: 'おかあさん', meaning: 'ibu (sopan)' }] },
  { id: 'k065', char: '友', onyomi: 'ユウ', kunyomi: 'とも', meaning: 'teman', strokes: 4, category: 'alam_orang', examples: [{ word: '友達', reading: 'ともだち', meaning: 'teman' }] },
  { id: 'k066', char: '名', onyomi: 'メイ・ミョウ', kunyomi: 'な', meaning: 'nama / terkenal', strokes: 6, category: 'alam_orang', examples: [{ word: '名前', reading: 'なまえ', meaning: 'nama' }, { word: '有名', reading: 'ゆうめい', meaning: 'terkenal' }] },
  { id: 'k067', char: '本', onyomi: 'ホン', kunyomi: 'もと', meaning: 'buku / asal', strokes: 5, category: 'alam_orang', examples: [{ word: '日本', reading: 'にほん', meaning: 'Jepang' }, { word: '本屋', reading: 'ほんや', meaning: 'toko buku' }] },
  { id: 'k068', char: '語', onyomi: 'ゴ', kunyomi: 'かた(る)', meaning: 'bahasa / kata', strokes: 14, category: 'alam_orang', examples: [{ word: '日本語', reading: 'にほんご', meaning: 'bahasa Jepang' }, { word: '英語', reading: 'えいご', meaning: 'bahasa Inggris' }] },
  { id: 'k069', char: '目', onyomi: 'モク', kunyomi: 'め', meaning: 'mata', strokes: 5, category: 'alam_orang', examples: [{ word: '目', reading: 'め', meaning: 'mata' }] },
  { id: 'k070', char: '耳', onyomi: 'ジ', kunyomi: 'みみ', meaning: 'telinga', strokes: 6, category: 'alam_orang', examples: [{ word: '耳', reading: 'みみ', meaning: 'telinga' }] },
  { id: 'k071', char: '口', onyomi: 'コウ・ク', kunyomi: 'くち', meaning: 'mulut / pintu masuk', strokes: 3, category: 'alam_orang', examples: [{ word: '入口', reading: 'いりぐち', meaning: 'pintu masuk' }, { word: '出口', reading: 'でぐち', meaning: 'pintu keluar' }] },
  { id: 'k072', char: '手', onyomi: 'シュ', kunyomi: 'て', meaning: 'tangan', strokes: 4, category: 'alam_orang', examples: [{ word: '手紙', reading: 'てがみ', meaning: 'surat' }, { word: '上手', reading: 'じょうず', meaning: 'pandai' }] },
  { id: 'k073', char: '足', onyomi: 'ソク', kunyomi: 'あし・た(りる)', meaning: 'kaki / cukup', strokes: 7, category: 'alam_orang', examples: [{ word: '足りる', reading: 'たりる', meaning: 'cukup' }] },

  // Kata Kerja & Kata Sifat (30)
  { id: 'k074', char: '大', onyomi: 'ダイ・タイ', kunyomi: 'おお(きい)', meaning: 'besar', strokes: 3, category: 'aktivitas_sifat', examples: [{ word: '大きい', reading: 'おおきい', meaning: 'besar' }, { word: '大学', reading: 'だいがく', meaning: 'universitas' }] },
  { id: 'k075', char: '小', onyomi: 'ショウ', kunyomi: 'ちい(さい)・こ', meaning: 'kecil', strokes: 3, category: 'aktivitas_sifat', examples: [{ word: '小さい', reading: 'ちいさい', meaning: 'kecil' }, { word: '小学校', reading: 'しょうがっこう', meaning: 'SD' }] },
  { id: 'k076', char: '高', onyomi: 'コウ', kunyomi: 'たか(い)', meaning: 'tinggi / mahal', strokes: 10, category: 'aktivitas_sifat', examples: [{ word: '高い', reading: 'たかい', meaning: 'tinggi/mahal' }] },
  { id: 'k077', char: '安', onyomi: 'アン', kunyomi: 'やす(い)', meaning: 'murah / aman', strokes: 6, category: 'aktivitas_sifat', examples: [{ word: '安い', reading: 'やすい', meaning: 'murah' }, { word: '安心', reading: 'あんしん', meaning: 'lega' }] },
  { id: 'k078', char: '新', onyomi: 'シン', kunyomi: 'あたら(しい)', meaning: 'baru', strokes: 13, category: 'aktivitas_sifat', examples: [{ word: '新しい', reading: 'あたらしい', meaning: 'baru' }, { word: '新聞', reading: 'しんぶん', meaning: 'koran' }] },
  { id: 'k079', char: '古', onyomi: 'コ', kunyomi: 'ふる(い)', meaning: 'lama / tua', strokes: 5, category: 'aktivitas_sifat', examples: [{ word: '古い', reading: 'ふるい', meaning: 'tua / kuno' }] },
  { id: 'k080', char: '長', onyomi: 'チョウ', kunyomi: 'なが(い)', meaning: 'panjang / kepala', strokes: 8, category: 'aktivitas_sifat', examples: [{ word: '長い', reading: 'ながい', meaning: 'panjang' }, { word: '校長', reading: 'こうちょう', meaning: 'kepala sekolah' }] },
  { id: 'k081', char: '多', onyomi: 'タ', kunyomi: 'おお(い)', meaning: 'banyak', strokes: 6, category: 'aktivitas_sifat', examples: [{ word: '多い', reading: 'おおい', meaning: 'banyak' }] },
  { id: 'k082', char: '少', onyomi: 'ショウ', kunyomi: 'すく(ない)・すこ(し)', meaning: 'sedikit', strokes: 4, category: 'aktivitas_sifat', examples: [{ word: '少し', reading: 'すこし', meaning: 'sedikit' }, { word: '少ない', reading: 'すくない', meaning: 'sedikit (jumlah)' }] },
  { id: 'k083', char: '白', onyomi: 'ハク・ビャク', kunyomi: 'しろ(い)', meaning: 'putih', strokes: 5, category: 'aktivitas_sifat', examples: [{ word: '白い', reading: 'しろい', meaning: 'putih' }, { word: '面白い', reading: 'おもしろい', meaning: 'menarik' }] },
  { id: 'k084', char: '魚', onyomi: 'ギョ', kunyomi: 'さかな・うお', meaning: 'ikan', strokes: 11, category: 'alam_orang', examples: [{ word: '魚', reading: 'さかな', meaning: 'ikan' }, { word: '金魚', reading: 'きんぎょ', meaning: 'ikan mas koki' }] },
  { id: 'k085', char: '行', onyomi: 'コウ・ギョウ', kunyomi: 'い(く)・おこな(う)', meaning: 'pergi / melakukan', strokes: 6, category: 'aktivitas_sifat', examples: [{ word: '行く', reading: 'いく', meaning: 'pergi' }, { word: '旅行', reading: 'りょこう', meaning: 'perjalanan' }] },
  { id: 'k086', char: '来', onyomi: 'ライ', kunyomi: 'く(る)', meaning: 'datang', strokes: 7, category: 'aktivitas_sifat', examples: [{ word: '来る', reading: 'くる', meaning: 'datang' }, { word: '来年', reading: 'らいねん', meaning: 'tahun depan' }] },
  { id: 'k087', char: '出', onyomi: 'シュツ', kunyomi: 'で(る)・だ(す)', meaning: 'keluar / mengeluarkan', strokes: 5, category: 'aktivitas_sifat', examples: [{ word: '出る', reading: 'でる', meaning: 'keluar' }, { word: '出口', reading: 'でぐち', meaning: 'pintu keluar' }] },
  { id: 'k088', char: '入', onyomi: 'ニュウ', kunyomi: 'はい(る)・い(れる)', meaning: 'masuk / memasukkan', strokes: 2, category: 'aktivitas_sifat', examples: [{ word: '入る', reading: 'はいる', meaning: 'masuk' }, { word: '入口', reading: 'いりぐち', meaning: 'pintu masuk' }] },
  { id: 'k089', char: '見', onyomi: 'ケン', kunyomi: 'み(る)', meaning: 'melihat', strokes: 7, category: 'aktivitas_sifat', examples: [{ word: '見る', reading: 'みる', meaning: 'melihat' }] },
  { id: 'k090', char: '聞', onyomi: 'ブン・モン', kunyomi: 'き(く)', meaning: 'mendengar / bertanya', strokes: 14, category: 'aktivitas_sifat', examples: [{ word: '聞く', reading: 'きく', meaning: 'mendengar' }, { word: '新聞', reading: 'しんぶん', meaning: 'koran' }] },
  { id: 'k091', char: '食', onyomi: 'ショク', kunyomi: 'た(べる)', meaning: 'makan', strokes: 9, category: 'aktivitas_sifat', examples: [{ word: '食べる', reading: 'たべる', meaning: 'makan' }, { word: '食べ物', reading: 'たべもの', meaning: 'makanan' }] },
  { id: 'k092', char: '飲', onyomi: 'イン', kunyomi: 'の(む)', meaning: 'minum', strokes: 12, category: 'aktivitas_sifat', examples: [{ word: '飲む', reading: 'のむ', meaning: 'minum' }, { word: '飲み物', reading: 'のみもの', meaning: 'minuman' }] },
  { id: 'k093', char: '読', onyomi: 'ドク', kunyomi: 'よ(む)', meaning: 'membaca', strokes: 14, category: 'aktivitas_sifat', examples: [{ word: '読む', reading: 'よむ', meaning: 'membaca' }] },
  { id: 'k094', char: '書', onyomi: 'ショ', kunyomi: 'か(く)', meaning: 'menulis', strokes: 10, category: 'aktivitas_sifat', examples: [{ word: '書く', reading: 'かく', meaning: 'menulis' }, { word: '辞書', reading: 'じしょ', meaning: 'kamus' }] },
  { id: 'k095', char: '話', onyomi: 'ワ', kunyomi: 'はな(す)・はなし', meaning: 'berbicara / cerita', strokes: 13, category: 'aktivitas_sifat', examples: [{ word: '話す', reading: 'はなす', meaning: 'berbicara' }, { word: '電話', reading: 'でんわ', meaning: 'telepon' }] },
  { id: 'k096', char: '言', onyomi: 'ゲン・ゴン', kunyomi: 'い(う)', meaning: 'berkata', strokes: 7, category: 'aktivitas_sifat', examples: [{ word: '言う', reading: 'いう', meaning: 'berkata' }, { word: '言葉', reading: 'ことば', meaning: 'kata / bahasa' }] },
  { id: 'k097', char: '買', onyomi: 'バイ', kunyomi: 'か(う)', meaning: 'membeli', strokes: 12, category: 'aktivitas_sifat', examples: [{ word: '買う', reading: 'かう', meaning: 'membeli' }, { word: '買い物', reading: 'かいもの', meaning: 'belanja' }] },
  { id: 'k098', char: '会', onyomi: 'カイ・エ', kunyomi: 'あ(う)', meaning: 'bertemu / perkumpulan', strokes: 6, category: 'aktivitas_sifat', examples: [{ word: '会う', reading: 'あう', meaning: 'bertemu' }, { word: '会社', reading: 'かいしゃ', meaning: 'perusahaan' }] },
  { id: 'k099', char: '休', onyomi: 'キュウ', kunyomi: 'やす(む)', meaning: 'istirahat / libur', strokes: 6, category: 'aktivitas_sifat', examples: [{ word: '休む', reading: 'やすむ', meaning: 'beristirahat' }, { word: '夏休み', reading: 'なつやすみ', meaning: 'libur musim panas' }] },
  { id: 'k100', char: '立', onyomi: 'リツ', kunyomi: 'た(つ)', meaning: 'berdiri', strokes: 5, category: 'aktivitas_sifat', examples: [{ word: '立つ', reading: 'たつ', meaning: 'berdiri' }] },
  { id: 'k101', char: '何', onyomi: 'カ', kunyomi: 'なに・なん', meaning: 'apa', strokes: 7, category: 'aktivitas_sifat', examples: [{ word: '何時', reading: 'なんじ', meaning: 'jam berapa' }, { word: '何人', reading: 'なんにん', meaning: 'berapa orang' }] },
  { id: 'k102', char: '道', onyomi: 'ドウ', kunyomi: 'みち', meaning: 'jalan / cara', strokes: 12, category: 'aktivitas_sifat', examples: [{ word: '道', reading: 'みち', meaning: 'jalan' }] },
  { id: 'k103', char: '間', onyomi: 'カン・ケン', kunyomi: 'あいだ・ま', meaning: 'antara / selang waktu', strokes: 12, category: 'aktivitas_sifat', examples: [{ word: '時間', reading: 'じかん', meaning: 'waktu' }, { word: '一週間', reading: 'いっしゅうかん', meaning: 'satu minggu' }] },
];
