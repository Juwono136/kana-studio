'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  User,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cloud,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '@/lib/firebase';
import { clearAuthSession, recordAuthSession } from '@/lib/auth-session';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  sessionExpiresAt?: number | null;
  onAuthRefreshed: () => Promise<void>;
  localStatsCount: number;
}

function mapAuthErrorToIndonesian(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum selesai.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login dibatalkan. Silakan coba lagi.';
    case 'auth/popup-blocked':
      return 'Pop-up diblokir browser. Izinkan pop-up untuk melanjutkan login Google.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau kata sandi tidak cocok.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk menggunakan akun tersebut.';
    case 'auth/weak-password':
      return 'Kata sandi minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/operation-not-allowed':
      return 'Metode login Email/Password belum diaktifkan di Firebase Console proyek ini.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat sebelum mencoba lagi.';
    default:
      return 'Gagal memproses autentikasi. Periksa koneksi Anda lalu coba lagi.';
  }
}

export default function AuthModal({
  isOpen,
  onClose,
  user,
  sessionExpiresAt,
  onAuthRefreshed,
  localStatsCount,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const handleCloseModal = () => {
    setConfirmSignOut(false);
    setErrorMsg(null);
    setInfoMsg(null);
    onClose();
  };

  const formatExpiry = (ts: number) => {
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

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      recordAuthSession(cred.user.uid);
      handleCloseModal();
    } catch (err) {
      setErrorMsg(mapAuthErrorToIndonesian(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Harap isi email dan kata sandi.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        recordAuthSession(cred.user.uid);
        if (cred.user.emailVerified) {
          handleCloseModal();
        } else {
          setInfoMsg(
            'Anda berhasil masuk, namun email belum terverifikasi. Cek kotak masuk Anda untuk mengaktifkan sinkronisasi cloud.'
          );
        }
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        recordAuthSession(cred.user.uid);
        const displayName = name.trim().slice(0, 80) || cleanEmail.split('@')[0];
        if (displayName) {
          await updateProfile(cred.user, { displayName });
        }
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Akun dibuat! Tautan verifikasi telah dikirim ke email Anda. Klik tautan tersebut lalu tekan "Saya Sudah Verifikasi".'
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorToIndonesian(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendEmailVerification(user);
      setInfoMsg('Email verifikasi baru telah dikirim. Periksa folder Inbox atau Spam.');
    } catch (err) {
      setErrorMsg(mapAuthErrorToIndonesian(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!user) return;
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) {
        recordAuthSession(auth.currentUser.uid);
        await onAuthRefreshed();
        handleCloseModal();
      } else {
        setErrorMsg('Email masih belum terverifikasi. Pastikan Anda telah mengklik tautan di email.');
      }
    } catch {
      setErrorMsg('Gagal memeriksa status verifikasi.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      clearAuthSession();
      await signOut(auth);
      handleCloseModal();
    } catch {
      setErrorMsg('Gagal keluar dari akun.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={handleCloseModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="w-full sm:max-w-md bg-white border border-[#E7E5E0] rounded-t-2xl sm:rounded-2xl p-6 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="auth-modal-title"
                  className="font-display text-xl font-bold text-[#18181B]"
                >
                  {user
                    ? confirmSignOut
                      ? 'Konfirmasi Keluar Akun'
                      : 'Akun & Sinkronisasi Cloud'
                    : 'Masuk untuk Simpan ke Cloud'}
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B]">
                  {user
                    ? confirmSignOut
                      ? 'Pastikan Anda ingin mengakhiri sesi akun saat ini.'
                      : 'Progres latihan Kana dan JLPT N5 Anda dikelola aman per akun.'
                    : 'Opsional: Tanpa login Anda tetap bisa berlatih sebagai Tamu.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Tutup dialog akun"
                className="w-9 h-9 rounded-xl bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] flex items-center justify-center text-[#52525B] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Alerts */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#991B1B]">
                {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm text-[#065F46]">
                {infoMsg}
              </div>
            )}

            {user ? (
              confirmSignOut ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#FEF2F2]/70 border border-[#FECACA] flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                    <div className="space-y-1.5 text-xs sm:text-sm">
                      <p className="font-semibold text-[#991B1B]">
                        Keluar dari akun {user.displayName || user.email}?
                      </p>
                      <p className="text-[#7F1D1D] leading-relaxed">
                        Anda akan kembali ke Mode Tamu. Riwayat latihan dan progres JLPT N5 Anda tetap
                        tersimpan aman di cloud dan dapat diakses kembali saat masuk lagi.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmSignOut(false)}
                      className="min-h-[44px] px-4 py-2.5 bg-[#FAF9F6] hover:bg-[#F0EEE9] text-[#18181B] border border-[#E7E5E0] rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleSignOut}
                      className="min-h-[44px] px-4 py-2.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <LogOut className="w-4 h-4" />
                      )}
                      <span>Ya, Keluar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* User Identity Card */}
                  <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#18181B] truncate">
                        {user.displayName || user.email?.split('@')[0] || 'Pelajar Kana'}
                      </span>
                      {user.emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-[#D97706] shrink-0">
                          Menunggu Verifikasi
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] truncate">{user.email}</p>
                    {sessionExpiresAt && (
                      <div className="pt-1.5 border-t border-[#E7E5E0] flex items-center gap-1.5 text-[11px] text-[#64748B] tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#D9381E] shrink-0" />
                        <span>
                          Sesi aktif 7 hari · Berakhir {formatExpiry(sessionExpiresAt)}
                        </span>
                      </div>
                    )}
                  </div>

                  {user.emailVerified ? (
                    <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#ECFDF5]/60 border border-[#A7F3D0] text-xs text-[#065F46] leading-relaxed">
                      <Cloud className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Sinkronisasi Cloud Firestore aktif. Riwayat sesi dan progres hafalan JLPT N5
                        Anda tersimpan otomatis lintas perangkat.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3 p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] leading-relaxed">
                      <p>
                        Verifikasi email Anda untuk mengaktifkan sinkronisasi cloud. Selama belum
                        terverifikasi, latihan Anda tetap tersimpan aman di penyimpanan lokal browser.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleCheckVerified}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#18181B] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Saya Sudah Verifikasi</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleResendVerification}
                          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-white border border-[#FCD34D] text-[#92400E] font-medium rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Kirim Ulang Email</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmSignOut(true)}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#FAF9F6] hover:bg-[#FEF2F2] text-[#DC2626] border border-[#E7E5E0] hover:border-[#FECACA] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Keluar dari Akun</span>
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-5">
                {localStatsCount > 0 && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E7E5E0] text-xs text-[#52525B] leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#D9381E] shrink-0 mt-0.5" />
                    <span>
                      Anda memiliki riwayat latihan lokal. Saat masuk, riwayat tersebut akan
                      otomatis digabungkan ke akun cloud Anda.
                    </span>
                  </div>
                )}

                {/* Google Sign-In */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignIn}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#18181B] hover:bg-[#27272A] text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span className="font-display font-bold text-base leading-none">G</span>
                  )}
                  <span>Masuk dengan Akun Google</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E7E5E0]" />
                  <span className="px-3 text-xs text-[#71717A]">atau pakai Email</span>
                  <div className="flex-grow border-t border-[#E7E5E0]" />
                </div>

                {/* Email / Password Tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0EEE9] rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    Masuk Email
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white text-[#18181B] shadow-xs'
                        : 'text-[#64748B] hover:text-[#18181B]'
                    }`}
                  >
                    Daftar Baru
                  </button>
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  {mode === 'register' && (
                    <div className="space-y-1">
                      <label htmlFor="auth-name" className="text-xs font-medium text-[#52525B]">
                        Nama Panggilan
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Contoh: Budi"
                        className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label htmlFor="auth-email" className="text-xs font-medium text-[#52525B]">
                      Alamat Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="auth-password" className="text-xs font-medium text-[#52525B]">
                      Kata Sandi
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full min-h-[42px] px-3.5 py-2 text-sm bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D9381E]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#D9381E] hover:bg-[#B92B14] text-white font-semibold text-sm rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{mode === 'login' ? 'Masuk dengan Email' : 'Buat Akun & Kirim Verifikasi'}</span>
                  </button>
                </form>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
