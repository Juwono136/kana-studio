'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  Loader2,
  Play,
  Trash2,
  XCircle,
} from 'lucide-react';
import { LifetimeStats, N5ProgressState, QuizSessionSummary } from '@/lib/cookie-session';
import { CATEGORY_LABELS, KanaCategory } from '@/lib/kana-data';
import { AppView } from './Navbar';
import { HistoryLoadingSkeleton } from './LoadingSkeleton';
import UserMiniDashboard from './UserMiniDashboard';

interface HistoryViewProps {
  authUser: User | null;
  stats: LifetimeStats;
  history: QuizSessionSummary[];
  n5Progress: N5ProgressState;
  sessionExpiresAt: number | null;
  totalSessionsCount?: number;
  isCloudSynced: boolean;
  isLoading: boolean;
  hasMoreCloud?: boolean;
  isLoadingMoreCloud?: boolean;
  onLoadMoreCloud?: () => Promise<void> | void;
  onNavigate: (view: AppView) => void;
  onInspectSession: (summary: QuizSessionSummary) => void;
  onStartQuiz: () => void;
  onClearAllData: () => void;
  onOpenAuth: () => void;
  onOpenShareReport?: () => void;
}

type ModuleFilter = 'all' | 'kana' | 'n5_vocab' | 'n5_kanji' | 'n5_bunpou';
type SortMode = 'newest' | 'oldest' | 'highest' | 'lowest';
type PageSizeOption = 5 | 10 | 20;

const N5_CAT_LABELS: Record<string, string> = {
  all: 'Semua Kategori',
  kata_benda: 'Kata Benda',
  kata_kerja: 'Kata Kerja',
  kata_sifat: 'Kata Sifat',
  waktu_angka: 'Waktu & Angka',
  ungkapan: 'Ungkapan',
  angka_waktu: 'Angka & Waktu',
  alam_orang: 'Alam & Orang',
  aktivitas_sifat: 'Aktivitas & Sifat',
  partikel: 'Partikel Dasar',
  konjugasi: 'Konjugasi',
  pola_kalimat: 'Pola Kalimat',
  custom_topics: 'Topik Pilihan',
};

const MODULE_FILTER_OPTIONS: { id: ModuleFilter; label: string }[] = [
  { id: 'all', label: 'Semua Modul' },
  { id: 'kana', label: 'Huruf Kana' },
  { id: 'n5_vocab', label: 'Kosakata N5' },
  { id: 'n5_kanji', label: 'Kanji N5' },
  { id: 'n5_bunpou', label: 'Bunpou N5' },
];

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: 'newest', label: 'Terbaru' },
  { id: 'oldest', label: 'Terlama' },
  { id: 'highest', label: 'Skor Tertinggi' },
  { id: 'lowest', label: 'Skor Terendah' },
];

const PAGE_SIZE_OPTIONS: PageSizeOption[] = [5, 10, 20];

function getPaginationTokens(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const tokens: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) tokens.push('ellipsis');
  for (let p = start; p <= end; p++) {
    tokens.push(p);
  }
  if (end < total - 1) tokens.push('ellipsis');
  tokens.push(total);
  return tokens;
}

