import { User } from 'firebase/auth';
import { LifetimeStats, N5ProgressState, QuizSessionSummary } from './cookie-session';
import { N5_CURRICULUM_COUNTS } from './n5-counts';

export interface RaportModuleStat {
  id: string;
  label: string;
  sessions: number;
  accuracy: number | null;
}

export interface RaportSnapshot {
  version: 1;
  learnerName: string;
  verifiedAccount: boolean;
  generatedAt: number;
  totalSessions: number;
  totalAnswered: number;
  totalCorrect: number;
  accuracy: number;
  bestScore: number;
  vocabDone: number;
  vocabTotal: number;
  kanjiDone: number;
  kanjiTotal: number;
  bunpouDone: number;
  bunpouTotal: number;
  recentScores: number[];
  modules: RaportModuleStat[];
  reportCode: string;
  integrityHash: string;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

function computeIntegrityHash(payload: Omit<RaportSnapshot, 'reportCode' | 'integrityHash'>): string {
  const canonical = [
    payload.version,
    payload.learnerName,
    payload.verifiedAccount ? 1 : 0,
    payload.generatedAt,
    payload.totalSessions,
    payload.totalAnswered,
    payload.totalCorrect,
    payload.accuracy,
    payload.bestScore,
    payload.vocabDone,
    payload.kanjiDone,
    payload.bunpouDone,
    payload.recentScores.join(','),
    payload.modules.map((m) => `${m.id}:${m.sessions}:${m.accuracy ?? 'n'}`).join('|'),
  ].join('#');

  const h1 = fnv1aHex(canonical);
  const h2 = fnv1aHex(`KS_ONIGIROKU::${canonical.split('').reverse().join('')}`);
  return `${h1}${h2}`.slice(0, 12);
}

function formatCodeDate(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

export function buildRaportSnapshot(
  user: User,
  stats: LifetimeStats,
  history: QuizSessionSummary[],
  n5Progress: N5ProgressState,
  generatedAt: number = Date.now()
): RaportSnapshot {
  const learnerName = (
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'Pelajar Kana Studio'
  ).slice(0, 48);

  const accuracy =
    stats.totalAnswered > 0
      ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100)
      : 0;

  const vocabDone = Math.min(N5_CURRICULUM_COUNTS.vocab, n5Progress.vocab?.length ?? 0);
  const kanjiDone = Math.min(N5_CURRICULUM_COUNTS.kanji, n5Progress.kanji?.length ?? 0);
  const bunpouDone = Math.min(N5_CURRICULUM_COUNTS.bunpou, n5Progress.bunpou?.length ?? 0);

  const chronological = [...history].sort((a, b) => a.finishedAt - b.finishedAt);
  const recentScores = chronological.slice(-10).map((s) => Math.max(0, Math.min(100, s.score)));

  const counts = {
    kana: { sessions: 0, correct: 0, total: 0 },
    n5_vocab: { sessions: 0, correct: 0, total: 0 },
    n5_kanji: { sessions: 0, correct: 0, total: 0 },
    n5_bunpou: { sessions: 0, correct: 0, total: 0 },
  };

  for (const s of history) {
    const key = s.config.module ?? 'kana';
    if (key in counts) {
      counts[key].sessions += 1;
      counts[key].correct += s.correctCount;
      counts[key].total += s.totalQuestions;
    }
  }

  const modules: RaportModuleStat[] = [
    {
      id: 'kana',
      label: 'Huruf Kana',
      sessions: counts.kana.sessions,
      accuracy:
        counts.kana.total > 0
          ? Math.round((counts.kana.correct / counts.kana.total) * 100)
          : null,
    },
    {
      id: 'n5_vocab',
      label: 'Kosakata N5',
      sessions: counts.n5_vocab.sessions,
      accuracy:
        counts.n5_vocab.total > 0
          ? Math.round((counts.n5_vocab.correct / counts.n5_vocab.total) * 100)
          : null,
    },
    {
      id: 'n5_kanji',
      label: 'Kanji N5',
      sessions: counts.n5_kanji.sessions,
      accuracy:
        counts.n5_kanji.total > 0
          ? Math.round((counts.n5_kanji.correct / counts.n5_kanji.total) * 100)
          : null,
    },
    {
      id: 'n5_bunpou',
      label: 'Bunpou N5',
      sessions: counts.n5_bunpou.sessions,
      accuracy:
        counts.n5_bunpou.total > 0
          ? Math.round((counts.n5_bunpou.correct / counts.n5_bunpou.total) * 100)
          : null,
    },
  ];

  const basePayload = {
    version: 1 as const,
    learnerName,
    verifiedAccount: Boolean(user.emailVerified),
    generatedAt,
    totalSessions: stats.totalSessions,
    totalAnswered: stats.totalAnswered,
    totalCorrect: stats.totalCorrect,
    accuracy,
    bestScore: stats.bestScore,
    vocabDone,
    vocabTotal: N5_CURRICULUM_COUNTS.vocab,
    kanjiDone,
    kanjiTotal: N5_CURRICULUM_COUNTS.kanji,
    bunpouDone,
    bunpouTotal: N5_CURRICULUM_COUNTS.bunpou,
    recentScores,
    modules,
  };

  const integrityHash = computeIntegrityHash(basePayload);
  const reportCode = `KS-${formatCodeDate(generatedAt)}-${integrityHash.slice(0, 6)}`;

  return {
    ...basePayload,
    reportCode,
    integrityHash,
  };
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeRaportToken(snapshot: RaportSnapshot): string {
  const compact = {
    v: snapshot.version,
    n: snapshot.learnerName,
    va: snapshot.verifiedAccount ? 1 : 0,
    ts: snapshot.generatedAt,
    s: snapshot.totalSessions,
    a: snapshot.totalAnswered,
    c: snapshot.totalCorrect,
    acc: snapshot.accuracy,
    b: snapshot.bestScore,
    vd: snapshot.vocabDone,
    kd: snapshot.kanjiDone,
    bd: snapshot.bunpouDone,
    rs: snapshot.recentScores,
    m: snapshot.modules.map((mod) => [mod.id, mod.sessions, mod.accuracy]),
    h: snapshot.integrityHash,
  };
  return toBase64Url(JSON.stringify(compact));
}

export function decodeAndVerifyRaportToken(
  token: string
): { valid: boolean; snapshot: RaportSnapshot } | null {
  try {
    const raw = JSON.parse(fromBase64Url(token.trim())) as Record<string, unknown>;
    if (!raw || raw.v !== 1 || typeof raw.n !== 'string' || typeof raw.h !== 'string') {
      return null;
    }

    const labelMap: Record<string, string> = {
      kana: 'Huruf Kana',
      n5_vocab: 'Kosakata N5',
      n5_kanji: 'Kanji N5',
      n5_bunpou: 'Bunpou N5',
    };

    const rawMods = Array.isArray(raw.m) ? raw.m : [];
    const modules: RaportModuleStat[] = rawMods
      .filter((entry): entry is [string, number, number | null] => Array.isArray(entry) && entry.length === 3)
      .map(([id, sessions, acc]) => ({
        id: String(id),
        label: labelMap[String(id)] || String(id),
        sessions: Math.max(0, Number(sessions) || 0),
        accuracy: acc === null ? null : Math.max(0, Math.min(100, Number(acc) || 0)),
      }));

    const generatedAt = Number(raw.ts) || 0;
    const basePayload = {
      version: 1 as const,
      learnerName: String(raw.n).slice(0, 48),
      verifiedAccount: Boolean(raw.va),
      generatedAt,
      totalSessions: Math.max(0, Number(raw.s) || 0),
      totalAnswered: Math.max(0, Number(raw.a) || 0),
      totalCorrect: Math.max(0, Number(raw.c) || 0),
      accuracy: Math.max(0, Math.min(100, Number(raw.acc) || 0)),
      bestScore: Math.max(0, Math.min(100, Number(raw.b) || 0)),
      vocabDone: Math.max(0, Number(raw.vd) || 0),
      vocabTotal: N5_CURRICULUM_COUNTS.vocab,
      kanjiDone: Math.max(0, Number(raw.kd) || 0),
      kanjiTotal: N5_CURRICULUM_COUNTS.kanji,
      bunpouDone: Math.max(0, Number(raw.bd) || 0),
      bunpouTotal: N5_CURRICULUM_COUNTS.bunpou,
      recentScores: Array.isArray(raw.rs)
        ? raw.rs.map((v) => Math.max(0, Math.min(100, Number(v) || 0))).slice(0, 10)
        : [],
      modules,
    };

    const expectedHash = computeIntegrityHash(basePayload);
    const suppliedHash = String(raw.h);
    const valid = expectedHash === suppliedHash;
    const reportCode = `KS-${formatCodeDate(generatedAt)}-${suppliedHash.slice(0, 6)}`;

    return {
      valid,
      snapshot: {
        ...basePayload,
        reportCode,
        integrityHash: suppliedHash,
      },
    };
  } catch {
    return null;
  }
}

export function buildRaportShareUrl(snapshot: RaportSnapshot): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://kana-studio-onigiroku.vercel.app';
  const token = encodeRaportToken(snapshot);
  return `${origin}/?raport=${encodeURIComponent(token)}`;
}

export function formatRaportTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function buildSocialPostText(snapshot: RaportSnapshot, shareUrl: string): string {
  const totalN5Done = snapshot.vocabDone + snapshot.kanjiDone + snapshot.bunpouDone;
  const totalN5All = snapshot.vocabTotal + snapshot.kanjiTotal + snapshot.bunpouTotal;

  const lines = [
    `Raport Belajar Bahasa Jepang — ${snapshot.learnerName}`,
    `Kana Studio by Onigiroku`,
    ``,
    `• Total Sesi Latihan: ${snapshot.totalSessions} sesi (${snapshot.totalAnswered} soal)`,
    `• Akurasi Keseluruhan: ${snapshot.accuracy}% (Skor Terbaik ${snapshot.bestScore}%)`,
    `• Penguasaan JLPT N5: ${totalN5Done}/${totalN5All} materi (Kosakata ${snapshot.vocabDone}/${snapshot.vocabTotal}, Kanji ${snapshot.kanjiDone}/${snapshot.kanjiTotal}, Bunpou ${snapshot.bunpouDone}/${snapshot.bunpouTotal})`,
    ``,
    `Kode Laporan: ${snapshot.reportCode}`,
    `Cek & verifikasi raport: ${shareUrl}`,
  ];
  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateRaportPngBlob(snapshot: RaportSnapshot): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Background Washi Paper
  ctx.fillStyle = '#FAF9F6';
  ctx.fillRect(0, 0, width, height);

  // Outer Card Container
  const pad = 48;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Vermilion Accent Bar
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, 12, 6);
  ctx.fillStyle = '#D9381E';
  ctx.fill();
  ctx.restore();

