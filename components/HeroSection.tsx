'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  Layers,
  Play,
  Shuffle,
  Volume2,
} from 'lucide-react';
import { LifetimeStats } from '@/lib/cookie-session';
import { speakJapanese, useSpeechSupported } from '@/lib/speech';
import { AppView } from './Navbar';

interface HeroSectionProps {
  stats: LifetimeStats;
  hasActiveSession: boolean;
  onStartQuiz: (preset?: {
    questionType?: 'all' | 'char' | 'word' | 'sentence';
  }) => void;
  onNavigate: (view: AppView) => void;
}

const PREVIEW_CARDS = [
  { char: 'あ', romaji: 'a', script: 'Hiragana', category: 'Huruf Dasar', example: 'あさ (pagi)' },
  { char: 'が', romaji: 'ga', script: 'Hiragana', category: 'Dakuten', example: 'がっこう (sekolah)' },
  { char: 'しゃ', romaji: 'sha', script: 'Hiragana', category: 'Yōon', example: 'しゃしん (foto)' },
  { char: 'シ', romaji: 'shi', script: 'Katakana', category: 'Huruf Dasar', example: 'シャツ (kemeja)' },
  { char: 'ツ', romaji: 'tsu', script: 'Katakana', category: 'Huruf Dasar', example: 'ツアー (tur)' },
  { char: 'パ', romaji: 'pa', script: 'Katakana', category: 'Handakuten', example: 'パン (roti)' },
];

