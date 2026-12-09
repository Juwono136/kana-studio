'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Clock, Play, Shuffle, X } from 'lucide-react';
import {
  ALL_EXERCISE_FORMATS,
  DEFAULT_N5_PROGRESS,
  N5ProgressState,
  QuizConfig,
  QuizModule,
  normalizeDifficulty,
  normalizeExerciseFormats,
} from '@/lib/cookie-session';
import { CATEGORY_LABELS } from '@/lib/kana-data';
import { N5_VOCAB_CATEGORY_LABELS } from '@/lib/n5-vocab-data';
import { N5_KANJI_CATEGORY_LABELS } from '@/lib/n5-kanji-data';
import { N5_GRAMMAR_CATEGORY_LABELS } from '@/lib/n5-grammar-data';
import { getN5MasteredPoolInfo } from '@/lib/n5-mastered';
import { DIFFICULTY_META, EXERCISE_FORMAT_META } from '@/lib/quiz-engine';

interface StartQuizConfirmModalProps {
  config: QuizConfig | null;
  n5Progress?: N5ProgressState;
  hasExistingActiveSession?: boolean;
  onCancel: () => void;
  onConfirm: (config: QuizConfig) => void;
}

const MODULE_LABELS: Record<QuizModule, string> = {
  kana: 'Huruf Kana',
  n5_vocab: 'Kosakata JLPT N5',
  n5_kanji: 'Kanji JLPT N5',
  n5_bunpou: 'Bunpou JLPT N5',
};

const KANA_SCRIPT_LABELS: Record<string, string> = {
  mixed: 'Campuran (Hiragana & Katakana)',
  hiragana: 'Hiragana',
  katakana: 'Katakana',
};

const KANA_QTYPE_LABELS: Record<string, string> = {
  all: 'Semua (Huruf, Kata & Kalimat)',
  char: 'Fokus Huruf',
  word: 'Fokus Kata',
  sentence: 'Fokus Kalimat',
};

