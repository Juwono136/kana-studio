'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Clock, Play, RotateCcw, Shuffle } from 'lucide-react';
import {
  ActiveQuizSession,
  CategoryFilter,
  QuestionTypeFilter,
  QuizConfig,
  QuizDurationMinutes,
  ScriptMode,
} from '@/lib/cookie-session';
import { CATEGORY_LABELS } from '@/lib/kana-data';

interface QuizSetupProps {
  config: QuizConfig;
  activeSession: ActiveQuizSession | null;
  nowMs: number;
  onChangeConfig: (next: QuizConfig) => void;
  onStartNewSession: () => void;
  onResumeSession: () => void;
  onDiscardActiveSession: () => void;
}

const SCRIPT_OPTIONS: { id: ScriptMode; title: string; subtitle: string }[] = [
  { id: 'mixed', title: 'Campuran', subtitle: 'Hiragana & Katakana' },
  { id: 'hiragana', title: 'Hiragana', subtitle: 'あいうえお' },
  { id: 'katakana', title: 'Katakana', subtitle: 'アイウエオ' },
];

const CATEGORY_OPTIONS: { id: CategoryFilter; label: string; sample: string }[] = [
  { id: 'all', label: 'Semua Lengkap', sample: 'あ · が · しゃ · っ' },
  { id: 'basic', label: 'Huruf Dasar', sample: 'あ〜ん / ア〜ン' },
  { id: 'dakuten', label: 'Dakuten (゛)', sample: 'が ざ だ ば' },
  { id: 'handakuten', label: 'Handakuten (゜)', sample: 'ぱ ぴ ぷ ぺ ぽ' },
  { id: 'yoon', label: 'Yōon (Gabungan)', sample: 'きゃ しゃ ちゃ' },
  { id: 'special', label: 'Vokal Panjang & Ganda', sample: 'っ / ッ / ー' },
];

const QUESTION_TYPE_OPTIONS: { id: QuestionTypeFilter; label: string; desc: string }[] = [
  { id: 'all', label: 'Semua Tipe (Campuran)', desc: 'Huruf, kata, dan kalimat bergantian acak' },
  { id: 'char', label: 'Tebak Huruf', desc: 'Fokus pengenalan karakter kana & romaji' },
  { id: 'word', label: 'Tebak Kata', desc: 'Membaca kosakata pemula termasuk っ & ー' },
  { id: 'sentence', label: 'Tebak Kalimat', desc: 'Memahami ungkapan dan kalimat dasar' },
];

const DURATION_OPTIONS: QuizDurationMinutes[] = [1, 5, 10, 20, 30];

export default function QuizSetup({
  config,
  activeSession,
  nowMs,
  onChangeConfig,
  onStartNewSession,
  onResumeSession,
  onDiscardActiveSession,
}: QuizSetupProps) {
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-8"
    >
      {/* Page Heading */}
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
          Pengaturan Sesi Latihan
        </h1>
        <p className="text-sm sm:text-base text-[#64748B]">
          Pilih jenis huruf, kategori, tipe soal, dan durasi batas waktu. Soal dan 4 pilihan ganda
          akan diacak terus-menerus sampai waktu habis.
        </p>
      </div>

      {/* Resume Active Session Banner if cookie has unfinished quiz */}
      {hasValidActive && activeSession && (
        <div className="bg-white border border-[#D9381E]/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#18181B]">
              Ada sesi latihan yang masih berjalan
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#18181B] bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
            <button
              type="button"
              onClick={onResumeSession}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer"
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
        <div className="lg:col-span-8 space-y-7">
          {/* 1. Script Mode */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                1. Jenis Aksara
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

          {/* 2. Category */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                2. Kategori Huruf
              </h2>
              <span className="text-xs text-[#64748B]">Termasuk huruf gabungan</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CATEGORY_OPTIONS.map((opt) => {
                const active = config.category === opt.id;
                // If user selects 'special', note that Tebak Huruf automatically mixes words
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

          {/* 3. Question Type */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                3. Tipe Soal Pilihan Ganda
              </h2>
              <span className="text-xs text-[#64748B]">4 opsi acak</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUESTION_TYPE_OPTIONS.map((opt) => {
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

          {/* 4. Duration Timer */}
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
                4. Durasi Batas Waktu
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
              Pengaturan otomatis tersimpan di cookie sesi.
            </p>
          </div>

          <dl className="space-y-3.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Aksara</dt>
              <dd className="font-semibold text-[#18181B] text-right">
                {SCRIPT_OPTIONS.find((s) => s.id === config.script)?.title}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Kategori</dt>
              <dd className="font-semibold text-[#18181B] text-right">
                {CATEGORY_LABELS[config.category]}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[#64748B]">Tipe Soal</dt>
              <dd className="font-semibold text-[#18181B] text-right">
                {QUESTION_TYPE_OPTIONS.find((t) => t.id === config.questionType)?.label}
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
              onClick={onStartNewSession}
              className="w-full min-h-[52px] px-6 py-3.5 bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] text-white font-semibold text-sm sm:text-base rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
            >
              <Shuffle className="w-4 h-4" />
              <span>Mulai Latihan ({config.durationMinutes} Menit)</span>
            </button>
            <p className="text-xs text-center text-[#71717A] leading-relaxed">
              Pertanyaan berganti tanpa batas hingga waktu habis. Skor dan kunci jawaban tampil
              otomatis di akhir sesi.
            </p>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
