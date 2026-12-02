'use client';

import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Cloud,
  History,
  Play,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { LifetimeStats, N5ProgressState, QuizSessionSummary } from '@/lib/cookie-session';
import { N5_CURRICULUM_COUNTS } from '@/lib/n5-counts';
import { AppView } from './Navbar';

interface UserMiniDashboardProps {
  user: User;
  stats: LifetimeStats;
  history: QuizSessionSummary[];
  n5Progress: N5ProgressState;
  sessionExpiresAt: number | null;
  onNavigate: (view: AppView) => void;
  onInspectSession: (summary: QuizSessionSummary) => void;
  onOpenAuth: () => void;
}

const TOTAL_VOCAB = N5_CURRICULUM_COUNTS.vocab;
const TOTAL_KANJI = N5_CURRICULUM_COUNTS.kanji;
const TOTAL_BUNPOU = N5_CURRICULUM_COUNTS.bunpou;

function getModuleShortLabel(mod?: string): string {
  switch (mod) {
    case 'n5_vocab':
      return 'Kosakata N5';
    case 'n5_kanji':
      return 'Kanji N5';
    case 'n5_bunpou':
      return 'Bunpou N5';
    default:
      return 'Huruf Kana';
  }
}

function formatShortDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

function formatExpiryDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export default function UserMiniDashboard({
  user,
  stats,
  history,
  n5Progress,
  sessionExpiresAt,
  onNavigate,
  onInspectSession,
  onOpenAuth,
}: UserMiniDashboardProps) {
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const displayName =
    user.displayName?.trim() || user.email?.split('@')[0] || 'Pelajar Kana Studio';

  // Up to last 10 sessions ordered chronologically (oldest -> newest) for trend chart
  const chartSessions = useMemo(() => {
    return [...history]
      .sort((a, b) => a.finishedAt - b.finishedAt)
      .slice(-10);
  }, [history]);

  const activeChartSession = useMemo(() => {
    if (chartSessions.length === 0) return null;
    if (selectedSessionId) {
      const found = chartSessions.find((s) => s.id === selectedSessionId);
      if (found) return found;
    }
    return chartSessions[chartSessions.length - 1];
  }, [chartSessions, selectedSessionId]);

  const accuracy =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;

  // Module breakdown from available session history
  const moduleStats = useMemo(() => {
    const counts = {
      kana: { sessions: 0, correct: 0, total: 0 },
      n5_vocab: { sessions: 0, correct: 0, total: 0 },
      n5_kanji: { sessions: 0, correct: 0, total: 0 },
      n5_bunpou: { sessions: 0, correct: 0, total: 0 },
    };

    for (const s of history) {
      const key = s.config.module ?? 'kana';
      if (key in counts) {
        counts[key].sessions += 1;
        counts[key].correct += s.correctCount;
        counts[key].total += s.totalQuestions;
      }
    }

    return [
      { id: 'kana', label: 'Huruf Kana', color: '#D9381E', ...counts.kana },
      { id: 'n5_vocab', label: 'Kosakata N5', color: '#18181B', ...counts.n5_vocab },
      { id: 'n5_kanji', label: 'Kanji N5', color: '#059669', ...counts.n5_kanji },
      { id: 'n5_bunpou', label: 'Bunpou N5', color: '#D97706', ...counts.n5_bunpou },
    ];
  }, [history]);

  const maxModuleSessions = Math.max(1, ...moduleStats.map((m) => m.sessions));

  const vocabDone = Math.min(TOTAL_VOCAB, n5Progress.vocab?.length ?? 0);
  const kanjiDone = Math.min(TOTAL_KANJI, n5Progress.kanji?.length ?? 0);
  const bunpouDone = Math.min(TOTAL_BUNPOU, n5Progress.bunpou?.length ?? 0);

  return (
    <section
      aria-label="Dashboard progres akun"
      className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-7 space-y-6"
    >
      {/* Top Personalized Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F0EEE9] pb-5">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium">
            {user.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 text-[#059669]">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>Dashboard Akun · Tersinkronisasi Cloud</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 text-[#D97706] hover:underline cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>Email belum terverifikasi · Klik untuk aktifkan cloud</span>
              </button>
            )}
            {sessionExpiresAt && (
              <>
                <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>Sesi 7 hari aktif s.d. {formatExpiryDate(sessionExpiresAt)}</span>
                </span>
              </>
            )}
          </div>

          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#18181B] truncate">
            Ringkasan Belajar, {displayName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <History className="w-4 h-4 text-[#64748B]" />
            <span>Semua Riwayat</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Mulai Latihan</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Total Sesi Selesai</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
            {stats.totalSessions}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A] tabular-nums">
            {history.length > 0 ? `${history.length} tercatat di riwayat` : 'Belum ada sesi'}
          </p>
        </div>

        <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Total Soal Dijawab</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
            {stats.totalAnswered}
          </p>
          <p className="text-[11px] sm:text-xs text-[#059669] font-medium tabular-nums">
            {stats.totalCorrect} jawaban benar
          </p>
        </div>

        <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Akurasi Rata-rata</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#18181B] tabular-nums">
            {stats.totalAnswered > 0 ? `${accuracy}%` : '—'}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A]">
            Gabungan Kana & JLPT N5
          </p>
        </div>

        <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Skor Terbaik</p>
          <p className="font-display text-2xl sm:text-3xl font-bold text-[#D9381E] tabular-nums">
            {stats.totalAnswered > 0 ? `${stats.bestScore}%` : '—'}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A] tabular-nums">
            Hafalan N5: {vocabDone + kanjiDone + bunpouDone} materi
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Chart: Interactive Score Trend */}
        <div className="lg:col-span-7 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#D9381E] shrink-0" />
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#18181B]">
                Grafik Skor {chartSessions.length > 0 ? `${chartSessions.length} Sesi Terakhir` : 'Latihan'}
              </h3>
            </div>
            <span className="text-[11px] text-[#71717A]">
              Ketuk batang untuk detail sesi
            </span>
          </div>

          {chartSessions.length === 0 ? (
            <div className="flex-1 min-h-[180px] flex flex-col items-center justify-center text-center px-4 py-6 space-y-2 border border-dashed border-[#DFDCD4] rounded-xl bg-white">
              <BarChart3 className="w-6 h-6 text-[#94A3B8]" />
              <p className="text-sm font-medium text-[#18181B]">
                Grafik skor akan muncul setelah sesi pertama
              </p>
              <p className="text-xs text-[#64748B] max-w-sm">
                Selesaikan latihan Kana, Kosakata, Kanji, atau Bunpou N5 untuk memantau perkembangan skor Anda.
              </p>
            </div>
          ) : (
            <>
              {/* Responsive SVG + Interactive Bar Columns */}
              <div className="bg-white border border-[#E7E5E0] rounded-xl p-3 sm:p-4 space-y-2">
                <div className="relative h-40 sm:h-44 flex items-end gap-1.5 sm:gap-2.5 pt-4">
                  {/* Horizontal percentage guide lines */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between pointer-events-none"
                  >
                    <div className="border-t border-dashed border-[#F0EEE9] w-full" />
                    <div className="border-t border-dashed border-[#F0EEE9] w-full" />
                    <div className="border-t border-[#E7E5E0] w-full" />
                  </div>

                  {chartSessions.map((s, idx) => {
                    const isSelected = activeChartSession?.id === s.id;
                    const barHeight = Math.max(8, s.score);
                    const barColor =
                      s.score >= 80
                        ? 'bg-[#059669]'
                        : s.score >= 50
                          ? 'bg-[#D9381E]'
                          : 'bg-[#D97706]';

                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSessionId(s.id)}
                        onMouseEnter={() => setSelectedSessionId(s.id)}
                        aria-label={`Sesi ${idx + 1}: ${getModuleShortLabel(s.config.module)}, skor ${s.score}%`}
                        className="relative z-10 flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus-visible:outline-none"
                      >
                        <span
                          className={`text-[10px] sm:text-[11px] font-semibold tabular-nums transition-opacity ${
                            isSelected
                              ? 'text-[#18181B] opacity-100'
                              : 'text-[#64748B] opacity-75 group-hover:opacity-100'
                          }`}
                        >
                          {s.score}%
                        </span>
                        <div className="w-full flex-1 flex items-end justify-center px-0.5">
                          <div
                            style={{ height: `${barHeight}%` }}
                            className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${barColor} ${
                              isSelected
                                ? 'ring-2 ring-offset-1 ring-[#18181B] opacity-100'
                                : 'opacity-75 group-hover:opacity-100'
                            }`}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-[#71717A] tabular-nums leading-none">
                          #{idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Session Readout Strip */}
              {activeChartSession && (
                <div className="bg-white border border-[#E7E5E0] rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-semibold text-[#18181B] truncate">
                      {getModuleShortLabel(activeChartSession.config.module)} ·{' '}
                      <span className="text-[#D9381E] tabular-nums">
                        Skor {activeChartSession.score}%
                      </span>
                    </p>
                    <p className="text-[#64748B] tabular-nums">
                      {formatShortDate(activeChartSession.finishedAt)} ·{' '}
                      {activeChartSession.correctCount} benar / {activeChartSession.wrongCount} salah ({activeChartSession.totalQuestions} soal)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectSession(activeChartSession)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#D9381E] hover:underline shrink-0 self-start sm:self-center cursor-pointer"
                  >
                    <span>Lihat Kunci Jawaban</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Panel: Module Distribution & JLPT N5 Mastery */}
        <div className="lg:col-span-5 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-5">
          {/* Distribution by Module */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#18181B]">
                Aktivitas per Modul
              </h3>
              <span className="text-[11px] text-[#71717A] tabular-nums">
                {history.length} sesi terakhir
              </span>
            </div>

            <div className="space-y-2.5 bg-white border border-[#E7E5E0] rounded-xl p-3.5">
              {moduleStats.map((m) => {
                const widthPct =
                  m.sessions > 0 ? Math.max(8, Math.round((m.sessions / maxModuleSessions) * 100)) : 0;
                const modAcc = m.total > 0 ? Math.round((m.correct / m.total) * 100) : null;
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#18181B]">{m.label}</span>
                      <span className="text-[#64748B] tabular-nums">
                        {m.sessions} sesi{modAcc !== null ? ` · ${modAcc}% benar` : ''}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#F0EEE9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: m.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* JLPT N5 Mastery Bars */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                <span>Penguasaan Kurikulum JLPT N5</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('n5')}
                className="text-[11px] font-semibold text-[#D9381E] hover:underline cursor-pointer"
              >
                Buka N5
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Kosakata', done: vocabDone, total: TOTAL_VOCAB },
                { label: 'Kanji', done: kanjiDone, total: TOTAL_KANJI },
                { label: 'Bunpou', done: bunpouDone, total: TOTAL_BUNPOU },
              ].map((b) => {
                const pct = b.total > 0 ? Math.round((b.done / b.total) * 100) : 0;
                return (
                  <div
                    key={b.label}
                    className="bg-white border border-[#E7E5E0] rounded-xl p-2.5 space-y-1.5"
                  >
                    <p className="text-[11px] font-medium text-[#64748B] truncate">{b.label}</p>
                    <p className="text-xs font-bold text-[#18181B] tabular-nums">
                      {b.done}/{b.total}
                    </p>
                    <div className="w-full h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#059669] rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