export default function StartQuizConfirmModal({
  config,
  n5Progress = DEFAULT_N5_PROGRESS,
  hasExistingActiveSession = false,
  onCancel,
  onConfirm,
}: StartQuizConfirmModalProps) {
  useEffect(() => {
    if (!config) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [config, onCancel]);

  const getCategoryLabel = (cfg: QuizConfig): string => {
    const mod: QuizModule = cfg.module ?? 'kana';
    if (mod === 'kana') {
      const catText =
        CATEGORY_LABELS[cfg.category as keyof typeof CATEGORY_LABELS] ?? 'Semua Lengkap';
      const scriptText = KANA_SCRIPT_LABELS[cfg.script] ?? 'Campuran';
      const typeText = KANA_QTYPE_LABELS[cfg.questionType] ?? 'Semua Materi';
      return `${scriptText} · ${catText} · ${typeText}`;
    }
    if (mod === 'n5_vocab') {
      return (
        N5_VOCAB_CATEGORY_LABELS[cfg.category as keyof typeof N5_VOCAB_CATEGORY_LABELS] ??
        'Semua Kosakata'
      );
    }
    if (mod === 'n5_kanji') {
      return (
        N5_KANJI_CATEGORY_LABELS[cfg.category as keyof typeof N5_KANJI_CATEGORY_LABELS] ??
        'Semua Kanji N5'
      );
    }
    if (Array.isArray(cfg.selectedGrammarIds) && cfg.selectedGrammarIds.length > 0) {
      return `${cfg.selectedGrammarIds.length} Topik Bunpou Dipilih`;
    }
    return (
      N5_GRAMMAR_CATEGORY_LABELS[cfg.category as keyof typeof N5_GRAMMAR_CATEGORY_LABELS] ??
      'Semua Bunpou N5'
    );
  };

  return (
    <AnimatePresence>
      {config && (() => {
        const mod: QuizModule = config.module ?? 'kana';
        const diff = normalizeDifficulty(config.difficulty);
        const diffMeta = DIFFICULTY_META[diff];
        const formats = normalizeExerciseFormats(config.exerciseFormats);
        const allFormats = formats.length === ALL_EXERCISE_FORMATS.length;
        const formatSummary = allFormats
          ? 'Semua 7 Tipe Interaktif (Acak)'
          : formats.map((f) => EXERCISE_FORMAT_META[f].label).join(', ');
        const isN5 = mod.startsWith('n5_');
        const isMasteredOnly = Boolean(config.masteredOnly && isN5);
        const masteredPoolInfo = isN5 ? getN5MasteredPoolInfo(config, n5Progress) : null;
        const masteredLabel = mod === 'n5_bunpou' ? 'Sudah Paham' : 'Sudah Hafal';
        const isMasteredBlocked = Boolean(
          isMasteredOnly && masteredPoolInfo && masteredPoolInfo.availableInFilterCount === 0
        );

        return (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-start-quiz-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCancel}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />

            <motion.div
              initial={{ y: 28, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 24, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full sm:max-w-lg bg-white border border-[#E7E5E0] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-7 sm:pb-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
            >
              <div className="sm:hidden w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto -mt-1" />

              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#D9381E]/10 text-[#D9381E] flex items-center justify-center shrink-0">
                    <Shuffle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h2
                      id="confirm-start-quiz-title"
                      className="font-display text-lg sm:text-xl font-bold text-[#18181B]"
                    >
                      Siap Memulai Latihan?
                    </h2>
                    <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                      Periksa kembali pengaturan sesi Anda sebelum waktu hitung mundur berjalan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Tutup konfirmasi mulai latihan"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#18181B] hover:bg-[#FAF9F6] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Summary Table */}
              <dl className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-4 space-y-3 text-xs sm:text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#64748B] shrink-0">Modul</dt>
                  <dd className="font-semibold text-[#18181B] text-right">
                    {MODULE_LABELS[mod]}
                  </dd>
                </div>

                {isN5 && (
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-[#64748B] shrink-0">Sumber Soal</dt>
                    <dd
                      className={`font-semibold text-right tabular-nums ${
                        isMasteredOnly
                          ? isMasteredBlocked
                            ? 'text-[#DC2626]'
                            : 'text-[#059669]'
                          : 'text-[#18181B]'
                      }`}
                    >
                      {isMasteredOnly
                        ? `Hanya ${masteredLabel} (${masteredPoolInfo?.availableInFilterCount ?? 0} materi)`
                        : 'Semua Materi Kurikulum'}
                    </dd>
                  </div>
                )}

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#64748B] shrink-0">Cakupan Materi</dt>
                  <dd className="font-semibold text-[#18181B] text-right leading-snug">
                    {getCategoryLabel(config)}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#64748B] shrink-0">Level Kesulitan</dt>
                  <dd className="font-semibold text-[#18181B] text-right">
                    {diffMeta.label}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#64748B] shrink-0">Tipe Soal</dt>
                  <dd className="font-semibold text-[#18181B] text-right leading-snug">
                    {formatSummary}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#E7E5E0]">
                  <dt className="text-[#64748B] shrink-0">Batas Waktu</dt>
                  <dd className="inline-flex items-center gap-1.5 font-bold text-[#D9381E] tabular-nums">
                    <Clock className="w-4 h-4" />
                    <span>{config.durationMinutes} Menit</span>
                  </dd>
                </div>
              </dl>

              {isMasteredBlocked && (
                <div className="flex items-start gap-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3.5 py-2.5 text-xs text-[#991B1B] leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                  <span>
                    Tidak ada materi berstatus {masteredLabel} yang cocok dengan filter sesi ini.
                    Tandai materi terlebih dahulu di JLPT N5 atau nonaktifkan filter khusus ini.
                  </span>
                </div>
              )}

              {hasExistingActiveSession && !isMasteredBlocked && (
                <div className="flex items-start gap-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3.5 py-2.5 text-xs text-[#92400E] leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
                  <span>
                    Anda masih memiliki sesi latihan lain yang belum selesai. Memulai sesi baru ini
                    akan menggantikan sesi tersebut.
                  </span>
                </div>
              )}

              <p className="text-xs text-[#71717A] leading-relaxed">
                Timer akan langsung dimulai begitu Anda menekan{' '}
                <strong className="text-[#18181B]">Ya, Mulai Sekarang</strong>. Semua soal diacak
                otomatis.
              </p>

              {/* Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onCancel}
                  className="order-2 sm:order-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={isMasteredBlocked}
                  onClick={() => onConfirm(config)}
                  className="order-1 sm:order-2 min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed rounded-xl transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Ya, Mulai Sekarang</span>
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}
    </AnimatePresence>
  );
}
