'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  ActiveQuizSession,
  CategoryFilter,
  DEFAULT_N5_PROGRESS,
  DEFAULT_QUIZ_CONFIG,
  DEFAULT_STATS,
  LifetimeStats,
  N5ProgressState,
  QuizConfig,
  QuizModule,
  QuizSessionSummary,
  appendSessionToHistory,
  clearActiveSession,
  clearAllCookieSessionData,
  loadActiveSession,
  loadLifetimeStats,
  loadLocalN5Progress,
  loadQuizConfig,
  loadSessionHistory,
  normalizeDifficulty,
  normalizeExerciseFormats,
  saveActiveSession,
  saveLifetimeStats,
  saveLocalN5Progress,
  saveQuizConfig,
  writeCompactHistory,
} from '@/lib/cookie-session';
import {
  clearAuthSession,
  evaluateAuthSession,
  recordAuthSession,
} from '@/lib/auth-session';
import { auth, isQuotaExceededError } from '@/lib/firebase';
import {
  N5BucketId,
  fetchMoreCloudHistory,
  hydrateAndMigrateUserData,
  resetCloudHistoryAndStats,
  saveCompletedSessionToCloud,
  saveN5ProgressBucketToCloud,
} from '@/lib/firestore-service';
import { CATEGORY_LABELS } from '@/lib/kana-data';
import Navbar, { AppView } from './Navbar';
import HeroSection from './HeroSection';
import QuizSetup from './QuizSetup';
import QuizActive from './QuizActive';
import QuizResults from './QuizResults';
import KanaChart from './KanaChart';
import JlptN5Hub from './JlptN5Hub';
import HistoryView from './HistoryView';
import AuthModal from './AuthModal';
import LogoutConfirmModal from './LogoutConfirmModal';
import StartQuizConfirmModal from './StartQuizConfirmModal';
import FirebaseErrorBoundary from './FirebaseErrorBoundary';
import { CloudSyncBanner } from './LoadingSkeleton';
import { FeedbackDonateModal } from './FeedbackDonateSection';
import RaportShareModal, { RaportVerificationModal } from './RaportShareModal';

function finalizeSession(active: ActiveQuizSession): QuizSessionSummary {
  const now = Date.now();
  const totalQuestions = active.answers.length;
  const correctCount = active.answers.filter((a) => a.isCorrect).length;
  const wrongCount = totalQuestions - correctCount;
  const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const maxSeconds = active.config.durationMinutes * 60;
  const elapsedSeconds = Math.max(
    1,
    Math.min(maxSeconds, Math.round((Math.min(now, active.endAt) - active.startedAt) / 1000))
  );

  return {
    id: active.id,
    config: active.config,
    startedAt: active.startedAt,
    finishedAt: now,
    durationSecondsUsed: totalQuestions === 0 && now >= active.endAt ? maxSeconds : elapsedSeconds,
    totalQuestions,
    correctCount,
    wrongCount,
    score,
    answers: active.answers,
  };
}

const VALID_N5_VOCAB_CATS = new Set([
  'all',
  'kata_benda',
  'kata_kerja',
  'kata_sifat',
  'waktu_angka',
  'ungkapan',
]);
const VALID_N5_KANJI_CATS = new Set([
  'all',
  'angka_waktu',
  'alam_orang',
  'aktivitas_sifat',
]);
const VALID_N5_BUNPOU_CATS = new Set([
  'all',
  'partikel',
  'konjugasi',
  'pola_kalimat',
  'custom_topics',
]);