  const innerX = cardX + 48;
  const innerW = cardW - 96;

  // Brand Header
  const logoImg = await loadImage('/assets/aistudio/onigiri_4cf004bb.png');
  const logoBoxY = cardY + 46;

  ctx.fillStyle = '#FAF9F6';
  drawRoundedRect(ctx, innerX, logoBoxY, 56, 56, 14);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (logoImg) {
    ctx.drawImage(logoImg, innerX + 10, logoBoxY + 10, 36, 36);
  }

  ctx.fillStyle = '#18181B';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('Kana Studio', innerX + 74, logoBoxY + 26);

  ctx.fillStyle = '#71717A';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('by Onigiroku', innerX + 74, logoBoxY + 50);

  // Right Credibility Status Stamp
  const badgeText = snapshot.verifiedAccount ? 'AKUN TERVERIFIKASI' : 'AKUN TERDAFTAR';
  ctx.font = '700 16px system-ui, -apple-system, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 36;
  const badgeX = innerX + innerW - badgeW;
  ctx.fillStyle = snapshot.verifiedAccount ? '#ECFDF5' : '#FFFBEB';
  drawRoundedRect(ctx, badgeX, logoBoxY + 8, badgeW, 38, 10);
  ctx.fill();
  ctx.strokeStyle = snapshot.verifiedAccount ? '#A7F3D0' : '#FDE68A';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = snapshot.verifiedAccount ? '#065F46' : '#92400E';
  ctx.fillText(badgeText, badgeX + 18, logoBoxY + 33);

