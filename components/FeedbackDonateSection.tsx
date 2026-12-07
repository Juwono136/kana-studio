'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  ArrowUpRight,
  Check,
  Copy,
  Heart,
  HeartHandshake,
  MessageSquarePlus,
  QrCode,
  X,
} from 'lucide-react';

export const FEEDBACK_URL = 'https://forms.gle/jaBi65TtjDKCH9fD7';
export const SUPPORT_URL = 'https://saweria.co/onigiroku';

interface QrCodeImageProps {
  value: string;
  label: string;
}

function QrCodeImage({ value, label }: QrCodeImageProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#18181B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setHasError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  if (hasError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-[#FAF9F6] rounded-md text-center p-1.5">
        <QrCode className="w-5 h-5 text-[#94A3B8]" />
        <span className="text-[10px] text-[#64748B] leading-tight">Gunakan tombol tautan</span>
      </div>
    );
  }

  if (!dataUrl) {
    return <div className="w-full h-full bg-[#F4F2ED] rounded-md animate-pulse" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={dataUrl}
      alt={label}
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain block rounded-[4px]"
    />
  );
}

interface CopyLinkButtonProps {
  url: string;
}

function CopyLinkButton({ url }: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#52525B] hover:text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B]"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#059669] shrink-0" />
          <span className="text-[#059669]">Tautan Tersalin</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5 shrink-0" />
          <span>Salin Tautan</span>
        </>
      )}
    </button>
  );
}

export function FeedbackDonateCards() {
  return (
    <div className="bg-white border border-[#E7E5E0] rounded-2xl overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E7E5E0]">
        {/* Panel 1: Masukan & Evaluasi Materi */}
        <article className="p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row items-stretch justify-between gap-4 sm:gap-5 min-w-0">
            <div className="flex-1 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center font-jp text-xs font-bold text-[#D9381E] shrink-0 select-none"
                  >
                    意見
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">
                    Evaluasi Materi · Peningkatan Kualitas
                  </span>
                </div>

                <h3 className="font-display text-lg sm:text-xl font-bold text-[#18181B]">
                  Sampaikan Masukan &amp; Temuan Soal
                </h3>

                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  Menemukan ketidaktepatan penulisan, arti kosakata, atau memiliki usulan fitur
                  belajar? Catatan Anda membantu kami menjaga ketepatan kurikulum di setiap
                  pembaruan.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={FEEDBACK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
                >
                  <MessageSquarePlus className="w-4 h-4 shrink-0" />
                  <span>Kirim Masukan</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-90 shrink-0" />
                </a>
                <CopyLinkButton url={FEEDBACK_URL} />
              </div>
            </div>

            {/* Responsive QR Container */}
            <div className="shrink-0 flex sm:flex-col items-center justify-start sm:justify-center gap-3 sm:gap-1.5 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-2.5 sm:p-3 sm:w-[120px]">
              <div className="w-[72px] h-[72px] sm:w-[92px] sm:h-[92px] aspect-square bg-white border border-[#E7E5E0] rounded-lg p-1 shrink-0">
                <QrCodeImage
                  value={FEEDBACK_URL}
                  label="Kode QR menuju formulir masukan Kana Studio by Onigiroku"
                />
              </div>
              <div className="sm:text-center min-w-0">
                <p className="text-[11px] font-semibold text-[#18181B] leading-tight">
                  Pindai QR
                </p>
                <p className="text-[10px] text-[#64748B] leading-snug mt-0.5 sm:hidden">
                  Arahkan kamera ponsel untuk membuka tautan masukan
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* Panel 2: Apresiasi & Keberlanjutan Aplikasi */}
        <article className="p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-5 min-w-0">
          <div className="flex flex-col sm:flex-row items-stretch justify-between gap-4 sm:gap-5 min-w-0">
            <div className="flex-1 flex flex-col justify-between gap-4 min-w-0">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center font-jp text-xs font-bold text-[#B45309] shrink-0 select-none"
                  >
                    応援
                  </span>
                  <span className="text-xs font-medium text-[#64748B]">
                    Apresiasi Karya · Keberlanjutan Belajar
                  </span>
                </div>

                <h3 className="font-display text-lg sm:text-xl font-bold text-[#18181B]">
                  Dukung Keberlanjutan Ruang Belajar
                </h3>

                <p className="text-xs sm:text-sm text-[#52525B] leading-relaxed">
                  Kana Studio by Onigiroku dikembangkan agar tetap dapat diakses secara terbuka.
                  Apresiasi sukarela Anda turut mendukung pemeliharaan sistem dan perluasan materi
                  latihan berikutnya.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#18181B] hover:bg-[#27272A] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2"
                >
                  <Heart className="w-4 h-4 text-[#F59E0B] shrink-0" />
                  <span>Berikan Apresiasi</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-90 shrink-0" />
                </a>
                <CopyLinkButton url={SUPPORT_URL} />
              </div>
            </div>

            {/* Responsive QR Container */}
            <div className="shrink-0 flex sm:flex-col items-center justify-start sm:justify-center gap-3 sm:gap-1.5 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-2.5 sm:p-3 sm:w-[120px]">
              <div className="w-[72px] h-[72px] sm:w-[92px] sm:h-[92px] aspect-square bg-white border border-[#E7E5E0] rounded-lg p-1 shrink-0">
                <QrCodeImage
                  value={SUPPORT_URL}
                  label="Kode QR menuju halaman dukungan pengembang Kana Studio by Onigiroku"
                />
              </div>
              <div className="sm:text-center min-w-0">
                <p className="text-[11px] font-semibold text-[#18181B] leading-tight">
                  Pindai QR
                </p>
                <p className="text-[10px] text-[#64748B] leading-snug mt-0.5 sm:hidden">
                  Arahkan kamera ponsel untuk membuka halaman dukungan
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

export default function FeedbackDonateSection() {
  return (
    <section
      id="masukan-dukungan"
      aria-labelledby="masukan-dukungan-heading"
      className="space-y-4 sm:space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9381E]">
            <HeartHandshake className="w-3.5 h-3.5 shrink-0" />
            <span>Partisipasi Pembelajar</span>
          </div>
          <h2
            id="masukan-dukungan-heading"
            className="font-display text-xl sm:text-2xl font-bold text-[#18181B]"
          >
            Masukan &amp; Dukungan Karya
          </h2>
          <p className="text-sm text-[#64748B] max-w-2xl">
            Buka tautan secara langsung atau pindai kode QR melalui kamera ponsel untuk memberi
            umpan balik maupun mendukung pengembangan Kana Studio by Onigiroku.
          </p>
        </div>
      </div>

      <FeedbackDonateCards />
    </section>
  );
}

interface FeedbackDonateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FeedbackDonateModal({ isOpen, onClose }: FeedbackDonateModalProps) {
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
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-modal-title"
            className="w-full sm:max-w-4xl bg-[#FAF9F6] border border-[#E7E5E0] rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="support-modal-title"
                  className="font-display text-xl font-bold text-[#18181B]"
                >
                  Masukan &amp; Dukungan Karya
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B]">
                  Pilih tautan atau pindai kode QR di bawah untuk berkontribusi terhadap kualitas
                  dan keberlanjutan Kana Studio by Onigiroku.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog masukan dan dukungan"
                className="w-9 h-9 rounded-xl bg-white hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <FeedbackDonateCards />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
