'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Clock, Flag, Loader2, Volume2, XCircle } from 'lucide-react';
import { ActiveQuizSession, QuizAnswerRecord } from '@/lib/cookie-session';
import { QuestionDeckGenerator, QuizQuestion } from '@/lib/quiz-engine';
import { useSpeechSupported, speakJapanese } from '@/lib/speech';

interface QuizActiveProps {
  session: ActiveQuizSession;
  onUpdateSession: (updated: ActiveQuizSession) => void;
  onCompleteSession: (finalSession: ActiveQuizSession) => void;
}

export default function QuizActive({
  session,
  onUpdateSession,
  onCompleteSession,
}: QuizActiveProps) {
  const speechSupported = useSpeechSupported();
  const [deck] = useState<QuestionDeckGenerator>(
    () => new QuestionDeckGenerator(session.config)
  );

  const [currentQuestion, setCurrentQuestion] = useState<QuizQuestion>(() =>
    deck.nextQuestion()
  );
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  // Smooth transition & skeleton state when timer expires or session finishes
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finishReason, setFinishReason] = useState<'timeout' | 'manual'>('timeout');

  const totalDurationMs = session.config.durationMinutes * 60 * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalDurationMs);

  // Keep latest session ref for timer completion callback
  const latestSessionRef = useRef(session);
  useEffect(() => {
    latestSessionRef.current = session;
  }, [session]);
  const completedRef = useRef(false);

  const beginFinalize = useCallback(
    (reason: 'timeout' | 'manual') => {
      if (completedRef.current) return;
      completedRef.current = true;
      setFinishReason(reason);
      setIsFinalizing(true);
    },
    []
  );

  // Complete after smooth skeleton transition delay
  useEffect(() => {
    if (!isFinalizing) return;
    const timer = window.setTimeout(() => {
      onCompleteSession(latestSessionRef.current);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [isFinalizing, onCompleteSession]);

  // Countdown timer synced to wall-clock endAt
  useEffect(() => {
    const tick = () => {
      if (completedRef.current) return;
      const left = Math.max(0, latestSessionRef.current.endAt - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        beginFinalize('timeout');
      }
    };

    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [beginFinalize]);

  const handleSelectOption = useCallback(
    (option: string) => {
      if (isLocked || completedRef.current) return;

      setSelectedOption(option);
      setIsLocked(true);

      const isCorrect = option === currentQuestion.correctAnswer;
      const answerRecord: QuizAnswerRecord = {
        id: currentQuestion.id,
        questionType: currentQuestion.questionType,
        script: currentQuestion.script,
        category: currentQuestion.category,
        prompt: currentQuestion.prompt,
        promptSub: currentQuestion.promptSub,
        questionLabel: currentQuestion.questionLabel,
        options: currentQuestion.options,
        selectedAnswer: option,
        correctAnswer: currentQuestion.correctAnswer,
        isCorrect,
        explanation: currentQuestion.explanation,
        answeredAt: Date.now(),
      };

      const nextSession: ActiveQuizSession = {
        ...latestSessionRef.current,
        answers: [...latestSessionRef.current.answers, answerRecord],
      };

      latestSessionRef.current = nextSession;
      onUpdateSession(nextSession);

      // Advance smoothly after brief visual feedback
      window.setTimeout(() => {
        if (completedRef.current) return;
        if (latestSessionRef.current.endAt - Date.now() <= 0) {
          beginFinalize('timeout');
          return;
        }
        setSelectedOption(null);
        setIsLocked(false);
        setCurrentQuestion(deck.nextQuestion());
      }, 480);
    },
    [beginFinalize, currentQuestion, deck, isLocked, onUpdateSession]
  );

  // Keyboard shortcuts (1-4) for fast desktop answering
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked || isFinalizing) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && currentQuestion.options[idx]) {
        e.preventDefault();
        handleSelectOption(currentQuestion.options[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion.options, handleSelectOption, isFinalizing, isLocked]);

  const remainingSecondsTotal = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(remainingSecondsTotal / 60);
  const secs = remainingSecondsTotal % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isUrgent = remainingSecondsTotal <= 15;
  const progressPercent = Math.max(
    0,
    Math.min(100, (remainingMs / totalDurationMs) * 100)
  );

  const { correctCount, wrongCount } = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    for (const a of session.answers) {
      if (a.isCorrect) correct++;
      else wrong++;
    }
    return { correctCount: correct, wrongCount: wrong };
  }, [session.answers]);

  const isLongPrompt =
    currentQuestion.questionType === 'sentence' || currentQuestion.prompt.length > 8;
  const isShortOptions = currentQuestion.options.every((opt) => opt.length <= 12);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-12 md:py-10">
      <AnimatePresence mode="wait">
        {isFinalizing ? (
          /* Smooth Transition Loading & Skeleton View before Results */
          <motion.div
            key="quiz-finalizing-skeleton"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
            aria-live="polite"
          >
            {/* Status Banner */}
            <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#D9381E]/10 text-[#D9381E] flex items-center justify-center shrink-0">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#18181B]">
                    {finishReason === 'timeout'
                      ? 'Waktu Habis! Menyiapkan Hasil Anda...'
                      : 'Menyelesaikan Sesi Latihan...'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#64748B] tabular-nums">
                    Menghitung skor dari {session.answers.length} soal dan menyusun kunci jawaban
                    pembahasan.
                  </p>
                </div>
              </div>

              {/* Animated progress sweep */}
              <div className="w-full h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-[#D9381E]"
                  initial={{ width: '12%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>

              {/* Skeleton Metrics mirroring QuizResults */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl p-4 space-y-2.5 animate-pulse"
                  >
                    <div className="h-3 w-20 bg-[#E7E5E0] rounded" />
                    <div className="h-7 w-14 bg-[#DFDCD4] rounded" />
                  </div>
                ))}
              </div>
            </div>

            {/* Skeleton Answer Review Cards */}
            <div className="space-y-3">
              {[0, 1].map((cardIdx) => (
                <div
                  key={cardIdx}
                  className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-6 space-y-4 animate-pulse"
                >
                  <div className="flex items-center justify-between border-b border-[#F0EEE9] pb-3">
                    <div className="h-3.5 w-40 bg-[#E7E5E0] rounded" />
                    <div className="h-3.5 w-16 bg-[#E7E5E0] rounded" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-4">
                      <div className="h-10 w-24 bg-[#E7E5E0] rounded-lg" />
                    </div>
                    <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="h-16 bg-[#F4F2ED] rounded-xl" />
                      <div className="h-16 bg-[#F4F2ED] rounded-xl" />
                    </div>
                  </div>
                  <div className="h-3.5 w-3/4 bg-[#ECE9E2] rounded" />
                </div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="quiz-active-stage"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-5 sm:space-y-6"
          >
            {/* Top Status Strip: Fully Responsive for Mobile & Desktop */}
            <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3.5">
              {/* Row 1: Timer + Desktop Tally + Finish Button */}
              <div className="flex items-center justify-between gap-2">
                {/* Timer */}
                <div className="flex items-center gap-2 shrink-0">
                  <Clock
                    className={`w-4 h-4 sm:w-5 sm:h-5 ${
                      isUrgent ? 'text-[#DC2626]' : 'text-[#D9381E]'
                    }`}
                  />
                  <span
                    className={`font-display text-xl sm:text-2xl font-bold tabular-nums tracking-tight ${
                      isUrgent ? 'text-[#DC2626]' : 'text-[#18181B]'
                    }`}
                  >
                    {formattedTime}
                  </span>
                </div>

                {/* Desktop Tally (inline on sm+) */}
                <div className="hidden sm:flex items-center gap-3 text-sm font-medium text-[#52525B] tabular-nums">
                  <span className="text-[#64748B]">{session.answers.length} Dijawab</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#059669]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{correctCount} Benar</span>
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="inline-flex items-center gap-1 text-[#DC2626]">
                    <XCircle className="w-4 h-4" />
                    <span>{wrongCount} Salah</span>
                  </span>
                </div>

                {/* Finish Early Button */}
                {!confirmEnd ? (
                  <button
                    type="button"
                    onClick={() => setConfirmEnd(true)}
                    className="inline-flex items-center gap-1.5 min-h-[38px] sm:min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Selesai</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmEnd(false)}
                      className="min-h-[36px] px-2.5 text-xs font-medium text-[#64748B] hover:text-[#18181B] cursor-pointer whitespace-nowrap"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => beginFinalize('manual')}
                      className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      Akhiri
                    </button>
                  </div>
                )}
              </div>

              {/* Time Progress Bar */}
              <div
                role="progressbar"
                aria-valuenow={Math.round(progressPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Sisa waktu latihan"
                className="w-full h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${
                    isUrgent ? 'bg-[#DC2626]' : 'bg-[#D9381E]'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {/* Mobile Tally Bar (dedicated clean 3-column grid so Benar/Salah never crowds on small phones) */}
              <div className="grid grid-cols-3 gap-2 pt-1 sm:hidden border-t border-[#F0EEE9] text-xs font-medium tabular-nums">
                <div className="flex items-center justify-center gap-1 py-1 text-[#52525B]">
                  <span>Dijawab:</span>
                  <span className="font-bold text-[#18181B]">{session.answers.length}</span>
                </div>
                <div className="flex items-center justify-center gap-1 py-1 text-[#059669]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-semibold">{correctCount} Benar</span>
                </div>
                <div className="flex items-center justify-center gap-1 py-1 text-[#DC2626]">
                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-semibold">{wrongCount} Salah</span>
                </div>
              </div>
            </div>

            {/* Main Question Card */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-8 space-y-6 sm:space-y-7"
              >
                {/* Question Header Metadata */}
                <div className="flex items-center justify-between gap-3 border-b border-[#F0EEE9] pb-3.5">
                  <p className="text-xs sm:text-sm font-medium text-[#64748B] tabular-nums min-w-0 leading-snug">
                    Soal #{session.answers.length + 1} · {currentQuestion.questionLabel}
                  </p>
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={() => speakJapanese(currentQuestion.speakText)}
                      aria-label="Dengarkan pelafalan soal"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#D9381E]" />
                      <span>Suara</span>
                    </button>
                  )}
                </div>

                {/* Prompt Area */}
                <div className="py-2 sm:py-5 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm text-[#64748B] px-1">
                    {currentQuestion.instruction}
                  </p>
                  <div
                    className={`font-jp font-bold text-[#18181B] select-none leading-tight break-words ${
                      currentQuestion.questionType === 'char'
                        ? 'text-6xl sm:text-8xl py-2'
                        : isLongPrompt
                          ? 'text-2xl sm:text-4xl py-2'
                          : 'text-4xl sm:text-6xl py-2'
                    }`}
                  >
                    {currentQuestion.prompt}
                  </div>
                  {currentQuestion.promptSub && (
                    <p className="text-xs sm:text-sm font-medium text-[#52525B]">
                      {currentQuestion.promptSub}
                    </p>
                  )}
                </div>

                {/* 4 Multiple Choice Options */}
                <div
                  className={`grid gap-2.5 sm:gap-3 ${
                    isShortOptions ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {currentQuestion.options.map((option, idx) => {
                    const isSelected = selectedOption === option;
                    const isCorrectOption = option === currentQuestion.correctAnswer;

                    let stateStyle =
                      'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#18181B] hover:bg-[#F4F2ED]';

                    if (isLocked) {
                      if (isCorrectOption) {
                        stateStyle = 'bg-[#ECFDF5] text-[#065F46] border-[#059669]';
                      } else if (isSelected && !isCorrectOption) {
                        stateStyle = 'bg-[#FEF2F2] text-[#991B1B] border-[#DC2626]';
                      } else {
                        stateStyle = 'bg-[#FAF9F6] text-[#94A3B8] border-[#E7E5E0] opacity-60';
                      }
                    }

                    return (
                      <button
                        key={`${currentQuestion.id}-opt-${idx}`}
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleSelectOption(option)}
                        className={`relative min-h-[56px] sm:min-h-[68px] p-3 sm:p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${stateStyle}`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-white border border-[#E7E5E0] text-xs font-semibold text-[#64748B] flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span
                            className={`font-semibold leading-snug break-words min-w-0 ${
                              currentQuestion.questionType === 'char' && option.length <= 3
                                ? 'font-jp text-lg sm:text-2xl'
                                : 'text-sm sm:text-base'
                            }`}
                          >
                            {option}
                          </span>
                        </div>

                        {isLocked && isCorrectOption && (
                          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                        )}
                        {isLocked && isSelected && !isCorrectOption && (
                          <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Responsive Explicit Feedback Bar (Benar / Salah) */}
                <div className="min-h-[36px] flex items-center justify-center">
                  {isLocked && selectedOption && (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-center gap-2 text-center ${
                        selectedOption === currentQuestion.correctAnswer
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      }`}
                    >
                      {selectedOption === currentQuestion.correctAnswer ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Jawaban Benar!</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>
                            Kurang tepat · Kunci jawaban:{' '}
                            <strong className="font-semibold">
                              {currentQuestion.correctAnswer}
                            </strong>
                          </span>
                        </>
                      )}
                    </motion.div>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