  // Divider
  ctx.strokeStyle = '#F0EEE9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, logoBoxY + 82);
  ctx.lineTo(innerX + innerW, logoBoxY + 82);
  ctx.stroke();

  // Report Title & Learner Identity
  const profileY = logoBoxY + 124;
  ctx.fillStyle = '#D9381E';
  ctx.font = '700 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('RAPORT MINI · RINGKASAN HASIL BELAJAR', innerX, profileY);

  ctx.fillStyle = '#18181B';
  ctx.font = '700 40px system-ui, -apple-system, sans-serif';
  ctx.fillText(snapshot.learnerName, innerX, profileY + 50, innerW);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Dicetak ${formatRaportTimestamp(snapshot.generatedAt)}  ·  Kode: ${snapshot.reportCode}`,
    innerX,
    profileY + 84
  );

  // 4 KPI Cards (2x2 grid)
  const kpiStartY = profileY + 116;
  const gap = 20;
  const kpiW = (innerW - gap) / 2;
  const kpiH = 132;
  const kpis = [
    {
      label: 'Total Sesi Selesai',
      value: `${snapshot.totalSessions}`,
      sub: 'Sesi latihan tercatat',
      accent: '#18181B',
    },
    {
      label: 'Total Soal Dijawab',
      value: `${snapshot.totalAnswered}`,
      sub: `${snapshot.totalCorrect} jawaban benar`,
      accent: '#059669',
    },
    {
      label: 'Akurasi Rata-rata',
      value: snapshot.totalAnswered > 0 ? `${snapshot.accuracy}%` : '—',
      sub: 'Gabungan Kana & JLPT N5',
      accent: '#18181B',
    },
    {
      label: 'Skor Tertinggi',
      value: snapshot.totalAnswered > 0 ? `${snapshot.bestScore}%` : '—',
      sub: 'Rekor pencapaian sesi',
      accent: '#D9381E',
    },
  ];

  kpis.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = innerX + col * (kpiW + gap);
    const by = kpiStartY + row * (kpiH + gap);

    ctx.fillStyle = '#FAF9F6';
    drawRoundedRect(ctx, bx, by, kpiW, kpiH, 16);
    ctx.fill();
    ctx.strokeStyle = '#E7E5E0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.label, bx + 24, by + 36);

    ctx.fillStyle = item.accent;
    ctx.font = '700 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.value, bx + 24, by + 88);

    ctx.fillStyle = '#71717A';
    ctx.font = '500 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.sub, bx + 24, by + 114);
  });

  // Recent Score Mini Bar Chart
  const chartBoxY = kpiStartY + kpiH * 2 + gap + 28;
  const chartBoxH = 228;
  ctx.fillStyle = '#FAF9F6';
  drawRoundedRect(ctx, innerX, chartBoxY, innerW, chartBoxH, 16);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('Tren Skor Sesi Terbaru', innerX + 24, chartBoxY + 38);

  if (snapshot.recentScores.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('Belum ada sesi latihan selesai pada akun ini.', innerX + 24, chartBoxY + 128);
  } else {
    const scores = snapshot.recentScores;
    const trackX = innerX + 32;
    const trackW = innerW - 64;
    const baselineY = chartBoxY + 186;
    const maxBarH = 98;
    const barGap = 16;
    const barW = Math.min(54, (trackW - barGap * (scores.length - 1)) / scores.length);
    const totalBarsW = barW * scores.length + barGap * (scores.length - 1);
    const startX = trackX + (trackW - totalBarsW) / 2;

    ctx.strokeStyle = '#DFDCD4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(trackX, baselineY);
    ctx.lineTo(trackX + trackW, baselineY);
    ctx.stroke();

    scores.forEach((sc, i) => {
      const x = startX + i * (barW + barGap);
      const bh = Math.max(10, (sc / 100) * maxBarH);
      const y = baselineY - bh;

      ctx.fillStyle = sc >= 80 ? '#059669' : sc >= 50 ? '#D9381E' : '#D97706';
      drawRoundedRect(ctx, x, y, barW, bh, 6);
      ctx.fill();

      ctx.fillStyle = '#18181B';
      ctx.font = '600 15px system-ui, -apple-system, sans-serif';
      const label = `${sc}%`;
      const tw = ctx.measureText(label).width;
      ctx.fillText(label, x + (barW - tw) / 2, y - 10);
    });
  }

  // Bottom Split: Module Breakdown + N5 Curriculum Mastery
  const bottomY = chartBoxY + chartBoxH + 24;
  const colW = (innerW - gap) / 2;
  const colH = 264;

  // Left: Module Activity
  ctx.fillStyle = '#FAF9F6';
  drawRoundedRect(ctx, innerX, bottomY, colW, colH, 16);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('Aktivitas per Modul', innerX + 24, bottomY + 38);

  snapshot.modules.forEach((mod, i) => {
    const rowY = bottomY + 80 + i * 44;
    ctx.fillStyle = '#18181B';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(mod.label, innerX + 24, rowY);

    const rightLabel =
      mod.accuracy !== null ? `${mod.sessions} sesi · ${mod.accuracy}%` : `${mod.sessions} sesi`;
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    const rw = ctx.measureText(rightLabel).width;
    ctx.fillText(rightLabel, innerX + colW - 24 - rw, rowY);

    ctx.strokeStyle = '#E7E5E0';
    ctx.lineWidth = 1;
    if (i < snapshot.modules.length - 1) {
      ctx.beginPath();
      ctx.moveTo(innerX + 24, rowY + 14);
      ctx.lineTo(innerX + colW - 24, rowY + 14);
      ctx.stroke();
    }
  });

  // Right: N5 Mastery
  const rightBoxX = innerX + colW + gap;
  ctx.fillStyle = '#FAF9F6';
  drawRoundedRect(ctx, rightBoxX, bottomY, colW, colH, 16);
  ctx.fill();
  ctx.strokeStyle = '#E7E5E0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#18181B';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('Kurikulum JLPT N5', rightBoxX + 24, bottomY + 38);

  const n5Items = [
    { label: 'Kosakata', done: snapshot.vocabDone, total: snapshot.vocabTotal },
    { label: 'Kanji', done: snapshot.kanjiDone, total: snapshot.kanjiTotal },
    { label: 'Bunpou', done: snapshot.bunpouDone, total: snapshot.bunpouTotal },
  ];

  n5Items.forEach((item, i) => {
    const rowY = bottomY + 82 + i * 58;
    const pct = item.total > 0 ? Math.round((item.done / item.total) * 100) : 0;

    ctx.fillStyle = '#18181B';
    ctx.font = '600 17px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.label, rightBoxX + 24, rowY);

    const valText = `${item.done}/${item.total} (${pct}%)`;
    ctx.fillStyle = '#059669';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    const vw = ctx.measureText(valText).width;
    ctx.fillText(valText, rightBoxX + colW - 24 - vw, rowY);

    const barTrackW = colW - 48;
    ctx.fillStyle = '#E7E5E0';
    drawRoundedRect(ctx, rightBoxX + 24, rowY + 12, barTrackW, 10, 5);
    ctx.fill();

    if (pct > 0) {
      ctx.fillStyle = '#059669';
      drawRoundedRect(
        ctx,
        rightBoxX + 24,
        rowY + 12,
        Math.max(12, (pct / 100) * barTrackW),
        10,
        5
      );
      ctx.fill();
    }
  });

  // Bottom Authenticity Footer Strip
  const footY = cardY + cardH - 54;
  ctx.strokeStyle = '#F0EEE9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footY - 26);
  ctx.lineTo(innerX + innerW, footY - 26);
  ctx.stroke();

  ctx.fillStyle = '#52525B';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Laporan resmi riwayat belajar akun Kana Studio by Onigiroku',
    innerX,
    footY
  );

  ctx.fillStyle = '#18181B';
  ctx.font = '700 16px monospace';
  const codeLabel = `ID: ${snapshot.reportCode}`;
  const cw = ctx.measureText(codeLabel).width;
  ctx.fillText(codeLabel, innerX + innerW - cw, footY);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}
