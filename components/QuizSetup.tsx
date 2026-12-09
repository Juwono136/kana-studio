'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookMarked,
  Check,
  Clock,
  Languages,
  Layers,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  ALL_EXERCISE_FORMATS,
  ActiveQuizSession,
  CategoryFilter,
  DEFAULT_N5_PROGRESS,
  ExerciseFormat,
  N5ProgressState,
  QUIZ_DIFFICULTY_OPTIONS,
  QuestionTypeFilter,
  QuizConfig,
  QuizDifficulty,
  QuizDurationMinutes,
  QuizModule,
  ScriptMode,
  normalizeDifficulty,
  normalizeExerciseFormats,
} from '@/lib/cookie-session';
import { CATEGORY_LABELS } from '@/lib/kana-data';
import { N5_VOCAB_CATEGORY_LABELS } from '@/lib/n5-vocab-data';
import { N5_KANJI_CATEGORY_LABELS } from '@/lib/n5-kanji-data';
import {
  N5_GRAMMAR_CATEGORY_LABELS,
  N5_GRAMMAR_ITEMS,
  N5GrammarCategory,
} from '@/lib/n5-grammar-data';
import { N5_CURRICULUM_COUNTS } from '@/lib/n5-counts';
import { getN5MasteredPoolInfo } from '@/lib/n5-mastered';
import { DIFFICULTY_META, EXERCISE_FORMAT_META } from '@/lib/quiz-engine';

interface QuizSetupProps {
  config: QuizConfig;
  activeSession: ActiveQuizSession | null;
  nowMs: number;
  n5Progress?: N5ProgressState;
  onChangeConfig: (next: QuizConfig) => void;
  onStartNewSession: () => void;
  onResumeSession: () => void;
  onDiscardActiveSession: () => void;
  onOpenN5Hub?: (tab: 'vocab' | 'kanji' | 'bunpou') => void;
}

const MODULE_OPTIONS: {
  id: QuizModule;
  title: string;
  subtitle: string;
  sample: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'kana',
    title: 'Huruf Kana',
    subtitle: 'Hiragana & Katakana lengkap',
    sample: 'あ・ア',
    icon: <Languages className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'n5_vocab',
    title: 'Kosakata N5',
    subtitle: `${N5_CURRICULUM_COUNTS.vocab} kosakata standar JLPT`,
    sample: '単語',
    icon: <Layers className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'n5_kanji',
    title: 'Kanji N5',
    subtitle: `${N5_CURRICULUM_COUNTS.kanji} huruf kanji & cara baca`,
    sample: '漢字',
    icon: <BookMarked className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'n5_bunpou',
    title: 'Bunpou N5',
    subtitle: `${N5_CURRICULUM_COUNTS.bunpou} pola tata bahasa & partikel`,
    sample: '文法',
    icon: <Sparkles className="w-4 h-4 shrink-0" />,
  },
];

const SCRIPT_OPTIONS: { id: ScriptMode; title: string; subtitle: string }[] = [
  { id: 'mixed', title: 'Campuran', subtitle: 'Hiragana & Katakana' },
  { id: 'hiragana', title: 'Hiragana', subtitle: 'あいうえお' },
  { id: 'katakana', title: 'Katakana', subtitle: 'アイウエオ' },
];

const KANA_CATEGORY_OPTIONS: { id: CategoryFilter; label: string; sample: string }[] = [
  { id: 'all', label: 'Semua Lengkap', sample: 'あ · が · しゃ · っ' },
  { id: 'basic', label: 'Huruf Dasar', sample: 'あ〜ん / ア〜ン' },
  { id: 'dakuten', label: 'Dakuten (゛)', sample: 'が ざ だ ば' },
  { id: 'handakuten', label: 'Handakuten (゜)', sample: 'ぱ ぴ ぷ ぺ ぽ' },
  { id: 'yoon', label: 'Yōon (Gabungan)', sample: 'きゃ しゃ ちゃ' },
  { id: 'special', label: 'Vokal Panjang & Ganda', sample: 'っ / ッ / ー' },
];

