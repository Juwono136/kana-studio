'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Share2,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LifetimeStats, N5ProgressState, QuizSessionSummary } from '@/lib/cookie-session';
import {
  RaportSnapshot,
  buildRaportShareUrl,
  buildRaportSnapshot,
  buildSocialPostText,
  decodeAndVerifyRaportToken,
  formatRaportTimestamp,
  generateRaportPngBlob,
} from '@/lib/raport-share';

interface RaportPreviewCardProps {
  snapshot: RaportSnapshot;
}

export function RaportPreviewCard({ snapshot }: RaportPreviewCardProps) {
  const n5Rows = [
    { label: 'Kosakata', done: snapshot.vocabDone, total: snapshot.vocabTotal },
    { label: 'Kanji', done: snapshot.kanjiDone, total: snapshot.kanjiTotal },
    { label: 'Bunpou', done: snapshot.bunpouDone, total: snapshot.bunpouTotal },
  ];

  return (
    <div className="bg-white border border-[#E7E5E0] rounded-2xl overflow-hidden shadow-xs min-w-0">
      {/* Top Crimson Accent Rule */}
      <div className="h-1.5 w-full bg-[#D9381E]" />

      <div className="p-3.5 sm:p-6 space-y-4 sm:space-y-5">
        {/* Card Brand & Verification Header */}
        <div className="flex items-center justify-between gap-2.5 border-b border-[#F0EEE9] pb-3.5 sm:pb-4 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] flex items-center justify-center shrink-0">
              <Image
                src="/assets/aistudio/onigiri_4cf004bb.png"
                alt="Logo Kana Studio by Onigiroku"
                width={22}
                height={22}
                referrerPolicy="no-referrer"
                className="w-4 h-4 sm:w-5 sm:h-5 object-contain"
              />
            </span>
            <div className="leading-tight min-w-0">
              <p className="font-display text-xs sm:text-base font-bold text-[#18181B] truncate">
                Kana Studio
              </p>
              <p className="text-[10px] sm:text-[11px] font-medium text-[#71717A] truncate">
                by Onigiroku
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold shrink-0 whitespace-nowrap ${
              snapshot.verifiedAccount
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
            }`}
          >
            {snapshot.verifiedAccount ? (
              <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            ) : (
              <Award className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            )}
            <span>{snapshot.verifiedAccount ? 'Terverifikasi' : 'Akun Terdaftar'}</span>
          </div>
        </div>

        {/* Learner Identity */}
        <div className="space-y-1 min-w-0">
          <p className="text-[10px] sm:text-[11px] font-semibold tracking-wide text-[#D9381E] uppercase">
            Raport Mini · Ringkasan Belajar
          </p>
          <h3 className="font-display text-lg sm:text-2xl font-bold text-[#18181B] truncate">
            {snapshot.learnerName}
          </h3>
          <div className="text-[11px] sm:text-xs text-[#64748B] tabular-nums flex flex-col xs:flex-row sm:flex-row sm:flex-wrap sm:items-center gap-0.5 sm:gap-x-2">
            <span className="truncate">Dicetak {formatRaportTimestamp(snapshot.generatedAt)}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="font-mono text-[#18181B] font-medium truncate">
              ID: {snapshot.reportCode}
            </span>
          </div>
        </div>

        {/* 4 KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#E7E5E0] border border-[#E7E5E0] rounded-xl overflow-hidden">
          <div className="bg-[#FAF9F6] p-2.5 sm:p-3 space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] text-[#64748B] truncate">Total Sesi</p>
            <p className="font-display text-lg sm:text-xl font-bold text-[#18181B] tabular-nums truncate">
              {snapshot.totalSessions}
            </p>
          </div>
          <div className="bg-[#FAF9F6] p-2.5 sm:p-3 space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] text-[#64748B] truncate">Soal Dijawab</p>
            <p className="font-display text-lg sm:text-xl font-bold text-[#18181B] tabular-nums truncate">
              {snapshot.totalAnswered}
            </p>
            <p className="text-[10px] text-[#059669] font-medium tabular-nums truncate">
              {snapshot.totalCorrect} benar
            </p>
          </div>
          <div className="bg-[#FAF9F6] p-2.5 sm:p-3 space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] text-[#64748B] truncate">Akurasi</p>
            <p className="font-display text-lg sm:text-xl font-bold text-[#18181B] tabular-nums truncate">
              {snapshot.totalAnswered > 0 ? `${snapshot.accuracy}%` : '—'}
            </p>
          </div>
          <div className="bg-[#FAF9F6] p-2.5 sm:p-3 space-y-0.5 min-w-0">
            <p className="text-[10px] sm:text-[11px] text-[#64748B] truncate">Skor Terbaik</p>
            <p className="font-display text-lg sm:text-xl font-bold text-[#D9381E] tabular-nums truncate">
              {snapshot.totalAnswered > 0 ? `${snapshot.bestScore}%` : '—'}
            </p>
          </div>
        </div>

        {/* Recent Score Trend Bars (Horizontal-scroll protected on narrow phones) */}
        {snapshot.recentScores.length > 0 && (
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 sm:p-3.5 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#18181B] truncate">
                Tren {snapshot.recentScores.length} Sesi Terakhir
              </span>
              <span className="text-[10px] sm:text-[11px] text-[#64748B] tabular-nums shrink-0">
                0–100%
              </span>
            </div>
            <div className="overflow-x-auto pb-0.5">
              <div
                className="h-20 flex items-end gap-1.5 pt-3 border-b border-[#E7E5E0] pb-1"
                style={{
                  minWidth:
                    snapshot.recentScores.length > 6
                      ? `${snapshot.recentScores.length * 32}px`
                      : '100%',
                }}
              >
                {snapshot.recentScores.map((sc, idx) => {
                  const color =
                    sc >= 80 ? 'bg-[#059669]' : sc >= 50 ? 'bg-[#D9381E]' : 'bg-[#D97706]';
                  return (
                    <div
                      key={`rs-${idx}`}
                      className="flex-1 min-w-[24px] h-full flex flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[9px] font-semibold text-[#52525B] tabular-nums leading-none whitespace-nowrap">
                        {sc}%
                      </span>
                      <div
                        className={`w-full max-w-[24px] rounded-t ${color}`}
                        style={{ height: `${Math.max(10, sc)}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Module & JLPT N5 Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 sm:p-3.5 space-y-2 min-w-0">
            <p className="text-xs font-semibold text-[#18181B]">Aktivitas per Modul</p>
            <div className="divide-y divide-[#E7E5E0] text-xs">
              {snapshot.modules.map((m) => (
                <div key={m.id} className="py-1.5 flex items-center justify-between gap-2 min-w-0">
                  <span className="text-[#52525B] truncate min-w-0">{m.label}</span>
                  <span className="font-semibold text-[#18181B] tabular-nums shrink-0 whitespace-nowrap">
                    {m.sessions} sesi{m.accuracy !== null ? ` · ${m.accuracy}%` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-3 sm:p-3.5 space-y-2.5 min-w-0">
            <p className="text-xs font-semibold text-[#18181B]">Kurikulum JLPT N5</p>
            <div className="space-y-2">
              {n5Rows.map((row) => {
                const pct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#52525B] truncate">{row.label}</span>
                      <span className="font-semibold text-[#18181B] tabular-nums shrink-0 whitespace-nowrap">
                        {row.done}/{row.total} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#E7E5E0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#059669] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Credibility Footer */}
        <div className="pt-3 border-t border-[#F0EEE9] flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#64748B] min-w-0">
          <span className="leading-relaxed">
            Laporan ini diterbitkan dari catatan akun resmi Kana Studio by Onigiroku.
          </span>
          <span className="font-mono text-[#18181B] font-semibold shrink-0">
            Hash: {snapshot.integrityHash}
          </span>
        </div>
      </div>
    </div>
  );
}

interface RaportShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  stats: LifetimeStats;
  history: QuizSessionSummary[];
  n5Progress: N5ProgressState;
  generatedAt: number;
}

export default function RaportShareModal({
  isOpen,
  onClose,
  user,
  stats,
  history,
  n5Progress,
  generatedAt,
}: RaportShareModalProps) {
  const [downloadingPng, setDownloadingPng] = useState(false);
  const [sharingNative, setSharingNative] = useState(false);
  const [copiedMode, setCopiedMode] = useState<'none' | 'post' | 'link'>('none');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const snapshot = useMemo(() => {
    if (!user || generatedAt <= 0) return null;
    return buildRaportSnapshot(user, stats, history, n5Progress, generatedAt);
  }, [user, stats, history, n5Progress, generatedAt]);

  const shareUrl = useMemo(() => {
    if (!snapshot) return '';
    return buildRaportShareUrl(snapshot);
  }, [snapshot]);

  const postText = useMemo(() => {
    if (!snapshot || !shareUrl) return '';
    return buildSocialPostText(snapshot, shareUrl);
  }, [snapshot, shareUrl]);

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleDownloadPng = async () => {
    if (!snapshot || downloadingPng) return;
    setDownloadingPng(true);
    setActionNotice(null);
    try {
      const blob = await generateRaportPngBlob(snapshot);
      if (!blob) {
        setActionNotice('Gagal menyiapkan gambar raport di browser ini.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = snapshot.learnerName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24);
      a.href = url;
      a.download = `raport-kana-studio-${slug || 'pelajar'}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setActionNotice('Kartu raport PNG siap dibagikan ke media sosial Anda.');
    } catch {
      setActionNotice('Terjadi kendala saat mengunduh gambar raport.');
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleNativeShare = async () => {
    if (!snapshot || !supportsNativeShare || sharingNative) return;
    setSharingNative(true);
    setActionNotice(null);
    try {
      const blob = await generateRaportPngBlob(snapshot);
      const file = blob
        ? new File([blob], `raport-kana-studio-${snapshot.reportCode}.png`, { type: 'image/png' })
        : null;

      if (file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Raport Belajar ${snapshot.learnerName} · Kana Studio by Onigiroku`,
          text: postText,
          files: [file],
        });
      } else {
        await navigator.share({
          title: `Raport Belajar ${snapshot.learnerName} · Kana Studio by Onigiroku`,
          text: postText,
          url: shareUrl,
        });
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setActionNotice('Gunakan tombol Unduh PNG atau Salin Teks untuk membagikan raport.');
      }
    } finally {
      setSharingNative(false);
    }
  };

  const handleCopy = async (mode: 'post' | 'link') => {
    const content = mode === 'post' ? postText : shareUrl;
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      setActionNotice(
        mode === 'post'
          ? 'Teks postingan lengkap beserta kode verifikasi berhasil disalin.'
          : 'Tautan verifikasi raport berhasil disalin.'
      );
      window.setTimeout(() => setCopiedMode('none'), 2200);
    } catch {
      setActionNotice('Gagal menyalin ke clipboard.');
    }
  };

  const whatsappUrl = postText
    ? `https://wa.me/?text=${encodeURIComponent(postText)}`
    : '#';
  const xUrl = snapshot
    ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        `Raport Belajar Bahasa Jepang (${snapshot.learnerName}) di Kana Studio by Onigiroku: ${snapshot.totalSessions} sesi · Akurasi ${snapshot.accuracy}% · Skor Terbaik ${snapshot.bestScore}% (ID: ${snapshot.reportCode})`
      )}&url=${encodeURIComponent(shareUrl)}`
    : '#';

  return (
    <AnimatePresence>
      {isOpen && snapshot && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="raport-share-title"
            className="w-full sm:max-w-3xl bg-[#FAF9F6] border border-[#E7E5E0] rounded-t-3xl sm:rounded-2xl flex flex-col max-h-[90dvh] overflow-hidden shadow-xl"
          >
            {/* Fixed Top Header */}
            <div className="shrink-0 px-4 pt-3 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-[#E7E5E0] bg-[#FAF9F6]">
              <div className="sm:hidden w-10 h-1 bg-[#D4D4D8] rounded-full mx-auto mb-2.5" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h2
                    id="raport-share-title"
                    className="font-display text-base sm:text-xl font-bold text-[#18181B]"
                  >
                    Bagikan Raport Mini Belajar
                  </h2>
                  <p className="text-[11px] sm:text-sm text-[#64748B] leading-snug">
                    Dilengkapi kode laporan &amp; hash verifikasi agar keaslian hasil belajar dapat
                    dicek penerima.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup dialog raport"
                  className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Preview Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-3.5">
              {snapshot.totalSessions === 0 && (
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Akun Anda belum memiliki sesi latihan selesai. Selesaikan minimal 1 sesi agar
                    metrik lebih lengkap.
                  </span>
                </div>
              )}

              <RaportPreviewCard snapshot={snapshot} />

              {actionNotice && (
                <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46]">
                  {actionNotice}
                </div>
              )}
            </div>

            {/* Fixed Bottom Action Deck */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-[#E7E5E0] bg-white space-y-2 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={downloadingPng}
                  onClick={() => void handleDownloadPng()}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {downloadingPng ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" />
                  )}
                  <span>Unduh Kartu Raport (PNG)</span>
                </button>

                {supportsNativeShare ? (
                  <button
                    type="button"
                    disabled={sharingNative}
                    onClick={() => void handleNativeShare()}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-xl transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {sharingNative ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    ) : (
                      <Share2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>Bagikan Langsung</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleCopy('post')}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedMode === 'post' ? (
                      <Check className="w-4 h-4 text-[#34D399] shrink-0" />
                    ) : (
                      <Copy className="w-4 h-4 shrink-0" />
                    )}
                    <span>{copiedMode === 'post' ? 'Teks Tersalin' : 'Salin Teks Postingan'}</span>
                  </button>
                )}
              </div>

              <div
                className={`grid gap-2 ${
                  supportsNativeShare ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                }`}
              >
                {supportsNativeShare && (
                  <button
                    type="button"
                    onClick={() => void handleCopy('post')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedMode === 'post' ? (
                      <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    )}
                    <span className="truncate">{copiedMode === 'post' ? 'Tersalin' : 'Salin Teks'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleCopy('link')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedMode === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  )}
                  <span className="truncate">{copiedMode === 'link' ? 'Tersalin' : 'Salin Tautan'}</span>
                </button>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-[#065F46] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>WhatsApp</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>

                <a
                  href={xUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap"
                >
                  <span>Post ke X</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface RaportVerificationModalProps {
  token: string | null;
  onClose: () => void;
}

export function RaportVerificationModal({ token, onClose }: RaportVerificationModalProps) {
  const decoded = useMemo(() => {
    if (!token) return null;
    return decodeAndVerifyRaportToken(token);
  }, [token]);

  const isOpen = Boolean(token);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="raport-verify-title"
            className="w-full sm:max-w-3xl bg-[#FAF9F6] border border-[#E7E5E0] rounded-t-3xl sm:rounded-2xl flex flex-col max-h-[90dvh] overflow-hidden shadow-xl"
          >
            {/* Fixed Top Header */}
            <div className="shrink-0 px-4 pt-3 pb-3 sm:px-6 sm:pt-5 sm:pb-4 border-b border-[#E7E5E0] bg-[#FAF9F6]">
              <div className="sm:hidden w-10 h-1 bg-[#D4D4D8] rounded-full mx-auto mb-2.5" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <h2
                    id="raport-verify-title"
                    className="font-display text-base sm:text-xl font-bold text-[#18181B]"
                  >
                    Pemeriksaan Raport Belajar
                  </h2>
                  <p className="text-[11px] sm:text-sm text-[#64748B] leading-snug">
                    Tinjauan ringkasan belajar yang dibagikan dari akun Kana Studio by Onigiroku.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup pratinjau raport"
                  className="w-10 h-10 sm:w-9 sm:h-9 rounded-xl bg-white hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-3.5">
              {!decoded ? (
                <div className="bg-white border border-[#FECACA] rounded-2xl p-4 sm:p-5 flex items-start gap-3 text-sm text-[#991B1B]">
                  <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">Tautan Raport Tidak Valid</p>
                    <p className="text-xs text-[#7F1D1D]">
                      Data raport pada tautan ini tidak lengkap atau telah rusak sehingga tidak
                      dapat diverifikasi.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={`p-3 sm:p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                      decoded.valid
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                    }`}
                  >
                    {decoded.valid ? (
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span className="leading-relaxed">
                      {decoded.valid
                        ? `Integritas data terverifikasi (${decoded.snapshot.reportCode}). Angka dan riwayat sesuai dengan catatan asli saat raport dicetak.`
                        : 'Peringatan: Tanda tangan integritas tidak cocok. Isi angka pada tautan ini kemungkinan telah dimodifikasi.'}
                    </span>
                  </div>

                  <RaportPreviewCard snapshot={decoded.snapshot} />
                </>
              )}
            </div>

            {/* Fixed Bottom Action */}
            <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-[#E7E5E0] bg-white flex justify-end pb-[max(0.875rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-xl transition-colors cursor-pointer"
              >
                Lanjut ke Kana Studio
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