function normalizeQuizConfig(cfg: QuizConfig): QuizConfig {
  const mod: QuizModule =
    cfg.module === 'n5_vocab' || cfg.module === 'n5_kanji' || cfg.module === 'n5_bunpou'
      ? cfg.module
      : 'kana';

  if (mod === 'kana') {
    const validCategory = cfg.category in CATEGORY_LABELS ? cfg.category : 'all';
    const validScript =
      cfg.script === 'hiragana' || cfg.script === 'katakana' || cfg.script === 'mixed'
        ? cfg.script
        : 'mixed';
    const validQType =
      cfg.questionType === 'all' ||
      cfg.questionType === 'char' ||
      cfg.questionType === 'word' ||
      cfg.questionType === 'sentence'
        ? cfg.questionType
        : 'all';

    return {
      module: 'kana',
      script: validScript,
      category: validCategory,
      questionType: validQType,
      durationMinutes: cfg.durationMinutes,
      selectedGrammarIds: cfg.selectedGrammarIds,
      exerciseFormats: normalizeExerciseFormats(cfg.exerciseFormats),
      difficulty: normalizeDifficulty(cfg.difficulty),
      masteredOnly: false,
    };
  }

  let validCat: CategoryFilter = 'all';
  if (mod === 'n5_vocab' && VALID_N5_VOCAB_CATS.has(cfg.category)) {
    validCat = cfg.category;
  } else if (mod === 'n5_kanji' && VALID_N5_KANJI_CATS.has(cfg.category)) {
    validCat = cfg.category;
  } else if (mod === 'n5_bunpou' && VALID_N5_BUNPOU_CATS.has(cfg.category)) {
    validCat = cfg.category;
  }

  const qTypeMap: Record<'n5_vocab' | 'n5_kanji' | 'n5_bunpou', QuizConfig['questionType']> = {
    n5_vocab: 'vocab',
    n5_kanji: 'kanji',
    n5_bunpou: 'bunpou',
  };

  return {
    module: mod,
    script: 'n5',
    category: validCat,
    questionType: qTypeMap[mod],
    durationMinutes: cfg.durationMinutes,
    selectedGrammarIds:
      Array.isArray(cfg.selectedGrammarIds) && cfg.selectedGrammarIds.length > 0
        ? cfg.selectedGrammarIds
        : undefined,
    exerciseFormats: normalizeExerciseFormats(cfg.exerciseFormats),
    difficulty: normalizeDifficulty(cfg.difficulty),
    masteredOnly: Boolean(cfg.masteredOnly),
  };
}

