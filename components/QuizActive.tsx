'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Clock, Flag, Volume2, XCircle } from 'lucide-react';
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

  const totalDurationMs = session.config.durationMinutes * 60 * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalDurationMs);

  // Keep latest session ref for timer completion callback
  const latestSessionRef = useRef(session);
  useEffect(() => {
    latestSessionRef.current = session;
  }, [session]);
  const completedRef = useRef(false);

  const finishNow = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteSession(latestSessionRef.current);
  }, [onCompleteSession]);

  // Countdown timer synced to wall-clock endAt
  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, latestSessionRef.current.endAt - Date.now());
      setRemainingMs(left);
      if (left <= 0) {
        finishNow();
      }
    };

    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 250);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [finishNow]);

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
          finishNow();
          return;
        }
        setSelectedOption(null);
        setIsLocked(false);
        setCurrentQuestion(deck.nextQuestion());
      }, 420);
    },
    [currentQuestion, deck, finishNow, isLocked, onUpdateSession]
  );

  // Keyboard shortcuts (1-4) for fast desktop answering
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLocked) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && currentQuestion.options[idx]) {
        e.preventDefault();
        handleSelectOption(currentQuestion.options[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion.options, handleSelectOption, isLocked]);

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
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-12 md:py-10 space-y-6">
      {/* Top Status Strip: Timer, Score Tally, Finish Button */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          {/* Timer */}
          <div className="flex items-center gap-2.5">
            <Clock
              className={`w-5 h-5 ${isUrgent ? 'text-[#DC2626]' : 'text-[#D9381E]'}`}
            />
            <span
              className={`font-display text-xl sm:text-2xl font-bold tabular-nums tracking-tight ${
                isUrgent ? 'text-[#DC2626]' : 'text-[#18181B]'
              }`}
            >
              {formattedTime}
            </span>
          </div>

          {/* Unboxed Tally Metadata */}
          <div className="flex items-center gap-3 text-xs sm:text-sm font-medium text-[#52525B] tabular-nums">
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
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs sm:text-sm font-medium text-[#64748B] hover:text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Selesai</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="min-h-[36px] px-2.5 text-xs font-medium text-[#64748B] hover:text-[#18181B] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={finishNow}
                className="min-h-[36px] px-3 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-lg cursor-pointer"
              >
                Akhiri Sesi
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
      </div>

      {/* Main Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-7"
        >
          {/* Question Header Metadata */}
          <div className="flex items-center justify-between gap-4 border-b border-[#F0EEE9] pb-4">
            <p className="text-xs sm:text-sm font-medium text-[#64748B] tabular-nums">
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
          <div className="py-4 sm:py-6 text-center space-y-3">
            <p className="text-sm text-[#64748B]">{currentQuestion.instruction}</p>
            <div
              className={`font-jp font-bold text-[#18181B] select-none leading-tight break-words ${
                currentQuestion.questionType === 'char'
                  ? 'text-7xl sm:text-8xl py-2'
                  : isLongPrompt
                    ? 'text-2xl sm:text-4xl py-2'
                    : 'text-4xl sm:text-6xl py-2'
              }`}
            >
              {currentQuestion.prompt}
            </div>
            {currentQuestion.promptSub && (
              <p className="text-sm font-medium text-[#52525B]">
                {currentQuestion.promptSub}
              </p>
            )}
          </div>

          {/* 4 Multiple Choice Options */}
          <div
            className={`grid gap-3 ${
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
                  className={`relative min-h-[60px] sm:min-h-[68px] p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${stateStyle}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-white border border-[#E7E5E0] text-xs font-semibold text-[#64748B] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className={`font-semibold leading-snug break-words ${
                        currentQuestion.questionType === 'char' && option.length <= 3
                          ? 'font-jp text-xl sm:text-2xl'
                          : 'text-sm sm:text-base'
                      }`}
                    >
                      {option}
                    </span>
                  </div>

                  {isLocked && isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Benar</span>
                    </span>
                  )}
                  {isLocked && isSelected && !isCorrectOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] shrink-0">
                      <XCircle className="w-4 h-4" />
                      <span className="hidden sm:inline">Salah</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
