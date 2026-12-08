'use client';

import React, { useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  LogIn,
  Play,
  Share2,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  LifetimeStats,
  N5ProgressState,
  QuizModule,
  QuizSessionSummary,
} from '@/lib/cookie-session';
import { N5_CURRICULUM_COUNTS } from '@/lib/n5-counts';
import { AppView } from './Navbar';

interface UserMiniDashboardProps {
  user: User | null;
  stats: LifetimeStats;
  history: QuizSessionSummary[];
  n5Progress: N5ProgressState;
  sessionExpiresAt: number | null;
  onNavigate: (view: AppView) => void;
  onInspectSession: (summary: QuizSessionSummary) => void;
  onOpenAuth: () => void;
  onOpenShareReport?: () => void;
}

type ModuleFilter = 'all' | QuizModule;
type ChartMode = 'bar' | 'trend';

const BAR_PAGE_SIZE = 10;
const TOTAL_VOCAB = N5_CURRICULUM_COUNTS.vocab;
const TOTAL_KANJI = N5_CURRICULUM_COUNTS.kanji;
const TOTAL_BUNPOU = N5_CURRICULUM_COUNTS.bunpou;

const MODULE_FILTER_OPTIONS: { id: ModuleFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'kana', label: 'Kana' },
  { id: 'n5_vocab', label: 'Kosakata' },
  { id: 'n5_kanji', label: 'Kanji' },
  { id: 'n5_bunpou', label: 'Bunpou' },
];