export default function HeroSection({
  stats,
  hasActiveSession,
  onStartQuiz,
  onNavigate,
}: HeroSectionProps) {
  const [selectedPreviewIdx, setSelectedPreviewIdx] = useState(0);
  const speechSupported = useSpeechSupported();
  const activePreview = PREVIEW_CARDS[selectedPreviewIdx];

  const accuracy =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-24 md:py-12 space-y-12 md:space-y-16">
      {/* Split Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left Copy & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 flex flex-col justify-center space-y-6"
        >
          <div className="space-y-4">
            <p className="text-xs sm:text-sm font-medium text-[#D9381E] tracking-wide">
              Hiragana · Katakana · Bahasa Jepang Dasar
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#18181B] leading-[1.15] text-balance">
              Kuasai huruf Hiragana dan Katakana dengan latihan terarah
            </h1>
            <p className="text-base sm:text-lg text-[#52525B] leading-relaxed max-w-2xl">
              Belajar membaca huruf dasar, dakuten, handakuten, huruf gabungan yōon, konsonan
              ganda, hingga kosakata dan kalimat pemula. Langsung berlatih tanpa perlu daftar
              akun—progres sesi tersimpan aman di cookie browser Anda.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate(hasActiveSession ? 'quiz' : 'setup')}
              className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 text-sm sm:text-base font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{hasActiveSession ? 'Lanjutkan Sesi Latihan' : 'Mulai Latihan Sekarang'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('chart')}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 text-sm sm:text-base font-semibold text-[#18181B] bg-white hover:bg-[#F4F2ED] border border-[#E7E5E0] active:scale-[0.98] rounded-xl transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
            >
              <BookOpen className="w-4 h-4 text-[#64748B]" />
              <span>Pelajari Daftar Huruf</span>
            </button>
          </div>
        </motion.div>

        {/* Right Interactive Kana Spotlight Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5 flex flex-col justify-between bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#F0EEE9] pb-4">
            <div className="text-xs font-medium text-[#64748B]">
              <span>{activePreview.script}</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{activePreview.category}</span>
            </div>
            {speechSupported && (
              <button
                type="button"
                onClick={() => speakJapanese(activePreview.char)}
                aria-label={`Dengarkan pelafalan ${activePreview.romaji}`}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#D9381E]" />
                <span>Dengar</span>
              </button>
            )}
          </div>

          <div className="py-8 flex flex-col items-center justify-center text-center space-y-2">
            <motion.div
              key={activePreview.char}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="font-jp text-7xl sm:text-8xl font-bold text-[#18181B] leading-none select-none"
            >
              {activePreview.char}
            </motion.div>
            <div className="font-display text-2xl font-semibold text-[#D9381E] pt-2">
              {activePreview.romaji}
            </div>
            <p className="text-sm text-[#64748B]">
              Contoh kata: <span className="font-jp text-[#18181B] font-medium">{activePreview.example}</span>
            </p>
          </div>

          {/* Interactive Kana Switcher */}
          <div className="grid grid-cols-6 gap-2 pt-4 border-t border-[#F0EEE9]">
            {PREVIEW_CARDS.map((card, idx) => {
              const selected = idx === selectedPreviewIdx;
              return (
                <button
                  key={card.char}
                  type="button"
                  onClick={() => {
                    setSelectedPreviewIdx(idx);
                    speakJapanese(card.char);
                  }}
                  className={`min-h-[44px] flex flex-col items-center justify-center rounded-xl border text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                    selected
                      ? 'bg-[#18181B] text-white border-[#18181B]'
                      : 'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#C7C4BC]'
                  }`}
                >
                  <span className="font-jp text-base font-semibold leading-none">{card.char}</span>
                </button>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* 4-Column Metric Strip (Cookie Stats / Curriculum Scope) */}
      <section aria-label="Ringkasan progres dan materi">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-1">
            <p className="text-xs font-medium text-[#64748B]">Sesi Tersimpan (Cookie)</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
              {stats.totalSessions}
            </p>
            <p className="text-xs text-[#71717A]">
              {stats.totalAnswered > 0
                ? `${stats.totalAnswered} soal dijawab`
                : 'Belum ada sesi selesai'}
            </p>
          </div>

          <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-1">
            <p className="text-xs font-medium text-[#64748B]">Akurasi Keseluruhan</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
              {stats.totalAnswered > 0 ? `${accuracy}%` : '—'}
            </p>
            <p className="text-xs text-[#71717A]">
              {stats.totalAnswered > 0
                ? `Skor terbaik ${stats.bestScore}%`
                : 'Mulai tes untuk melihat skor'}
            </p>
          </div>

          <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-1">
            <p className="text-xs font-medium text-[#64748B]">Cakupan Karakter</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
              208+
            </p>
            <p className="text-xs text-[#71717A]">Dasar, Dakuten, Yōon & Khusus</p>
          </div>

          <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-1">
            <p className="text-xs font-medium text-[#64748B]">Timer Latihan</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
              1–30m
            </p>
            <p className="text-xs text-[#71717A]">Soal acak tanpa batas waktu habis</p>
          </div>
        </div>
      </section>

      {/* Quick Mode Launcher Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#18181B]">
              Pilih Fokus Latihan atau Belajar
            </h2>
            <p className="text-sm text-[#64748B]">
              Semua pertanyaan dan 4 pilihan jawaban diacak ulang setiap kali sesi dimulai.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onStartQuiz({ questionType: 'char' })}
            className="group text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#D9381E]/50 rounded-2xl p-6 transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-jp text-2xl font-bold text-[#D9381E]">あ・ア</span>
                <Shuffle className="w-4 h-4 text-[#94A3B8] group-hover:text-[#D9381E] transition-colors" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                Tebak Huruf
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Uji pengenalan huruf dasar, dakuten, handakuten, dan yōon secara acak.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] group-hover:text-[#D9381E] transition-colors">
              <span>Atur Durasi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartQuiz({ questionType: 'word' })}
            className="group text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#D9381E]/50 rounded-2xl p-6 transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-jp text-2xl font-bold text-[#D9381E]">きって</span>
                <Layers className="w-4 h-4 text-[#94A3B8] group-hover:text-[#D9381E] transition-colors" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                Tebak Kata
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Latih membaca kosakata Jepang termasuk konsonan ganda (っ/ッ) dan vokal panjang.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] group-hover:text-[#D9381E] transition-colors">
              <span>Atur Durasi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onStartQuiz({ questionType: 'sentence' })}
            className="group text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#D9381E]/50 rounded-2xl p-6 transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-jp text-xl font-bold text-[#D9381E]">おはよう</span>
                <Clock className="w-4 h-4 text-[#94A3B8] group-hover:text-[#D9381E] transition-colors" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                Tebak Kalimat
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Pahami ungkapan dan kalimat percakapan sehari-hari untuk pemula.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B] group-hover:text-[#D9381E] transition-colors">
              <span>Atur Durasi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('chart')}
            className="group text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#18181B]/40 rounded-2xl p-6 transition-all flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-jp text-2xl font-bold text-[#18181B]">五十音</span>
                <BookOpen className="w-4 h-4 text-[#94A3B8] group-hover:text-[#18181B] transition-colors" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#18181B]">
                Daftar Huruf Lengkap
              </h3>
              <p className="text-sm text-[#64748B] leading-relaxed">
                Tabel lengkap Hiragana & Katakana dengan romaji, contoh kata, dan panduan suara.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
              <span>Buka Referensi</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}
