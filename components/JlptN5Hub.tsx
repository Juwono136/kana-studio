'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookMarked,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Languages,
  PenTool,
  Play,
  Search,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import {
  ALL_EXERCISE_FORMATS,
  CategoryFilter,
  ExerciseFormat,
  N5ProgressState,
  QUIZ_DIFFICULTY_OPTIONS,
  QuizConfig,
  QuizDifficulty,
  QuizDurationMinutes,
} from '@/lib/cookie-session';
import { DIFFICULTY_META, EXERCISE_FORMAT_META } from '@/lib/quiz-engine';
import { N5BucketId } from '@/lib/firestore-service';
import { speakJapanese, useSpeechSupported } from '@/lib/speech';
import { detectKanaScript, getKanaStrokes } from '@/lib/kana-strokes';
import { JlptN5Skeleton } from './LoadingSkeleton';
import KanaStrokeAnimator from './KanaStrokeAnimator';
import type { N5VocabCategory, N5VocabItem } from '@/lib/n5-vocab-data';
import type { N5KanjiCategory, N5KanjiItem } from '@/lib/n5-kanji-data';
import type { N5GrammarCategory, N5GrammarItem } from '@/lib/n5-grammar-data';

type N5Tab = 'vocab' | 'kanji' | 'bunpou';

interface JlptN5HubProps {
  n5Progress: N5ProgressState;
  initialTab?: N5Tab;
  onActiveTabChange?: (tab: N5Tab) => void;
  onToggleMastered: (bucket: N5BucketId, itemId: string) => void;
  onStartN5Quiz: (config: QuizConfig) => void;
  defaultDuration: QuizDurationMinutes;
}

interface LoadedN5Data {
  vocab: N5VocabItem[];
  vocabLabels: Record<N5VocabCategory | 'all', string>;
  kanji: N5KanjiItem[];
  kanjiLabels: Record<N5KanjiCategory | 'all', string>;
  grammar: N5GrammarItem[];
  grammarLabels: Record<N5GrammarCategory | 'all', string>;
}

const DURATION_OPTIONS: QuizDurationMinutes[] = [1, 5, 10, 20, 30];
const PAGE_SIZE_COMPACT = 24;
const PAGE_SIZE_GRAMMAR = 10;
const IGNORED_WRITING_CHARS = new Set([' ', '/', '・', '　', '〜', '~']);

function extractWritableChars(text: string): string[] {
  return Array.from(text).filter((ch) => !IGNORED_WRITING_CHARS.has(ch));
}

