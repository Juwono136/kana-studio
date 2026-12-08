'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import { AlertTriangle, Loader2, LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  user: User | null;
  busy: boolean;
  errorMsg?: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export default function LogoutConfirmModal({
  isOpen,
  user,
  busy,
  errorMsg,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onCancel]);

  const accountLabel =
    user?.displayName?.trim() || user?.email?.split('@')[0] || 'Akun Terdaftar';

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => {
              if (!busy) onCancel();
            }}
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-md bg-white border border-[#E7E5E0] rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-6 shadow-xl space-y-5 max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden w-10 h-1.5 bg-[#D4D4D8] rounded-full mx-auto -mt-1" />

            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center shrink-0">
                  <LogOut className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h2
                    id="logout-confirm-title"
                    className="font-display text-lg sm:text-xl font-bold text-[#18181B]"
                  >
                    Konfirmasi Logout
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] leading-snug">
                    Pastikan Anda ingin keluar dari sesi akun saat ini.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                aria-label="Tutup konfirmasi logout"
                className="w-9 h-9 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]">
                {errorMsg}
              </div>
            )}

            {/* Account & Safety Info */}
            <div className="p-4 rounded-xl bg-[#FEF2F2]/65 border border-[#FECACA] flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs sm:text-sm min-w-0">
                <p className="font-semibold text-[#991B1B] break-words">
                  Keluar dari akun {accountLabel}
                  {user?.email && user?.displayName ? ` (${user.email})` : ''}?
                </p>
                <p className="text-[#7F1D1D] leading-relaxed">
                  Anda akan kembali ke Mode Tamu. Riwayat latihan dan progres JLPT N5 Anda tetap
                  tersimpan aman di akun Anda dan dapat diakses kembali kapan saja saat masuk lagi.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={onCancel}
                className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConfirm()}
                className="min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] rounded-xl transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <LogOut className="w-4 h-4 shrink-0" />
                )}
                <span>{busy ? 'Keluar...' : 'Ya, Logout'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
