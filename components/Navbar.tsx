'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  GraduationCap,
  History,
  Home,
  Loader2,
  LogIn,
  LogOut,
  Play,
  Target,
  User as UserIcon,
} from 'lucide-react';

export type AppView = 'home' | 'setup' | 'quiz' | 'results' | 'chart' | 'n5' | 'history';

interface NavbarProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  hasActiveSession: boolean;
  user: User | null;
  onOpenAuth: () => void;
  onLogout: () => Promise<void> | void;
}

export default function Navbar({
  currentView,
  onNavigate,
  hasActiveSession,
  user,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const isQuizActive = currentView === 'quiz';
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const navItems: { id: AppView; label: string; mobileLabel: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Beranda', mobileLabel: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { id: 'setup', label: 'Latihan', mobileLabel: 'Latihan', icon: <Target className="w-5 h-5" /> },
    { id: 'chart', label: 'Huruf Kana', mobileLabel: 'Huruf Kana', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'n5', label: 'JLPT N5', mobileLabel: 'N5', icon: <GraduationCap className="w-5 h-5" /> },
    { id: 'history', label: 'Riwayat', mobileLabel: 'Riwayat', icon: <History className="w-5 h-5" /> },
  ];

  const isNavActive = (id: AppView) => {
    if (id === 'setup' && (currentView === 'quiz' || currentView === 'results')) return true;
    return currentView === id;
  };

  useEffect(() => {
    if (!profileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const handleOpenHistory = () => {
    setProfileMenuOpen(false);
    onNavigate('history');
  };

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
      setProfileMenuOpen(false);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <>
      {/* Desktop & Mobile Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E7E5E0]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand icon & wordmark lockup */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Kana Studio by Onigiroku — Ke Beranda"
            className="group inline-flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] rounded-lg px-1 -ml-1 py-1"
          >
            <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-white border border-[#E7E5E0] flex items-center justify-center shrink-0 group-hover:border-[#D9381E]/40 transition-colors">
              <Image
                src="/assets/aistudio/onigiri_4cf004bb.png"
                alt="Logo Kana Studio by Onigiroku"
                width={20}
                height={20}
                referrerPolicy="no-referrer"
                className="w-4 h-4 sm:w-5 sm:h-5 object-contain"
              />
            </span>
            <span className="flex flex-col leading-none min-w-0">
              <span className="font-display text-sm sm:text-base md:text-[17px] font-bold tracking-tight text-[#18181B] whitespace-nowrap">
                Kana Studio
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium tracking-wide text-[#71717A] whitespace-nowrap mt-0.5">
                by Onigiroku
              </span>
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-xs lg:text-sm font-medium"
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

          {/* Zone 3: Profile Icon Dropdown / Sign-in + Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isQuizActive &&
              (user ? (
                <div ref={profileMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((prev) => !prev)}
                    aria-label="Menu profil"
                    aria-haspopup="menu"
                    aria-expanded={profileMenuOpen}
                    className={`w-[38px] h-[38px] sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${
                      profileMenuOpen
                        ? 'bg-[#F4F2ED] border-[#18181B]/30 text-[#18181B]'
                        : 'bg-white hover:bg-[#F4F2ED] border-[#E7E5E0] text-[#18181B]'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                  </button>

                  <AnimatePresence>
                    {profileMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.96 }}
                        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                        role="menu"
                        aria-label="Menu profil"
                        className="absolute right-0 top-full mt-2 w-44 sm:w-48 bg-white border border-[#E7E5E0] rounded-xl shadow-lg p-1.5 z-50 space-y-0.5"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleOpenHistory}
                          className={`w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                            currentView === 'history'
                              ? 'bg-[#FAF9F6] text-[#D9381E] font-semibold'
                              : 'text-[#18181B] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <History className="w-4 h-4 shrink-0" />
                          <span>Riwayat</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          disabled={loggingOut}
                          onClick={() => void handleLogoutClick()}
                          className="w-full min-h-[42px] px-3 py-2 text-xs sm:text-sm font-medium text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg flex items-center gap-2.5 text-left transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {loggingOut ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <LogOut className="w-4 h-4 shrink-0" />
                          )}
                          <span>Logout</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  aria-label="Masuk ke akun"
                  className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white hover:bg-[#F4F2ED] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E]"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                  <span className="hidden sm:inline">Masuk</span>
                </button>
              ))}

            {isQuizActive ? (
              <span className="text-xs sm:text-sm font-medium text-[#64748B] whitespace-nowrap shrink-0">
                Sesi Latihan Berlangsung
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onNavigate(hasActiveSession ? 'quiz' : 'setup');
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] active:scale-[0.98] rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] focus-visible:ring-offset-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{hasActiveSession ? 'Lanjut' : 'Mulai Latihan'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar */}
      {!isQuizActive && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E7E5E0] pb-safe"
        >
          <div className="grid grid-cols-5 items-center h-16">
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
                  <span className="text-[10px] sm:text-[11px] font-medium tracking-tight leading-none whitespace-nowrap">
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
