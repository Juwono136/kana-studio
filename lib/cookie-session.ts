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
  promptSub?: string;
  questionLabel: string;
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
// Hard safety cap per cookie to prevent HTTP 431 (Request Header Fields Too Large) on Vercel/CDNs
const MAX_SINGLE_COOKIE_BYTES = 1200;

const LS_ACTIVE_ANSWERS_KEY = 'ks_active_answers_v1';
const LS_HISTORY_ANSWERS_KEY = 'ks_history_answers_v1';

const LEGACY_PREFIXES = ['ks_cfg', 'ks_stats', 'ks_active', 'ks_hist'];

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

function writeRawCookie(name: string, rawValue: string, maxAge = COOKIE_MAX_AGE): void {
  if (typeof document === 'undefined') return;
  const encoded = encodeURIComponent(rawValue);
  if (encoded.length > MAX_SINGLE_COOKIE_BYTES) {
    return;
  }
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encoded}; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
}

function readRawCookie(name: string): string | null {
  const cookies = getRawCookies();
  const val = cookies[name];
  if (val === undefined) return null;
  try {
    return decodeURIComponent(val);
  } catch {
    return null;
  }
}

function deleteRawCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

// Local web storage helpers (kept off HTTP headers so cookies remain < 1.5KB total)
function safeReadWebStorage<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function safeWriteWebStorage(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  const json = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, json);
  } catch {
    try {
      window.sessionStorage.setItem(key, json);
    } catch {
      // Ignore if storage quota is disabled
    }
  }
}

function safeRemoveWebStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

// One-time cleanup/migration of legacy chunked cookies (ks_*_0..N, ks_*_n) that caused HTTP 431
let legacyCleaned = false;

