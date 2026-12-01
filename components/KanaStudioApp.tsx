'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ActiveQuizSession,
  DEFAULT_QUIZ_CONFIG,
  DEFAULT_STATS,
  LifetimeStats,
  QuizConfig,
  QuizSessionSummary,
  appendSessionToHistory,
  clearActiveSession,
  clearAllCookieSessionData,
  loadActiveSession,
  loadLifetimeStats,
  loadQuizConfig,
  loadSessionHistory,
  saveActiveSession,
  saveQuizConfig,
} from '@/lib/cookie-session';
import Navbar, { AppView } from './Navbar';
import HeroSection from './HeroSection';
import QuizSetup from './QuizSetup';
import QuizActive from './QuizActive';
import QuizResults from './QuizResults';
import KanaChart from './KanaChart';
import HistoryView from './HistoryView';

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

export default function KanaStudioApp() {
  const [view, setView] = useState<AppView>('home');
  const [config, setConfig] = useState<QuizConfig>(DEFAULT_QUIZ_CONFIG);
  const [stats, setStats] = useState<LifetimeStats>(DEFAULT_STATS);
  const [history, setHistory] = useState<QuizSessionSummary[]>([]);
  const [activeSession, setActiveSession] = useState<ActiveQuizSession | null>(null);
  const [latestResult, setLatestResult] = useState<QuizSessionSummary | null>(null);
  const [viewingFromHistory, setViewingFromHistory] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);

  // Hydrate all state asynchronously from browser cookies on mount and keep clock updated
  useEffect(() => {
    const hydrateTimer = window.setTimeout(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      setConfig(loadQuizConfig());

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
    }, 0);

    const clockInterval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearTimeout(hydrateTimer);
      window.clearInterval(clockInterval);
    };
  }, []);

  const navigateTo = useCallback((nextView: AppView) => {
    setView(nextView);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleChangeConfig = useCallback((next: QuizConfig) => {
    setConfig(next);
    saveQuizConfig(next);
  }, []);

  const startQuizWithConfig = useCallback(
    (targetConfig: QuizConfig) => {
      const now = Date.now();
      const durationMs = targetConfig.durationMinutes * 60 * 1000;
      const newSession: ActiveQuizSession = {
        id: `sess-${now}-${Math.random().toString(36).slice(2, 6)}`,
        config: targetConfig,
        startedAt: now,
        endAt: now + durationMs,
        answers: [],
      };
      saveQuizConfig(targetConfig);
      saveActiveSession(newSession);
      setNowMs(now);
      setActiveSession(newSession);
      setViewingFromHistory(false);
      navigateTo('quiz');
    },
    [navigateTo]
  );

  const handleUpdateActiveSession = useCallback((updated: ActiveQuizSession) => {
    setActiveSession(updated);
    saveActiveSession(updated);
  }, []);

  const handleCompleteSession = useCallback(
    (finalActive: ActiveQuizSession) => {
      clearActiveSession();
      setActiveSession(null);

      const summary = finalizeSession(finalActive);
      const updatedHistory = appendSessionToHistory(summary);
      setHistory(updatedHistory);
      setStats(loadLifetimeStats());
      setLatestResult(summary);
      setViewingFromHistory(false);
      navigateTo('results');
    },
    [navigateTo]
  );

  const handleDiscardActiveSession = useCallback(() => {
    clearActiveSession();
    setActiveSession(null);
  }, []);

  const handleHeroQuickStart = useCallback(
    (preset?: { questionType?: 'all' | 'char' | 'word' | 'sentence' }) => {
      if (preset?.questionType) {
        const nextConfig: QuizConfig = {
          ...config,
          questionType: preset.questionType,
        };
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

  const handleClearAllCookieData = useCallback(() => {
    clearAllCookieSessionData();
    setConfig(DEFAULT_QUIZ_CONFIG);
    setStats(DEFAULT_STATS);
    setHistory([]);
    setActiveSession(null);
    setLatestResult(null);
  }, []);

  const hasValidActiveSession = Boolean(
    activeSession && nowMs > 0 && activeSession.endAt > nowMs
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6]">
      <Navbar
        currentView={view}
        onNavigate={navigateTo}
        hasActiveSession={hasValidActiveSession}
      />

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
                stats={stats}
                hasActiveSession={hasValidActiveSession}
                onStartQuiz={handleHeroQuickStart}
                onNavigate={navigateTo}
              />
            )}

            {view === 'setup' && (
              <QuizSetup
                config={config}
                activeSession={activeSession}
                nowMs={nowMs}
                onChangeConfig={handleChangeConfig}
                onStartNewSession={() => startQuizWithConfig(config)}
                onResumeSession={() => navigateTo('quiz')}
                onDiscardActiveSession={handleDiscardActiveSession}
              />
            )}

            {view === 'quiz' && activeSession && (
              <QuizActive
                key={activeSession.id}
                session={activeSession}
                onUpdateSession={handleUpdateActiveSession}
                onCompleteSession={handleCompleteSession}
              />
            )}

            {view === 'quiz' && !activeSession && (
              <QuizSetup
                config={config}
                activeSession={null}
                nowMs={nowMs}
                onChangeConfig={handleChangeConfig}
                onStartNewSession={() => startQuizWithConfig(config)}
                onResumeSession={() => navigateTo('quiz')}
                onDiscardActiveSession={handleDiscardActiveSession}
              />
            )}

            {view === 'results' && latestResult && (
              <QuizResults
                summary={latestResult}
                onRetrySameConfig={() => startQuizWithConfig(latestResult.config)}
                onChangeConfig={() => navigateTo('setup')}
                isFromHistory={viewingFromHistory}
                onBackToHistory={() => navigateTo('history')}
              />
            )}

            {view === 'chart' && <KanaChart />}

            {view === 'history' && (
              <HistoryView
                history={history}
                onInspectSession={handleInspectHistorySession}
                onStartQuiz={() => navigateTo('setup')}
                onClearAllData={handleClearAllCookieData}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Footer on Desktop */}
      {view !== 'quiz' && (
        <footer className="hidden md:block border-t border-[#E7E5E0] bg-[#FAF9F6]">
          <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-[#71717A]">
            <span>Kana Studio · Latihan Hiragana & Katakana Bahasa Jepang</span>
            <span>Progres latihan tersimpan lokal di cookie sesi browser</span>
          </div>
        </footer>
      )}
    </div>
  );
}
