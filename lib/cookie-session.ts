import { KanaCategory, KanaScript } from './kana-data';

export type QuizModule = 'kana' | 'n5_vocab' | 'n5_kanji' | 'n5_bunpou';
export type ScriptMode = KanaScript | 'mixed' | 'n5';
export type CategoryFilter =
  | KanaCategory
  | 'all'
  | 'kata_benda'
  | 'kata_kerja'
  | 'kata_sifat'
  | 'waktu_angka'
  | 'ungkapan'
  | 'partikel'
  | 'konjugasi'
  | 'pola_kalimat'
  | 'angka_waktu'
  | 'alam_orang'
  | 'aktivitas_sifat';

export type QuestionTypeFilter =
  | 'all'
  | 'char'
  | 'word'
  | 'sentence'
  | 'vocab'
  | 'kanji'
  | 'bunpou';

export type QuizDurationMinutes = 1 | 5 | 10 | 20 | 30;

export type ExerciseFormat =
  | 'multiple_choice'
  | 'match_pairs'
  | 'word_selection'
  | 'word_bank'
  | 'fill_blank'
  | 'complete_sentence'
  | 'sentence_translation';

export const ALL_EXERCISE_FORMATS: ExerciseFormat[] = [
  'multiple_choice',
  'match_pairs',
  'word_selection',
  'word_bank',
  'fill_blank',
  'complete_sentence',
  'sentence_translation',
];

export type QuizDifficulty = 'mixed' | 'easy' | 'medium' | 'hard' | 'very_hard';

export const QUIZ_DIFFICULTY_OPTIONS: QuizDifficulty[] = [
  'mixed',
  'easy',
  'medium',
  'hard',
  'very_hard',
];

export interface QuizConfig {
  module?: QuizModule;
  script: ScriptMode;
  category: CategoryFilter;
  questionType: QuestionTypeFilter;
  durationMinutes: QuizDurationMinutes;
  selectedGrammarIds?: string[];
  exerciseFormats?: ExerciseFormat[];
  difficulty?: QuizDifficulty;
  masteredOnly?: boolean;
}

export interface QuizAnswerRecord {
  id: string;
  exerciseFormat?: ExerciseFormat;
  questionType: 'char' | 'word' | 'sentence' | 'vocab' | 'kanji' | 'bunpou';
  script: KanaScript | 'mixed' | 'n5';
  category: string;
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

export interface N5ProgressState {
  vocab: string[];
  kanji: string[];
  bunpou: string[];
}

export const DEFAULT_QUIZ_CONFIG: QuizConfig = {
  module: 'kana',
  script: 'mixed',
  category: 'all',
  questionType: 'all',
  durationMinutes: 5,
  exerciseFormats: ALL_EXERCISE_FORMATS,
  difficulty: 'mixed',
};

export const DEFAULT_STATS: LifetimeStats = {
  totalSessions: 0,
  totalAnswered: 0,
  totalCorrect: 0,
  bestScore: 0,
  lastPracticedAt: null,
};

export const DEFAULT_N5_PROGRESS: N5ProgressState = {
  vocab: [],
  kanji: [],
  bunpou: [],
};

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
// Hard safety cap per cookie to prevent HTTP 431 (Request Header Fields Too Large) on Vercel/CDNs
const MAX_SINGLE_COOKIE_BYTES = 1200;

const LS_ACTIVE_ANSWERS_KEY = 'ks_active_answers_v1';
const LS_HISTORY_ANSWERS_KEY = 'ks_history_answers_v1';
const LS_HISTORY_META_KEY = 'ks_history_meta_v1';
const LS_N5_PROGRESS_KEY = 'ks_n5_progress_v1';
const LS_GRAMMAR_TOPICS_KEY = 'ks_grammar_topics_v1';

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

