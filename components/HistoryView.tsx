'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Play,
  Trash2,
  XCircle,
} from 'lucide-react';
import { QuizSessionSummary } from '@/lib/cookie-session';
import { CATEGORY_LABELS } from '@/lib/kana-data';

interface HistoryViewProps {
  history: QuizSessionSummary[];
  onInspectSession: (summary: QuizSessionSummary) => void;
  onStartQuiz: () => void;
  onClearAllData: () => void;
}

export default function HistoryView({
  history,
  onInspectSession,
  onStartQuiz,
  onClearAllData,
}: HistoryViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const formatDate = (ts: number) => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ts));
    } catch {
      return '';
    }
  };

  const getScriptLabel = (script: QuizSessionSummary['config']['script']) => {
    if (script === 'hiragana') return 'Hiragana';
    if (script === 'katakana') return 'Katakana';
    return 'Campuran';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
            Riwayat Latihan
          </h1>
          <p className="text-sm sm:text-base text-[#64748B]">
            Semua skor dan pembahasan sesi terakhir tersimpan langsung di cookie browser Anda.
          </p>
        </div>

        {history.length > 0 && (
          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Cookie Sesi</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 bg-white border border-[#FECACA] rounded-xl px-3 py-1.5">
                <span className="text-xs font-medium text-[#991B1B]">Hapus semua riwayat?</span>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="text-xs font-medium text-[#64748B] hover:text-[#18181B] px-2 py-1 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClearAllData();
                  }}
                  className="text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] px-2.5 py-1 rounded-lg cursor-pointer"
                >
                  Ya, Hapus
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 sm:p-12 text-center space-y-4">
          <p className="font-display text-lg font-semibold text-[#18181B]">
            Belum ada riwayat latihan tersimpan
          </p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            Selesaikan satu sesi latihan Hiragana atau Katakana untuk melihat catatan skor, jumlah
            benar/salah, dan kunci jawabannya di sini.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onStartQuiz}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Mulai Latihan Pertama</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onInspectSession(item)}
              className="w-full text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#D9381E]/50 rounded-2xl p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
            >
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-[#64748B] tabular-nums">
                  <span>{formatDate(item.finishedAt)}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{getScriptLabel(item.config.script)}</span>
                  <span aria-hidden="true" className="mx-2">·</span>
                  <span>{CATEGORY_LABELS[item.config.category]}</span>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className="font-display text-xl font-bold text-[#18181B] tabular-nums">
                    Skor {item.score}%
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#059669] font-medium tabular-nums">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{item.correctCount} Benar</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#DC2626] font-medium tabular-nums">
                    <XCircle className="w-4 h-4" />
                    <span>{item.wrongCount} Salah</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{item.config.durationMinutes}m</span>
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[#D9381E] shrink-0">
                <span>Lihat Pembahasan</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