function readLegacyChunked<T>(cookies: Record<string, string>, prefix: string): T | null {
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

function cleanupAndMigrateLegacyCookies(): void {
  if (legacyCleaned || typeof document === 'undefined') return;
  legacyCleaned = true;

  const cookies = getRawCookies();
  const hasLegacyChunks = Object.keys(cookies).some((k) =>
    LEGACY_PREFIXES.some((prefix) => k.startsWith(`${prefix}_`))
  );
  if (!hasLegacyChunks) return;

  // Migrate readable values into compact format before purging bloated cookies
  const oldCfg = readLegacyChunked<Partial<QuizConfig>>(cookies, 'ks_cfg');
  if (oldCfg && !readRawCookie('ks_cfg')) {
    saveQuizConfig({
      script: oldCfg.script ?? DEFAULT_QUIZ_CONFIG.script,
      category: oldCfg.category ?? DEFAULT_QUIZ_CONFIG.category,
      questionType: oldCfg.questionType ?? DEFAULT_QUIZ_CONFIG.questionType,
      durationMinutes: oldCfg.durationMinutes ?? DEFAULT_QUIZ_CONFIG.durationMinutes,
    });
  }

  const oldStats = readLegacyChunked<Partial<LifetimeStats>>(cookies, 'ks_stats');
  if (oldStats && !readRawCookie('ks_stats')) {
    saveLifetimeStats({
      totalSessions: oldStats.totalSessions ?? 0,
      totalAnswered: oldStats.totalAnswered ?? 0,
      totalCorrect: oldStats.totalCorrect ?? 0,
      bestScore: oldStats.bestScore ?? 0,
      lastPracticedAt: oldStats.lastPracticedAt ?? null,
    });
  }

  const oldActive = readLegacyChunked<ActiveQuizSession>(cookies, 'ks_active');
  if (oldActive?.id && !readRawCookie('ks_active')) {
    saveActiveSession(oldActive);
  }

  const oldHist = readLegacyChunked<QuizSessionSummary[]>(cookies, 'ks_hist');
  if (Array.isArray(oldHist) && oldHist.length > 0 && !readRawCookie('ks_hist')) {
    writeCompactHistory(oldHist);
  }

  // Purge all legacy chunked keys
  for (const key of Object.keys(cookies)) {
    if (LEGACY_PREFIXES.some((prefix) => key.startsWith(`${prefix}_`))) {
      deleteRawCookie(key);
    }
  }
}

// Compact serializers
function serializeConfig(c: QuizConfig): string {
  return `${c.script}|${c.category}|${c.questionType}|${c.durationMinutes}`;
}

function parseConfig(raw: string): QuizConfig | null {
  const parts = raw.split('|');
  if (parts.length !== 4) return null;
  const dur = Number.parseInt(parts[3], 10);
  if (![1, 5, 10, 20, 30].includes(dur)) return null;
  return {
    script: (parts[0] as ScriptMode) || DEFAULT_QUIZ_CONFIG.script,
    category: (parts[1] as CategoryFilter) || DEFAULT_QUIZ_CONFIG.category,
    questionType: (parts[2] as QuestionTypeFilter) || DEFAULT_QUIZ_CONFIG.questionType,
    durationMinutes: dur as QuizDurationMinutes,
  };
}

interface CompactHistoryEntry {
  id: string;
  cfg: string;
  st: number;
  fn: number;
  du: number;
  tq: number;
  cc: number;
  wc: number;
  sc: number;
}

function writeCompactHistory(summaries: QuizSessionSummary[]): void {
  const trimmed = summaries.slice(0, 6);
  const compactList: CompactHistoryEntry[] = trimmed.map((s) => ({
    id: s.id,
    cfg: serializeConfig(s.config),
    st: s.startedAt,
    fn: s.finishedAt,
    du: s.durationSecondsUsed,
    tq: s.totalQuestions,
    cc: s.correctCount,
    wc: s.wrongCount,
    sc: s.score,
  }));

  // Guarantee cookie stays safely under MAX_SINGLE_COOKIE_BYTES
  let sliceCount = compactList.length;
  while (sliceCount > 0) {
    const candidate = JSON.stringify(compactList.slice(0, sliceCount));
    if (encodeURIComponent(candidate).length <= MAX_SINGLE_COOKIE_BYTES) {
      writeRawCookie('ks_hist', candidate);
      break;
    }
    sliceCount--;
  }
  if (sliceCount === 0) {
    deleteRawCookie('ks_hist');
  }

  // Persist detailed answers map in web storage keyed by session id
  const existingMap =
    safeReadWebStorage<Record<string, QuizAnswerRecord[]>>(LS_HISTORY_ANSWERS_KEY) ?? {};
  const nextMap: Record<string, QuizAnswerRecord[]> = {};
  for (const s of trimmed.slice(0, sliceCount || trimmed.length)) {
    const ans = s.answers && s.answers.length > 0 ? s.answers : existingMap[s.id] ?? [];
    nextMap[s.id] = ans.slice(0, 120);
  }
  safeWriteWebStorage(LS_HISTORY_ANSWERS_KEY, nextMap);
}

export function loadQuizConfig(): QuizConfig {
  cleanupAndMigrateLegacyCookies();
  const raw = readRawCookie('ks_cfg');
  if (!raw) return DEFAULT_QUIZ_CONFIG;
  return parseConfig(raw) ?? DEFAULT_QUIZ_CONFIG;
}

export function saveQuizConfig(config: QuizConfig): void {
  cleanupAndMigrateLegacyCookies();
  writeRawCookie('ks_cfg', serializeConfig(config));
}

export function loadLifetimeStats(): LifetimeStats {
  cleanupAndMigrateLegacyCookies();
  const raw = readRawCookie('ks_stats');
  if (!raw) return DEFAULT_STATS;
  const parts = raw.split('|');
  if (parts.length < 5) return DEFAULT_STATS;
  return {
    totalSessions: Number.parseInt(parts[0], 10) || 0,
    totalAnswered: Number.parseInt(parts[1], 10) || 0,
    totalCorrect: Number.parseInt(parts[2], 10) || 0,
    bestScore: Number.parseInt(parts[3], 10) || 0,
    lastPracticedAt: parts[4] === '0' ? null : Number.parseInt(parts[4], 10) || null,
  };
}

export function saveLifetimeStats(stats: LifetimeStats): void {
  cleanupAndMigrateLegacyCookies();
  const encoded = [
    stats.totalSessions,
    stats.totalAnswered,
    stats.totalCorrect,
    stats.bestScore,
    stats.lastPracticedAt ?? 0,
  ].join('|');
  writeRawCookie('ks_stats', encoded);
}

export function loadActiveSession(): ActiveQuizSession | null {
  cleanupAndMigrateLegacyCookies();
  const raw = readRawCookie('ks_active');
  if (!raw) return null;
  const parts = raw.split('~');
  if (parts.length !== 4) return null;

  const id = parts[0];
  const config = parseConfig(parts[1]);
  const startedAt = Number.parseInt(parts[2], 10);
  const endAt = Number.parseInt(parts[3], 10);
  if (!id || !config || !Number.isFinite(startedAt) || !Number.isFinite(endAt)) {
    return null;
  }

  const stored = safeReadWebStorage<{ id: string; answers: QuizAnswerRecord[] }>(
    LS_ACTIVE_ANSWERS_KEY
  );
  const answers = stored && stored.id === id && Array.isArray(stored.answers) ? stored.answers : [];

  return {
    id,
    config,
    startedAt,
    endAt,
    answers,
  };
}

export function saveActiveSession(session: ActiveQuizSession): void {
  cleanupAndMigrateLegacyCookies();
  // Store tiny active metadata in cookie (~90 bytes)
  const meta = `${session.id}~${serializeConfig(session.config)}~${session.startedAt}~${session.endAt}`;
  writeRawCookie('ks_active', meta);

  // Store detailed answer records in localStorage so HTTP Cookie header stays tiny
  safeWriteWebStorage(LS_ACTIVE_ANSWERS_KEY, {
    id: session.id,
    answers: session.answers.slice(-150),
  });
}

export function clearActiveSession(): void {
  deleteRawCookie('ks_active');
  safeRemoveWebStorage(LS_ACTIVE_ANSWERS_KEY);
}

export function loadSessionHistory(): QuizSessionSummary[] {
  cleanupAndMigrateLegacyCookies();
  const raw = readRawCookie('ks_hist');
  if (!raw) return [];

  try {
    const entries = JSON.parse(raw) as CompactHistoryEntry[];
    if (!Array.isArray(entries)) return [];
    const answersMap =
      safeReadWebStorage<Record<string, QuizAnswerRecord[]>>(LS_HISTORY_ANSWERS_KEY) ?? {};

    return entries.map((e) => ({
      id: e.id,
      config: parseConfig(e.cfg) ?? DEFAULT_QUIZ_CONFIG,
      startedAt: e.st,
      finishedAt: e.fn,
      durationSecondsUsed: e.du,
      totalQuestions: e.tq,
      correctCount: e.cc,
      wrongCount: e.wc,
      score: e.sc,
      answers: Array.isArray(answersMap[e.id]) ? answersMap[e.id] : [],
    }));
  } catch {
    return [];
  }
}

export function appendSessionToHistory(summary: QuizSessionSummary): QuizSessionSummary[] {
  const existing = loadSessionHistory();
  const updated = [summary, ...existing].slice(0, 6);
  writeCompactHistory(updated);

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
  deleteRawCookie('ks_cfg');
  deleteRawCookie('ks_stats');
  deleteRawCookie('ks_active');
  deleteRawCookie('ks_hist');

  // Also purge any legacy chunked cookies if present
  const cookies = getRawCookies();
  for (const key of Object.keys(cookies)) {
    if (LEGACY_PREFIXES.some((prefix) => key.startsWith(`${prefix}_`))) {
      deleteRawCookie(key);
    }
  }

  safeRemoveWebStorage(LS_ACTIVE_ANSWERS_KEY);
  safeRemoveWebStorage(LS_HISTORY_ANSWERS_KEY);
}