function formatNumber(val: number): string {
  try {
    return new Intl.NumberFormat('id-ID').format(val);
  } catch {
    return String(val);
  }
}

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
  onOpenShareReport,
}: UserMiniDashboardProps) {
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');
  const [chartMode, setChartMode] = useState<ChartMode>('bar');
  const [barPageFromEnd, setBarPageFromEnd] = useState<number>(0);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const trendTrackRef = useRef<HTMLDivElement | null>(null);

  const displayName = user
    ? user.displayName?.trim() || user.email?.split('@')[0] || 'Pelajar'
    : '';

  // Chronological (oldest -> newest) across all loaded history, filtered by selected module
  const chronologicalAll = useMemo(() => {
    return [...history].sort((a, b) => a.finishedAt - b.finishedAt);
  }, [history]);

  const filteredSessions = useMemo(() => {
    if (moduleFilter === 'all') return chronologicalAll;
    return chronologicalAll.filter((s) => (s.config.module ?? 'kana') === moduleFilter);
  }, [chronologicalAll, moduleFilter]);

  const filteredAvgScore = useMemo(() => {
    if (filteredSessions.length === 0) return 0;
    const sum = filteredSessions.reduce((acc, s) => acc + s.score, 0);
    return Math.round(sum / filteredSessions.length);
  }, [filteredSessions]);

  // Pagination for Bar Chart (page 0 = newest 10 sessions, increasing page goes older)
  const totalBarPages = Math.max(1, Math.ceil(filteredSessions.length / BAR_PAGE_SIZE));
  const safePageFromEnd = Math.min(barPageFromEnd, totalBarPages - 1);

  const { visibleBars, barRangeStart, barRangeEnd } = useMemo(() => {
    const total = filteredSessions.length;
    if (total === 0) {
      return { visibleBars: [] as QuizSessionSummary[], barRangeStart: 0, barRangeEnd: 0 };
    }
    const endIdx = Math.max(0, total - safePageFromEnd * BAR_PAGE_SIZE);
    const startIdx = Math.max(0, endIdx - BAR_PAGE_SIZE);
    return {
      visibleBars: filteredSessions.slice(startIdx, endIdx),
      barRangeStart: startIdx,
      barRangeEnd: endIdx,
    };
  }, [filteredSessions, safePageFromEnd]);

  // Active inspected session (must belong to current visible set when in bar mode)
  const activePool = chartMode === 'bar' ? visibleBars : filteredSessions;

  const activeChartSession = useMemo(() => {
    if (activePool.length === 0) return null;
    if (selectedSessionId) {
      const found = activePool.find((s) => s.id === selectedSessionId);
      if (found) return found;
    }
    return activePool[activePool.length - 1];
  }, [activePool, selectedSessionId]);

  const activeSessionNumber = useMemo(() => {
    if (!activeChartSession) return 0;
    const idx = filteredSessions.findIndex((s) => s.id === activeChartSession.id);
    return idx >= 0 ? idx + 1 : 0;
  }, [activeChartSession, filteredSessions]);

  // SVG Trend line coordinates (600x160 virtual coordinate box)
  const trendCoords = useMemo(() => {
    const count = filteredSessions.length;
    if (count === 0) return [];
    return filteredSessions.map((s, idx) => {
      const xPct = count === 1 ? 50 : (idx / (count - 1)) * 100;
      const clampedScore = Math.max(0, Math.min(100, s.score));
      const yPct = clampedScore;
      return {
        session: s,
        idx,
        xPct,
        yPct,
        svgX: (xPct / 100) * 600,
        svgY: 160 - (clampedScore / 100) * 144 - 8,
      };
    });
  }, [filteredSessions]);

  const trendPolylinePoints = useMemo(
    () => trendCoords.map((p) => `${p.svgX.toFixed(1)},${p.svgY.toFixed(1)}`).join(' '),
    [trendCoords]
  );

  const trendAreaPath = useMemo(() => {
    if (trendCoords.length === 0) return '';
    if (trendCoords.length === 1) {
      const p = trendCoords[0];
      return `M 0,152 L ${p.svgX.toFixed(1)},${p.svgY.toFixed(1)} L 600,${p.svgY.toFixed(1)} L 600,152 Z`;
    }
    const first = trendCoords[0];
    const last = trendCoords[trendCoords.length - 1];
    const segments = trendCoords
      .map((p) => `L ${p.svgX.toFixed(1)},${p.svgY.toFixed(1)}`)
      .join(' ');
    return `M ${first.svgX.toFixed(1)},152 ${segments} L ${last.svgX.toFixed(1)},152 Z`;
  }, [trendCoords]);

  const activeTrendPoint = useMemo(() => {
    if (!activeChartSession) return null;
    return trendCoords.find((p) => p.session.id === activeChartSession.id) ?? null;
  }, [activeChartSession, trendCoords]);

  const handleTrendPointerSelect = (clientX: number) => {
    if (!trendTrackRef.current || filteredSessions.length === 0) return;
    const rect = trendTrackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const idx =
      filteredSessions.length === 1
        ? 0
        : Math.round(ratio * (filteredSessions.length - 1));
    const target = filteredSessions[idx];
    if (target) setSelectedSessionId(target.id);
  };

  const handleChangeModuleFilter = (next: ModuleFilter) => {
    setModuleFilter(next);
    setBarPageFromEnd(0);
    setSelectedSessionId(null);
  };

  const accuracy =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;

  // Module breakdown across loaded history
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
      className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 lg:p-7 space-y-5 sm:space-y-6 overflow-hidden"
    >
      {/* Top Personalized Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#F0EEE9] pb-4 sm:pb-5">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-x-2.5 text-xs font-medium">
            {user ? (
              user.emailVerified ? (
                <span className="inline-flex items-center gap-1.5 text-[#059669] min-w-0">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Dashboard Akun · Penyimpanan Akun Aktif</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="inline-flex items-center gap-1.5 text-[#D97706] hover:underline text-left cursor-pointer"
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>Email belum terverifikasi · Verifikasi untuk simpan lintas perangkat</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#D9381E] text-left cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Mode Tamu · Progres tersimpan di browser ini</span>
              </button>
            )}
            {user && sessionExpiresAt && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-[#CBD5E1]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>Sesi 7 hari aktif s.d. {formatExpiryDate(sessionExpiresAt)}</span>
                </span>
              </>
            )}
          </div>

          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#18181B] truncate">
            {user ? `Ringkasan Belajar, ${displayName}` : 'Ringkasan Belajar'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto shrink-0">
          {user && onOpenShareReport && (
            <button
              type="button"
              onClick={onOpenShareReport}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#D9381E] shrink-0" />
              <span>Bagikan Raport</span>
            </button>
          )}
          {!user && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-[#64748B] shrink-0" />
              <span>Masuk Akun</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>Mulai Latihan</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Figures (Single hairline-divided grid) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#E7E5E0] border border-[#E7E5E0] rounded-xl overflow-hidden">
        <div className="bg-[#FAF9F6] p-3.5 sm:p-4 space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-[#64748B] truncate">
            Total Sesi Selesai
          </p>
          <p className="font-display text-xl sm:text-3xl font-bold text-[#18181B] tabular-nums truncate">
            {formatNumber(stats.totalSessions)}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A] tabular-nums truncate">
            {history.length > 0
              ? `${formatNumber(history.length)} sesi termuat`
              : 'Belum ada sesi'}
          </p>
        </div>

        <div className="bg-[#FAF9F6] p-3.5 sm:p-4 space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-[#64748B] truncate">
            Total Soal Dijawab
          </p>
          <p className="font-display text-xl sm:text-3xl font-bold text-[#18181B] tabular-nums truncate">
            {formatNumber(stats.totalAnswered)}
          </p>
          <p className="text-[11px] sm:text-xs text-[#059669] font-medium tabular-nums truncate">
            {formatNumber(stats.totalCorrect)} jawaban benar
          </p>
        </div>

        <div className="bg-[#FAF9F6] p-3.5 sm:p-4 space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-[#64748B] truncate">
            Akurasi Rata-rata
          </p>
          <p className="font-display text-xl sm:text-3xl font-bold text-[#18181B] tabular-nums truncate">
            {stats.totalAnswered > 0 ? `${accuracy}%` : '—'}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A] truncate">
            Gabungan Kana &amp; JLPT N5
          </p>
        </div>

        <div className="bg-[#FAF9F6] p-3.5 sm:p-4 space-y-1 min-w-0">
          <p className="text-[11px] sm:text-xs font-medium text-[#64748B] truncate">
            Skor Terbaik
          </p>
          <p className="font-display text-xl sm:text-3xl font-bold text-[#D9381E] tabular-nums truncate">
            {stats.totalAnswered > 0 ? `${stats.bestScore}%` : '—'}
          </p>
          <p className="text-[11px] sm:text-xs text-[#71717A] tabular-nums truncate">
            Hafalan N5: {formatNumber(vocabDone + kanjiDone + bunpouDone)} materi
          </p>
        </div>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* Left: Score Chart & Interactive Filters */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          {/* Title + Chart View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#D9381E] shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#18181B] truncate">
                  Grafik Skor Latihan
                </h3>
              </div>
              {filteredSessions.length > 0 && (
                <p className="text-[11px] sm:text-xs text-[#64748B] tabular-nums mt-0.5">
                  {formatNumber(filteredSessions.length)} sesi · Rata-rata {filteredAvgScore}%
                </p>
              )}
            </div>

            {filteredSessions.length > 0 && (
              <div
                role="tablist"
                aria-label="Mode tampilan grafik"
                className="inline-flex items-center gap-0.5 p-1 bg-[#F0EEE9] rounded-xl shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === 'bar'}
                  onClick={() => setChartMode('bar')}
                  className={`min-h-[32px] px-2.5 sm:px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === 'bar'
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  Batang
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={chartMode === 'trend'}
                  onClick={() => setChartMode('trend')}
                  className={`min-h-[32px] px-2.5 sm:px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    chartMode === 'trend'
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  Tren ({formatNumber(filteredSessions.length)})
                </button>
              </div>
            )}
          </div>

          {/* Single-line Horizontal Scrollable Module Filter */}
          {history.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl overflow-x-auto max-w-full">
              {MODULE_FILTER_OPTIONS.map((opt) => {
                const active = moduleFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChangeModuleFilter(opt.id)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#18181B] border border-[#E7E5E0] shadow-2xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Chart Canvas (Single Surface Level) */}
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 sm:p-4 space-y-3 min-w-0">
            {filteredSessions.length === 0 ? (
              <div className="min-h-[190px] flex flex-col items-center justify-center text-center px-4 py-6 space-y-2.5">
                <BarChart3 className="w-6 h-6 text-[#94A3B8]" />
                <p className="text-sm font-medium text-[#18181B]">
                  {history.length === 0
                    ? 'Grafik skor akan muncul setelah sesi pertama'
                    : 'Belum ada riwayat pada modul ini'}
                </p>
                <p className="text-xs text-[#64748B] max-w-sm">
                  {history.length === 0
                    ? 'Selesaikan latihan Kana, Kosakata, Kanji, atau Bunpou N5 untuk memantau perkembangan skor Anda.'
                    : 'Pilih filter modul lain atau mulai latihan pada modul ini.'}
                </p>
                {history.length > 0 && moduleFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleChangeModuleFilter('all')}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#D9381E] hover:underline cursor-pointer"
                  >
                    Tampilkan Semua Modul
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Bar Chart Pager when sessions exceed 10 */}
                {chartMode === 'bar' && filteredSessions.length > BAR_PAGE_SIZE && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#E7E5E0]">
                    <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                      Sesi {barRangeStart + 1}–{barRangeEnd} dari{' '}
                      {formatNumber(filteredSessions.length)}
                    </span>
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePageFromEnd >= totalBarPages - 1}
                        onClick={() => {
                          setBarPageFromEnd((p) => Math.min(totalBarPages - 1, p + 1));
                          setSelectedSessionId(null);
                        }}
                        aria-label="Lihat sesi lebih lama"
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 text-[11px] font-medium text-[#18181B] bg-white border border-[#E7E5E0] rounded-lg hover:bg-[#F4F2ED] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Lama</span>
                      </button>
                      <button
                        type="button"
                        disabled={safePageFromEnd <= 0}
                        onClick={() => {
                          setBarPageFromEnd((p) => Math.max(0, p - 1));
                          setSelectedSessionId(null);
                        }}
                        aria-label="Lihat sesi lebih baru"
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 text-[11px] font-medium text-[#18181B] bg-white border border-[#E7E5E0] rounded-lg hover:bg-[#F4F2ED] disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap cursor-pointer"
                      >
                        <span>Baru</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {chartMode === 'bar' ? (
                  <div className="flex items-stretch gap-1.5 sm:gap-2 min-w-0">
                    {/* Pinned Y-Axis */}
                    <div
                      aria-hidden="true"
                      className="w-8 sm:w-9 shrink-0 flex flex-col justify-between text-right pr-1 pt-5 pb-5 text-[10px] font-mono tabular-nums text-[#71717A] select-none"
                    >
                      <span>100%</span>
                      <span>50%</span>
                      <span>0%</span>
                    </div>

                    {/* Horizontal Scrollable Safe Bar Track */}
                    <div className="flex-1 min-w-0 overflow-x-auto pb-1">
                      <div
                        className="relative h-44 sm:h-48 flex items-end gap-1.5 sm:gap-2 pt-5 min-w-full"
                        style={{
                          minWidth:
                            visibleBars.length > 6
                              ? `${visibleBars.length * 40}px`
                              : '100%',
                        }}
                      >
                        {/* Horizontal guide lines */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-5 bottom-5 flex flex-col justify-between pointer-events-none"
                        >
                          <div className="border-t border-dashed border-[#DFDCD4] w-full" />
                          <div className="border-t border-dashed border-[#DFDCD4] w-full" />
                          <div className="border-t border-[#D4D0C8] w-full" />
                        </div>

                        {visibleBars.map((s, localIdx) => {
                          const globalIdx = barRangeStart + localIdx;
                          const isSelected = activeChartSession?.id === s.id;
                          const barHeight = Math.max(6, Math.min(100, s.score));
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
                              aria-label={`Sesi ${globalIdx + 1}: ${getModuleShortLabel(s.config.module)}, skor ${s.score}%`}
                              className="relative z-10 flex-1 min-w-[34px] h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus-visible:outline-none"
                            >
                              <span
                                className={`text-[10px] sm:text-[11px] font-semibold tabular-nums whitespace-nowrap transition-opacity ${
                                  isSelected
                                    ? 'text-[#18181B] opacity-100'
                                    : 'text-[#64748B] opacity-80 group-hover:opacity-100'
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
                                      : 'opacity-80 group-hover:opacity-100'
                                  }`}
                                />
                              </div>
                              <span className="text-[10px] font-medium text-[#71717A] tabular-nums leading-none whitespace-nowrap">
                                #{globalIdx + 1}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Responsive SVG Trend Line Chart (Handles 1 to 500+ sessions without overlap) */
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-stretch gap-1.5 sm:gap-2 min-w-0">
                      <div
                        aria-hidden="true"
                        className="w-8 sm:w-9 shrink-0 flex flex-col justify-between text-right pr-1 py-1 text-[10px] font-mono tabular-nums text-[#71717A] select-none"
                      >
                        <span>100%</span>
                        <span>50%</span>
                        <span>0%</span>
                      </div>

                      <div
                        ref={trendTrackRef}
                        onClick={(e) => handleTrendPointerSelect(e.clientX)}
                        onMouseMove={(e) => {
                          if (e.buttons === 1 || filteredSessions.length > 20) {
                            handleTrendPointerSelect(e.clientX);
                          }
                        }}
                        className="relative flex-1 min-w-0 h-44 sm:h-48 cursor-crosshair select-none touch-pan-y"
                      >
                        {/* Horizontal guide lines */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-2 bottom-2 flex flex-col justify-between pointer-events-none"
                        >
                          <div className="border-t border-dashed border-[#DFDCD4] w-full" />
                          <div className="border-t border-dashed border-[#DFDCD4] w-full" />
                          <div className="border-t border-[#D4D0C8] w-full" />
                        </div>

                        <svg
                          viewBox="0 0 600 160"
                          preserveAspectRatio="none"
                          className="w-full h-full overflow-visible"
                          aria-hidden="true"
                        >
                          <defs>
                            <linearGradient id="ksTrendFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#D9381E" stopOpacity="0.18" />
                              <stop offset="100%" stopColor="#D9381E" stopOpacity="0.01" />
                            </linearGradient>
                          </defs>
                          {trendAreaPath && <path d={trendAreaPath} fill="url(#ksTrendFill)" />}
                          {trendCoords.length > 1 && (
                            <polyline
                              fill="none"
                              stroke="#D9381E"
                              strokeWidth="2.25"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              vectorEffect="non-scaling-stroke"
                              points={trendPolylinePoints}
                            />
                          )}
                        </svg>

                        {/* Crisp HTML Interactive Nodes (never stretch or distort) */}
                        {trendCoords.length <= 24 ? (
                          trendCoords.map((pt) => {
                            const isSelected = activeChartSession?.id === pt.session.id;
                            return (
                              <button
                                key={pt.session.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedSessionId(pt.session.id);
                                }}
                                aria-label={`Sesi ${pt.idx + 1}: skor ${pt.session.score}%`}
                                style={{
                                  left: `${pt.xPct}%`,
                                  top: `${((pt.svgY / 160) * 100).toFixed(2)}%`,
                                }}
                                className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center cursor-pointer focus-visible:outline-none"
                              >
                                <span
                                  className={`rounded-full transition-transform ${
                                    isSelected
                                      ? 'w-3 h-3 bg-[#18181B] ring-2 ring-white scale-110'
                                      : 'w-2 h-2 bg-[#D9381E] hover:scale-125'
                                  }`}
                                />
                              </button>
                            );
                          })
                        ) : (
                          activeTrendPoint && (
                            <div
                              aria-hidden="true"
                              style={{
                                left: `${activeTrendPoint.xPct}%`,
                                top: `${((activeTrendPoint.svgY / 160) * 100).toFixed(2)}%`,
                              }}
                              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#18181B] ring-2 ring-white shadow-xs"
                            />
                          )
                        )}
                      </div>
                    </div>

                    {/* X-Axis Summary Labels */}
                    <div className="flex items-center justify-between gap-2 pl-9 sm:pl-11 text-[10px] text-[#71717A] tabular-nums">
                      <span className="truncate">
                        #1 · {formatShortDate(filteredSessions[0].finishedAt)}
                      </span>
                      <span className="hidden sm:inline text-[#94A3B8]">
                        Ketuk area grafik untuk cek sesi
                      </span>
                      <span className="truncate text-right">
                        #{filteredSessions.length} ·{' '}
                        {formatShortDate(
                          filteredSessions[filteredSessions.length - 1].finishedAt
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Active Session Readout Strip */}
                {activeChartSession && (
                  <div className="pt-3 border-t border-[#E7E5E0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-[#18181B] truncate">
                        Sesi #{activeSessionNumber} ·{' '}
                        {getModuleShortLabel(activeChartSession.config.module)} ·{' '}
                        <span className="text-[#D9381E] tabular-nums">
                          Skor {activeChartSession.score}%
                        </span>
                      </p>
                      <p className="text-[#64748B] tabular-nums">
                        {formatShortDate(activeChartSession.finishedAt)} ·{' '}
                        {activeChartSession.correctCount} benar / {activeChartSession.wrongCount}{' '}
                        salah ({activeChartSession.totalQuestions} soal)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspectSession(activeChartSession)}
                      className="inline-flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#D9381E] hover:underline shrink-0 self-start sm:self-center whitespace-nowrap cursor-pointer"
                    >
                      <span>Lihat Kunci Jawaban</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Module Distribution & JLPT N5 Mastery */}
        <div className="lg:col-span-5 min-w-0 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 sm:p-5 space-y-5">
          {/* Distribution by Module */}
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-semibold text-[#18181B] truncate">
                Aktivitas per Modul
              </h3>
              <span className="text-[11px] text-[#71717A] tabular-nums shrink-0 whitespace-nowrap">
                {formatNumber(history.length)} sesi termuat
              </span>
            </div>

            <div className="space-y-3">
              {moduleStats.map((m) => {
                const widthPct =
                  m.sessions > 0
                    ? Math.max(6, Math.round((m.sessions / maxModuleSessions) * 100))
                    : 0;
                const modAcc = m.total > 0 ? Math.round((m.correct / m.total) * 100) : null;
                return (
                  <div key={m.id} className="space-y-1.5 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-[#18181B] truncate min-w-0">
                        {m.label}
                      </span>
                      <span className="text-[#64748B] tabular-nums shrink-0 whitespace-nowrap">
                        {formatNumber(m.sessions)} sesi
                        {modAcc !== null ? ` · ${modAcc}%` : ''}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#E7E5E0] rounded-full overflow-hidden">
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

          {/* JLPT N5 Mastery Breakdown */}
          <div className="pt-4 border-t border-[#E7E5E0] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#18181B] min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                <span className="truncate">Penguasaan Kurikulum JLPT N5</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('n5')}
                className="min-h-[32px] px-1 text-xs font-semibold text-[#D9381E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Buka N5
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#E7E5E0] border border-[#E7E5E0] rounded-xl overflow-hidden">
              {[
                { label: 'Kosakata', done: vocabDone, total: TOTAL_VOCAB },
                { label: 'Kanji', done: kanjiDone, total: TOTAL_KANJI },
                { label: 'Bunpou', done: bunpouDone, total: TOTAL_BUNPOU },
              ].map((b) => {
                const pct = b.total > 0 ? Math.round((b.done / b.total) * 100) : 0;
                return (
                  <div
                    key={b.label}
                    className="bg-white px-3.5 py-2.5 sm:p-3 space-y-1.5 min-w-0"
                  >
                    <div className="flex items-baseline justify-between gap-2 sm:block">
                      <p className="text-xs sm:text-[11px] font-medium text-[#64748B] truncate">
                        {b.label}
                      </p>
                      <p className="text-xs font-bold text-[#18181B] tabular-nums shrink-0 sm:mt-0.5">
                        {formatNumber(b.done)}/{formatNumber(b.total)}{' '}
                        <span className="font-normal text-[#71717A]">({pct}%)</span>
                      </p>
                    </div>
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
