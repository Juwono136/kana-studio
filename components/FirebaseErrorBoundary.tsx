'use client';

import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface FirebaseErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuota: boolean;
}

export default class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  FirebaseErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuota: false,
    };
  }

  static getDerivedStateFromError(error: Error): FirebaseErrorBoundaryState {
    const raw = error?.message || '';
    const isQuota =
      raw.toLowerCase().includes('quota exceeded') ||
      raw.toLowerCase().includes('resource-exhausted');

    let friendly = 'Terjadi gangguan saat memproses data aplikasi.';
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          friendly =
            'Akses sinkronisasi cloud ditolak. Pastikan akun Anda sudah terverifikasi dan coba masuk ulang.';
        } else if (isQuota) {
          friendly =
            'Kuota harian gratis database sedang penuh. Anda tetap dapat berlatih dengan penyimpanan lokal dan mencoba sinkronisasi lagi besok.';
        } else {
          friendly = 'Koneksi ke layanan sinkronisasi cloud sedang terganggu.';
        }
      }
    } catch {
      if (isQuota) {
        friendly =
          'Kuota harian gratis database sedang penuh. Silakan coba lagi besok.';
      }
    }

    return {
      hasError: true,
      errorMessage: friendly,
      isQuota,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App Boundary Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-xl font-bold text-[#18181B]">
                Sinkronisasi Mengalami Kendala
              </h1>
              <p className="text-sm text-[#52525B] leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '', isQuota: false });
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Muat Ulang Tampilan</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
