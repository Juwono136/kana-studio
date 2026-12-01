'use client';

import React from 'react';
import { BookOpen, History, Home, Play, Target } from 'lucide-react';

export type AppView = 'home' | 'setup' | 'quiz' | 'results' | 'chart' | 'history';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  hasActiveSession: boolean;
}

export default function Navbar({
  currentView,
  onNavigate,
  hasActiveSession,
}: NavbarProps) {
  const isQuizActive = currentView === 'quiz';

  const navItems: { id: AppView; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Beranda', mobileLabel: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { id: 'setup', label: 'Latihan', mobileLabel: 'Latihan', icon: <Target className="w-5 h-5" /> },
    { id: 'chart', label: 'Daftar Huruf', mobileLabel: 'Huruf', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'history', label: 'Riwayat', mobileLabel: 'Riwayat', icon: <History className="w-5 h-5" /> },
  ];

  const isNavActive = (id: AppView) => {
    if (id === 'setup' && (currentView === 'quiz' || currentView === 'results')) return true;
    return currentView === id;
  };

  return (
    <>
      {/* Desktop & Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E7E5E0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark (single text element) */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="font-display text-lg md:text-xl font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] rounded-md px-1 -ml-1"
          >
            Kana Studio
          </button>

          {/* Zone 2: Desktop Navigation Links (4 concise single-line links) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] rounded ${
                    active
                      ? 'text-[#18181B] font-semibold'
                      : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#D9381E] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {isQuizActive ? (
              <span className="text-xs sm:text-sm font-medium text-[#64748B] whitespace-nowrap shrink-0">
                Sesi Latihan Berlangsung
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate(hasActiveSession ? 'quiz' : 'setup')}
                className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{hasActiveSession ? 'Lanjut Latihan' : 'Mulai Latihan'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar (hidden during active quiz for thumb ergonomics) */}
      {!isQuizActive && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E7E5E0] pb-safe"
        >
          <div className="grid grid-cols-4 items-center h-16">
            {navItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] h-full gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-[#F5F3EE] ${
                    active ? 'text-[#D9381E]' : 'text-[#64748B] hover:text-[#18181B]'
                  }`}
                >
                  <span className={active ? 'scale-105 transition-transform' : ''}>
                    {item.icon}
                  </span>
                  <span className="text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