const KANA_QUESTION_TYPE_OPTIONS: { id: QuestionTypeFilter; label: string; desc: string }[] = [
  { id: 'all', label: 'Semua Materi Kana', desc: 'Huruf, kata, dan kalimat bergantian acak' },
  { id: 'char', label: 'Fokus Huruf', desc: 'Pengenalan karakter kana & bunyi romaji' },
  { id: 'word', label: 'Fokus Kata', desc: 'Kosakata pemula termasuk っ & ー' },
  { id: 'sentence', label: 'Fokus Kalimat', desc: 'Ungkapan dan kalimat dasar sehari-hari' },
];

const FORMAT_GROUPS: {
  title: string;
  subtitle: string;
  formats: ExerciseFormat[];
}[] = [
  {
    title: 'Pilihan Ganda',
    subtitle: 'Jawab cepat',
    formats: ['multiple_choice'],
  },
  {
    title: 'Pilihan & Pencocokan (Selection & Matching)',
    subtitle: 'Latih asosiasi visual dan arti',
    formats: ['match_pairs', 'word_selection'],
  },
  {
    title: 'Menyusun Kata & Kalimat (Word & Sentence Construction)',
    subtitle: 'Rakit struktur kalimat aktif',
    formats: ['word_bank', 'fill_blank', 'complete_sentence', 'sentence_translation'],
  },
];

const DURATION_OPTIONS: QuizDurationMinutes[] = [1, 5, 10, 20, 30];

const MODULE_NAME_MAP: Record<QuizModule, string> = {
  kana: 'Huruf Kana',
  n5_vocab: 'Kosakata JLPT N5',
  n5_kanji: 'Kanji JLPT N5',
  n5_bunpou: 'Bunpou JLPT N5',
};