export default function HistoryView({
  authUser,
  stats,
  history,
  n5Progress,
  sessionExpiresAt,
  totalSessionsCount,
  isCloudSynced,
  isLoading,
  hasMoreCloud = false,
  isLoadingMoreCloud = false,
  onLoadMoreCloud,
  onNavigate,
  onInspectSession,
  onStartQuiz,
  onClearAllData,
  onOpenAuth,
  onOpenShareReport,
}: HistoryViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [page, setPage] = useState(1);

  const filteredAndSorted = useMemo(() => {
    const filtered =
      moduleFilter === 'all'
        ? history
        : history.filter((item) => (item.config.module ?? 'kana') === moduleFilter);

    const copy = [...filtered];
    copy.sort((a, b) => {
      if (sortMode === 'oldest') return a.finishedAt - b.finishedAt;
      if (sortMode === 'highest') return b.score - a.score || b.finishedAt - a.finishedAt;
      if (sortMode === 'lowest') return a.score - b.score || b.finishedAt - a.finishedAt;
      return b.finishedAt - a.finishedAt;
    });
    return copy;
  }, [history, moduleFilter, sortMode]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedItems = useMemo(
    () => filteredAndSorted.slice(startIdx, startIdx + pageSize),
    [filteredAndSorted, pageSize, startIdx]
  );

  const paginationTokens = useMemo(
    () => getPaginationTokens(safePage, totalPages),
    [safePage, totalPages]
  );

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

  const getModuleLabel = (config: QuizSessionSummary['config']) => {
    if (config.module === 'n5_vocab') return 'JLPT N5 Kosakata';
    if (config.module === 'n5_kanji') return 'JLPT N5 Kanji';
    if (config.module === 'n5_bunpou') return 'JLPT N5 Bunpou';
    if (config.script === 'hiragana') return 'Hiragana';
    if (config.script === 'katakana') return 'Katakana';
    return 'Kana Campuran';
  };

  const getCategoryLabel = (cat: string) => {
    if (cat in CATEGORY_LABELS) {
      return CATEGORY_LABELS[cat as KanaCategory | 'all'];
    }
    return N5_CAT_LABELS[cat] ?? cat;
  };

  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNextPageOrFetchMore = async () => {
    if (safePage < totalPages) {
      goToPage(safePage + 1);
      return;
    }
    if (isCloudSynced && hasMoreCloud && onLoadMoreCloud && !isLoadingMoreCloud) {
      await onLoadMoreCloud();
      goToPage(safePage + 1);
    }
  };

  const accountTotalLabel =
    typeof totalSessionsCount === 'number' && totalSessionsCount > history.length
      ? totalSessionsCount
      : history.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:py-10 space-y-5 sm:space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#18181B]">
            Riwayat &amp; Ringkasan Belajar
          </h1>
          <p className="text-sm sm:text-base text-[#64748B]">
            {isCloudSynced
              ? 'Pantau ringkasan belajar, grafik skor, dan pembahasan seluruh sesi latihan Anda.'
              : 'Ringkasan belajar dan riwayat sesi tersimpan lokal di browser Anda. Masuk Google/Email untuk simpan lintas perangkat.'}
          </p>
          {!isCloudSynced && (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9381E] hover:underline cursor-pointer pt-0.5"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Masuk untuk Simpan Lintas Perangkat</span>
            </button>
          )}
        </div>

        {history.length > 0 && (
          <div className="shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span>{isCloudSynced ? 'Hapus Riwayat' : 'Hapus Data Lokal'}</span>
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
                    setPage(1);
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

      {/* Unified Account Dashboard & Ringkasan Belajar */}
      {!isLoading && (
        <UserMiniDashboard
          user={authUser}
          stats={stats}
          history={history}
          n5Progress={n5Progress}
          sessionExpiresAt={sessionExpiresAt}
          onNavigate={onNavigate}
          onInspectSession={onInspectSession}
          onOpenAuth={onOpenAuth}
          onOpenShareReport={onOpenShareReport}
        />
      )}

      {/* Filter, Sort & Page Size Toolbar */}
      {!isLoading && history.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#18181B]">
              Daftar Sesi Latihan
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B]">
              Ketuk salah satu sesi untuk memeriksa kunci jawaban dan pembahasan lengkap.
            </p>
          </div>
          <section className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-3 items-center">
            <div className="sm:col-span-5">
              <label htmlFor="history-module-filter" className="sr-only">
                Filter Modul
              </label>
              <select
                id="history-module-filter"
                value={moduleFilter}
                onChange={(e) => {
                  setModuleFilter(e.target.value as ModuleFilter);
                  setPage(1);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#D9381E] cursor-pointer"
              >
                {MODULE_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="history-sort-mode" className="sr-only">
                Urutkan Riwayat
              </label>
              <select
                id="history-sort-mode"
                value={sortMode}
                onChange={(e) => {
                  setSortMode(e.target.value as SortMode);
                  setPage(1);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#D9381E] cursor-pointer"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    Urutkan: {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 flex items-center justify-between sm:justify-end gap-2">
              <span className="text-xs text-[#64748B] whitespace-nowrap">Per halaman:</span>
              <div className="inline-flex items-center gap-1 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-1">
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setPageSize(sz);
                      setPage(1);
                    }}
                    className={`min-h-[32px] min-w-[34px] px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer tabular-nums ${
                      pageSize === sz
                        ? 'bg-[#18181B] text-white'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0EEE9] text-xs text-[#64748B] tabular-nums">
            <span>
              Menampilkan{' '}
              <strong className="text-[#18181B]">
                {totalItems === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + pageSize, totalItems)}
              </strong>{' '}
              dari <strong className="text-[#18181B]">{totalItems}</strong> sesi
              {moduleFilter !== 'all' ? ' (terfilter)' : ''}
              {isCloudSynced && accountTotalLabel > history.length
                ? ` · Total akun: ${accountTotalLabel} sesi`
                : ''}
            </span>

            {isCloudSynced && hasMoreCloud && onLoadMoreCloud && (
              <button
                type="button"
                disabled={isLoadingMoreCloud}
                onClick={() => void onLoadMoreCloud()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9381E] hover:underline disabled:opacity-60 cursor-pointer"
              >
                {isLoadingMoreCloud && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {isLoadingMoreCloud ? 'Memuat sesi...' : 'Muat sesi lebih lama'}
                </span>
              </button>
            )}
          </div>
          </section>
        </div>
      )}

      {isLoading ? (
        <HistoryLoadingSkeleton />
      ) : history.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 sm:p-12 text-center space-y-4">
          <p className="font-display text-lg font-semibold text-[#18181B]">
            Belum ada riwayat latihan tersimpan
          </p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            Selesaikan satu sesi latihan Kana atau JLPT N5 untuk melihat catatan skor, jumlah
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
      ) : paginatedItems.length === 0 ? (
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-8 text-center space-y-3">
          <p className="font-display text-base sm:text-lg font-semibold text-[#18181B]">
            Tidak ada sesi pada filter modul ini
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setModuleFilter('all');
                setPage(1);
              }}
              className="min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl cursor-pointer"
            >
              Tampilkan Semua Modul
            </button>
            {isCloudSynced && hasMoreCloud && onLoadMoreCloud && (
              <button
                type="button"
                disabled={isLoadingMoreCloud}
                onClick={() => void onLoadMoreCloud()}
                className="min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isLoadingMoreCloud && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Cari di Sesi Lebih Lama</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Session List (Paginated Window) */}
          <div className="space-y-3">
            {paginatedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onInspectSession(item)}
                className="w-full text-left bg-white hover:bg-[#FCFBF9] border border-[#E7E5E0] hover:border-[#D9381E]/50 rounded-2xl p-4 sm:p-5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="text-xs font-medium text-[#64748B] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{formatDate(item.finishedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getModuleLabel(item.config)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getCategoryLabel(item.config.category)}</span>
                    {item.config.masteredOnly &&
                      item.config.module &&
                      item.config.module.startsWith('n5_') && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#059669] font-semibold">
                            {item.config.module === 'n5_bunpou'
                              ? 'Khusus Sudah Paham'
                              : 'Khusus Sudah Hafal'}
                          </span>
                        </>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                    <span className="font-display text-xl font-bold text-[#18181B] tabular-nums">
                      Skor {item.score}%
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#059669] font-medium tabular-nums">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{item.correctCount} Benar</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#DC2626] font-medium tabular-nums">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>{item.wrongCount} Salah</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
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

          {/* Responsive Pagination Controls + On-Demand Cloud Fetch */}
          {(totalPages > 1 || (isCloudSynced && hasMoreCloud)) && (
            <nav
              aria-label="Navigasi halaman riwayat"
              className="bg-white border border-[#E7E5E0] rounded-2xl p-3.5 sm:p-4 flex flex-col md:flex-row items-center justify-between gap-3"
            >
              <p className="text-xs sm:text-sm text-[#64748B] tabular-nums text-center md:text-left">
                Halaman <strong className="text-[#18181B]">{safePage}</strong> dari{' '}
                <strong className="text-[#18181B]">{totalPages}</strong>
                {isCloudSynced && hasMoreCloud ? ' (masih ada sesi tersimpan)' : ''}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-1.5 w-full md:w-auto">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => goToPage(Math.max(1, safePage - 1))}
                  className="min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>

                <div className="flex items-center gap-1">
                  {paginationTokens.map((tok, idx) =>
                    tok === 'ellipsis' ? (
                      <span
                        key={`ell-${idx}`}
                        className="px-1.5 text-xs text-[#94A3B8] select-none"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={`pg-${tok}`}
                        type="button"
                        onClick={() => goToPage(tok)}
                        aria-current={safePage === tok ? 'page' : undefined}
                        className={`min-h-[40px] min-w-[38px] px-2.5 text-xs sm:text-sm font-semibold rounded-xl border transition-colors tabular-nums cursor-pointer ${
                          safePage === tok
                            ? 'bg-[#18181B] text-white border-[#18181B]'
                            : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:border-[#18181B]'
                        }`}
                      >
                        {tok}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  disabled={(safePage >= totalPages && !(isCloudSynced && hasMoreCloud)) || isLoadingMoreCloud}
                  onClick={() => void handleNextPageOrFetchMore()}
                  className="min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                >
                  {isLoadingMoreCloud ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <>
                      <span className="hidden sm:inline">
                        {safePage >= totalPages && isCloudSynced && hasMoreCloud
                          ? 'Muat Berikutnya'
                          : 'Berikutnya'}
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </>
                  )}
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </motion.div>
  );
}
