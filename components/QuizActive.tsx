'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ActiveQuizSession,
  DEFAULT_N5_PROGRESS,
  N5ProgressState,
  QuizAnswerRecord,
} from '@/lib/cookie-session';
import { getMasteredIdsForModule, getN5BucketForModule } from '@/lib/n5-mastered';
import {
  BankToken,
  MatchPairItem,
  PriorAnswerSeedRecord,
  QuestionDeckGenerator,
  QuizQuestion,
  shuffleArray,
} from '@/lib/quiz-engine';
import { useSpeechSupported, speakJapanese } from '@/lib/speech';
import { QuizLoadingSkeleton } from './LoadingSkeleton';

interface DeckLike {
  nextQuestion(): QuizQuestion;
  recordOutcome?: (question: QuizQuestion, isCorrect: boolean) => void;
}

interface QuizActiveProps {
  session: ActiveQuizSession;
  n5Progress?: N5ProgressState;
  priorPrompts?: string[];
  priorRecords?: PriorAnswerSeedRecord[];
  onUpdateSession: (updated: ActiveQuizSession) => void;
  onCompleteSession: (finalSession: ActiveQuizSession) => void;
  onExitInvalidSession?: () => void;
  onGoToN5Hub?: (tab: 'vocab' | 'kanji' | 'bunpou') => void;
}

interface QuestionStageProps {
  question: QuizQuestion;
  questionNumber: number;
  speechSupported: boolean;
  onRecordAnswer: (record: QuizAnswerRecord) => void;
  onNextQuestion: () => void;
}