export default function QuizSetup({
  config,
  activeSession,
  nowMs,
  n5Progress = DEFAULT_N5_PROGRESS,
  onChangeConfig,
  onStartNewSession,
  onResumeSession,
  onDiscardActiveSession,
  onOpenN5Hub,
}: QuizSetupProps) {
  const activeModule: QuizModule = config.module ?? 'kana';
  const [bunpouFilterCat, setBunpouFilterCat] = useState<N5GrammarCategory | 'all'>('all');
  const [bunpouScopeOverride, setBunpouScopeOverride] = useState<'all' | 'custom' | null>(null);

  const selectedDifficulty: QuizDifficulty = normalizeDifficulty(config.difficulty);
  const isN5Module = activeModule !== 'kana';
  const isMasteredOnly = Boolean(config.masteredOnly && isN5Module);

  const masteredPoolInfo = useMemo(
    () => getN5MasteredPoolInfo(config, n5Progress),
    [config, n5Progress]
  );
  const masteredBunpouSet = useMemo(() => new Set(n5Progress.bunpou || []), [n5Progress.bunpou]);

  const selectedFormats = useMemo(
    () => normalizeExerciseFormats(config.exerciseFormats),
    [config.exerciseFormats]
  );
  const allFormatsSelected = selectedFormats.length === ALL_EXERCISE_FORMATS.length;

  const hasSelectedGrammar =
    Array.isArray(config.selectedGrammarIds) && config.selectedGrammarIds.length > 0;
  const bunpouScope: 'all' | 'custom' =
    bunpouScopeOverride ?? (hasSelectedGrammar ? 'custom' : 'all');

  const remainingSec =
    activeSession && nowMs > 0
      ? Math.max(0, Math.floor((activeSession.endAt - nowMs) / 1000))
      : 0;
  const hasValidActive = Boolean(activeSession && remainingSec > 0);

  const formatDurationShort = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSelectModule = (nextModule: QuizModule) => {
    if (nextModule === activeModule) return;

    if (nextModule === 'kana') {
      onChangeConfig({
        module: 'kana',
        script: config.script === 'n5' ? 'mixed' : config.script,
        category: 'all',
        questionType:
          config.questionType === 'vocab' ||
          config.questionType === 'kanji' ||
          config.questionType === 'bunpou'
            ? 'all'
            : config.questionType,
        durationMinutes: config.durationMinutes,
        selectedGrammarIds: config.selectedGrammarIds,
        exerciseFormats: selectedFormats,
        difficulty: selectedDifficulty,
        masteredOnly: false,
      });
      return;
    }

    const qTypeMap: Record<'n5_vocab' | 'n5_kanji' | 'n5_bunpou', QuestionTypeFilter> = {
      n5_vocab: 'vocab',
      n5_kanji: 'kanji',
      n5_bunpou: 'bunpou',
    };

    onChangeConfig({
      module: nextModule,
      script: 'n5',
      category: 'all',
      questionType: qTypeMap[nextModule],
      durationMinutes: config.durationMinutes,
      selectedGrammarIds: config.selectedGrammarIds,
      exerciseFormats: selectedFormats,
      difficulty: selectedDifficulty,
      masteredOnly: config.masteredOnly,
    });
  };

  const handleToggleFormat = (fmt: ExerciseFormat) => {
    const exists = selectedFormats.includes(fmt);
    if (exists && selectedFormats.length <= 1) {
      // Keep at least 1 exercise format active so quiz is always valid
      return;
    }
    const nextFormats = exists
      ? selectedFormats.filter((f) => f !== fmt)
      : [...selectedFormats, fmt];
    onChangeConfig({
      ...config,
      exerciseFormats: nextFormats,
    });
  };

  const handleSelectAllFormats = () => {
    onChangeConfig({
      ...config,
      exerciseFormats: [...ALL_EXERCISE_FORMATS],
    });
  };

  const selectedGrammarIds = useMemo(
    () => config.selectedGrammarIds ?? [],
    [config.selectedGrammarIds]
  );

  const visibleGrammarTopics = useMemo(() => {
    if (bunpouFilterCat === 'all') return N5_GRAMMAR_ITEMS;
    return N5_GRAMMAR_ITEMS.filter((g) => g.category === bunpouFilterCat);
  }, [bunpouFilterCat]);

  const handleSetBunpouScope = (mode: 'all' | 'custom') => {
    setBunpouScopeOverride(mode);
    if (mode === 'all') {
      onChangeConfig({
        ...config,
        module: 'n5_bunpou',
        script: 'n5',
        questionType: 'bunpou',
        selectedGrammarIds: [],
      });
    } else if (selectedGrammarIds.length === 0) {
      onChangeConfig({
        ...config,
        module: 'n5_bunpou',
        script: 'n5',
        questionType: 'bunpou',
        category: 'custom_topics' as CategoryFilter,
        selectedGrammarIds: N5_GRAMMAR_ITEMS.slice(0, 3).map((g) => g.id),
      });
    }
  };

  const handleToggleGrammarTopic = (topicId: string) => {
    const exists = selectedGrammarIds.includes(topicId);
    const nextIds = exists
      ? selectedGrammarIds.filter((id) => id !== topicId)
      : [...selectedGrammarIds, topicId];

    setBunpouScopeOverride('custom');
    onChangeConfig({
      ...config,
      module: 'n5_bunpou',
      script: 'n5',
      questionType: 'bunpou',
      category: nextIds.length > 0 ? ('custom_topics' as CategoryFilter) : 'all',
      selectedGrammarIds: nextIds,
    });
  };

  const handleSelectAllVisibleTopics = () => {
    const merged = Array.from(
      new Set([...selectedGrammarIds, ...visibleGrammarTopics.map((g) => g.id)])
    );
    setBunpouScopeOverride('custom');
    onChangeConfig({
      ...config,
      module: 'n5_bunpou',
      script: 'n5',
      questionType: 'bunpou',
      category: 'custom_topics' as CategoryFilter,
      selectedGrammarIds: merged,
    });
  };

  const handleClearVisibleTopics = () => {
    const visibleSet = new Set(visibleGrammarTopics.map((g) => g.id));
    const nextIds = selectedGrammarIds.filter((id) => !visibleSet.has(id));
    setBunpouScopeOverride('custom');
    onChangeConfig({
      ...config,
      module: 'n5_bunpou',
      script: 'n5',
      questionType: 'bunpou',
      category: nextIds.length > 0 ? ('custom_topics' as CategoryFilter) : 'all',
      selectedGrammarIds: nextIds,
    });
  };

  const isBunpouCustomMissingTopics =
    activeModule === 'n5_bunpou' && bunpouScope === 'custom' && selectedGrammarIds.length === 0;
  const isMasteredPoolEmpty =
    isMasteredOnly && masteredPoolInfo.availableInFilterCount === 0;
  const isStartBlocked = isBunpouCustomMissingTopics || isMasteredPoolEmpty;

  const getMasteredActionLabel = () => {
    if (activeModule === 'n5_bunpou') return 'Tandai Paham';
    return 'Tandai Hafal';
  };

  const getMasteredStateWord = () => {
    if (activeModule === 'n5_bunpou') return 'Sudah Paham';
    return 'Sudah Hafal';
  };

  const getSummaryCategoryText = () => {
    if (activeModule === 'kana') {
      return CATEGORY_LABELS[config.category as keyof typeof CATEGORY_LABELS] ?? 'Semua Lengkap';
    }
    if (activeModule === 'n5_vocab') {
      return (
        N5_VOCAB_CATEGORY_LABELS[config.category as keyof typeof N5_VOCAB_CATEGORY_LABELS] ??
        'Semua Kosakata'
      );
    }
    if (activeModule === 'n5_kanji') {
      return (
        N5_KANJI_CATEGORY_LABELS[config.category as keyof typeof N5_KANJI_CATEGORY_LABELS] ??
        'Semua Kanji N5'
      );
    }
    if (bunpouScope === 'custom') {
      return `${selectedGrammarIds.length} Topik Dipilih`;
    }
    return (
      N5_GRAMMAR_CATEGORY_LABELS[config.category as keyof typeof N5_GRAMMAR_CATEGORY_LABELS] ??
      'Semua Bunpou N5'
    );
  };

  const categoryStepNumber = isN5Module ? 3 : 3;
  const difficultyStepNumber = activeModule === 'kana' ? 5 : 4;
  const formatStepNumber = activeModule === 'kana' ? 6 : 5;
  const durationStepNumber = activeModule === 'kana' ? 7 : 6;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-6 sm:space-y-8"
    >
      {/* Page Heading */}
      <div className="space-y-1.5">
        <p className="text-xs sm:text-sm font-medium text-[#D9381E]">
          Menu Latihan Lengkap · Kana & JLPT N5
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
          Pengaturan Sesi Latihan
        </h1>
        <p className="text-sm sm:text-base text-[#64748B]">
          Pilih modul materi, pilih tipe soal interaktif (Pilihan Ganda, Pencocokan, hingga Susun
          Kalimat), dan atur batas waktu. Semua pertanyaan selalu diacak otomatis.
        </p>
      </div>

      {/* Resume Active Session Banner */}
      {hasValidActive && activeSession && (
        <div className="bg-white border border-[#D9381E]/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-[#18181B]">
              Ada sesi {MODULE_NAME_MAP[activeSession.config.module ?? 'kana']} yang masih berjalan
            </p>
            <p className="text-xs sm:text-sm text-[#64748B] tabular-nums">
              Sisa waktu {formatDurationShort(remainingSec)} ·{' '}
              {activeSession.answers.length} soal telah dijawab
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onDiscardActiveSession}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#18181B] bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
            <button
              type="button"
              onClick={onResumeSession}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Lanjutkan</span>
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Setup Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Training Module Selector */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                1. Pilih Modul Latihan
              </h2>
              <span className="text-xs text-[#64748B]">Semua latihan Kana & JLPT N5</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MODULE_OPTIONS.map((mod) => {
                const active = activeModule === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => handleSelectModule(mod.id)}
                    className={`min-h-[72px] p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                      active
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <span className={active ? 'text-[#D9381E]' : 'text-[#64748B]'}>
                          {mod.icon}
                        </span>
                        <span>{mod.title}</span>
                      </div>
                      <p
                        className={`text-xs leading-snug ${
                          active ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                        }`}
                      >
                        {mod.subtitle}
                      </p>
                    </div>
                    <span
                      className={`font-jp text-lg sm:text-xl font-bold shrink-0 ${
                        active ? 'text-white' : 'text-[#D9381E]'
                      }`}
                    >
                      {mod.sample}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* MODULE-SPECIFIC OPTIONS */}
          {activeModule === 'kana' && (
            <>
              {/* 2. Script Mode */}
              <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                    2. Jenis Aksara
                  </h2>
                  <span className="text-xs text-[#64748B]">Pilih huruf yang diujikan</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SCRIPT_OPTIONS.map((opt) => {
                    const active = config.script === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, script: opt.id })}
                        className={`min-h-[64px] p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                          active
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                        }`}
                      >
                        <div className="font-semibold text-sm">{opt.title}</div>
                        <div
                          className={`font-jp text-xs mt-1 ${
                            active ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                          }`}
                        >
                          {opt.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. Kana Category */}
              <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                    3. Kategori Huruf
                  </h2>
                  <span className="text-xs text-[#64748B]">Termasuk huruf gabungan</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {KANA_CATEGORY_OPTIONS.map((opt) => {
                    const active = config.category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, category: opt.id })}
                        className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                          active
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                        }`}
                      >
                        <div className="font-semibold text-sm leading-snug">{opt.label}</div>
                        <div
                          className={`font-jp text-xs mt-1 ${
                            active ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                          }`}
                        >
                          {opt.sample}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Kana Material Focus */}
              <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                    4. Cakupan Materi Kana
                  </h2>
                  <span className="text-xs text-[#64748B]">Huruf, kata, atau kalimat</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {KANA_QUESTION_TYPE_OPTIONS.map((opt) => {
                    const active = config.questionType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, questionType: opt.id })}
                        className={`min-h-[64px] p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                          active
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                        }`}
                      >
                        <div className="font-semibold text-sm">{opt.label}</div>
                        <div
                          className={`text-xs mt-1 leading-relaxed ${
                            active ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* N5 Study Source Selector: All Curriculum vs Mastered Only */}
          {isN5Module && (
            <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                    2. Sumber Materi Soal
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Pilih antara seluruh materi kurikulum atau khusus yang sudah Anda tandai{' '}
                    {getMasteredActionLabel().toLowerCase()}.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#059669] tabular-nums">
                  {masteredPoolInfo.totalMarkedInModule} /{' '}
                  {masteredPoolInfo.totalCurriculumInModule} {getMasteredStateWord()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, masteredOnly: false })}
                  className={`min-h-[72px] p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                    !isMasteredOnly
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">Semua Materi Kurikulum</span>
                    {!isMasteredOnly && (
                      <span className="w-5 h-5 rounded-md bg-[#D9381E] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      !isMasteredOnly ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                    }`}
                  >
                    Soal diambil acak dari seluruh {masteredPoolInfo.totalCurriculumInModule} materi{' '}
                    {MODULE_NAME_MAP[activeModule]}.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, masteredOnly: true })}
                  className={`min-h-[72px] p-4 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                    isMasteredOnly
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      Hanya {getMasteredStateWord()} ({masteredPoolInfo.totalMarkedInModule})
                    </span>
                    {isMasteredOnly && (
                      <span className="w-5 h-5 rounded-md bg-[#059669] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isMasteredOnly ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                    }`}
                  >
                    Latihan cepat &amp; fokus hanya dari materi yang sudah Anda tandai.
                  </p>
                </button>
              </div>

              {isMasteredOnly && masteredPoolInfo.availableInFilterCount === 0 && (
                <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#92400E]">
                      {masteredPoolInfo.totalMarkedInModule === 0
                        ? `Belum ada materi ${MODULE_NAME_MAP[activeModule]} yang ditandai ${getMasteredStateWord()}`
                        : `Ada ${masteredPoolInfo.totalMarkedInModule} materi ${getMasteredStateWord()}, tetapi 0 pada filter kategori/topik ini`}
                    </p>
                    <p className="text-xs text-[#92400E]/90 leading-relaxed">
                      {masteredPoolInfo.totalMarkedInModule === 0
                        ? `Buka halaman JLPT N5 dan klik tombol "${getMasteredActionLabel()}" pada materi yang sudah Anda kuasai.`
                        : 'Ubah cakupan ke semua kategori agar seluruh materi yang sudah Anda tandai dapat diujikan.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {masteredPoolInfo.totalMarkedInModule > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setBunpouScopeOverride('all');
                          onChangeConfig({
                            ...config,
                            category: 'all',
                            selectedGrammarIds: [],
                          });
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer"
                      >
                        Gunakan Semua Kategori
                      </button>
                    )}
                    {onOpenN5Hub && masteredPoolInfo.bucket && (
                      <button
                        type="button"
                        onClick={() => onOpenN5Hub(masteredPoolInfo.bucket!)}
                        className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#92400E] bg-white hover:bg-[#FEF3C7] border border-[#FCD34D] rounded-lg transition-colors cursor-pointer"
                      >
                        Buka Materi JLPT N5
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ ...config, masteredOnly: false })}
                      className="min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-[#78350F] hover:underline cursor-pointer"
                    >
                      Pakai Semua Kurikulum
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeModule === 'n5_vocab' && (
            <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                  {categoryStepNumber}. Kategori Kosakata JLPT N5
                </h2>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {isMasteredOnly
                    ? `${masteredPoolInfo.availableInFilterCount} kosakata hafal aktif`
                    : `${N5_CURRICULUM_COUNTS.vocab} kosakata lengkap`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(N5_VOCAB_CATEGORY_LABELS).map(([catKey, label]) => {
                  const active = config.category === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          category: catKey as CategoryFilter,
                        })
                      }
                      className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                        active
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                      }`}
                    >
                      <div className="font-semibold text-sm leading-snug">{label}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeModule === 'n5_kanji' && (
            <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                  {categoryStepNumber}. Kategori {N5_CURRICULUM_COUNTS.kanji} Kanji JLPT N5
                </h2>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {isMasteredOnly
                    ? `${masteredPoolInfo.availableInFilterCount} kanji hafal aktif`
                    : 'Arti kanji & bacaan kata majemuk'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(N5_KANJI_CATEGORY_LABELS).map(([catKey, label]) => {
                  const active = config.category === catKey;
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() =>
                        onChangeConfig({
                          ...config,
                          category: catKey as CategoryFilter,
                        })
                      }
                      className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                        active
                          ? 'bg-[#18181B] text-white border-[#18181B]'
                          : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                      }`}
                    >
                      <div className="font-semibold text-sm leading-snug">{label}</div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {activeModule === 'n5_bunpou' && (
            <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                  {categoryStepNumber}. Pilih Topik Bunpou (Tata Bahasa N5)
                </h2>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {bunpouScope === 'all'
                    ? `Semua ${N5_GRAMMAR_ITEMS.length} topik aktif`
                    : `${selectedGrammarIds.length} topik dipilih`}
                </span>
              </div>

              {/* Scope Toggle: Semua Topik vs Pilih Topik Tertentu */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSetBunpouScope('all')}
                  className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                    bunpouScope === 'all'
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  <div className="font-semibold text-sm">Semua Topik Bunpou</div>
                  <div
                    className={`text-xs mt-1 ${
                      bunpouScope === 'all' ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                    }`}
                  >
                    Uji semua {N5_GRAMMAR_ITEMS.length} pola atau filter per kategori besar
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSetBunpouScope('custom')}
                  className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                    bunpouScope === 'custom'
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  <div className="font-semibold text-sm">Pilih Topik Tertentu</div>
                  <div
                    className={`text-xs mt-1 ${
                      bunpouScope === 'custom' ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                    }`}
                  >
                    Centang pola bunpou spesifik yang ingin dijadikan soal
                  </div>
                </button>
              </div>

              {bunpouScope === 'all' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {Object.entries(N5_GRAMMAR_CATEGORY_LABELS).map(([catKey, label]) => {
                    const active = config.category === catKey;
                    return (
                      <button
                        key={catKey}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            ...config,
                            module: 'n5_bunpou',
                            script: 'n5',
                            questionType: 'bunpou',
                            category: catKey as CategoryFilter,
                            selectedGrammarIds: [],
                          })
                        }
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                          active
                            ? 'bg-[#D9381E]/10 text-[#D9381E] border-[#D9381E]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  {/* Category Quick Filter + Select/Clear Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3">
                    <select
                      aria-label="Filter daftar topik bunpou"
                      value={bunpouFilterCat}
                      onChange={(e) =>
                        setBunpouFilterCat(e.target.value as N5GrammarCategory | 'all')
                      }
                      className="min-h-[38px] px-3 py-1.5 text-xs sm:text-sm font-medium bg-white border border-[#E7E5E0] rounded-lg text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#D9381E] cursor-pointer"
                    >
                      {Object.entries(N5_GRAMMAR_CATEGORY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAllVisibleTopics}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-white hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Pilih Semua
                      </button>
                      <button
                        type="button"
                        onClick={handleClearVisibleTopics}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E7E5E0] rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        Kosongkan
                      </button>
                    </div>
                  </div>

                  {selectedGrammarIds.length === 0 && (
                    <p className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5">
                      Pilih minimal 1 topik Bunpou di bawah ini untuk memulai latihan.
                    </p>
                  )}

                  {/* Selectable Grammar Topics Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                    {visibleGrammarTopics.map((topic) => {
                      const checked = selectedGrammarIds.includes(topic.id);
                      const topicMastered = masteredBunpouSet.has(topic.id);
                      return (
                        <button
                          key={topic.id}
                          type="button"
                          onClick={() => handleToggleGrammarTopic(topic.id)}
                          className={`min-h-[56px] p-3 rounded-xl border text-left transition-all flex items-start justify-between gap-2.5 cursor-pointer ${
                            checked
                              ? 'bg-[#ECFDF5]/60 border-[#059669] text-[#18181B]'
                              : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:border-[#C7C4BC]'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-jp text-sm font-bold text-[#D9381E] break-words">
                              {topic.pattern}
                            </p>
                            <p className="text-xs font-medium text-[#52525B] leading-snug">
                              {topic.title}
                              {topicMastered ? ' · Sudah Paham' : ''}
                            </p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              checked
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'bg-white border-[#CBD5E1]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Difficulty Level Selector (Shared across ALL modules) */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                  {difficultyStepNumber}. Pilih Level Kesulitan Soal
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Berlaku untuk seluruh latihan Kana, Kosakata, Kanji, maupun Bunpou N5.
                </p>
              </div>
              <span className="text-xs font-semibold text-[#D9381E]">
                {DIFFICULTY_META[selectedDifficulty].shortLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {QUIZ_DIFFICULTY_OPTIONS.map((diffKey) => {
                const meta = DIFFICULTY_META[diffKey];
                const active = selectedDifficulty === diffKey;
                return (
                  <button
                    key={diffKey}
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        difficulty: diffKey,
                      })
                    }
                    className={`min-h-[68px] p-3.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                      diffKey === 'mixed' ? 'sm:col-span-2 lg:col-span-3' : ''
                    } ${
                      active
                        ? 'bg-[#18181B] text-white border-[#18181B]'
                        : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm">{meta.label}</span>
                      {active && (
                        <span className="w-5 h-5 rounded-md bg-[#D9381E] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        active ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                      }`}
                    >
                      {meta.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* NEW SECTION: Interactive Exercise Formats Multi-Select */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                  {formatStepNumber}. Pilih Tipe Soal Interaktif
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Pilih satu, beberapa, atau semua tipe soal — pertanyaan diacak dan di-shuffle setiap sesi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSelectAllFormats}
                disabled={allFormatsSelected}
                className={`self-start sm:self-auto min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                  allFormatsSelected
                    ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                    : 'bg-[#FAF9F6] hover:bg-[#F0EEE9] border-[#E7E5E0] text-[#18181B]'
                }`}
              >
                {allFormatsSelected
                  ? 'Semua 7 Tipe Aktif'
                  : `Pilih Semua (${ALL_EXERCISE_FORMATS.length})`}
              </button>
            </div>

            <div className="space-y-4">
              {FORMAT_GROUPS.map((group) => (
                <div key={group.title} className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <h3 className="text-xs sm:text-sm font-semibold text-[#18181B]">
                      {group.title}
                    </h3>
                    <span className="text-[11px] text-[#71717A]">{group.subtitle}</span>
                  </div>
                  <div
                    className={`grid gap-2.5 ${
                      group.formats.length === 1
                        ? 'grid-cols-1'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {group.formats.map((fmt) => {
                      const meta = EXERCISE_FORMAT_META[fmt];
                      const active = selectedFormats.includes(fmt);
                      const isOnlyOneLeft = active && selectedFormats.length === 1;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => handleToggleFormat(fmt)}
                          title={
                            isOnlyOneLeft
                              ? 'Minimal 1 tipe soal harus tetap aktif'
                              : undefined
                          }
                          className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                            active
                              ? 'bg-[#ECFDF5]/70 border-[#059669] text-[#18181B]'
                              : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#52525B] hover:border-[#C7C4BC]'
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-sm font-semibold text-[#18181B] leading-snug">
                              {meta.label}
                            </p>
                            <p className="text-xs text-[#64748B] leading-relaxed">{meta.desc}</p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                              active
                                ? 'bg-[#059669] border-[#059669] text-white'
                                : 'bg-white border-[#CBD5E1]'
                            }`}
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Duration Timer (Shared across ALL modules) */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                {durationStepNumber}. Durasi Batas Waktu
              </h2>
              <span className="text-xs text-[#64748B]">Soal tanpa batas</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {DURATION_OPTIONS.map((minutes) => {
                const active = config.durationMinutes === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, durationMinutes: minutes })}
                    className={`min-h-[52px] px-3 py-3 rounded-xl border text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                      active
                        ? 'bg-[#D9381E] text-white border-[#D9381E]'
                        : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                    }`}
                  >
                    <div className="font-display text-lg font-bold tabular-nums leading-none">
                      {minutes}
                    </div>
                    <div
                      className={`text-[11px] font-medium mt-1 ${
                        active ? 'text-white/90' : 'text-[#64748B]'
                      }`}
                    >
                      Menit
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Summary & Start Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E7E5E0] rounded-2xl p-6 space-y-6">
          <div className="space-y-1 border-b border-[#F0EEE9] pb-4">
            <h2 className="font-display text-lg font-bold text-[#18181B]">
              Ringkasan Latihan
            </h2>
            <p className="text-xs text-[#64748B]">
              Pengaturan otomatis tersimpan untuk sesi berikutnya.
            </p>
          </div>

          <dl className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Modul</dt>
              <dd className="font-semibold text-[#18181B] text-right">
                {MODULE_NAME_MAP[activeModule]}
              </dd>
            </div>

            {activeModule === 'kana' && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#64748B]">Aksara</dt>
                  <dd className="font-semibold text-[#18181B] text-right">
                    {SCRIPT_OPTIONS.find((s) => s.id === config.script)?.title ?? 'Campuran'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[#64748B]">Fokus Materi</dt>
                  <dd className="font-semibold text-[#18181B] text-right">
                    {KANA_QUESTION_TYPE_OPTIONS.find((t) => t.id === config.questionType)?.label ??
                      'Semua Materi Kana'}
                  </dd>
                </div>
              </>
            )}

            {isN5Module && (
              <div className="flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">Sumber Soal</dt>
                <dd
                  className={`font-semibold text-right tabular-nums ${
                    isMasteredOnly
                      ? masteredPoolInfo.availableInFilterCount > 0
                        ? 'text-[#059669]'
                        : 'text-[#DC2626]'
                      : 'text-[#18181B]'
                  }`}
                >
                  {isMasteredOnly
                    ? `Hanya ${getMasteredStateWord()} (${masteredPoolInfo.availableInFilterCount})`
                    : 'Semua Kurikulum'}
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">
                {activeModule === 'n5_bunpou' && bunpouScope === 'custom'
                  ? 'Topik Dipilih'
                  : 'Cakupan'}
              </dt>
              <dd className="font-semibold text-[#18181B] text-right tabular-nums">
                {getSummaryCategoryText()}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Level Soal</dt>
              <dd className="font-semibold text-[#18181B] text-right">
                {DIFFICULTY_META[selectedDifficulty].shortLabel}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-4">
              <dt className="text-[#64748B] shrink-0">Tipe Soal</dt>
              <dd className="font-semibold text-[#18181B] text-right tabular-nums">
                {allFormatsSelected
                  ? 'Semua 7 Tipe (Acak)'
                  : `${selectedFormats.length} Tipe (${selectedFormats
                      .map((f) => EXERCISE_FORMAT_META[f].label)
                      .slice(0, 2)
                      .join(', ')}${selectedFormats.length > 2 ? ', …' : ''})`}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Batas Waktu</dt>
              <dd className="inline-flex items-center gap-1.5 font-semibold text-[#D9381E] tabular-nums">
                <Clock className="w-4 h-4" />
                <span>{config.durationMinutes} Menit</span>
              </dd>
            </div>
          </dl>

          <div className="pt-2 space-y-3">
            <button
              type="button"
              disabled={isStartBlocked}
              onClick={onStartNewSession}
              className="w-full min-h-[52px] px-6 py-3.5 bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-sm sm:text-base rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
            >
              <Shuffle className="w-4 h-4" />
              <span>Mulai Latihan ({config.durationMinutes} Menit)</span>
            </button>
            <p className="text-xs text-center text-[#71717A] leading-relaxed">
              {isMasteredPoolEmpty
                ? `Tandai minimal 1 materi sebagai ${getMasteredStateWord()} atau ubah sumber soal ke Semua Kurikulum.`
                : 'Pertanyaan berganti tanpa batas hingga waktu habis. Skor dan kunci jawaban tampil otomatis di akhir sesi.'}
            </p>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
