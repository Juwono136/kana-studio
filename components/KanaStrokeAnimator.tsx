'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Gauge,
  Pause,
  Pencil,
  Play,
  RotateCcw,
} from 'lucide-react';
import { KanaScript } from '@/lib/kana-data';
import { getKanaStrokes, getStrokeStartPoint } from '@/lib/kana-strokes';

interface KanaStrokeAnimatorProps {
  char: string;
  script?: KanaScript;
  strokes?: string[];
  viewBox?: string;
}

type AnimatorMode = 'animate' | 'trace';

export default function KanaStrokeAnimator({
  char,
  script = 'hiragana',
  strokes: customStrokes,
  viewBox = '0 0 100 100',
}: KanaStrokeAnimatorProps) {
  const strokes = useMemo(
    () => (customStrokes && customStrokes.length > 0 ? customStrokes : getKanaStrokes(char, script)),
    [char, customStrokes, script]
  );
  const totalStrokes = strokes.length;
  const isKanjiBox = viewBox === '0 0 109 109';
  const boxSize = isKanjiBox ? 109 : 100;
  const center = boxSize / 2;
  const guideStrokeWidth = isKanjiBox ? 4.2 : 6.5;
  const dotRadius = isKanjiBox ? 3.8 : 4.5;
  const traceDotRadius = isKanjiBox ? 3.5 : 4.2;
  const dotFontSize = isKanjiBox ? 4.4 : 5.2;
  const traceFontSize = isKanjiBox ? 4.2 : 5;

  const [mode, setMode] = useState<AnimatorMode>('animate');
  const [isPlaying, setIsPlaying] = useState(true);
  const [slowMode, setSlowMode] = useState(false);
  const [activeStrokeIdx, setActiveStrokeIdx] = useState(0);
  const [playNonce, setPlayNonce] = useState(0);
  const [hasDrawn, setHasDrawn] = useState(false);

  const strokeDurationMs = slowMode ? 1200 : 700;
  const strokeGapMs = slowMode ? 280 : 160;

  // Advance sequential stroke animation automatically when playing
  useEffect(() => {
    if (mode !== 'animate' || !isPlaying || totalStrokes === 0) return;
    if (activeStrokeIdx >= totalStrokes - 1) {
      const doneTimer = window.setTimeout(() => {
        setIsPlaying(false);
      }, strokeDurationMs + 150);
      return () => window.clearTimeout(doneTimer);
    }

    const nextTimer = window.setTimeout(() => {
      setActiveStrokeIdx((prev) => Math.min(totalStrokes - 1, prev + 1));
    }, strokeDurationMs + strokeGapMs);

    return () => window.clearTimeout(nextTimer);
  }, [activeStrokeIdx, isPlaying, mode, strokeDurationMs, strokeGapMs, totalStrokes]);

  const handleReplay = () => {
    setMode('animate');
    setActiveStrokeIdx(0);
    setPlayNonce((n) => n + 1);
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    if (activeStrokeIdx >= totalStrokes - 1 && !isPlaying) {
      handleReplay();
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleStep = (delta: number) => {
    setIsPlaying(false);
    setActiveStrokeIdx((prev) => Math.max(0, Math.min(totalStrokes - 1, prev + delta)));
    setPlayNonce((n) => n + 1);
  };

  // Tracing Canvas refs & handlers (480x480 internal resolution for Retina sharpness)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setHasDrawn(true);
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = isKanjiBox ? 16 : 20;
    ctx.strokeStyle = '#18181B';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearTraceCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  if (totalStrokes === 0) {
    return null;
  }

  return (
    <div className="space-y-3.5 w-full min-w-0">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-[#18181B]">
          Panduan Cara Menulis
        </h3>
        <span className="text-xs font-medium text-[#64748B] tabular-nums whitespace-nowrap">
          Total {totalStrokes} goresan
        </span>
      </div>

      {/* Equal-Width 2-Tab Segmented Switcher */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0EEE9] rounded-xl w-full">
        <button
          type="button"
          onClick={() => {
            setMode('animate');
            handleReplay();
          }}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'animate'
              ? 'bg-white text-[#18181B] shadow-xs'
              : 'text-[#64748B] hover:text-[#18181B]'
          }`}
        >
          <Play className="w-3.5 h-3.5 shrink-0" />
          <span>Animasi Tulis</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setIsPlaying(false);
            setMode('trace');
          }}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'trace'
              ? 'bg-white text-[#18181B] shadow-xs'
              : 'text-[#64748B] hover:text-[#18181B]'
          }`}
        >
          <Pencil className="w-3.5 h-3.5 shrink-0" />
          <span>Coba Tulis</span>
        </button>
      </div>

      {/* Genkouyoushi Practice Square */}
      <div className="relative w-full max-w-[230px] sm:max-w-[250px] mx-auto aspect-square rounded-2xl bg-[#FAF9F6] border border-[#E7E5E0] overflow-hidden select-none">
        <svg
          viewBox={viewBox}
          className="w-full h-full block"
          aria-label={`Panduan urutan menulis ${char}`}
        >
          {/* 4-quadrant calligraphy guide lines */}
          <line
            x1={center}
            y1="4"
            x2={center}
            y2={boxSize - 4}
            stroke="#E2DFD7"
            strokeWidth="0.7"
            strokeDasharray="2.5 2.5"
          />
          <line
            x1="4"
            y1={center}
            x2={boxSize - 4}
            y2={center}
            stroke="#E2DFD7"
            strokeWidth="0.7"
            strokeDasharray="2.5 2.5"
          />

          {/* Faint full character guide */}
          {strokes.map((d, i) => (
            <path
              key={`guide-${i}`}
              d={d}
              fill="none"
              stroke={mode === 'trace' ? '#D6D3CB' : '#E5E2DA'}
              strokeWidth={guideStrokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Numbered start dots in Trace mode as subtle hints */}
          {mode === 'trace' &&
            strokes.map((d, idx) => {
              const startPt = getStrokeStartPoint(d);
              if (!startPt) return null;
              return (
                <g key={`trace-hint-${idx}`} opacity={0.75}>
                  <circle cx={startPt.x} cy={startPt.y} r={traceDotRadius} fill="#94A3B8" />
                  <text
                    x={startPt.x}
                    y={startPt.y + 1.5}
                    textAnchor="middle"
                    fontSize={traceFontSize}
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}

          {/* Animated strokes in Animate mode */}
          {mode === 'animate' &&
            strokes.map((d, idx) => {
              if (idx > activeStrokeIdx) return null;
              const isCurrent = idx === activeStrokeIdx;
              const startPt = getStrokeStartPoint(d);

              return (
                <g key={`stroke-${playNonce}-${idx}`}>
                  <motion.path
                    d={d}
                    fill="none"
                    stroke={isCurrent ? '#D9381E' : '#18181B'}
                    strokeWidth={guideStrokeWidth}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={isCurrent ? { pathLength: 0 } : { pathLength: 1 }}
                    animate={{ pathLength: 1 }}
                    transition={{
                      duration: isCurrent ? strokeDurationMs / 1000 : 0,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  />
                  {startPt && (
                    <g>
                      <circle
                        cx={startPt.x}
                        cy={startPt.y}
                        r={dotRadius}
                        fill={isCurrent ? '#D9381E' : '#52525B'}
                      />
                      <text
                        x={startPt.x}
                        y={startPt.y + 1.6}
                        textAnchor="middle"
                        fontSize={dotFontSize}
                        fontWeight="700"
                        fill="#FFFFFF"
                      >
                        {idx + 1}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
        </svg>

        {/* Freehand Pointer/Touch Tracing Canvas */}
        {mode === 'trace' && (
          <canvas
            ref={canvasRef}
            width={480}
            height={480}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ touchAction: 'none' }}
            className="absolute inset-0 w-full h-full cursor-crosshair"
          />
        )}
      </div>

      {/* Symmetrical, Responsive Control Deck */}
      {mode === 'animate' ? (
        <div className="space-y-2 max-w-[280px] sm:max-w-none mx-auto w-full">
          {/* Row 1: 3 Equal Action Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              )}
              <span>
                {isPlaying ? 'Jeda' : activeStrokeIdx >= totalStrokes - 1 ? 'Putar' : 'Lanjut'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FAF9F6] hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0 text-[#52525B]" />
              <span>Ulang</span>
            </button>

            <button
              type="button"
              onClick={() => setSlowMode((s) => !s)}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                slowMode
                  ? 'bg-[#D9381E]/10 text-[#D9381E] border-[#D9381E]/40'
                  : 'bg-[#FAF9F6] text-[#52525B] border-[#E7E5E0] hover:text-[#18181B]'
              }`}
            >
              <Gauge className="w-3.5 h-3.5 shrink-0" />
              <span>{slowMode ? 'Lambat' : 'Normal'}</span>
            </button>
          </div>

          {/* Row 2: Clean Step-by-Step Bar */}
          <div className="flex items-center justify-between gap-2 p-1 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              disabled={activeStrokeIdx <= 0}
              aria-label="Goresan sebelumnya"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[40px] rounded-lg bg-white border border-[#E7E5E0] text-[#18181B] hover:bg-[#F4F2ED] disabled:opacity-40 cursor-pointer disabled:cursor-default transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-xs font-medium text-[#52525B] tabular-nums whitespace-nowrap">
              Goresan <strong className="font-semibold text-[#18181B]">{activeStrokeIdx + 1}</strong> dari{' '}
              {totalStrokes}
            </span>

            <button
              type="button"
              onClick={() => handleStep(1)}
              disabled={activeStrokeIdx >= totalStrokes - 1}
              aria-label="Goresan berikutnya"
              className="inline-flex items-center justify-center min-h-[36px] min-w-[40px] rounded-lg bg-white border border-[#E7E5E0] text-[#18181B] hover:bg-[#F4F2ED] disabled:opacity-40 cursor-pointer disabled:cursor-default transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 p-3 bg-[#FAF9F6] border border-[#E7E5E0] rounded-xl max-w-[280px] sm:max-w-none mx-auto w-full">
          <p className="text-xs text-[#64748B] leading-snug">
            {hasDrawn
              ? 'Bagus! Hapus untuk mengulang latihan.'
              : 'Ikuti urutan angka 1, 2, ... di kotak.'}
          </p>
          <button
            type="button"
            onClick={clearTraceCanvas}
            className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-white hover:bg-[#F0EEE9] border border-[#E7E5E0] rounded-lg transition-colors whitespace-nowrap cursor-pointer shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      )}
    </div>
  );
}
