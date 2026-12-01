import { KanaCategory, KanaScript } from './kana-data';

export type ScriptMode = KanaScript | 'mixed';
export type CategoryFilter = KanaCategory | 'all';
export type QuestionTypeFilter = 'all' | 'char' | 'word' | 'sentence';
export type QuizDurationMinutes = 1 | 5 | 10 | 20 | 30;

export interface QuizConfig {
  script: ScriptMode;
  category: CategoryFilter;
  questionType: QuestionTypeFilter;
  durationMinutes: QuizDurationMinutes;
}

export interface QuizAnswerRecord {
  id: string;
  questionType: 'char' | 'word' | 'sentence';
  script: KanaScript | 'mixed';
  category: KanaCategory;
  prompt: string;
  promptSub?: string; // e.g., Indonesian meaning or hint
  questionLabel: string; // e.g., "Tebak Huruf · Hiragana"
  options: string[];
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
  answeredAt: number;
}

export interface QuizSessionSummary {
  id: string;
  config: QuizConfig;
  startedAt: number;
  finishedAt: number;
  durationSecondsUsed: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  score: number; // 0..100
  answers: QuizAnswerRecord[];
}

export interface ActiveQuizSession {
  id: string;
  config: QuizConfig;
  startedAt: number;
  endAt: number;
  answers: QuizAnswerRecord[];
}

export interface LifetimeStats {
  totalSessions: number;
  totalAnswered: number;
  totalCorrect: number;
  bestScore: number;
  lastPracticedAt: number | null;
}

export const DEFAULT_QUIZ_CONFIG: QuizConfig = {
  script: 'mixed',
  category: 'all',
  questionType: 'all',
  durationMinutes: 5,
};

export const DEFAULT_STATS: LifetimeStats = {
  totalSessions: 0,
  totalAnswered: 0,
  totalCorrect: 0,
  bestScore: 0,
  lastPracticedAt: null,
};

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const CHUNK_SIZE = 3200; // safe encoded bytes per cookie (<4096 limit)

function getRawCookies(): Record<string, string> {
  if (typeof document === 'undefined') return {};
  const map: Record<string, string> = {};
  const pairs = document.cookie ? document.cookie.split('; ') : [];
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    const val = pair.slice(eqIndex + 1);
    map[key] = val;
  }
  return map;
}

function writeRawCookie(name: string, encodedValue: string, maxAge = COOKIE_MAX_AGE): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodedValue}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
}

function deleteRawCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

function setChunkedCookie(prefix: string, data: unknown): void {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(JSON.stringify(data));
  const totalChunks = Math.max(1, Math.ceil(encoded.length / CHUNK_SIZE));

  for (let i = 0; i < totalChunks; i++) {
    const slice = encoded.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    writeRawCookie(`${prefix}_${i}`, slice);
  }
  writeRawCookie(`${prefix}_n`, String(totalChunks));

  // Clean up any leftover chunks from previous longer writes
  const existing = getRawCookies();
  let extraIdx = totalChunks;
  while (existing[`${prefix}_${extraIdx}`] !== undefined) {
    deleteRawCookie(`${prefix}_${extraIdx}`);
    extraIdx++;
  }
}

function getChunkedCookie<T>(prefix: string): T | null {
  if (typeof document === 'undefined') return null;
  const cookies = getRawCookies();
  const countStr = cookies[`${prefix}_n`];
  if (!countStr) return null;

  const count = Number.parseInt(countStr, 10);
  if (!Number.isFinite(count) || count <= 0) return null;

  let encoded = '';
  for (let i = 0; i < count; i++) {
    const chunk = cookies[`${prefix}_${i}`];
    if (chunk === undefined) return null;
    encoded += chunk;
  }

  try {
    return JSON.parse(decodeURIComponent(encoded)) as T;
  } catch {
    return null;
  }
}

function clearChunkedCookie(prefix: string): void {
  const cookies = getRawCookies();
  deleteRawCookie(`${prefix}_n`);
  for (const key of Object.keys(cookies)) {
    if (key.startsWith(`${prefix}_`)) {
      deleteRawCookie(key);
    }
  }
}

export function loadQuizConfig(): QuizConfig {
  const stored = getChunkedCookie<Partial<QuizConfig>>('ks_cfg');
  if (!stored) return DEFAULT_QUIZ_CONFIG;
  return {
    script: stored.script ?? DEFAULT_QUIZ_CONFIG.script,
    category: stored.category ?? DEFAULT_QUIZ_CONFIG.category,
    questionType: stored.questionType ?? DEFAULT_QUIZ_CONFIG.questionType,
    durationMinutes: stored.durationMinutes ?? DEFAULT_QUIZ_CONFIG.durationMinutes,
  };
}

export function saveQuizConfig(config: QuizConfig): void {
  setChunkedCookie('ks_cfg', config);
}

export function loadLifetimeStats(): LifetimeStats {
  const stored = getChunkedCookie<Partial<LifetimeStats>>('ks_stats');
  if (!stored) return DEFAULT_STATS;
  return {
    totalSessions: stored.totalSessions ?? 0,
    totalAnswered: stored.totalAnswered ?? 0,
    totalCorrect: stored.totalCorrect ?? 0,
    bestScore: stored.bestScore ?? 0,
    lastPracticedAt: stored.lastPracticedAt ?? null,
  };
}

export function saveLifetimeStats(stats: LifetimeStats): void {
  setChunkedCookie('ks_stats', stats);
}

export function loadActiveSession(): ActiveQuizSession | null {
  const active = getChunkedCookie<ActiveQuizSession>('ks_active');
  if (!active || !active.id || !active.config) return null;
  return active;
}

export function saveActiveSession(session: ActiveQuizSession): void {
  // Keep up to 120 recent answers in active session cookie
  const trimmed: ActiveQuizSession = {
    ...session,
    answers: session.answers.slice(-120),
  };
  setChunkedCookie('ks_active', trimmed);
}

export function clearActiveSession(): void {
  clearChunkedCookie('ks_active');
}

export function loadSessionHistory(): QuizSessionSummary[] {
  const list = getChunkedCookie<QuizSessionSummary[]>('ks_hist');
  return Array.isArray(list) ? list : [];
}

export function appendSessionToHistory(summary: QuizSessionSummary): QuizSessionSummary[] {
  const existing = loadSessionHistory();
  // Compact answers if very long so cookie storage stays lean & fast across 8 sessions
  const compacted: QuizSessionSummary = {
    ...summary,
    answers: summary.answers.slice(0, 80),
  };
  const updated = [compacted, ...existing].slice(0, 8);
  setChunkedCookie('ks_hist', updated);

  // Update lifetime stats in cookie
  const currentStats = loadLifetimeStats();
  const nextStats: LifetimeStats = {
    totalSessions: currentStats.totalSessions + 1,
    totalAnswered: currentStats.totalAnswered + summary.totalQuestions,
    totalCorrect: currentStats.totalCorrect + summary.correctCount,
    bestScore:
      summary.totalQuestions > 0
        ? Math.max(currentStats.bestScore, summary.score)
        : currentStats.bestScore,
    lastPracticedAt: summary.finishedAt,
  };
  saveLifetimeStats(nextStats);

  return updated;
}

export function clearAllCookieSessionData(): void {
  clearChunkedCookie('ks_cfg');
  clearChunkedCookie('ks_stats');
  clearChunkedCookie('ks_active');
  clearChunkedCookie('ks_hist');
}
