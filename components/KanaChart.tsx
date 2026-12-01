'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Volume2, X } from 'lucide-react';
import {
  HIRAGANA_ITEMS,
  KATAKANA_ITEMS,
  KanaCategory,
  KanaItem,
  KanaScript,
  SPECIAL_RULES,
} from '@/lib/kana-data';
import { useSpeechSupported, speakJapanese } from '@/lib/speech';
import KanaStrokeAnimator from './KanaStrokeAnimator';

type ChartTab = 'basic' | 'dakuten_handakuten' | 'yoon' | 'special';

const BASIC_ROWS = ['a', 'ka', 'sa', 'ta', 'na', 'ha', 'ma', 'ya', 'ra', 'wa', 'n'];
const DAKUTEN_ROWS = ['ga', 'za', 'da', 'ba', 'pa'];
const YOON_ROWS = ['kya', 'sha', 'cha', 'nya', 'hya', 'mya', 'rya', 'gya', 'ja', 'bya', 'pya'];

const VOWEL_HEADERS = ['a', 'i', 'u', 'e', 'o'];

export default function KanaChart() {
  const [script, setScript] = useState<KanaScript>('hiragana');
  const [tab, setTab] = useState<ChartTab>('basic');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKana, setSelectedKana] = useState<KanaItem | null>(HIRAGANA_ITEMS[0]);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const speechSupported = useSpeechSupported();

  const items = script === 'hiragana' ? HIRAGANA_ITEMS : KATAKANA_ITEMS;

  const filteredSearchItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return items.filter(
      (item) =>
        item.romaji.toLowerCase().includes(q) ||
        item.char.includes(q) ||
        item.exampleWord.meaning.toLowerCase().includes(q) ||
        item.exampleWord.romaji.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const handleSelectKana = (item: KanaItem) => {
    setSelectedKana(item);
    setMobileSheetOpen(true);
    speakJapanese(item.char);
  };

  const handleSwitchScript = (nextScript: KanaScript) => {
    setScript(nextScript);
    const nextList = nextScript === 'hiragana' ? HIRAGANA_ITEMS : KATAKANA_ITEMS;
    if (selectedKana) {
      const match = nextList.find((k) => k.romaji === selectedKana.romaji && k.category === selectedKana.category);
      setSelectedKana(match ?? nextList[0]);
    } else {
      setSelectedKana(nextList[0]);
    }
  };

  const getCategoryBadgeLabel = (cat: KanaCategory) => {
    if (cat === 'basic') return 'Huruf Dasar';
    if (cat === 'dakuten') return 'Dakuten (゛)';
    if (cat === 'handakuten') return 'Handakuten (゜)';
    if (cat === 'yoon') return 'Yōon (Gabungan)';
    return 'Khusus';
  };

  const renderGridRows = (rowNames: string[], categories: KanaCategory[], isYoon = false) => {
    const cols = isYoon ? [0, 2, 4] : [0, 1, 2, 3, 4];
    const headers = isYoon ? ['ya', 'yu', 'yo'] : VOWEL_HEADERS;

    return (
      <div className="space-y-2">
        {/* Column Headers */}
        <div
          className={`grid gap-2 px-1 text-center text-xs font-medium text-[#94A3B8] ${
            isYoon ? 'grid-cols-3' : 'grid-cols-5'
          }`}
        >
          {headers.map((h) => (
            <div key={h}>{h}</div>
          ))}
        </div>

        {/* Rows */}
        <div className="space-y-2">
          {rowNames.map((rowKey) => {
            // Special row 'n' only has 1 item (col 0)
            if (rowKey === 'n') {
              const nItem = items.find((i) => i.row === 'n');
              if (!nItem) return null;
              const isSelected = selectedKana?.id === nItem.id;
              return (
                <div key={rowKey} className="grid grid-cols-5 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectKana(nItem)}
                    className={`min-h-[64px] sm:min-h-[72px] p-2 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                      isSelected
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#D9381E]/60'
                    }`}
                  >
                    <span className="font-jp text-2xl sm:text-3xl font-bold leading-none">
                      {nItem.char}
                    </span>
                    <span
                      className={`text-xs font-medium mt-1.5 ${
                        isSelected ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                      }`}
                    >
                      {nItem.romaji}
                    </span>
                  </button>
                  <div className="col-span-4 rounded-xl bg-[#F5F3EE]/60 border border-dashed border-[#E7E5E0] flex items-center px-4 text-xs text-[#71717A]">
                    Konsonan tunggal penutup suku kata
                  </div>
                </div>
              );
            }

            return (
              <div
                key={rowKey}
                className={`grid gap-2 ${isYoon ? 'grid-cols-3' : 'grid-cols-5'}`}
              >
                {cols.map((colIdx) => {
                  const item = items.find(
                    (i) =>
                      categories.includes(i.category) && i.row === rowKey && i.col === colIdx
                  );
                  if (!item) {
                    return (
                      <div
                        key={`${rowKey}-${colIdx}`}
                        aria-hidden="true"
                        className="min-h-[64px] sm:min-h-[72px] rounded-xl bg-[#F5F3EE]/40"
                      />
                    );
                  }
                  const isSelected = selectedKana?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectKana(item)}
                      className={`min-h-[64px] sm:min-h-[72px] p-2 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                        isSelected
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#D9381E]/60'
                      }`}
                    >
                      <span className="font-jp text-2xl sm:text-3xl font-bold leading-none">
                        {item.char}
                      </span>
                      <span
                        className={`text-xs font-medium mt-1.5 ${
                          isSelected ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                        }`}
                      >
                        {item.romaji}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
            Daftar Huruf Hiragana & Katakana
          </h1>
          <p className="text-sm sm:text-base text-[#64748B]">
            Ketuk huruf apa saja untuk melihat cara pengucapan, contoh kata, dan mendengarkan suara.
          </p>
        </div>

        {/* Script Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-[#F0EEE9] rounded-xl self-start md:self-auto">
          <button
            type="button"
            onClick={() => handleSwitchScript('hiragana')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              script === 'hiragana'
                ? 'bg-white text-[#18181B] shadow-sm'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Hiragana (あ)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchScript('katakana')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              script === 'katakana'
                ? 'bg-white text-[#18181B] shadow-sm'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            Katakana (ア)
          </button>
        </div>
      </div>

      {/* Category Sub-Tabs & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          {[
            { id: 'basic' as const, label: 'Huruf Dasar (46)' },
            { id: 'dakuten_handakuten' as const, label: 'Dakuten & Handakuten (25)' },
            { id: 'yoon' as const, label: 'Yōon Gabungan (33)' },
            { id: 'special' as const, label: 'Vokal Panjang & Ganda' },
          ].map((item) => {
            const active = tab === item.id && !searchQuery.trim();
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTab(item.id);
                }}
                className={`min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#52525B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari romaji / huruf..."
            aria-label="Cari huruf kana atau romaji"
            className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm bg-white border border-[#E7E5E0] rounded-xl text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#18181B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Content Split: Chart Grid (Left) + Inspector (Desktop Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <div className={tab === 'special' && !filteredSearchItems ? 'lg:col-span-12' : 'lg:col-span-7'}>
          {filteredSearchItems ? (
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#64748B]">
                Menampilkan {filteredSearchItems.length} hasil pencarian untuk &ldquo;{searchQuery}&rdquo;
              </p>
              {filteredSearchItems.length === 0 ? (
                <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
                  Tidak ada huruf yang cocok. Coba kata kunci romaji seperti &ldquo;shi&rdquo;,
                  &ldquo;ga&rdquo;, atau &ldquo;kya&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                  {filteredSearchItems.map((item) => {
                    const isSelected = selectedKana?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectKana(item)}
                        className={`min-h-[68px] p-2 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#D9381E]/60'
                        }`}
                      >
                        <span className="font-jp text-2xl font-bold leading-none">
                          {item.char}
                        </span>
                        <span
                          className={`text-xs font-medium mt-1.5 ${
                            isSelected ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                          }`}
                        >
                          {item.romaji}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : tab === 'basic' ? (
            renderGridRows(BASIC_ROWS, ['basic'], false)
          ) : tab === 'dakuten_handakuten' ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#64748B]">
                  Dakuten (゛) — baris ga, za, da, ba · Handakuten (゜) — baris pa
                </p>
                {renderGridRows(DAKUTEN_ROWS, ['dakuten', 'handakuten'], false)}
              </div>
            </div>
          ) : tab === 'yoon' ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#64748B]">
                Huruf Gabungan (Yōon) — huruf vokal -i digabung dengan ゃ/ゅ/ょ kecil (1 ketukan)
              </p>
              {renderGridRows(YOON_ROWS, ['yoon'], true)}
            </div>
          ) : (
            /* Special Rules: Sokuon, Long Vowels, Katakana Extended */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SPECIAL_RULES.filter((r) => r.script === script).map((rule) => (
                <article
                  key={rule.id}
                  className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 space-y-4 min-w-0"
                >
                  <div className="space-y-2 border-b border-[#F0EEE9] pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3">
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#18181B]">
                        {rule.title}
                      </h2>
                      <span className="font-jp text-base sm:text-lg font-bold text-[#D9381E] break-words">
                        {rule.symbol}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                      {rule.shortDesc}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {rule.examples.map((ex) => (
                      <button
                        key={ex.kana}
                        type="button"
                        onClick={() => speakJapanese(ex.kana)}
                        className="text-left p-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] transition-colors space-y-1 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-jp text-lg font-bold text-[#18181B]">
                            {ex.kana}
                          </span>
                          {speechSupported && (
                            <Volume2 className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                          )}
                        </div>
                        <div className="text-xs font-semibold text-[#D9381E]">{ex.romaji}</div>
                        <div className="text-xs text-[#52525B]">
                          {ex.meaning} · <span className="text-[#71717A]">{ex.highlight}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Desktop Sticky Inspector Card */}
        {(tab !== 'special' || filteredSearchItems) && selectedKana && (
          <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20 bg-white border border-[#E7E5E0] rounded-2xl p-5 xl:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#F0EEE9] pb-3">
              <span className="text-xs font-medium text-[#64748B]">
                {selectedKana.script === 'hiragana' ? 'Hiragana' : 'Katakana'} ·{' '}
                {getCategoryBadgeLabel(selectedKana.category)}
              </span>
              {speechSupported && (
                <button
                  type="button"
                  onClick={() => speakJapanese(selectedKana.char)}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 text-xs font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5 text-[#D9381E]" />
                  <span>Dengar</span>
                </button>
              )}
            </div>

            {/* Compact Identity + Pronunciation Row */}
            <div className="flex items-start gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E0] flex flex-col items-center justify-center shrink-0">
                <span className="font-jp text-4xl font-bold text-[#18181B] leading-none">
                  {selectedKana.char}
                </span>
                <span className="text-xs font-bold text-[#D9381E] mt-1">
                  {selectedKana.romaji}
                </span>
              </div>

              <div className="space-y-1 flex-1 min-w-0">
                <h3 className="text-xs font-semibold text-[#18181B]">Cara Pengucapan</h3>
                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  {selectedKana.pronunciationTip}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F0EEE9]">
              <KanaStrokeAnimator
                key={`desk-${selectedKana.id}`}
                char={selectedKana.char}
                script={selectedKana.script}
              />
            </div>

            <div className="pt-4 border-t border-[#F0EEE9]">
              <button
                type="button"
                onClick={() => speakJapanese(selectedKana.exampleWord.kana)}
                className="w-full text-left p-3.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[#64748B]">Contoh Kosakata</p>
                  <div className="flex flex-wrap items-baseline gap-x-2 mt-0.5">
                    <span className="font-jp text-lg font-bold text-[#18181B]">
                      {selectedKana.exampleWord.kana}
                    </span>
                    <span className="text-xs font-semibold text-[#D9381E]">
                      {selectedKana.exampleWord.romaji}
                    </span>
                    <span className="text-xs text-[#52525B]">
                      — {selectedKana.exampleWord.meaning}
                    </span>
                  </div>
                </div>
                {speechSupported && <Volume2 className="w-4 h-4 text-[#64748B] shrink-0" />}
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Mobile Bottom Sheet Inspector */}
      <AnimatePresence>
        {mobileSheetOpen && selectedKana && (
          <div className="lg:hidden fixed inset-0 z-50 flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSheetOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-h-[88vh] overflow-y-auto bg-white rounded-t-3xl p-5 sm:p-6 pb-8 space-y-5 border-t border-[#E7E5E0]"
            >
              <div className="w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto -mt-1" />

              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#64748B]">
                  {selectedKana.script === 'hiragana' ? 'Hiragana' : 'Katakana'} ·{' '}
                  {getCategoryBadgeLabel(selectedKana.category)}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Tutup detail huruf"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#18181B]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E0] flex flex-col items-center justify-center shrink-0">
                  <span className="font-jp text-4xl font-bold text-[#18181B] leading-none">
                    {selectedKana.char}
                  </span>
                  <span className="text-xs font-bold text-[#D9381E] mt-1">
                    {selectedKana.romaji}
                  </span>
                </div>

                <div className="space-y-2 flex-1 min-w-0">
                  <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                    {selectedKana.pronunciationTip}
                  </p>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(selectedKana.char)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-[#D9381E] rounded-lg"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Putar Suara</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#F0EEE9]">
                <KanaStrokeAnimator
                  key={`mob-${selectedKana.id}`}
                  char={selectedKana.char}
                  script={selectedKana.script}
                />
              </div>

              <button
                type="button"
                onClick={() => speakJapanese(selectedKana.exampleWord.kana)}
                className="w-full text-left p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-[11px] font-medium text-[#64748B]">Contoh Kata</p>
                  <p className="font-jp text-lg font-bold text-[#18181B]">
                    {selectedKana.exampleWord.kana}
                  </p>
                  <p className="text-xs text-[#52525B]">
                    <span className="font-semibold text-[#D9381E]">
                      {selectedKana.exampleWord.romaji}
                    </span>{' '}
                    — {selectedKana.exampleWord.meaning}
                  </p>
                </div>
                {speechSupported && <Volume2 className="w-4 h-4 text-[#64748B] shrink-0" />}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
