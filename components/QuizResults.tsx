'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  XCircle,
} from 'lucide-react';
import { QuizSessionSummary, normalizeDifficulty } from '@/lib/cookie-session';
import { DIFFICULTY_META } from '@/lib/quiz-engine';
import { useSpeechSupported, speakJapanese } from '@/lib/speech';

interface QuizResultsProps {
  summary: QuizSessionSummary;
  onRetrySameConfig: () => void;
  onChangeConfig: () => void;
  onBackToHistory?: () => void;
  isFromHistory?: boolean;
}

type ReviewFilter = 'all' | 'wrong' | 'correct';

export default function QuizResults({
  summary,
  onRetrySameConfig,
  onChangeConfig,
  onBackToHistory,
  isFromHistory = false,
}: QuizResultsProps) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const speechSupported = useSpeechSupported();

  const filteredAnswers = useMemo(() => {
    if (filter === 'wrong') return summary.answers.filter((a) => !a.isCorrect);
    if (filter === 'correct') return summary.answers.filter((a) => a.isCorrect);
    return summary.answers;
  }, [filter, summary.answers]);

  const formatDuration = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    if (m === 0) return `${s} detik`;
    return `${m}m ${s}d`;
  };

  const getScoreMessage = (score: number, total: number) => {
    if (total === 0) return 'Belum ada soal yang sempat terjawab pada sesi ini.';
    if (score >= 90) return 'Luar biasa! Penguasaan huruf dan kosakata Anda sangat kuat.';
    if (score >= 75) return 'Bagus sekali! Terus berlatih agar semakin cepat dan konsisten.';
    if (score >= 50) return 'Cukup baik. Pelajari kembali kunci jawaban yang masih keliru di bawah.';
    return 'Awal yang baik! Coba tinjau Daftar Huruf lalu ulangi latihan secara bertahap.';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-8"
    >
      {/* Back link if viewing from history */}
      {isFromHistory && onBackToHistory && (
        <button
          type="button"
          onClick={onBackToHistory}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#64748B] hover:text-[#18181B] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Riwayat</span>
        </button>
      )}

      {/* Score Summary Card */}
      <section className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-medium text-[#D9381E]">
              Hasil Sesi Latihan · {summary.config.durationMinutes} Menit · Level{' '}
              {DIFFICULTY_META[normalizeDifficulty(summary.config.difficulty)].shortLabel}
              {summary.config.masteredOnly &&
              summary.config.module &&
              summary.config.module.startsWith('n5_')
                ? ` · ${summary.config.module === 'n5_bunpou' ? 'Khusus Sudah Paham' : 'Khusus Sudah Hafal'}`
                : ''}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
              Skor Akhir: <span className="tabular-nums">{summary.score}%</span>
            </h1>
            <p className="text-sm sm:text-base text-[#52525B] max-w-xl">
              {getScoreMessage(summary.score, summary.totalQuestions)}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onRetrySameConfig}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] rounded-xl transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Latihan Lagi (Acak Baru)</span>
            </button>
            <button
              type="button"
              onClick={onChangeConfig}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#64748B]" />
              <span>Ubah Pengaturan</span>
            </button>
          </div>
        </div>

        {/* 4-Metric Tally Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#F0EEE9]">
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4">
            <p className="text-xs text-[#64748B]">Total Soal Dijawab</p>
            <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums mt-1">
              {summary.totalQuestions}
            </p>
          </div>
          <div className="bg-[#ECFDF5]/60 border border-[#A7F3D0] rounded-xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#065F46]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Jawaban Benar</span>
            </div>
            <p className="font-display text-2xl font-bold text-[#059669] tabular-nums mt-1">
              {summary.correctCount}
            </p>
          </div>
          <div className="bg-[#FEF2F2]/70 border border-[#FECACA] rounded-xl p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#991B1B]">
              <XCircle className="w-3.5 h-3.5" />
              <span>Jawaban Salah</span>
            </div>
            <p className="font-display text-2xl font-bold text-[#DC2626] tabular-nums mt-1">
              {summary.wrongCount}
            </p>
          </div>
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4">
            <p className="text-xs text-[#64748B]">Waktu Terpakai</p>
            <p className="font-display text-2xl font-bold text-[#18181B] tabular-nums mt-1">
              {formatDuration(summary.durationSecondsUsed)}
            </p>
          </div>
        </div>
      </section>

      {/* Pembahasan & Kunci Jawaban Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#18181B]">
              Kunci Jawaban & Pembahasan
            </h2>
            <p className="text-sm text-[#64748B]">
              Periksa jawaban Anda dibandingkan dengan kunci jawaban yang benar.
            </p>
          </div>

          {/* Filter Segmented Control */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#F0EEE9] rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                filter === 'all'
                  ? 'bg-white text-[#18181B] shadow-sm'
                  : 'text-[#64748B] hover:text-[#18181B]'
              }`}
            >
              Semua ({summary.answers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('wrong')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                filter === 'wrong'
                  ? 'bg-white text-[#DC2626] shadow-sm'
                  : 'text-[#64748B] hover:text-[#18181B]'
              }`}
            >
              Salah ({summary.wrongCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('correct')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                filter === 'correct'
                  ? 'bg-white text-[#059669] shadow-sm'
                  : 'text-[#64748B] hover:text-[#18181B]'
              }`}
            >
              Benar ({summary.correctCount})
            </button>
          </div>
        </div>

        {/* Review List */}
        {filteredAnswers.length === 0 ? (
          <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 text-center text-sm text-[#64748B]">
            {summary.answers.length === 0
              ? 'Belum ada soal yang dijawab pada sesi ini.'
              : filter === 'wrong'
                ? 'Tidak ada jawaban yang salah pada sesi ini!'
                : 'Tidak ada jawaban benar pada filter ini.'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAnswers.map((ans, idx) => {
              const originalNumber = summary.answers.findIndex((a) => a.id === ans.id) + 1;
              return (
                <article
                  key={ans.id}
                  className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  {/* Top row: Index + label + status */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EEE9] pb-3">
                    <div className="text-xs sm:text-sm font-medium text-[#64748B] tabular-nums">
                      <span>{String(originalNumber || idx + 1).padStart(2, '0')}.</span>{' '}
                      <span>{ans.questionLabel}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={() =>
                            speakJapanese(
                              ans.questionType === 'char' && ans.prompt.length <= 3
                                ? ans.correctAnswer.length <= 3 && !/^[a-zA-Z]+$/.test(ans.correctAnswer)
                                  ? ans.correctAnswer
                                  : ans.prompt
                                : ans.prompt
                            )
                          }
                          aria-label="Dengarkan pelafalan"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#18181B] cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Dengar</span>
                        </button>
                      )}
                      {ans.isCorrect ? (
                        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#059669]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Benar</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#DC2626]">
                          <XCircle className="w-4 h-4" />
                          <span>Salah</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Prompt + Answers comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-4 space-y-1">
                      <div
                        className={`font-jp font-bold text-[#18181B] break-words leading-snug ${
                          ans.prompt.length > 14
                            ? 'text-lg sm:text-xl'
                            : ans.prompt.length > 4
                              ? 'text-2xl sm:text-3xl'
                              : 'text-3xl sm:text-4xl'
                        }`}
                      >
                        {ans.prompt}
                      </div>
                      {ans.promptSub && (
                        <p className="text-xs text-[#64748B]">{ans.promptSub}</p>
                      )}
                    </div>

                    <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        className={`p-3.5 rounded-xl border ${
                          ans.isCorrect
                            ? 'bg-[#ECFDF5]/60 border-[#A7F3D0]'
                            : 'bg-[#FEF2F2]/70 border-[#FECACA]'
                        }`}
                      >
                        <p className="text-[11px] font-medium text-[#64748B]">Jawaban Anda</p>
                        <p
                          className={`font-semibold text-base mt-0.5 ${
                            ans.isCorrect ? 'text-[#065F46]' : 'text-[#991B1B]'
                          }`}
                        >
                          {ans.selectedAnswer}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl border bg-[#FAF9F6] border-[#E7E5E0]">
                        <p className="text-[11px] font-medium text-[#64748B]">Kunci Jawaban</p>
                        <p className="font-semibold text-base text-[#18181B] mt-0.5">
                          {ans.correctAnswer}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Explanation Note */}
                  <p className="text-sm text-[#52525B] leading-relaxed pt-1">
                    <span className="font-semibold text-[#18181B]">Pembahasan: </span>
                    {ans.explanation}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </motion.div>
  );
}