export default function JlptN5Hub({
  n5Progress,
  initialTab = 'vocab',
  onActiveTabChange,
  onToggleMastered,
  onStartN5Quiz,
  defaultDuration,
}: JlptN5HubProps) {
  const speechSupported = useSpeechSupported();
  const [data, setData] = useState<LoadedN5Data | null>(null);
  const [activeTab, setActiveTab] = useState<N5Tab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [duration, setDuration] = useState<QuizDurationMinutes>(defaultDuration);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('mixed');
  const [masteredOnly, setMasteredOnly] = useState(false);
  const [showBunpouTopicPicker, setShowBunpouTopicPicker] = useState(false);
  const [selectedBunpouIds, setSelectedBunpouIds] = useState<string[]>([]);
  const [showFormatPicker, setShowFormatPicker] = useState(false);
  const [selectedFormats, setSelectedFormats] = useState<ExerciseFormat[]>(ALL_EXERCISE_FORMATS);
  const [kanjiStrokesMap, setKanjiStrokesMap] = useState<Record<string, string[]>>({});
  const [writingKanji, setWritingKanji] = useState<N5KanjiItem | null>(null);
  const [writingVocab, setWritingVocab] = useState<N5VocabItem | null>(null);
  const [vocabFormMode, setVocabFormMode] = useState<'primary' | 'kana'>('primary');
  const [vocabCharIdx, setVocabCharIdx] = useState(0);

  const openVocabWriting = (item: N5VocabItem) => {
    setWritingVocab(item);
    setVocabFormMode('primary');
    setVocabCharIdx(0);
  };

  // Lazy-load JLPT N5 curriculum chunks only when user opens JLPT N5 view
  useEffect(() => {
    let active = true;
    Promise.all([
      import('@/lib/n5-vocab-data'),
      import('@/lib/n5-kanji-data'),
      import('@/lib/n5-grammar-data'),
      import('@/lib/kanji-strokes'),
      import('@/lib/vocab-kanji-strokes'),
    ]).then(([vocabMod, kanjiMod, grammarMod, strokeMod, vocabStrokeMod]) => {
      if (!active) return;
      setData({
        vocab: vocabMod.N5_VOCAB_ITEMS,
        vocabLabels: vocabMod.N5_VOCAB_CATEGORY_LABELS,
        kanji: kanjiMod.N5_KANJI_ITEMS,
        kanjiLabels: kanjiMod.N5_KANJI_CATEGORY_LABELS,
        grammar: grammarMod.N5_GRAMMAR_ITEMS,
        grammarLabels: grammarMod.N5_GRAMMAR_CATEGORY_LABELS,
      });
      setKanjiStrokesMap({
        ...strokeMod.KANJI_STROKES,
        ...vocabStrokeMod.VOCAB_KANJI_STROKES,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const handleTabChange = (nextTab: N5Tab) => {
    setActiveTab(nextTab);
    onActiveTabChange?.(nextTab);
    setCategory('all');
    setSearchQuery('');
    setPage(1);
    if (nextTab !== 'bunpou') {
      setShowBunpouTopicPicker(false);
    }
  };

  const masteredSet = useMemo(() => {
    return new Set(n5Progress[activeTab] || []);
  }, [activeTab, n5Progress]);

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();

    if (activeTab === 'vocab') {
      return data.vocab.filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (!q) return true;
        return (
          item.kana.toLowerCase().includes(q) ||
          (item.kanji && item.kanji.toLowerCase().includes(q)) ||
          item.romaji.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q)
        );
      });
    }

    if (activeTab === 'kanji') {
      return data.kanji.filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (!q) return true;
        return (
          item.char.includes(q) ||
          item.onyomi.toLowerCase().includes(q) ||
          item.kunyomi.toLowerCase().includes(q) ||
          item.meaning.toLowerCase().includes(q)
        );
      });
    }

    return data.grammar.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.pattern.toLowerCase().includes(q) ||
        item.romaji.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q)
      );
    });
  }, [activeTab, category, data, searchQuery]);

  if (!data) {
    return <JlptN5Skeleton />;
  }

  const pageSize = activeTab === 'bunpou' ? PAGE_SIZE_GRAMMAR : PAGE_SIZE_COMPACT;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice((safePage - 1) * pageSize, safePage * pageSize);

  const totalCountInTab =
    activeTab === 'vocab'
      ? data.vocab.length
      : activeTab === 'kanji'
        ? data.kanji.length
        : data.grammar.length;
  const masteredCountInTab =
    activeTab === 'vocab'
      ? data.vocab.filter((v) => masteredSet.has(v.id)).length
      : activeTab === 'kanji'
        ? data.kanji.filter((k) => masteredSet.has(k.id)).length
        : data.grammar.filter((g) => masteredSet.has(g.id)).length;
  const masteredCountInFilter =
    activeTab === 'vocab'
      ? data.vocab.filter((v) => (category === 'all' || v.category === category) && masteredSet.has(v.id)).length
      : activeTab === 'kanji'
        ? data.kanji.filter((k) => (category === 'all' || k.category === category) && masteredSet.has(k.id)).length
        : selectedBunpouIds.length > 0
          ? data.grammar.filter((g) => selectedBunpouIds.includes(g.id) && masteredSet.has(g.id)).length
          : data.grammar.filter((g) => (category === 'all' || g.category === category) && masteredSet.has(g.id)).length;
  const masteryPercent =
    totalCountInTab > 0 ? Math.round((masteredCountInTab / totalCountInTab) * 100) : 0;
  const isMasteredQuizEmpty = masteredOnly && masteredCountInFilter === 0;
  const masteredWord = activeTab === 'bunpou' ? 'Sudah Paham' : 'Sudah Hafal';
  const masteredAction = activeTab === 'bunpou' ? 'Tandai Paham' : 'Tandai Hafal';

  const categoryEntries =
    activeTab === 'vocab'
      ? Object.entries(data.vocabLabels)
      : activeTab === 'kanji'
        ? Object.entries(data.kanjiLabels)
        : Object.entries(data.grammarLabels);

  const toggleBunpouTopicId = (id: string) => {
    setSelectedBunpouIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleFormat = (fmt: ExerciseFormat) => {
    setSelectedFormats((prev) => {
      if (prev.includes(fmt)) {
        return prev.length <= 1 ? prev : prev.filter((f) => f !== fmt);
      }
      return [...prev, fmt];
    });
  };

  const handleLaunchQuiz = () => {
    if (isMasteredQuizEmpty) return;
    const moduleMap: Record<N5Tab, QuizConfig['module']> = {
      vocab: 'n5_vocab',
      kanji: 'n5_kanji',
      bunpou: 'n5_bunpou',
    };
    const usingCustomTopics = activeTab === 'bunpou' && selectedBunpouIds.length > 0;
    onStartN5Quiz({
      module: moduleMap[activeTab],
      script: 'n5',
      category: usingCustomTopics ? ('custom_topics' as CategoryFilter) : (category as CategoryFilter),
      questionType: activeTab,
      durationMinutes: duration,
      selectedGrammarIds: usingCustomTopics ? selectedBunpouIds : undefined,
      exerciseFormats: selectedFormats,
      difficulty,
      masteredOnly,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-5 sm:space-y-7"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs sm:text-sm font-medium text-[#D9381E] tabular-nums">
            Kurikulum Standar JLPT N5 · {data.vocab.length} Kosakata · {data.kanji.length} Kanji ·{' '}
            {data.grammar.length} Bunpou
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
            Pusat Belajar & Latihan JLPT N5
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] max-w-2xl leading-relaxed">
            Pelajari kosakata esensial, 103 kanji standar N5, dan 42 pola tata bahasa (bunpou),
            lalu uji pemahaman dengan 7 tipe kuis interaktif berbatas waktu.
          </p>
        </div>

        {/* Mastery Summary */}
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 w-full md:w-72 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#64748B]">
            <span className="truncate">Progres Hafalan Tab Ini</span>
            <span className="font-semibold text-[#18181B] tabular-nums shrink-0">
              {masteredCountInTab} / {totalCountInTab} ({masteryPercent}%)
            </span>
          </div>
          <div className="w-full h-2 bg-[#F0EEE9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#059669] transition-all duration-300"
              style={{ width: `${masteryPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Quick Quiz Launcher Strip */}
      <section className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#18181B]">
              <Sparkles className="w-4 h-4 text-[#D9381E] shrink-0" />
              <span className="leading-snug">
                Latihan Cepat:{' '}
                {activeTab === 'vocab'
                  ? 'Kuis Kosakata N5'
                  : activeTab === 'kanji'
                    ? 'Kuis 103 Kanji N5'
                    : 'Kuis Bunpou (Tata Bahasa) N5'}
              </span>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {masteredOnly
                ? `Mode Fokus ${masteredWord} (${masteredCountInFilter} materi aktif) · `
                : activeTab === 'bunpou' && selectedBunpouIds.length > 0
                  ? `${selectedBunpouIds.length} topik bunpou dipilih khusus · `
                  : 'Soal diacak otomatis sesuai tab & filter aktif · '}
              Level {DIFFICULTY_META[difficulty].shortLabel} ·{' '}
              {selectedFormats.length === ALL_EXERCISE_FORMATS.length
                ? 'Semua 7 tipe soal aktif'
                : `${selectedFormats.length} tipe soal aktif`}
              .
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 shrink-0">
            <div className="grid grid-cols-5 sm:inline-flex items-center gap-1 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-1">
              <Clock className="hidden sm:block w-3.5 h-3.5 text-[#64748B] ml-2 mr-1 shrink-0" />
              {DURATION_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDuration(m)}
                  className={`min-h-[38px] sm:min-h-[34px] px-2 sm:px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                    duration === m
                      ? 'bg-[#18181B] text-white'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowFormatPicker((v) => !v)}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium border rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                selectedFormats.length < ALL_EXERCISE_FORMATS.length
                  ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                  : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:bg-[#F0EEE9]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>Tipe Soal ({selectedFormats.length})</span>
              {showFormatPicker ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            {activeTab === 'bunpou' && (
              <button
                type="button"
                onClick={() => setShowBunpouTopicPicker((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium border rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  selectedBunpouIds.length > 0
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:bg-[#F0EEE9]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {selectedBunpouIds.length > 0
                    ? `Topik (${selectedBunpouIds.length})`
                    : 'Pilih Topik'}
                </span>
                {showBunpouTopicPicker ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>
            )}

            <button
              type="button"
              disabled={isMasteredQuizEmpty}
              onClick={handleLaunchQuiz}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Mulai Kuis ({duration} Menit)</span>
            </button>
          </div>
        </div>

        {/* Study Scope Row: All Material vs Mastered Only */}
        <div className="pt-3 border-t border-[#F0EEE9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-medium text-[#64748B] shrink-0">
            Sumber Materi Soal:
          </span>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMasteredOnly(false)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                !masteredOnly
                  ? 'bg-[#18181B] text-white border-[#18181B]'
                  : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#C7C4BC]'
              }`}
            >
              Semua Materi
            </button>
            <button
              type="button"
              onClick={() => setMasteredOnly(true)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer tabular-nums inline-flex items-center justify-center gap-1.5 ${
                masteredOnly
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#C7C4BC]'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>
                Hanya {masteredWord} ({masteredCountInFilter})
              </span>
            </button>
          </div>
        </div>

        {isMasteredQuizEmpty && (
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-[#92400E] leading-relaxed">
              {masteredCountInTab === 0
                ? `Belum ada materi pada tab ini. Klik tombol "${masteredAction}" di kartu materi bawah terlebih dahulu.`
                : `Ada ${masteredCountInTab} materi ${masteredWord}, namun 0 pada filter kategori/topik yang sedang dipilih.`}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {masteredCountInTab > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setSelectedBunpouIds([]);
                  }}
                  className="min-h-[34px] px-3 py-1 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Semua Kategori
                </button>
              )}
              <button
                type="button"
                onClick={() => setMasteredOnly(false)}
                className="min-h-[34px] px-3 py-1 text-xs font-semibold text-[#92400E] bg-white border border-[#FCD34D] hover:bg-[#FEF3C7] rounded-lg cursor-pointer whitespace-nowrap"
              >
                Semua Materi
              </button>
            </div>
          </div>
        )}

        {/* Difficulty Selector Row inside Quick Quiz Launcher */}
        <div className="pt-3 border-t border-[#F0EEE9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <span className="text-xs font-medium text-[#64748B] shrink-0">
            Level Kesulitan Soal:
          </span>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5">
            {QUIZ_DIFFICULTY_OPTIONS.map((diffKey) => {
              const active = difficulty === diffKey;
              return (
                <button
                  key={diffKey}
                  type="button"
                  onClick={() => setDifficulty(diffKey)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  {DIFFICULTY_META[diffKey].shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expandable Quick Exercise Format Picker */}
        {showFormatPicker && (
          <div className="pt-4 border-t border-[#F0EEE9] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#52525B]">
                Pilih tipe soal yang akan diacak saat latihan berlangsung:
              </p>
              <button
                type="button"
                onClick={() => setSelectedFormats([...ALL_EXERCISE_FORMATS])}
                className="text-xs font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg px-2.5 py-1.5 cursor-pointer"
              >
                Pilih Semua (7)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {ALL_EXERCISE_FORMATS.map((fmt) => {
                const picked = selectedFormats.includes(fmt);
                const meta = EXERCISE_FORMAT_META[fmt];
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => toggleFormat(fmt)}
                    className={`min-h-[48px] p-2.5 rounded-xl border text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                      picked
                        ? 'bg-[#ECFDF5]/60 border-[#059669]'
                        : 'bg-[#FAF9F6] border-[#E7E5E0] hover:border-[#C7C4BC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-[#18181B] truncate">
                        {meta.label}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate">{meta.group}</p>
                    </div>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                        picked
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      {picked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Expandable Quick Bunpou Topic Picker */}
        {activeTab === 'bunpou' && showBunpouTopicPicker && (
          <div className="pt-4 border-t border-[#F0EEE9] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#52525B]">
                Pilih pola bunpou tertentu, atau kosongkan pilihan untuk menguji semua topik:
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBunpouIds(data.grammar.map((g) => g.id))}
                  className="text-xs font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg px-2.5 py-1.5 cursor-pointer"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBunpouIds([])}
                  className="text-xs font-medium text-[#64748B] hover:text-[#DC2626] bg-[#FAF9F6] border border-[#E7E5E0] rounded-lg px-2.5 py-1.5 cursor-pointer"
                >
                  Reset (Semua)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {data.grammar.map((g) => {
                const picked = selectedBunpouIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleBunpouTopicId(g.id)}
                    className={`min-h-[48px] p-2.5 rounded-xl border text-left flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                      picked
                        ? 'bg-[#ECFDF5]/60 border-[#059669]'
                        : 'bg-[#FAF9F6] border-[#E7E5E0] hover:border-[#C7C4BC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-jp text-xs sm:text-sm font-bold text-[#D9381E] truncate">
                        {g.pattern}
                      </p>
                      <p className="text-[11px] text-[#52525B] truncate">{g.title}</p>
                    </div>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                        picked
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'bg-white border-[#CBD5E1]'
                      }`}
                    >
                      {picked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Tabs + Search + Category Filter */}
      <section className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 bg-[#F0EEE9] rounded-xl">
          <button
            type="button"
            onClick={() => handleTabChange('vocab')}
            className={`min-h-[44px] px-1.5 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'vocab'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            <Languages className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span>Kosakata</span>
            <span className="text-[10px] sm:text-xs opacity-75 tabular-nums">
              ({data.vocab.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('kanji')}
            className={`min-h-[44px] px-1.5 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'kanji'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            <BookMarked className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span>Kanji</span>
            <span className="text-[10px] sm:text-xs opacity-75 tabular-nums">
              ({data.kanji.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('bunpou')}
            className={`min-h-[44px] px-1.5 sm:px-3 py-2 text-[11px] sm:text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'bunpou'
                ? 'bg-white text-[#18181B] shadow-xs'
                : 'text-[#64748B] hover:text-[#18181B]'
            }`}
          >
            <span>Bunpou</span>
            <span className="text-[10px] sm:text-xs opacity-75 tabular-nums">
              ({data.grammar.length})
            </span>
          </button>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                activeTab === 'vocab'
                  ? 'Cari kata Jepang, romaji, atau arti...'
                  : activeTab === 'kanji'
                    ? 'Cari kanji, onyomi/kunyomi, atau arti...'
                    : 'Cari pola tata bahasa atau penjelasan...'
              }
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
            />
          </div>

          <select
            aria-label="Filter kategori"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="w-full sm:w-56 min-h-[44px] px-3.5 py-2 text-sm font-medium bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#D9381E] cursor-pointer"
          >
            {categoryEntries.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Empty Search Result */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
          Tidak ada materi yang cocok dengan pencarian Anda.
        </div>
      ) : (
        <>
          {/* TAB 1: KOSAKATA */}
          {activeTab === 'vocab' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(paginatedItems as N5VocabItem[]).map((item) => {
                const mastered = masteredSet.has(item.id);
                return (
                  <article
                    key={item.id}
                    className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      mastered ? 'border-[#A7F3D0] bg-[#ECFDF5]/20' : 'border-[#E7E5E0]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openVocabWriting(item)}
                            aria-label={`Buka animasi cara menulis kosakata ${item.kanji ? item.kanji : item.kana}`}
                            className="font-jp text-2xl font-bold text-[#18181B] hover:text-[#D9381E] transition-colors break-words text-left cursor-pointer"
                          >
                            {item.kanji ? item.kanji : item.kana}
                          </button>
                          <div className="text-xs text-[#64748B] mt-0.5">
                            {item.kanji ? `${item.kana} · ` : ''}
                            <span className="font-medium text-[#D9381E]">{item.romaji}</span>
                          </div>
                        </div>

                        {speechSupported && (
                          <button
                            type="button"
                            onClick={() => speakJapanese(item.kana)}
                            aria-label={`Dengar ${item.kana}`}
                            className="w-9 h-9 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
                          >
                            <Volume2 className="w-4 h-4 text-[#D9381E]" />
                          </button>
                        )}
                      </div>

                      <div className="text-sm sm:text-base font-semibold text-[#18181B]">
                        {item.meaning}
                      </div>

                      <div className="text-xs text-[#64748B]">{item.pos}</div>

                      {item.example && (
                        <div className="pt-2 border-t border-[#F0EEE9] text-xs text-[#52525B] space-y-0.5">
                          <p className="font-jp text-[#18181B]">{item.example.jp}</p>
                          <p className="text-[#64748B]">{item.example.id}</p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openVocabWriting(item)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] hover:border-[#D9381E]/50 text-xs font-semibold text-[#18181B] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <PenTool className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                        <span>Animasi &amp; Tulis</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMastered('vocab', item.id)}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          mastered
                            ? 'bg-[#059669] text-white border-[#059669]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#18181B]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{mastered ? 'Sudah Hafal' : 'Tandai Hafal'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* TAB 2: KANJI */}
          {activeTab === 'kanji' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(paginatedItems as N5KanjiItem[]).map((item) => {
                const mastered = masteredSet.has(item.id);
                const mainSpeak = item.examples[0]?.reading ?? item.char;
                return (
                  <article
                    key={item.id}
                    className={`bg-white border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      mastered ? 'border-[#A7F3D0] bg-[#ECFDF5]/20' : 'border-[#E7E5E0]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => setWritingKanji(item)}
                            aria-label={`Buka animasi cara menulis kanji ${item.char}`}
                            className="w-14 h-14 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] hover:border-[#D9381E]/60 flex items-center justify-center font-jp text-3xl font-bold text-[#18181B] shrink-0 transition-colors cursor-pointer"
                          >
                            {item.char}
                          </button>
                          <div className="min-w-0">
                            <div className="text-base font-bold text-[#18181B] capitalize">
                              {item.meaning}
                            </div>
                            <div className="text-xs text-[#64748B] tabular-nums">
                              {item.strokes} goresan
                            </div>
                          </div>
                        </div>

                        {speechSupported && (
                          <button
                            type="button"
                            onClick={() => speakJapanese(mainSpeak)}
                            aria-label={`Dengar contoh ${item.char}`}
                            className="w-9 h-9 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
                          >
                            <Volume2 className="w-4 h-4 text-[#D9381E]" />
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-[#FAF9F6] rounded-lg p-2">
                          <span className="text-[#71717A] block">Onyomi</span>
                          <span className="font-jp font-semibold text-[#18181B]">
                            {item.onyomi}
                          </span>
                        </div>
                        <div className="bg-[#FAF9F6] rounded-lg p-2">
                          <span className="text-[#71717A] block">Kunyomi</span>
                          <span className="font-jp font-semibold text-[#18181B]">
                            {item.kunyomi}
                          </span>
                        </div>
                      </div>

                      {item.examples.length > 0 && (
                        <div className="pt-2 border-t border-[#F0EEE9] space-y-1.5 text-xs">
                          {item.examples.map((ex, idx) => (
                            <div
                              key={idx}
                              className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5"
                            >
                              <span className="font-jp font-medium text-[#18181B] break-words">
                                {ex.word}（{ex.reading}）
                              </span>
                              <span className="text-[#64748B]">{ex.meaning}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setWritingKanji(item)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] hover:border-[#D9381E]/50 text-xs font-semibold text-[#18181B] flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <PenTool className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                        <span>Animasi & Tulis</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMastered('kanji', item.id)}
                        className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          mastered
                            ? 'bg-[#059669] text-white border-[#059669]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#18181B]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{mastered ? 'Sudah Hafal' : 'Tandai Hafal'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* TAB 3: BUNPOU */}
          {activeTab === 'bunpou' && (
            <div className="space-y-4">
              {(paginatedItems as N5GrammarItem[]).map((item) => {
                const mastered = masteredSet.has(item.id);
                return (
                  <article
                    key={item.id}
                    className={`bg-white border rounded-2xl p-4 sm:p-6 space-y-4 transition-colors ${
                      mastered ? 'border-[#A7F3D0] bg-[#ECFDF5]/20' : 'border-[#E7E5E0]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#F0EEE9] pb-3.5">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <h2 className="font-jp text-lg sm:text-2xl font-bold text-[#D9381E] break-words">
                            {item.pattern}
                          </h2>
                          <span className="text-xs font-medium text-[#64748B] break-words">
                            {item.romaji}
                          </span>
                        </div>
                        <p className="font-display text-sm sm:text-base font-semibold text-[#18181B]">
                          {item.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleMastered('bunpou', item.id)}
                        className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start whitespace-nowrap ${
                          mastered
                            ? 'bg-[#059669] text-white border-[#059669]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#18181B]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{mastered ? 'Sudah Paham' : 'Tandai Paham'}</span>
                      </button>
                    </div>

                    <div className="space-y-2.5 text-sm min-w-0">
                      <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#18181B] leading-relaxed break-words">
                        <span className="text-[#64748B]">Rumus: </span>
                        {item.structure}
                      </div>
                      <p className="text-[#52525B] leading-relaxed break-words">
                        {item.explanation}
                      </p>
                    </div>

                    <div className="space-y-2 pt-1">
                      <p className="text-xs font-semibold text-[#64748B]">Contoh Kalimat:</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {item.examples.map((ex, idx) => (
                          <div
                            key={idx}
                            className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 flex items-start justify-between gap-2.5 min-w-0"
                          >
                            <div className="space-y-0.5 text-xs min-w-0">
                              <p className="font-jp text-sm font-semibold text-[#18181B] break-words">
                                {ex.jp}
                              </p>
                              <p className="text-[#71717A] break-words">{ex.romaji}</p>
                              <p className="text-[#52525B] font-medium break-words">{ex.id}</p>
                            </div>
                            {speechSupported && (
                              <button
                                type="button"
                                onClick={() => speakJapanese(ex.jp)}
                                aria-label={`Dengar contoh ${ex.jp}`}
                                className="w-9 h-9 rounded-lg bg-white border border-[#E7E5E0] flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5 text-[#D9381E]" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 bg-white sm:bg-transparent border sm:border-0 border-[#E7E5E0] rounded-2xl p-3.5 sm:p-0">
              <p className="text-xs sm:text-sm text-[#64748B] tabular-nums text-center sm:text-left">
                Halaman <strong className="text-[#18181B]">{safePage}</strong> dari{' '}
                <strong className="text-[#18181B]">{totalPages}</strong> · {filteredItems.length}{' '}
                materi
              </p>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] sm:bg-white border border-[#E7E5E0] rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] sm:bg-white border border-[#E7E5E0] rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {/* Kanji Writing Animation & Freehand Tracing Dialog / Mobile Bottom Sheet */}
      <AnimatePresence>
        {writingKanji && (() => {
          const kanjiList = (activeTab === 'kanji' ? (filteredItems as N5KanjiItem[]) : data.kanji);
          const currentIdx = kanjiList.findIndex((k) => k.id === writingKanji.id);
          const prevKanji = currentIdx > 0 ? kanjiList[currentIdx - 1] : null;
          const nextKanji = currentIdx >= 0 && currentIdx < kanjiList.length - 1 ? kanjiList[currentIdx + 1] : null;
          const isMastered = (n5Progress.kanji || []).includes(writingKanji.id);
          const speakSample = writingKanji.examples[0]?.reading ?? writingKanji.char;

          return (
            <div
              className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4"
              role="dialog"
              aria-modal="true"
              aria-label={`Latihan menulis kanji ${writingKanji.char}`}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setWritingKanji(null)}
                className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              />

              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full md:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-8 md:pb-6 space-y-5 border border-[#E7E5E0] shadow-xl"
              >
                <div className="md:hidden w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto -mt-1" />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B]">
                    Kanji JLPT N5 · {writingKanji.strokes} Goresan
                  </span>
                  <button
                    type="button"
                    onClick={() => setWritingKanji(null)}
                    aria-label="Tutup latihan menulis kanji"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#18181B] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Kanji Identity & Quick Actions */}
                <div className="flex items-center justify-between gap-3 border-b border-[#F0EEE9] pb-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-16 h-16 rounded-2xl bg-[#FAF9F6] border border-[#E7E5E0] flex items-center justify-center font-jp text-4xl font-bold text-[#18181B] shrink-0">
                      {writingKanji.char}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h2 className="font-display text-lg font-bold text-[#18181B] capitalize truncate">
                        {writingKanji.meaning}
                      </h2>
                      <p className="text-xs text-[#64748B] truncate">
                        On: <span className="font-jp font-semibold text-[#18181B]">{writingKanji.onyomi}</span>
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        Kun: <span className="font-jp font-semibold text-[#18181B]">{writingKanji.kunyomi}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(speakSample)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-lg cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleMastered('kanji', writingKanji.id)}
                      className={`inline-flex items-center justify-center gap-1 min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        isMastered
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{isMastered ? 'Hafal' : 'Tandai'}</span>
                    </button>
                  </div>
                </div>

                {/* Stroke Order Animation + Tracing Canvas */}
                <KanaStrokeAnimator
                  key={`kanji-anim-${writingKanji.id}`}
                  char={writingKanji.char}
                  strokes={kanjiStrokesMap[writingKanji.char]}
                  viewBox="0 0 109 109"
                />

                {/* Vocabulary Examples */}
                {writingKanji.examples.length > 0 && (
                  <div className="pt-3 border-t border-[#F0EEE9] space-y-2">
                    <p className="text-xs font-semibold text-[#64748B]">Contoh Penggunaan:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {writingKanji.examples.map((ex, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => speakJapanese(ex.reading)}
                          className="text-left p-2.5 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-jp text-sm font-bold text-[#18181B] truncate">
                              {ex.word}
                            </p>
                            <p className="text-xs text-[#64748B] truncate">
                              <span className="text-[#D9381E] font-medium">{ex.reading}</span> — {ex.meaning}
                            </p>
                          </div>
                          {speechSupported && <Volume2 className="w-3.5 h-3.5 text-[#64748B] shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Prev / Next Kanji Switcher */}
                {(prevKanji || nextKanji) && (
                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#F0EEE9]">
                    <button
                      type="button"
                      disabled={!prevKanji}
                      onClick={() => prevKanji && setWritingKanji(prevKanji)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] text-xs font-semibold text-[#18181B] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {prevKanji ? `${prevKanji.char} (${prevKanji.meaning})` : 'Awal'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!nextKanji}
                      onClick={() => nextKanji && setWritingKanji(nextKanji)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] text-xs font-semibold text-[#18181B] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <span className="truncate">
                        {nextKanji ? `${nextKanji.char} (${nextKanji.meaning})` : 'Akhir'}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                )}
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>

      {/* Kosakata Writing Animation & Freehand Tracing Dialog / Mobile Bottom Sheet */}
      <AnimatePresence>
        {writingVocab && (() => {
          const vocabList = (activeTab === 'vocab' ? (filteredItems as N5VocabItem[]) : data.vocab);
          const currentIdx = vocabList.findIndex((v) => v.id === writingVocab.id);
          const prevVocab = currentIdx > 0 ? vocabList[currentIdx - 1] : null;
          const nextVocab =
            currentIdx >= 0 && currentIdx < vocabList.length - 1 ? vocabList[currentIdx + 1] : null;
          const isMastered = (n5Progress.vocab || []).includes(writingVocab.id);

          const hasKanjiForm = Boolean(writingVocab.kanji && writingVocab.kanji !== writingVocab.kana);
          const activeWord =
            hasKanjiForm && vocabFormMode === 'primary' ? writingVocab.kanji! : writingVocab.kana;
          const writableChars = extractWritableChars(activeWord);
          const safeCharIdx = Math.min(vocabCharIdx, Math.max(0, writableChars.length - 1));
          const activeChar = writableChars[safeCharIdx] ?? writingVocab.kana[0];

          const getCharStrokeInfo = (ch: string) => {
            const kPaths = kanjiStrokesMap[ch];
            if (kPaths && kPaths.length > 0) {
              return {
                isKanji: true,
                strokes: kPaths,
                viewBox: '0 0 109 109',
                script: 'hiragana' as const,
              };
            }
            const detected = detectKanaScript(ch);
            return {
              isKanji: false,
              strokes: getKanaStrokes(ch, detected),
              viewBox: '0 0 100 100',
              script: detected,
            };
          };

          const activeCharInfo = getCharStrokeInfo(activeChar);
          const totalWordStrokes = writableChars.reduce(
            (sum, ch) => sum + getCharStrokeInfo(ch).strokes.length,
            0
          );

          return (
            <div
              className="fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4"
              role="dialog"
              aria-modal="true"
              aria-label={`Latihan menulis kosakata ${writingVocab.kanji || writingVocab.kana}`}
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setWritingVocab(null)}
                className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              />

              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 w-full md:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-3xl md:rounded-2xl p-5 sm:p-6 pb-8 md:pb-6 space-y-4 border border-[#E7E5E0] shadow-xl"
              >
                <div className="md:hidden w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto -mt-1" />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B] tabular-nums">
                    Kosakata JLPT N5 · {writingVocab.pos} · {totalWordStrokes} Total Goresan
                  </span>
                  <button
                    type="button"
                    onClick={() => setWritingVocab(null)}
                    aria-label="Tutup latihan menulis kosakata"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#18181B] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Vocabulary Identity & Quick Actions */}
                <div className="flex items-start justify-between gap-3 border-b border-[#F0EEE9] pb-4">
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-jp text-2xl sm:text-3xl font-bold text-[#18181B] break-words leading-tight">
                      {writingVocab.kanji ? writingVocab.kanji : writingVocab.kana}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B]">
                      {writingVocab.kanji ? `${writingVocab.kana} · ` : ''}
                      <span className="font-semibold text-[#D9381E]">{writingVocab.romaji}</span>
                    </p>
                    <p className="text-sm font-semibold text-[#18181B]">{writingVocab.meaning}</p>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={() => speakJapanese(writingVocab.kana)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-lg cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Dengar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleMastered('vocab', writingVocab.id)}
                      className={`inline-flex items-center justify-center gap-1 min-h-[34px] px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                        isMastered
                          ? 'bg-[#059669] text-white border-[#059669]'
                          : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{isMastered ? 'Hafal' : 'Tandai'}</span>
                    </button>
                  </div>
                </div>

                {/* Kanji vs Kana Script Toggle (for words with Kanji form) */}
                {hasKanjiForm && (
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0EEE9] rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setVocabFormMode('primary');
                        setVocabCharIdx(0);
                      }}
                      className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors truncate cursor-pointer ${
                        vocabFormMode === 'primary'
                          ? 'bg-white text-[#18181B] shadow-xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      Penulisan ({writingVocab.kanji})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVocabFormMode('kana');
                        setVocabCharIdx(0);
                      }}
                      className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors truncate cursor-pointer ${
                        vocabFormMode === 'kana'
                          ? 'bg-white text-[#18181B] shadow-xs'
                          : 'text-[#64748B] hover:text-[#18181B]'
                      }`}
                    >
                      Bacaan Kana ({writingVocab.kana})
                    </button>
                  </div>
                )}

                {/* Interactive Character Sequence Stepper */}
                <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#64748B]">
                      Karakter <strong className="text-[#18181B]">{safeCharIdx + 1}</strong> dari{' '}
                      <strong className="text-[#18181B]">{writableChars.length}</strong>:{' '}
                      <span className="font-jp font-bold text-[#D9381E]">{activeChar}</span>
                    </span>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={safeCharIdx <= 0}
                        onClick={() => setVocabCharIdx((idx) => Math.max(0, idx - 1))}
                        aria-label="Karakter sebelumnya"
                        className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E0] flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={safeCharIdx >= writableChars.length - 1}
                        onClick={() =>
                          setVocabCharIdx((idx) => Math.min(writableChars.length - 1, idx + 1))
                        }
                        aria-label="Karakter berikutnya"
                        className="w-7 h-7 rounded-lg bg-white border border-[#E7E5E0] flex items-center justify-center text-[#18181B] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {writableChars.map((ch, idx) => {
                      const selected = idx === safeCharIdx;
                      const info = getCharStrokeInfo(ch);
                      return (
                        <button
                          key={`${ch}-${idx}`}
                          type="button"
                          onClick={() => setVocabCharIdx(idx)}
                          aria-label={`Pilih karakter ${idx + 1}: ${ch}`}
                          className={`min-w-[44px] min-h-[44px] px-2 py-1 rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#18181B] text-white border-[#18181B]'
                              : 'bg-white text-[#18181B] border-[#E7E5E0] hover:border-[#D9381E]/60'
                          }`}
                        >
                          <span className="font-jp text-lg font-bold leading-none">{ch}</span>
                          <span
                            className={`text-[9px] tabular-nums mt-0.5 ${
                              selected ? 'text-white/80' : 'text-[#71717A]'
                            }`}
                          >
                            {info.strokes.length}g
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Stroke Order Animation + Tracing Canvas */}
                <KanaStrokeAnimator
                  key={`vocab-anim-${writingVocab.id}-${vocabFormMode}-${safeCharIdx}-${activeChar}`}
                  char={activeChar}
                  script={activeCharInfo.script}
                  strokes={activeCharInfo.isKanji ? activeCharInfo.strokes : undefined}
                  viewBox={activeCharInfo.viewBox}
                />

                {/* Example Sentence */}
                {writingVocab.example && (
                  <div className="pt-3 border-t border-[#F0EEE9] space-y-2">
                    <p className="text-xs font-semibold text-[#64748B]">Contoh Penggunaan:</p>
                    <button
                      type="button"
                      onClick={() => speakJapanese(writingVocab.example!.jp)}
                      className="w-full text-left p-3 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-between gap-2.5 cursor-pointer"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-jp text-sm font-bold text-[#18181B] break-words">
                          {writingVocab.example.jp}
                        </p>
                        <p className="text-xs text-[#D9381E] break-words">
                          {writingVocab.example.romaji}
                        </p>
                        <p className="text-xs text-[#64748B] break-words">
                          {writingVocab.example.id}
                        </p>
                      </div>
                      {speechSupported && <Volume2 className="w-4 h-4 text-[#64748B] shrink-0" />}
                    </button>
                  </div>
                )}

                {/* Prev / Next Kosakata Switcher */}
                {(prevVocab || nextVocab) && (
                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#F0EEE9]">
                    <button
                      type="button"
                      disabled={!prevVocab}
                      onClick={() => prevVocab && openVocabWriting(prevVocab)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] text-xs font-semibold text-[#18181B] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <ChevronLeft className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {prevVocab
                          ? `${prevVocab.kanji || prevVocab.kana} (${prevVocab.meaning})`
                          : 'Awal'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={!nextVocab}
                      onClick={() => nextVocab && openVocabWriting(nextVocab)}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E5E0] bg-[#FAF9F6] hover:bg-[#F0EEE9] text-xs font-semibold text-[#18181B] inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    >
                      <span className="truncate">
                        {nextVocab
                          ? `${nextVocab.kanji || nextVocab.kana} (${nextVocab.meaning})`
                          : 'Akhir'}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                )}
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </motion.div>
  );
}