function QuestionStage({
  question,
  questionNumber,
  speechSupported,
  onRecordAnswer,
  onNextQuestion,
}: QuestionStageProps) {
  const fmt = question.format;

  // Shared check/feedback state for interactive formats
  const [checkedResult, setCheckedResult] = useState<{
    isCorrect: boolean;
    selectedDisplay: string;
  } | null>(null);

  // 1. Multiple Choice / Word Selection / Fill Blank / Complete Sentence choice
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);

  // 2. Match Pairs state (left & right columns independently shuffled once on mount)
  const [leftItems] = useState<MatchPairItem[]>(() =>
    question.matchPairs ? shuffleArray(question.matchPairs) : []
  );
  const [rightItems] = useState<MatchPairItem[]>(() =>
    question.matchPairs ? shuffleArray(question.matchPairs) : []
  );
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [activeRightId, setActiveRightId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [pairMistakes, setPairMistakes] = useState(0);
  const [wrongPairFlash, setWrongPairFlash] = useState<{
    leftId: string;
    rightId: string;
  } | null>(null);

  // 3. Word Bank / Sentence Translation state
  const [placedTokens, setPlacedTokens] = useState<BankToken[]>([]);

  const submitAnswer = useCallback(
    (selectedAnswer: string, isCorrect: boolean, autoAdvance: boolean) => {
      const safeSelected = (selectedAnswer || '-').trim().slice(0, 300) || '-';
      const safeCorrect = (question.correctAnswer || '-').trim().slice(0, 300) || '-';

      const record: QuizAnswerRecord = {
        id: question.id,
        exerciseFormat: question.format,
        questionType: question.questionType,
        script: question.script,
        category: question.category,
        prompt: question.prompt,
        promptSub: question.promptSub,
        questionLabel: question.questionLabel,
        options: question.options.slice(0, 4),
        selectedAnswer: safeSelected,
        correctAnswer: safeCorrect,
        isCorrect,
        explanation: question.explanation,
        answeredAt: Date.now(),
      };

      setCheckedResult({ isCorrect, selectedDisplay: safeSelected });
      onRecordAnswer(record);

      if (autoAdvance) {
        window.setTimeout(() => {
          onNextQuestion();
        }, 520);
      }
    },
    [onNextQuestion, onRecordAnswer, question]
  );

  // Handler: Multiple Choice (instant submit)
  const handleSelectMcq = useCallback(
    (option: string) => {
      if (checkedResult) return;
      setSelectedChoice(option);
      submitAnswer(option, option === question.correctAnswer, true);
    },
    [checkedResult, question.correctAnswer, submitAnswer]
  );

  // Handler: Check for selection / fill_blank / complete_sentence
  const handleCheckSelectedChoice = useCallback(() => {
    if (checkedResult || !selectedChoice) return;
    submitAnswer(selectedChoice, selectedChoice === question.correctAnswer, false);
  }, [checkedResult, question.correctAnswer, selectedChoice, submitAnswer]);

  // Handler: Match Pairs tapping
  const evaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      if (checkedResult || wrongPairFlash) return;
      if (leftId === rightId) {
        const nextMatched = [...matchedIds, leftId];
        setMatchedIds(nextMatched);
        setActiveLeftId(null);
        setActiveRightId(null);

        const matchedObj = leftItems.find((p) => p.id === leftId);
        if (speechSupported && matchedObj?.speak) {
          speakJapanese(matchedObj.speak);
        }

        if (nextMatched.length === leftItems.length) {
          const isPerfect = pairMistakes === 0;
          const summaryStr = isPerfect
            ? `${leftItems.length}/${leftItems.length} pasangan tepat`
            : `${leftItems.length}/${leftItems.length} cocok (${pairMistakes} kekeliruan)`;
          submitAnswer(summaryStr, isPerfect, false);
        }
      } else {
        setPairMistakes((m) => m + 1);
        setWrongPairFlash({ leftId, rightId });
        window.setTimeout(() => {
          setWrongPairFlash(null);
          setActiveLeftId(null);
          setActiveRightId(null);
        }, 420);
      }
    },
    [checkedResult, leftItems, matchedIds, pairMistakes, speechSupported, submitAnswer, wrongPairFlash]
  );

  const handleTapLeft = (id: string) => {
    if (checkedResult || matchedIds.includes(id) || wrongPairFlash) return;
    if (activeRightId) {
      evaluatePair(id, activeRightId);
    } else {
      setActiveLeftId((prev) => (prev === id ? null : id));
    }
  };

  const handleTapRight = (id: string) => {
    if (checkedResult || matchedIds.includes(id) || wrongPairFlash) return;
    if (activeLeftId) {
      evaluatePair(activeLeftId, id);
    } else {
      setActiveRightId((prev) => (prev === id ? null : id));
    }
  };

  // Handler: Word Bank / Sentence Translation token toggling
  const placedIdSet = useMemo(() => new Set(placedTokens.map((t) => t.id)), [placedTokens]);

  const handleAddToken = (tok: BankToken) => {
    if (checkedResult || placedIdSet.has(tok.id)) return;
    setPlacedTokens((prev) => [...prev, tok]);
  };

  const handleRemoveToken = (tokId: string) => {
    if (checkedResult) return;
    setPlacedTokens((prev) => prev.filter((t) => t.id !== tokId));
  };

  const handleCheckWordBank = useCallback(() => {
    if (checkedResult || placedTokens.length === 0) return;
    const expectedTokens = question.correctTokens ?? [];
    if (fmt === 'sentence_translation') {
      const userAnswer = placedTokens.map((t) => t.text).join(' ').trim();
      const targetAnswer = expectedTokens.join(' ').trim();
      const isCorrect = userAnswer.toLowerCase() === targetAnswer.toLowerCase();
      submitAnswer(userAnswer, isCorrect, false);
    } else {
      const userJoined = placedTokens.map((t) => t.text).join('').replace(/\s+/g, '');
      const targetJoined = expectedTokens.join('').replace(/\s+/g, '');
      const userDisplay = placedTokens.map((t) => t.text).join(' ');
      const isCorrect = userJoined === targetJoined;
      submitAnswer(userDisplay, isCorrect, false);
    }
  }, [checkedResult, fmt, placedTokens, question.correctTokens, submitAnswer]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (fmt === 'multiple_choice' && !checkedResult) {
        const idx = ['1', '2', '3', '4'].indexOf(e.key);
        if (idx !== -1 && question.options[idx]) {
          e.preventDefault();
          handleSelectMcq(question.options[idx]);
        }
        return;
      }

      if (e.key === 'Enter' && checkedResult && fmt !== 'multiple_choice') {
        e.preventDefault();
        onNextQuestion();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkedResult, fmt, handleSelectMcq, onNextQuestion, question.options]);

  const isLongPrompt =
    question.questionType === 'sentence' ||
    question.questionType === 'bunpou' ||
    question.prompt.length > 8;
  const isShortOptions = question.options.every((opt) => opt.length <= 12);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="bg-white border border-[#E7E5E0] rounded-2xl p-5 sm:p-8 space-y-6"
    >
      {/* Question Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#F0EEE9] pb-3.5">
        <p className="text-xs sm:text-sm font-medium text-[#64748B] tabular-nums min-w-0 leading-snug">
          Soal #{questionNumber} · {question.questionLabel}
        </p>
        {speechSupported && question.speakText && (
          <button
            type="button"
            onClick={() => speakJapanese(question.speakText)}
            aria-label="Dengarkan pelafalan soal"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#D9381E]" />
            <span>Suara</span>
          </button>
        )}
      </div>

      {/* Instruction */}
      <p className="text-xs sm:text-sm text-[#64748B] text-center px-1">{question.instruction}</p>

      {/* FORMAT 1: MULTIPLE CHOICE */}
      {fmt === 'multiple_choice' && (
        <>
          <div className="py-2 sm:py-4 text-center space-y-2.5">
            <div
              className={`font-jp font-bold text-[#18181B] select-none leading-tight break-words ${
                question.questionType === 'char' ||
                (question.questionType === 'kanji' && question.prompt.length <= 2)
                  ? 'text-6xl sm:text-8xl py-2'
                  : isLongPrompt
                    ? 'text-xl sm:text-3xl py-2'
                    : 'text-3xl sm:text-5xl py-2'
              }`}
            >
              {question.prompt}
            </div>
            {question.promptSub && (
              <p className="text-xs sm:text-sm font-medium text-[#52525B]">{question.promptSub}</p>
            )}
          </div>

          <div
            className={`grid gap-2.5 sm:gap-3 ${
              isShortOptions ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {question.options.map((option, idx) => {
              const isSelected = selectedChoice === option;
              const isCorrectOption = option === question.correctAnswer;

              let stateStyle =
                'bg-[#FAF9F6] text-[#18181B] border-[#E7E5E0] hover:border-[#18181B] hover:bg-[#F4F2ED]';

              if (checkedResult) {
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
                  key={`${question.id}-opt-${idx}`}
                  type="button"
                  disabled={Boolean(checkedResult)}
                  onClick={() => handleSelectMcq(option)}
                  className={`relative min-h-[56px] sm:min-h-[68px] p-3 sm:p-4 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9381E] ${stateStyle}`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-white border border-[#E7E5E0] text-xs font-semibold text-[#64748B] flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className={`font-semibold leading-snug break-words min-w-0 ${
                        question.questionType === 'char' && option.length <= 3
                          ? 'font-jp text-lg sm:text-2xl'
                          : 'text-sm sm:text-base'
                      }`}
                    >
                      {option}
                    </span>
                  </div>

                  {checkedResult && isCorrectOption && (
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  )}
                  {checkedResult && isSelected && !isCorrectOption && (
                    <XCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* FORMAT 2: MATCH THE PAIRS */}
      {fmt === 'match_pairs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums px-1">
            <span>
              Cocokkan: <strong className="text-[#18181B]">{matchedIds.length}</strong> /{' '}
              {leftItems.length} pasangan
            </span>
            <span>
              Kekeliruan:{' '}
              <strong className={pairMistakes > 0 ? 'text-[#DC2626]' : 'text-[#059669]'}>
                {pairMistakes}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {/* Left Column (Japanese) */}
            <div className="space-y-2.5">
              {leftItems.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isActive = activeLeftId === item.id;
                const isWrong = wrongPairFlash?.leftId === item.id;

                return (
                  <button
                    key={`left-${item.id}`}
                    type="button"
                    disabled={isMatched || Boolean(checkedResult)}
                    onClick={() => handleTapLeft(item.id)}
                    className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl border text-center font-jp font-semibold text-sm sm:text-base transition-all break-words cursor-pointer disabled:cursor-default ${
                      isMatched
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] opacity-75'
                        : isWrong
                          ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                          : isActive
                            ? 'bg-[#18181B] border-[#18181B] text-white'
                            : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:border-[#18181B]'
                    }`}
                  >
                    {item.left}
                  </button>
                );
              })}
            </div>

            {/* Right Column (Meaning / Romaji) */}
            <div className="space-y-2.5">
              {rightItems.map((item) => {
                const isMatched = matchedIds.includes(item.id);
                const isActive = activeRightId === item.id;
                const isWrong = wrongPairFlash?.rightId === item.id;

                return (
                  <button
                    key={`right-${item.id}`}
                    type="button"
                    disabled={isMatched || Boolean(checkedResult)}
                    onClick={() => handleTapRight(item.id)}
                    className={`w-full min-h-[54px] px-3 py-2.5 rounded-xl border text-center font-medium text-xs sm:text-sm transition-all break-words cursor-pointer disabled:cursor-default ${
                      isMatched
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] opacity-75'
                        : isWrong
                          ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                          : isActive
                            ? 'bg-[#D9381E] border-[#D9381E] text-white'
                            : 'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:border-[#D9381E]'
                    }`}
                  >
                    {item.right}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* FORMAT 3: WORD SELECTION */}
      {fmt === 'word_selection' && (
        <div className="space-y-5">
          <div className="py-2 sm:py-3 text-center space-y-1.5">
            <div className="font-display text-xl sm:text-3xl font-bold text-[#18181B] break-words">
              {question.prompt}
            </div>
            {question.promptSub && (
              <p className="text-xs sm:text-sm font-medium text-[#52525B]">{question.promptSub}</p>
            )}
          </div>

          <div
            className={`grid gap-2.5 sm:gap-3 ${
              (question.wordChoices?.length ?? 0) >= 6
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {(question.wordChoices ?? []).map((choice, idx) => {
              const isSelected = selectedChoice === choice.text;
              const isCorrectOption = choice.text === question.correctAnswer;

              let cardClass =
                'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:border-[#18181B]';
              if (checkedResult) {
                if (isCorrectOption) {
                  cardClass = 'bg-[#ECFDF5] border-[#059669] text-[#065F46]';
                } else if (isSelected && !isCorrectOption) {
                  cardClass = 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]';
                } else {
                  cardClass = 'bg-[#FAF9F6] border-[#E7E5E0] text-[#94A3B8] opacity-60';
                }
              } else if (isSelected) {
                cardClass = 'bg-[#18181B] border-[#18181B] text-white';
              }

              return (
                <button
                  key={`${question.id}-wc-${idx}`}
                  type="button"
                  disabled={Boolean(checkedResult)}
                  onClick={() => setSelectedChoice(choice.text)}
                  className={`min-h-[68px] p-3.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default ${cardClass}`}
                >
                  <span
                    className={`font-jp font-bold leading-snug break-words ${
                      choice.text.length <= 2 ? 'text-2xl sm:text-3xl' : 'text-base sm:text-lg'
                    }`}
                  >
                    {choice.text}
                  </span>
                  {choice.sub && (
                    <span
                      className={`font-jp text-xs ${
                        isSelected && !checkedResult ? 'text-[#D4D4D8]' : 'text-[#64748B]'
                      }`}
                    >
                      {choice.sub}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* FORMAT 4 & 5: FILL IN THE BLANKS / COMPLETE THE SENTENCE */}
      {(fmt === 'fill_blank' || fmt === 'complete_sentence') && (
        <div className="space-y-5">
          <div className="bg-[#FAF9F6] border border-[#E7E5E0] rounded-2xl p-4 sm:p-6 text-center space-y-2.5">
            <div className="font-jp text-lg sm:text-2xl font-bold text-[#18181B] leading-relaxed break-words">
              {question.sentenceParts ? (
                <>
                  <span>{question.sentenceParts[0]}</span>
                  <span
                    className={`inline-flex items-center justify-center min-w-[68px] px-3 py-1 mx-1 rounded-xl border-2 text-base sm:text-xl align-middle transition-colors ${
                      checkedResult
                        ? selectedChoice === question.correctAnswer
                          ? 'bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                          : 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                        : selectedChoice
                          ? 'bg-[#18181B] border-[#18181B] text-white'
                          : 'bg-white border-dashed border-[#D9381E]/60 text-[#D9381E]'
                    }`}
                  >
                    {selectedChoice || '・・・'}
                  </span>
                  <span>{question.sentenceParts[1]}</span>
                </>
              ) : (
                <span>{question.prompt}</span>
              )}
            </div>
            {question.promptSub && (
              <p className="text-xs sm:text-sm font-medium text-[#52525B]">{question.promptSub}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {question.options.map((opt, idx) => {
              const isSelected = selectedChoice === opt;
              const isCorrectOption = opt === question.correctAnswer;

              let chipClass =
                'bg-[#FAF9F6] border-[#E7E5E0] text-[#18181B] hover:border-[#18181B]';
              if (checkedResult) {
                if (isCorrectOption) {
                  chipClass = 'bg-[#ECFDF5] border-[#059669] text-[#065F46]';
                } else if (isSelected && !isCorrectOption) {
                  chipClass = 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]';
                } else {
                  chipClass = 'bg-[#FAF9F6] border-[#E7E5E0] text-[#94A3B8] opacity-60';
                }
              } else if (isSelected) {
                chipClass = 'bg-[#18181B] border-[#18181B] text-white';
              }

              return (
                <button
                  key={`${question.id}-slot-${idx}`}
                  type="button"
                  disabled={Boolean(checkedResult)}
                  onClick={() => setSelectedChoice(opt)}
                  className={`min-h-[46px] px-4 py-2.5 rounded-xl border font-jp text-sm sm:text-base font-semibold transition-all cursor-pointer disabled:cursor-default ${chipClass}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* FORMAT 6 & 7: WORD BANK & SENTENCE TRANSLATION */}
      {(fmt === 'word_bank' || fmt === 'sentence_translation') && (
        <div className="space-y-5">
          <div className="text-center space-y-1.5">
            <div
              className={`font-bold text-[#18181B] leading-snug break-words ${
                fmt === 'sentence_translation'
                  ? 'font-jp text-xl sm:text-3xl'
                  : 'font-display text-lg sm:text-2xl'
              }`}
            >
              {question.prompt}
            </div>
            {question.promptSub && (
              <p className="text-xs sm:text-sm font-medium text-[#52525B]">{question.promptSub}</p>
            )}
          </div>

          {/* Assembly Answer Tray */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span>Susunan Jawaban Anda:</span>
              {placedTokens.length > 0 && !checkedResult && (
                <button
                  type="button"
                  onClick={() => setPlacedTokens([])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div
              className={`min-h-[76px] p-3.5 rounded-2xl border-2 flex flex-wrap items-center gap-2 transition-colors ${
                checkedResult
                  ? checkedResult.isCorrect
                    ? 'bg-[#ECFDF5]/60 border-[#059669]'
                    : 'bg-[#FEF2F2]/60 border-[#DC2626]'
                  : 'bg-[#FAF9F6] border-dashed border-[#D6D3CB]'
              }`}
            >
              {placedTokens.length === 0 ? (
                <span className="text-xs sm:text-sm text-[#94A3B8] mx-auto">
                  Ketuk blok kata di bawah untuk menyusun jawaban
                </span>
              ) : (
                placedTokens.map((tok) => (
                  <button
                    key={`placed-${tok.id}`}
                    type="button"
                    disabled={Boolean(checkedResult)}
                    onClick={() => handleRemoveToken(tok.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border bg-white border-[#18181B]/25 text-sm sm:text-base font-semibold text-[#18181B] shadow-2xs transition-all cursor-pointer disabled:cursor-default ${
                      fmt === 'word_bank' ? 'font-jp' : ''
                    }`}
                  >
                    {tok.text}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Shuffled Word Bank Pool */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 pt-1">
            {(question.bankTokens ?? []).map((tok) => {
              const used = placedIdSet.has(tok.id);
              return (
                <button
                  key={tok.id}
                  type="button"
                  disabled={used || Boolean(checkedResult)}
                  onClick={() => handleAddToken(tok)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-sm sm:text-base font-semibold transition-all ${
                    fmt === 'word_bank' ? 'font-jp' : ''
                  } ${
                    used
                      ? 'bg-[#F0EEE9] border-[#E7E5E0] text-transparent select-none cursor-default'
                      : 'bg-white border-[#E7E5E0] text-[#18181B] hover:border-[#18181B] hover:bg-[#FAF9F6] shadow-2xs cursor-pointer active:scale-[0.97]'
                  }`}
                >
                  {tok.text}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Action / Check / Feedback Footer */}
      <div className="pt-2 space-y-3">
        {/* Check Button for non-instant formats before checking */}
        {!checkedResult && fmt !== 'multiple_choice' && fmt !== 'match_pairs' && (
          <button
            type="button"
            disabled={
              fmt === 'word_bank' || fmt === 'sentence_translation'
                ? placedTokens.length === 0
                : !selectedChoice
            }
            onClick={
              fmt === 'word_bank' || fmt === 'sentence_translation'
                ? handleCheckWordBank
                : handleCheckSelectedChoice
            }
            className="w-full min-h-[48px] px-6 py-3 bg-[#18181B] hover:bg-[#27272A] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm sm:text-base font-semibold rounded-xl transition-all cursor-pointer"
          >
            Periksa Jawaban
          </button>
        )}

        {/* Feedback Banner */}
        {checkedResult && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className={`w-full p-4 rounded-xl border space-y-3 ${
              checkedResult.isCorrect
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            <div className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold">
              {checkedResult.isCorrect ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 min-w-0">
                <p>
                  {checkedResult.isCorrect
                    ? 'Jawaban Benar!'
                    : `Kurang tepat · Kunci jawaban: ${question.correctAnswer}`}
                </p>
                {fmt !== 'multiple_choice' && (
                  <p className="font-normal text-xs opacity-90 leading-relaxed">
                    {question.explanation}
                  </p>
                )}
              </div>
            </div>

            {fmt !== 'multiple_choice' && (
              <button
                type="button"
                onClick={onNextQuestion}
                className={`w-full min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  checkedResult.isCorrect
                    ? 'bg-[#059669] hover:bg-[#047857]'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                }`}
              >
                <span>Soal Berikutnya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}

export default function QuizActive({
  session,
  n5Progress = DEFAULT_N5_PROGRESS,
  priorPrompts,
  priorRecords,
  onUpdateSession,
  onCompleteSession,
  onExitInvalidSession,
  onGoToN5Hub,
}: QuizActiveProps) {
  const speechSupported = useSpeechSupported();
  const isN5Module = Boolean(session.config.module && session.config.module.startsWith('n5_'));

  const latestSessionRef = useRef(session);
  const priorPromptsRef = useRef(priorPrompts ?? []);
  const priorRecordsRef = useRef(priorRecords ?? []);
  const n5ProgressRef = useRef(n5Progress);

  useEffect(() => {
    latestSessionRef.current = session;
  }, [session]);

  useEffect(() => {
    priorPromptsRef.current = priorPrompts ?? [];
  }, [priorPrompts]);

  useEffect(() => {
    priorRecordsRef.current = priorRecords ?? [];
  }, [priorRecords]);

  useEffect(() => {
    n5ProgressRef.current = n5Progress;
  }, [n5Progress]);

  const [emptyMasteredPoolError, setEmptyMasteredPoolError] = useState(false);

  const [deckState, setDeckState] = useState<{
    deck: DeckLike;
    question: QuizQuestion;
  } | null>(() => {
    if (isN5Module) return null;
    const kanaDeck = new QuestionDeckGenerator(session.config, {
      answeredRecords: session.answers,
      priorPrompts,
      priorRecords,
    });
    return {
      deck: kanaDeck,
      question: kanaDeck.nextQuestion(),
    };
  });

  useEffect(() => {
    if (!isN5Module) return;
    let active = true;
    import('@/lib/n5-quiz-engine')
      .then(({ N5DeckGenerator }) => {
        if (!active) return;
        const currentSession = latestSessionRef.current;
        const masteredIds = getMasteredIdsForModule(
          currentSession.config.module,
          n5ProgressRef.current
        );
        const n5Deck = new N5DeckGenerator(currentSession.config, {
          answeredRecords: currentSession.answers,
          priorPrompts: priorPromptsRef.current,
          priorRecords: priorRecordsRef.current,
          masteredIds,
        });
        if (!n5Deck.hasQuestions) {
          setEmptyMasteredPoolError(true);
          return;
        }
        setDeckState({
          deck: n5Deck,
          question: n5Deck.nextQuestion(),
        });
      })
      .catch(() => {
        if (active) setEmptyMasteredPoolError(true);
      });
    return () => {
      active = false;
    };
  }, [isN5Module, session.id]);

  const [confirmEnd, setConfirmEnd] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [finishReason, setFinishReason] = useState<'timeout' | 'manual'>('timeout');

  const totalDurationMs = session.config.durationMinutes * 60 * 1000;
  const [remainingMs, setRemainingMs] = useState<number>(totalDurationMs);
  const completedRef = useRef(false);

  const beginFinalize = useCallback((reason: 'timeout' | 'manual') => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFinishReason(reason);
    setIsFinalizing(true);
  }, []);

  useEffect(() => {
    if (!isFinalizing) return;
    const timer = window.setTimeout(() => {
      onCompleteSession(latestSessionRef.current);
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [isFinalizing, onCompleteSession]);

  useEffect(() => {
    if (emptyMasteredPoolError) return;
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
  }, [beginFinalize, emptyMasteredPoolError]);

  const handleRecordAnswer = useCallback(
    (answerRecord: QuizAnswerRecord) => {
      if (completedRef.current) return;
      if (deckState && deckState.question.id === answerRecord.id) {
        deckState.deck.recordOutcome?.(deckState.question, answerRecord.isCorrect);
      }
      const nextSession: ActiveQuizSession = {
        ...latestSessionRef.current,
        answers: [...latestSessionRef.current.answers, answerRecord],
      };
      latestSessionRef.current = nextSession;
      onUpdateSession(nextSession);
    },
    [deckState, onUpdateSession]
  );

  const handleNextQuestion = useCallback(() => {
    if (completedRef.current) return;
    if (latestSessionRef.current.endAt - Date.now() <= 0) {
      beginFinalize('timeout');
      return;
    }
    setDeckState((prev) =>
      prev
        ? {
            deck: prev.deck,
            question: prev.deck.nextQuestion(),
          }
        : null
    );
  }, [beginFinalize]);

  const { correctCount, wrongCount } = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    for (const a of session.answers) {
      if (a.isCorrect) correct++;
      else wrong++;
    }
    return { correctCount: correct, wrongCount: wrong };
  }, [session.answers]);

  if (emptyMasteredPoolError) {
    const bucket = getN5BucketForModule(session.config.module) ?? 'vocab';
    const isBunpou = session.config.module === 'n5_bunpou';
    const statusLabel = isBunpou ? 'Sudah Paham' : 'Sudah Hafal';
    const moduleLabel =
      session.config.module === 'n5_vocab'
        ? 'Kosakata JLPT N5'
        : session.config.module === 'n5_kanji'
          ? 'Kanji JLPT N5'
          : 'Bunpou JLPT N5';

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8 pb-20 md:py-14">
        <div className="bg-white border border-[#E7E5E0] rounded-2xl p-6 sm:p-8 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#18181B]">
              Belum Ada Materi {statusLabel} di Filter Ini
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed max-w-md mx-auto">
              Mode latihan ini hanya mengambil soal dari materi <strong>{moduleLabel}</strong> yang
              sudah Anda tandai <strong>{statusLabel}</strong>. Silakan tandai minimal 1 materi atau
              ubah pengaturan latihan Anda.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            {onGoToN5Hub && (
              <button
                type="button"
                onClick={() => onGoToN5Hub(bucket)}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B92B14] rounded-xl transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>Buka Materi {moduleLabel}</span>
              </button>
            )}
            {onExitInvalidSession && (
              <button
                type="button"
                onClick={onExitInvalidSession}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 text-sm font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors cursor-pointer"
              >
                <span>Kembali ke Pengaturan</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = deckState?.question ?? null;
  if (!deckState || !currentQuestion) {
    return <QuizLoadingSkeleton />;
  }

  const remainingSecondsTotal = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(remainingSecondsTotal / 60);
  const secs = remainingSecondsTotal % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isUrgent = remainingSecondsTotal <= 15;
  const progressPercent = Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-4 pb-12 md:py-10">
      <AnimatePresence mode="wait">
        {isFinalizing ? (
          <motion.div
            key="quiz-finalizing-skeleton"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
            aria-live="polite"
          >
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

              <div className="w-full h-1.5 bg-[#F0EEE9] rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-[#D9381E]"
                  initial={{ width: '12%' }}
                  animate={{ width: '100%' }}
                  transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>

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
            {/* Top Status Strip */}
            <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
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

                <div className="hidden sm:flex items-center gap-3 text-sm font-medium text-[#52525B] tabular-nums">
                  <span className="text-[#64748B]">{session.answers.length} Dijawab</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#059669]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{correctCount} Benar</span>
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#DC2626]">
                    <XCircle className="w-4 h-4" />
                    <span>{wrongCount} Salah</span>
                  </span>
                </div>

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

            {/* Interactive Question Card */}
            <AnimatePresence mode="wait">
              <QuestionStage
                key={currentQuestion.id}
                question={currentQuestion}
                questionNumber={session.answers.length + 1}
                speechSupported={speechSupported}
                onRecordAnswer={handleRecordAnswer}
                onNextQuestion={handleNextQuestion}
              />
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