function KanaStudioContent() {
  const [view, setView] = useState<AppView>('home');
  const [config, setConfig] = useState<QuizConfig>(DEFAULT_QUIZ_CONFIG);
  const [stats, setStats] = useState<LifetimeStats>(DEFAULT_STATS);
  const [history, setHistory] = useState<QuizSessionSummary[]>([]);
  const [n5Progress, setN5Progress] = useState<N5ProgressState>(DEFAULT_N5_PROGRESS);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);
  const [latestResult, setLatestResult] = useState<QuizSessionSummary | null>(null);
  const [viewingFromHistory, setViewingFromHistory] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
  const [n5ActiveTab, setN5ActiveTab] = useState<'vocab' | 'kanji' | 'bunpou'>('vocab');

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [raportShareTimestamp, setRaportShareTimestamp] = useState<number>(0);
  const [sharedRaportToken, setSharedRaportToken] = useState<string | null>(null);
  const [pendingStartConfig, setPendingStartConfig] = useState<QuizConfig | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [historyCursorDoc, setHistoryCursorDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreCloudHistory, setHasMoreCloudHistory] = useState(false);
  const [isLoadingMoreHistory, setIsLoadingMoreHistory] = useState(false);

  // Hydrate local cookies/storage immediately on mount
  useEffect(() => {
    const hydrateTimer = window.setTimeout(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      setConfig(normalizeQuizConfig(loadQuizConfig()));

      const savedActive = loadActiveSession();
      if (savedActive) {
        if (savedActive.endAt > currentNow) {
          setActiveSession(savedActive);
        } else {
          clearActiveSession();
          if (savedActive.answers.length > 0) {
            const summary = finalizeSession(savedActive);
            appendSessionToHistory(summary);
          }
        }
      }

      setStats(loadLifetimeStats());
      setHistory(loadSessionHistory());
      setN5Progress(loadLocalN5Progress());

      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const token = params.get('raport');
        if (token) {
          setSharedRaportToken(token);
        }
      }
    }, 0);

    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearTimeout(hydrateTimer);
      window.clearInterval(clockInterval);
    };
  }, []);

  const syncWithCloudUser = useCallback(async (user: User) => {
    if (!user.emailVerified) {
      setIsCloudSyncing(false);
      return;
    }

    setIsCloudSyncing(true);
    setSyncNotice(null);

    try {
      const localSnapshot = {
        stats: loadLifetimeStats(),
        history: loadSessionHistory(),
        n5Progress: loadLocalN5Progress(),
        config: loadQuizConfig(),
      };

      const hydrated = await hydrateAndMigrateUserData(user, localSnapshot);
      setStats(hydrated.stats);
      setHistory(hydrated.history);
      setN5Progress(hydrated.n5Progress);
      setHistoryCursorDoc(hydrated.lastHistoryDoc);
      setHasMoreCloudHistory(hydrated.hasMoreHistory);

      // Keep local cache synchronized in case user goes offline later
      saveLifetimeStats(hydrated.stats);
      writeCompactHistory(hydrated.history);
      saveLocalN5Progress(hydrated.n5Progress);

      if (hydrated.migratedCount > 0) {
        setSyncNotice(
          `${hydrated.migratedCount} riwayat latihan lokal berhasil digabungkan ke akun Anda.`
        );
      }
    } catch (error) {
      if (isQuotaExceededError(error)) {
        setSyncNotice(
          'Batas harian penyimpanan akun tercapai. Latihan tetap berjalan dengan penyimpanan lokal.'
        );
      } else {
        throw error;
      }
    } finally {
      setIsCloudSyncing(false);
    }
  }, []);

  // Listen for Firebase Auth state changes & enforce 7-day login session
  useEffect(() => {
    const verifyActiveSession = (user: User | null) => {
      if (!user) {
        setAuthUser(null);
        setSessionExpiresAt(null);
        setIsCloudSyncing(false);
        setHistoryCursorDoc(null);
        setHasMoreCloudHistory(false);
        return false;
      }

      const evaluation = evaluateAuthSession(user);
      if (evaluation.expired) {
        clearAuthSession();
        setAuthUser(null);
        setSessionExpiresAt(null);
        setIsCloudSyncing(false);
        setSyncNotice(
          'Sesi login Anda telah melewati batas 7 hari. Silakan masuk kembali untuk melanjutkan penyimpanan akun.'
        );
        void signOut(auth).catch((err) => console.error(err));
        return false;
      }

      setAuthUser(user);
      setSessionExpiresAt(evaluation.session.expiresAt);
      return true;
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const stillValid = verifyActiveSession(user);
      if (stillValid && user && user.emailVerified) {
        void syncWithCloudUser(user);
      }
    });

    const handleVisibilityOrFocus = () => {
      if (auth.currentUser) {
        verifyActiveSession(auth.currentUser);
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [syncWithCloudUser]);

  const navigateTo = useCallback((nextView: AppView) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const openN5HubTab = useCallback(
    (tab: 'vocab' | 'kanji' | 'bunpou') => {
      setN5ActiveTab(tab);
      navigateTo('n5');
    },
    [navigateTo]
  );

  const handleChangeConfig = useCallback((next: QuizConfig) => {
    const normalized = normalizeQuizConfig(next);
    setConfig(normalized);
    saveQuizConfig(normalized);
  }, []);

  const startQuizWithConfig = useCallback(
    (targetConfig: QuizConfig) => {
      const normalizedConfig = normalizeQuizConfig(targetConfig);
      const now = Date.now();
      const durationMs = normalizedConfig.durationMinutes * 60 * 1000;
      const newSession: ActiveQuizSession = {
        id: `sess-${now}-${Math.random().toString(36).slice(2, 6)}`,
        config: normalizedConfig,
        startedAt: now,
        endAt: now + durationMs,
        answers: [],
      };
      saveActiveSession(newSession);
      setNowMs(now);
      setActiveSession(newSession);
      setViewingFromHistory(false);
      navigateTo('quiz');
    },
    [navigateTo]
  );

  const requestStartQuiz = useCallback((targetConfig: QuizConfig) => {
    setPendingStartConfig(normalizeQuizConfig(targetConfig));
  }, []);

  const handleUpdateActiveSession = useCallback((updated: ActiveQuizSession) => {
    setActiveSession(updated);
    saveActiveSession(updated);
  }, []);

  const handleCompleteSession = useCallback(
    (finalActive: ActiveQuizSession) => {
      clearActiveSession();
      setActiveSession(null);

      const summary = finalizeSession(finalActive);
      const updatedLocalHistory = appendSessionToHistory(summary);
      const nextStats = loadLifetimeStats();

      setHistory((prev) => {
        const merged = [summary, ...prev.filter((s) => s.id !== summary.id)];
        return merged;
      });
      setStats(nextStats);
      setLatestResult(summary);
      setViewingFromHistory(false);
      navigateTo('results');

      if (authUser && authUser.emailVerified) {
        void saveCompletedSessionToCloud(
          authUser,
          summary,
          nextStats,
          summary.config.module ?? 'kana',
          summary.config.durationMinutes
        ).catch((err) => {
          if (isQuotaExceededError(err)) {
            setSyncNotice(
              'Batas harian penyimpanan akun tercapai. Hasil sesi ini tetap tersimpan aman di perangkat.'
            );
          } else {
            console.error(err);
          }
        });
      } else {
        setHistory(updatedLocalHistory);
      }
    },
    [authUser, navigateTo]
  );

  const handleDiscardActiveSession = useCallback(() => {
    clearActiveSession();
    setActiveSession(null);
  }, []);

  const handleHeroQuickStart = useCallback(
    (preset?: { questionType?: 'all' | 'char' | 'word' | 'sentence' }) => {
      if (preset?.questionType) {
        const nextConfig: QuizConfig = normalizeQuizConfig({
          ...config,
          module: 'kana',
          questionType: preset.questionType,
        });
        handleChangeConfig(nextConfig);
      }
      navigateTo('setup');
    },
    [config, handleChangeConfig, navigateTo]
  );

  const handleInspectHistorySession = useCallback(
    (summary: QuizSessionSummary) => {
      setLatestResult(summary);
      setViewingFromHistory(true);
      navigateTo('results');
    },
    [navigateTo]
  );

  const handleToggleN5Mastered = useCallback(
    (bucket: N5BucketId, itemId: string) => {
      setN5Progress((prev) => {
        const currentList = prev[bucket] || [];
        const exists = currentList.includes(itemId);
        const nextList = exists
          ? currentList.filter((id) => id !== itemId)
          : [...currentList, itemId].slice(0, 1000);

        const nextState: N5ProgressState = {
          ...prev,
          [bucket]: nextList,
        };
        saveLocalN5Progress(nextState);

        if (authUser && authUser.emailVerified) {
          void saveN5ProgressBucketToCloud(authUser, bucket, nextList).catch((err) => {
            if (isQuotaExceededError(err)) {
              setSyncNotice('Batas harian penyimpanan akun tercapai. Progres hafalan tetap disimpan di perangkat.');
            } else {
              console.error(err);
            }
          });
        }

        return nextState;
      });
    },
    [authUser]
  );

  const handleLoadMoreCloudHistory = useCallback(async () => {
    if (!authUser || !authUser.emailVerified || !historyCursorDoc || isLoadingMoreHistory) {
      return;
    }
    setIsLoadingMoreHistory(true);
    try {
      const result = await fetchMoreCloudHistory(authUser, historyCursorDoc);
      setHistory((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const additions = result.sessions.filter((s) => !existingIds.has(s.id));
        return [...prev, ...additions].sort((a, b) => b.finishedAt - a.finishedAt);
      });
      setHistoryCursorDoc(result.lastDoc);
      setHasMoreCloudHistory(result.hasMore);
    } catch (error) {
      if (isQuotaExceededError(error)) {
        setSyncNotice('Batas harian penyimpanan akun tercapai saat memuat riwayat tambahan.');
      } else {
        console.error(error);
      }
    } finally {
      setIsLoadingMoreHistory(false);
    }
  }, [authUser, historyCursorDoc, isLoadingMoreHistory]);

  const handleClearAllCookieData = useCallback(() => {
    clearAllCookieSessionData();
    setConfig(DEFAULT_QUIZ_CONFIG);
    setStats(DEFAULT_STATS);
    setHistory([]);
    setHistoryCursorDoc(null);
    setHasMoreCloudHistory(false);
    setActiveSession(null);
    setLatestResult(null);

    if (authUser && authUser.emailVerified) {
      void resetCloudHistoryAndStats(authUser).catch((err) => {
        if (isQuotaExceededError(err)) {
          setSyncNotice('Batas harian penyimpanan akun tercapai saat menghapus riwayat akun.');
        } else {
          console.error(err);
        }
      });
    }
  }, [authUser]);

  const handleRequestLogout = useCallback(() => {
    setLogoutError(null);
    setLogoutModalOpen(true);
  }, []);

  const handleConfirmLogout = useCallback(async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    setLogoutError(null);
    try {
      clearAuthSession();
      await signOut(auth);
      setSyncNotice(null);
      setLogoutModalOpen(false);
    } catch (err) {
      console.error(err);
      setLogoutError('Gagal keluar dari akun. Periksa koneksi Anda lalu coba lagi.');
    } finally {
      setLogoutBusy(false);
    }
  }, [logoutBusy]);

  const hasValidActiveSession = Boolean(
    activeSession && nowMs > 0 && activeSession.endAt > nowMs
  );
  const isCloudSynced = Boolean(authUser && authUser.emailVerified);

  const priorQuizSeed = useMemo(() => {
    if (!activeSession) return { prompts: [] as string[], records: [] as { id: string; prompt: string; correctAnswer: string }[] };
    const targetModule = activeSession.config.module ?? 'kana';
    const matchingAnswers = history
      .filter((s) => (s.config.module ?? 'kana') === targetModule)
      .slice(0, 8)
      .flatMap((s) => s.answers)
      .slice(-120);
    return {
      prompts: matchingAnswers.map((a) => a.prompt),
      records: matchingAnswers.map((a) => ({
        id: a.id,
        prompt: a.prompt,
        correctAnswer: a.correctAnswer,
      })),
    };
  }, [activeSession, history]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6]">
      <Navbar
        currentView={view}
        onNavigate={navigateTo}
        hasActiveSession={hasValidActiveSession}
        user={authUser}
        onOpenAuth={() => setAuthModalOpen(true)}
        onLogout={handleRequestLogout}
      />

      {isCloudSyncing && (
        <CloudSyncBanner message="Memuat progres dan riwayat latihan akun Anda..." />
      )}

      {!isCloudSyncing && syncNotice && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 w-full">
          <div className="bg-white border border-[#E7E5E0] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-[#52525B]">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-xs font-semibold text-[#18181B] hover:underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={view === 'results' && latestResult ? `results-${latestResult.id}` : view}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {view === 'home' && (
              <HeroSection
                hasActiveSession={hasValidActiveSession}
                onStartQuiz={handleHeroQuickStart}
                onNavigate={navigateTo}
              />
            )}

            {view === 'setup' && (
              <QuizSetup
                config={normalizeQuizConfig(config)}
                activeSession={activeSession}
                nowMs={nowMs}
                n5Progress={n5Progress}
                onChangeConfig={handleChangeConfig}
                onStartNewSession={() => requestStartQuiz(config)}
                onResumeSession={() => navigateTo('quiz')}
                onDiscardActiveSession={handleDiscardActiveSession}
                onOpenN5Hub={openN5HubTab}
              />
            )}

            {view === 'quiz' && activeSession && (
              <QuizActive
                key={activeSession.id}
                session={activeSession}
                n5Progress={n5Progress}
                priorPrompts={priorQuizSeed.prompts}
                priorRecords={priorQuizSeed.records}
                onUpdateSession={handleUpdateActiveSession}
                onCompleteSession={handleCompleteSession}
                onExitInvalidSession={() => {
                  handleDiscardActiveSession();
                  navigateTo('setup');
                }}
                onGoToN5Hub={(tab) => {
                  handleDiscardActiveSession();
                  openN5HubTab(tab);
                }}
              />
            )}

            {view === 'quiz' && !activeSession && (
              <QuizSetup
                config={normalizeQuizConfig(config)}
                activeSession={null}
                nowMs={nowMs}
                n5Progress={n5Progress}
                onChangeConfig={handleChangeConfig}
                onStartNewSession={() => requestStartQuiz(config)}
                onResumeSession={() => navigateTo('quiz')}
                onDiscardActiveSession={handleDiscardActiveSession}
                onOpenN5Hub={openN5HubTab}
              />
            )}

            {view === 'results' && latestResult && (
              <QuizResults
                summary={latestResult}
                onRetrySameConfig={() => requestStartQuiz(latestResult.config)}
                onChangeConfig={() => {
                  handleChangeConfig(latestResult.config);
                  navigateTo('setup');
                }}
                isFromHistory={viewingFromHistory}
                onBackToHistory={() => navigateTo('history')}
              />
            )}

            {view === 'chart' && <KanaChart />}

            {view === 'n5' && (
              <JlptN5Hub
                n5Progress={n5Progress}
                initialTab={n5ActiveTab}
                onActiveTabChange={setN5ActiveTab}
                onToggleMastered={handleToggleN5Mastered}
                onStartN5Quiz={requestStartQuiz}
                defaultDuration={config.durationMinutes}
              />
            )}

            {view === 'history' && (
              <HistoryView
                authUser={authUser}
                stats={stats}
                history={history}
                n5Progress={n5Progress}
                sessionExpiresAt={sessionExpiresAt}
                totalSessionsCount={stats.totalSessions}
                isCloudSynced={isCloudSynced}
                isLoading={isCloudSyncing}
                hasMoreCloud={hasMoreCloudHistory}
                isLoadingMoreCloud={isLoadingMoreHistory}
                onLoadMoreCloud={handleLoadMoreCloudHistory}
                onNavigate={navigateTo}
                onInspectSession={handleInspectHistorySession}
                onStartQuiz={() => navigateTo('setup')}
                onClearAllData={handleClearAllCookieData}
                onOpenAuth={() => setAuthModalOpen(true)}
                onOpenShareReport={() => setRaportShareTimestamp(Date.now())}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {view !== 'quiz' && (
        <footer className="hidden md:block border-t border-[#E7E5E0] bg-[#FAF9F6]">
          <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between gap-4 text-xs text-[#71717A]">
            <div className="inline-flex items-center gap-2 min-w-0">
              <Image
                src="/assets/aistudio/onigiri_4cf004bb.png"
                alt="Logo Kana Studio by Onigiroku"
                width={16}
                height={16}
                referrerPolicy="no-referrer"
                className="w-4 h-4 object-contain shrink-0"
              />
              <span className="truncate">
                <span className="font-semibold text-[#18181B]">Kana Studio</span>{' '}
                <span className="text-[11px] text-[#71717A]">by Onigiroku</span> · Latihan Hiragana,
                Katakana &amp; JLPT N5 Bahasa Jepang
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSupportModalOpen(true)}
                className="font-medium text-[#52525B] hover:text-[#D9381E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Masukan &amp; Dukungan
              </button>
              <span aria-hidden="true" className="text-[#CBD5E1]">
                ·
              </span>
              <span className="whitespace-nowrap">
                {isCloudSynced
                  ? 'Progres tersimpan aman di akun Anda'
                  : 'Mode Tamu · Progres tersimpan lokal'}
              </span>
            </div>
          </div>
        </footer>
      )}

      <StartQuizConfirmModal
        config={pendingStartConfig}
        n5Progress={n5Progress}
        hasExistingActiveSession={hasValidActiveSession}
        onCancel={() => setPendingStartConfig(null)}
        onConfirm={(confirmedConfig) => {
          setPendingStartConfig(null);
          startQuizWithConfig(confirmedConfig);
        }}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={authUser}
        sessionExpiresAt={sessionExpiresAt}
        onAuthRefreshed={async () => {
          if (auth.currentUser) {
            const sess = recordAuthSession(auth.currentUser.uid);
            setAuthUser(auth.currentUser);
            setSessionExpiresAt(sess.expiresAt);
            await syncWithCloudUser(auth.currentUser);
          }
        }}
        localStatsCount={history.length}
      />

      <LogoutConfirmModal
        isOpen={logoutModalOpen}
        user={authUser}
        busy={logoutBusy}
        errorMsg={logoutError}
        onCancel={() => {
          if (!logoutBusy) {
            setLogoutError(null);
            setLogoutModalOpen(false);
          }
        }}
        onConfirm={handleConfirmLogout}
      />

      <FeedbackDonateModal
        isOpen={supportModalOpen}
        onClose={() => setSupportModalOpen(false)}
      />

      <RaportShareModal
        isOpen={raportShareTimestamp > 0}
        onClose={() => setRaportShareTimestamp(0)}
        user={authUser}
        stats={stats}
        history={history}
        n5Progress={n5Progress}
        generatedAt={raportShareTimestamp}
      />

      <RaportVerificationModal
        token={sharedRaportToken}
        onClose={() => {
          setSharedRaportToken(null);
          if (typeof window !== 'undefined' && window.location.search.includes('raport=')) {
            const cleanUrl = `${window.location.pathname}${window.location.hash}`;
            window.history.replaceState({}, '', cleanUrl);
          }
        }}
      />
    </div>
  );
}

export default function KanaStudioApp() {
  return (
    <FirebaseErrorBoundary>
      <KanaStudioContent />
    </FirebaseErrorBoundary>
  );
}
