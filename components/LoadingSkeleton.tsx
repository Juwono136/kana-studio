'use client';

import React from 'react';
import { Loader2 } from 'lucide-react';

export function CloudSyncBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-3"
    >
      <div className="bg-white border border-[#E7E5E0] rounded-xl px-4 py-2.5 flex items-center gap-3 text-xs sm:text-sm text-[#52525B]">
        <Loader2 className="w-4 h-4 text-[#D9381E] animate-spin shrink-0" />
        <span>{message}</span>
      </div>
    </div>
  );
}

export function JlptN5Skeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat materi JLPT N5"
      className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:py-10 space-y-6 animate-pulse"
    >
      <div className="space-y-2">
        <div className="h-7 w-64 bg-[#E7E5E0] rounded-lg" />
        <div className="h-4 w-96 max-w-full bg-[#ECE9E2] rounded-lg" />
      </div>

      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="h-11 bg-[#F0EEE9] rounded-xl" />
          <div className="h-11 bg-[#F0EEE9] rounded-xl" />
          <div className="h-11 bg-[#F0EEE9] rounded-xl" />
        </div>
        <div className="h-10 w-full bg-[#F4F2ED] rounded-xl" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-7 w-20 bg-[#E7E5E0] rounded" />
              <div className="h-7 w-16 bg-[#F0EEE9] rounded-lg" />
            </div>
            <div className="h-4 w-32 bg-[#ECE9E2] rounded" />
            <div className="h-3.5 w-full bg-[#F4F2ED] rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HistoryLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat riwayat latihan"
      className="space-y-3 animate-pulse"
    >
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-3"
        >
          <div className="h-3.5 w-48 bg-[#E7E5E0] rounded" />
          <div className="flex items-center gap-4">
            <div className="h-6 w-24 bg-[#DFDCD4] rounded" />
            <div className="h-4 w-20 bg-[#ECE9E2] rounded" />
            <div className="h-4 w-20 bg-[#ECE9E2] rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function QuizLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Menyiapkan soal latihan"
      className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-12 md:py-10 space-y-5 animate-pulse"
    >
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-7 w-24 bg-[#E7E5E0] rounded" />
          <div className="h-8 w-24 bg-[#F0EEE9] rounded-xl" />
        </div>
        <div className="h-1.5 w-full bg-[#F0EEE9] rounded-full" />
      </div>
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="h-4 w-48 bg-[#E7E5E0] rounded" />
        <div className="h-20 w-40 mx-auto bg-[#F0EEE9] rounded-2xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="h-16 bg-[#F4F2ED] rounded-xl" />
          <div className="h-16 bg-[#F4F2ED] rounded-xl" />
          <div className="h-16 bg-[#F4F2ED] rounded-xl" />
          <div className="h-16 bg-[#F4F2ED] rounded-xl" />
        </div>
      </div>
    </div>
  );
}