  const oldCfg = readLegacyChunked<Partial<QuizConfig>>(cookies, 'ks_cfg');
  if (oldCfg && !readRawCookie('ks_cfg')) {
    saveQuizConfig({
      module: oldCfg.module ?? 'kana',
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

  for (const key of Object.keys(cookies)) {
    if (LEGACY_PREFIXES.some((prefix) => key.startsWith(`${prefix}_`))) {
      deleteRawCookie(key);
    }
  }
}

const FORMAT_TO_CODE: Record<ExerciseFormat, string> = {
  multiple_choice: 'mc',
  match_pairs: 'mp',
  word_selection: 'ws',
  word_bank: 'wb',
  fill_blank: 'fb',
  complete_sentence: 'cs',
  sentence_translation: 'st',
};

const CODE_TO_FORMAT: Record<string, ExerciseFormat> = {
  mc: 'multiple_choice',
  mp: 'match_pairs',
  ws: 'word_selection',
  wb: 'word_bank',
  fb: 'fill_blank',
  cs: 'complete_sentence',
  st: 'sentence_translation',
};

export function normalizeExerciseFormats(formats?: ExerciseFormat[]): ExerciseFormat[] {
  if (!Array.isArray(formats) || formats.length === 0) {
    return [...ALL_EXERCISE_FORMATS];
  }
  const valid = Array.from(
    new Set(formats.filter((f): f is ExerciseFormat => f in FORMAT_TO_CODE))
  );
  return valid.length > 0 ? valid : [...ALL_EXERCISE_FORMATS];
}

const DIFFICULTY_TO_CODE: Record<QuizDifficulty, string> = {
  mixed: 'mx',
  easy: 'ez',
  medium: 'md',
  hard: 'hd',
  very_hard: 'vh',
};

const CODE_TO_DIFFICULTY: Record<string, QuizDifficulty> = {
  mx: 'mixed',
  ez: 'easy',
  md: 'medium',
  hd: 'hard',
  vh: 'very_hard',
};

export function normalizeDifficulty(difficulty?: QuizDifficulty): QuizDifficulty {
  if (difficulty && difficulty in DIFFICULTY_TO_CODE) {
    return difficulty;
  }
  return 'mixed';
}

// Compact serializers
function serializeFormats(formats?: ExerciseFormat[]): string {
  const norm = normalizeExerciseFormats(formats);
  if (norm.length >= ALL_EXERCISE_FORMATS.length) return 'all';
  return norm.map((f) => FORMAT_TO_CODE[f]).join(',');
}

function parseFormats(raw?: string): ExerciseFormat[] {
  if (!raw || raw === 'all') return [...ALL_EXERCISE_FORMATS];
  const parsed = raw
    .split(',')
    .map((code) => CODE_TO_FORMAT[code.trim()])
    .filter((f): f is ExerciseFormat => Boolean(f));
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...ALL_EXERCISE_FORMATS];
}

function serializeConfig(c: QuizConfig): string {
  const mod = c.module ?? 'kana';
  const fmt = serializeFormats(c.exerciseFormats);
  const diffCode = DIFFICULTY_TO_CODE[normalizeDifficulty(c.difficulty)];
  const masteredFlag = Boolean(c.masteredOnly && mod.startsWith('n5_'));

  if (fmt === 'all' && diffCode === 'mx' && !masteredFlag) {
    return `${mod}|${c.script}|${c.category}|${c.questionType}|${c.durationMinutes}`;
  }
  if (diffCode === 'mx' && !masteredFlag) {
    return `${mod}|${c.script}|${c.category}|${c.questionType}|${c.durationMinutes}|${fmt}`;
  }
  if (!masteredFlag) {
    return `${mod}|${c.script}|${c.category}|${c.questionType}|${c.durationMinutes}|${fmt}|${diffCode}`;
  }
  return `${mod}|${c.script}|${c.category}|${c.questionType}|${c.durationMinutes}|${fmt}|${diffCode}|mo`;
}

function parseConfig(raw: string): QuizConfig | null {
  const parts = raw.split('|');
  if (parts.length === 4) {
    const dur = Number.parseInt(parts[3], 10);
    if (![1, 5, 10, 20, 30].includes(dur)) return null;
    return {
      module: 'kana',
      script: (parts[0] as ScriptMode) || DEFAULT_QUIZ_CONFIG.script,
      category: (parts[1] as CategoryFilter) || DEFAULT_QUIZ_CONFIG.category,
      questionType: (parts[2] as QuestionTypeFilter) || DEFAULT_QUIZ_CONFIG.questionType,
      durationMinutes: dur as QuizDurationMinutes,
      exerciseFormats: [...ALL_EXERCISE_FORMATS],
      difficulty: 'mixed',
      masteredOnly: false,
    };
  }
  if (parts.length >= 5 && parts.length <= 8) {
    const dur = Number.parseInt(parts[4], 10);
    if (![1, 5, 10, 20, 30].includes(dur)) return null;
    const mod = (parts[0] as QuizModule) || 'kana';
    return {
      module: mod,
      script: (parts[1] as ScriptMode) || DEFAULT_QUIZ_CONFIG.script,
      category: (parts[2] as CategoryFilter) || DEFAULT_QUIZ_CONFIG.category,
      questionType: (parts[3] as QuestionTypeFilter) || DEFAULT_QUIZ_CONFIG.questionType,
      durationMinutes: dur as QuizDurationMinutes,
      exerciseFormats: parseFormats(parts[5]),
      difficulty: parts[6] ? (CODE_TO_DIFFICULTY[parts[6]] ?? 'mixed') : 'mixed',
      masteredOnly: parts[7] === 'mo' && mod.startsWith('n5_'),
    };
  }
  return null;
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

export function writeCompactHistory(summaries: QuizSessionSummary[]): void {
  const toCompact = (s: QuizSessionSummary): CompactHistoryEntry => ({
    id: s.id,
    cfg: serializeConfig(s.config),
    st: s.startedAt,
    fn: s.finishedAt,
    du: s.durationSecondsUsed,
    tq: s.totalQuestions,
    cc: s.correctCount,
    wc: s.wrongCount,
    sc: s.score,
  });

  // HTTP cookie stays strictly <= 6 items (< 1.2KB) to prevent HTTP 431
  const cookieList = summaries.slice(0, 6).map(toCompact);
  let sliceCount = cookieList.length;
  while (sliceCount > 0) {
    const candidate = JSON.stringify(cookieList.slice(0, sliceCount));
    if (encodeURIComponent(candidate).length <= MAX_SINGLE_COOKIE_BYTES) {
      writeRawCookie('ks_hist', candidate);
      break;
    }
    sliceCount--;
  }
  if (sliceCount === 0) {
    deleteRawCookie('ks_hist');
  }

  // Web storage caches up to 200 compact summaries + 50 recent answer lists for fast local pagination
  const metaList = summaries.slice(0, 200).map(toCompact);
  safeWriteWebStorage(LS_HISTORY_META_KEY, metaList);

  const existingMap =
    safeReadWebStorage<Record<string, QuizAnswerRecord[]>>(LS_HISTORY_ANSWERS_KEY) ?? {};
  const nextMap: Record<string, QuizAnswerRecord[]> = {};
  for (const s of summaries.slice(0, 50)) {
    const ans = s.answers && s.answers.length > 0 ? s.answers : existingMap[s.id] ?? [];
    nextMap[s.id] = ans.slice(0, 100);
  }
  safeWriteWebStorage(LS_HISTORY_ANSWERS_KEY, nextMap);
}

export function loadQuizConfig(): QuizConfig {
  cleanupAndMigrateLegacyCookies();
  const raw = readRawCookie('ks_cfg');
  const base = raw ? (parseConfig(raw) ?? DEFAULT_QUIZ_CONFIG) : DEFAULT_QUIZ_CONFIG;
  const storedTopics = safeReadWebStorage<string[]>(LS_GRAMMAR_TOPICS_KEY);
  const selectedGrammarIds = Array.isArray(storedTopics)
    ? storedTopics.filter((id) => typeof id === 'string').slice(0, 60)
    : undefined;
  return selectedGrammarIds && selectedGrammarIds.length > 0
    ? { ...base, selectedGrammarIds }
    : base;
}

export function saveQuizConfig(config: QuizConfig): void {
  cleanupAndMigrateLegacyCookies();
  writeRawCookie('ks_cfg', serializeConfig(config));
  if (Array.isArray(config.selectedGrammarIds) && config.selectedGrammarIds.length > 0) {
    safeWriteWebStorage(
      LS_GRAMMAR_TOPICS_KEY,
      Array.from(new Set(config.selectedGrammarIds)).slice(0, 60)
    );
  } else {
    safeRemoveWebStorage(LS_GRAMMAR_TOPICS_KEY);
  }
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

  const stored = safeReadWebStorage<{
    id: string;
    answers: QuizAnswerRecord[];
    selectedGrammarIds?: string[];
  }>(LS_ACTIVE_ANSWERS_KEY);
  const answers = stored && stored.id === id && Array.isArray(stored.answers) ? stored.answers : [];
  const selectedGrammarIds =
    stored && stored.id === id && Array.isArray(stored.selectedGrammarIds)
      ? stored.selectedGrammarIds.slice(0, 60)
      : undefined;

  return {
    id,
    config: selectedGrammarIds && selectedGrammarIds.length > 0 ? { ...config, selectedGrammarIds } : config,
    startedAt,
    endAt,
    answers,
  };
}

export function saveActiveSession(session: ActiveQuizSession): void {
  cleanupAndMigrateLegacyCookies();
  const meta = `${session.id}~${serializeConfig(session.config)}~${session.startedAt}~${session.endAt}`;
  writeRawCookie('ks_active', meta);

  safeWriteWebStorage(LS_ACTIVE_ANSWERS_KEY, {
    id: session.id,
    answers: session.answers.slice(-100),
    selectedGrammarIds: session.config.selectedGrammarIds?.slice(0, 60) ?? [],
  });
}

export function clearActiveSession(): void {
  deleteRawCookie('ks_active');
  safeRemoveWebStorage(LS_ACTIVE_ANSWERS_KEY);
}

export function loadSessionHistory(): QuizSessionSummary[] {
  cleanupAndMigrateLegacyCookies();
  const answersMap =
    safeReadWebStorage<Record<string, QuizAnswerRecord[]>>(LS_HISTORY_ANSWERS_KEY) ?? {};

  const hydrateEntries = (entries: CompactHistoryEntry[]): QuizSessionSummary[] =>
    entries.map((e) => ({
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

  const storedMeta = safeReadWebStorage<CompactHistoryEntry[]>(LS_HISTORY_META_KEY);
  if (Array.isArray(storedMeta) && storedMeta.length > 0) {
    return hydrateEntries(storedMeta);
  }

  const raw = readRawCookie('ks_hist');
  if (!raw) return [];

  try {
    const entries = JSON.parse(raw) as CompactHistoryEntry[];
    if (!Array.isArray(entries)) return [];
    return hydrateEntries(entries);
  } catch {
    return [];
  }
}

export function appendSessionToHistory(summary: QuizSessionSummary): QuizSessionSummary[] {
  const existing = loadSessionHistory();
  const updated = [summary, ...existing.filter((s) => s.id !== summary.id)].slice(0, 200);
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

export function loadLocalN5Progress(): N5ProgressState {
  const stored = safeReadWebStorage<Partial<N5ProgressState>>(LS_N5_PROGRESS_KEY);
  return {
    vocab: Array.isArray(stored?.vocab) ? stored.vocab : [],
    kanji: Array.isArray(stored?.kanji) ? stored.kanji : [],
    bunpou: Array.isArray(stored?.bunpou) ? stored.bunpou : [],
  };
}

export function saveLocalN5Progress(progress: N5ProgressState): void {
  safeWriteWebStorage(LS_N5_PROGRESS_KEY, {
    vocab: progress.vocab.slice(0, 1000),
    kanji: progress.kanji.slice(0, 1000),
    bunpou: progress.bunpou.slice(0, 1000),
  });
}

export function clearAllCookieSessionData(): void {
  deleteRawCookie('ks_cfg');
  deleteRawCookie('ks_stats');
  deleteRawCookie('ks_active');
  deleteRawCookie('ks_hist');

  const cookies = getRawCookies();
  for (const key of Object.keys(cookies)) {
    if (LEGACY_PREFIXES.some((prefix) => key.startsWith(`${prefix}_`))) {
      deleteRawCookie(key);
    }
  }

  safeRemoveWebStorage(LS_ACTIVE_ANSWERS_KEY);
  safeRemoveWebStorage(LS_HISTORY_ANSWERS_KEY);
  safeRemoveWebStorage(LS_HISTORY_META_KEY);
  safeRemoveWebStorage(LS_N5_PROGRESS_KEY);
  safeRemoveWebStorage(LS_GRAMMAR_TOPICS_KEY);
}
