import { User } from 'firebase/auth';
import {
  DocumentData,
  QueryDocumentSnapshot,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CategoryFilter,
  DEFAULT_N5_PROGRESS,
  DEFAULT_QUIZ_CONFIG,
  LifetimeStats,
  N5ProgressState,
  QuestionTypeFilter,
  QuizAnswerRecord,
  QuizConfig,
  QuizDurationMinutes,
  QuizModule,
  QuizSessionSummary,
  ScriptMode,
} from './cookie-session';

export type N5BucketId = 'vocab' | 'kanji' | 'bunpou';

const ALLOWED_MODULES: QuizModule[] = ['kana', 'n5_vocab', 'n5_kanji', 'n5_bunpou'];
const ALLOWED_DURATIONS: QuizDurationMinutes[] = [1, 5, 10, 20, 30];
const ALLOWED_SCRIPTS: ScriptMode[] = ['hiragana', 'katakana', 'mixed', 'n5'];
const ALLOWED_QTYPES: QuestionTypeFilter[] = [
  'all',
  'char',
  'word',
  'sentence',
  'vocab',
  'kanji',
  'bunpou',
];

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeModule(mod?: string): QuizModule {
  return ALLOWED_MODULES.includes(mod as QuizModule) ? (mod as QuizModule) : 'kana';
}

function sanitizeDuration(dur?: number): QuizDurationMinutes {
  return ALLOWED_DURATIONS.includes(dur as QuizDurationMinutes)
    ? (dur as QuizDurationMinutes)
    : 5;
}

function sanitizeScript(script?: string): ScriptMode {
  return ALLOWED_SCRIPTS.includes(script as ScriptMode) ? (script as ScriptMode) : 'mixed';
}

function sanitizeQuestionType(qtype?: string): QuestionTypeFilter {
  return ALLOWED_QTYPES.includes(qtype as QuestionTypeFilter)
    ? (qtype as QuestionTypeFilter)
    : 'all';
}

function sanitizeDisplayName(user: User): string {
  const base =
    user.displayName?.trim() ||
    user.email?.split('@')[0]?.trim() ||
    'Pelajar Kana';
  return base.slice(0, 80);
}

function sanitizeAnswers(answers: QuizAnswerRecord[]) {
  return answers.slice(0, 100).map((a, idx) => ({
    id: String(a.id || `q-${idx}`).slice(0, 80),
    questionType: a.questionType,
    script: a.script,
    category: String(a.category || 'all').slice(0, 40),
    prompt: String(a.prompt || '-').slice(0, 300),
    promptSub: a.promptSub ? String(a.promptSub).slice(0, 200) : '',
    questionLabel: String(a.questionLabel || 'Soal').slice(0, 120),
    options: Array.isArray(a.options) ? a.options.slice(0, 4).map((o) => String(o).slice(0, 200)) : [],
    selectedAnswer: String(a.selectedAnswer || '-').slice(0, 300),
    correctAnswer: String(a.correctAnswer || '-').slice(0, 300),
    isCorrect: Boolean(a.isCorrect),
    explanation: String(a.explanation || '').slice(0, 500),
    answeredAt: Number.isFinite(a.answeredAt) ? Math.max(1, Math.round(a.answeredAt)) : Date.now(),
  }));
}

function toSessionPayload(uid: string, summary: QuizSessionSummary) {
  const sessionId = sanitizeId(summary.id, `sess-${Date.now()}`);
  const totalQ = Math.max(0, Math.min(500, Math.round(summary.totalQuestions)));
  const correctC = Math.max(0, Math.min(totalQ, Math.round(summary.correctCount)));
  const wrongC = totalQ - correctC;
  const started = Math.max(1, Math.round(summary.startedAt));
  const finished = Math.max(started, Math.round(summary.finishedAt));
  const mod = sanitizeModule(summary.config.module);
  const rawCategory = String(summary.config.category || 'all').replace(/^mastered:/, '') || 'all';
  const encodedCategory =
    summary.config.masteredOnly && mod.startsWith('n5_')
      ? `mastered:${rawCategory}`.slice(0, 40)
      : rawCategory.slice(0, 40);

  return {
    uid,
    sessionId,
    module: mod,
    script: sanitizeScript(summary.config.script),
    category: encodedCategory,
    questionType: sanitizeQuestionType(summary.config.questionType),
    durationMinutes: sanitizeDuration(summary.config.durationMinutes),
    startedAt: started,
    finishedAt: finished,
    durationSecondsUsed: Math.max(0, Math.min(1800, Math.round(summary.durationSecondsUsed))),
    totalQuestions: totalQ,
    correctCount: correctC,
    wrongCount: wrongC,
    score: Math.max(0, Math.min(100, Math.round(summary.score))),
    answers: sanitizeAnswers(summary.answers || []),
    createdAt: serverTimestamp(),
  };
}

export const CLOUD_HISTORY_PAGE_SIZE = 20;

function mapSessionSnapshot(d: QueryDocumentSnapshot<DocumentData>): QuizSessionSummary {
  const data = d.data();
  const mod = sanitizeModule(data.module);
  const rawCat = String(data.category || 'all');
  const isMasteredOnly = rawCat.startsWith('mastered:') && mod.startsWith('n5_');
  const cleanCategory = (isMasteredOnly ? rawCat.slice('mastered:'.length) || 'all' : rawCat) as CategoryFilter;

  return {
    id: String(data.sessionId || d.id),
    config: {
      module: mod,
      script: sanitizeScript(data.script),
      category: cleanCategory,
      questionType: sanitizeQuestionType(data.questionType),
      durationMinutes: sanitizeDuration(data.durationMinutes),
      masteredOnly: isMasteredOnly,
    },
    startedAt: Number(data.startedAt) || 0,
    finishedAt: Number(data.finishedAt) || 0,
    durationSecondsUsed: Number(data.durationSecondsUsed) || 0,
    totalQuestions: Number(data.totalQuestions) || 0,
    correctCount: Number(data.correctCount) || 0,
    wrongCount: Number(data.wrongCount) || 0,
    score: Number(data.score) || 0,
    answers: Array.isArray(data.answers) ? (data.answers as QuizAnswerRecord[]) : [],
  };
}

export interface HydratedCloudState {
  stats: LifetimeStats;
  history: QuizSessionSummary[];
  n5Progress: N5ProgressState;
  config: QuizConfig;
  migratedCount: number;
  hasMoreHistory: boolean;
  lastHistoryDoc: QueryDocumentSnapshot<DocumentData> | null;
}

export async function hydrateAndMigrateUserData(
  user: User,
  localState: {
    stats: LifetimeStats;
    history: QuizSessionSummary[];
    n5Progress: N5ProgressState;
    config: QuizConfig;
  }
): Promise<HydratedCloudState> {
  if (!user.emailVerified) {
    return {
      ...localState,
      migratedCount: 0,
      hasMoreHistory: false,
      lastHistoryDoc: null,
    };
  }

  const uid = user.uid;
  const userDocPath = `users/${uid}`;
  const privateDocPath = `users/${uid}/private/info`;
  const sessionsPath = `users/${uid}/sessions`;
  const progressPath = `users/${uid}/n5Progress`;

  let userSnap;
  try {
    userSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  let cloudSessions: QuizSessionSummary[] = [];
  let hasMoreHistory = false;
  let lastHistoryDoc: QueryDocumentSnapshot<DocumentData> | null = null;
  try {
    const sessionsQ = query(
      collection(db, 'users', uid, 'sessions'),
      where('uid', '==', uid),
      orderBy('finishedAt', 'desc'),
      limit(CLOUD_HISTORY_PAGE_SIZE + 1)
    );
    const sessionsSnap = await getDocs(sessionsQ);
    hasMoreHistory = sessionsSnap.docs.length > CLOUD_HISTORY_PAGE_SIZE;
    const pageDocs = sessionsSnap.docs.slice(0, CLOUD_HISTORY_PAGE_SIZE);
    lastHistoryDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    cloudSessions = pageDocs.map(mapSessionSnapshot);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }

  const cloudProgress: N5ProgressState = { ...DEFAULT_N5_PROGRESS };
  try {
    const progressQ = query(
      collection(db, 'users', uid, 'n5Progress'),
      where('uid', '==', uid)
    );
    const progressSnap = await getDocs(progressQ);
    for (const d of progressSnap.docs) {
      const data = d.data();
      const bucketId = data.bucketId as N5BucketId;
      if (bucketId === 'vocab' || bucketId === 'kanji' || bucketId === 'bunpou') {
        cloudProgress[bucketId] = Array.isArray(data.masteredIds)
          ? data.masteredIds.map((x: unknown) => String(x).slice(0, 64))
          : [];
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, progressPath);
  }

  // Merge local guest sessions not yet in cloud
  const existingIds = new Set(cloudSessions.map((s) => s.id));
  const localSessionsToMigrate = localState.history.filter(
    (s) => !existingIds.has(sanitizeId(s.id, s.id))
  );

  // Merge N5 progress sets (union of local + cloud)
  const mergedN5: N5ProgressState = {
    vocab: Array.from(new Set([...cloudProgress.vocab, ...localState.n5Progress.vocab])).slice(0, 1000),
    kanji: Array.from(new Set([...cloudProgress.kanji, ...localState.n5Progress.kanji])).slice(0, 1000),
    bunpou: Array.from(new Set([...cloudProgress.bunpou, ...localState.n5Progress.bunpou])).slice(0, 1000),
  };

  const cloudData = userSnap.exists() ? userSnap.data() : null;
  const baseSessions = cloudData ? Number(cloudData.totalSessions) || 0 : 0;
  const baseAnswered = cloudData ? Number(cloudData.totalAnswered) || 0 : 0;
  const baseCorrect = cloudData ? Number(cloudData.totalCorrect) || 0 : 0;
  const baseBest = cloudData ? Number(cloudData.bestScore) || 0 : 0;
  const baseLast = cloudData ? Number(cloudData.lastPracticedAt) || 0 : 0;

  let addedSessions = 0;
  let addedAnswered = 0;
  let addedCorrect = 0;
  let maxLocalScore = baseBest;
  let maxLocalLast = baseLast;

  for (const s of localSessionsToMigrate) {
    addedSessions += 1;
    addedAnswered += Math.max(0, s.totalQuestions);
    addedCorrect += Math.max(0, s.correctCount);
    if (s.totalQuestions > 0) {
      maxLocalScore = Math.max(maxLocalScore, s.score);
    }
    maxLocalLast = Math.max(maxLocalLast, s.finishedAt);
  }

  // If user has never synced stats yet and had local stats even without full session history
  const hasNewStats = !cloudData && localState.stats.totalSessions > 0 && localSessionsToMigrate.length === 0;
  const nextStats: LifetimeStats = {
    totalSessions: hasNewStats ? localState.stats.totalSessions : baseSessions + addedSessions,
    totalAnswered: hasNewStats ? localState.stats.totalAnswered : baseAnswered + addedAnswered,
    totalCorrect: hasNewStats ? localState.stats.totalCorrect : baseCorrect + addedCorrect,
    bestScore: hasNewStats
      ? Math.max(baseBest, localState.stats.bestScore)
      : Math.min(100, maxLocalScore),
    lastPracticedAt:
      (hasNewStats ? localState.stats.lastPracticedAt : maxLocalLast) || null,
  };

  const nextConfig: QuizConfig = {
    module: cloudData
      ? sanitizeModule(cloudData.preferredModule)
      : sanitizeModule(localState.config.module),
    script: localState.config.script ?? DEFAULT_QUIZ_CONFIG.script,
    category: localState.config.category ?? DEFAULT_QUIZ_CONFIG.category,
    questionType: localState.config.questionType ?? DEFAULT_QUIZ_CONFIG.questionType,
    durationMinutes: cloudData
      ? sanitizeDuration(cloudData.preferredDuration)
      : sanitizeDuration(localState.config.durationMinutes),
  };

  const n5Changed =
    mergedN5.vocab.length !== cloudProgress.vocab.length ||
    mergedN5.kanji.length !== cloudProgress.kanji.length ||
    mergedN5.bunpou.length !== cloudProgress.bunpou.length;

  const needsWrite =
    !userSnap.exists() || localSessionsToMigrate.length > 0 || n5Changed;

  if (needsWrite) {
    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', uid);

      if (!userSnap.exists()) {
        batch.set(userRef, {
          uid,
          displayName: sanitizeDisplayName(user),
          totalSessions: nextStats.totalSessions,
          totalAnswered: nextStats.totalAnswered,
          totalCorrect: Math.max(0, Math.min(nextStats.totalAnswered, nextStats.totalCorrect)),
          bestScore: nextStats.bestScore,
          lastPracticedAt: nextStats.lastPracticedAt ?? 0,
          preferredModule: sanitizeModule(nextConfig.module),
          preferredDuration: sanitizeDuration(nextConfig.durationMinutes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (localSessionsToMigrate.length > 0) {
        batch.update(userRef, {
          totalSessions: nextStats.totalSessions,
          totalAnswered: nextStats.totalAnswered,
          totalCorrect: Math.max(0, Math.min(nextStats.totalAnswered, nextStats.totalCorrect)),
          bestScore: nextStats.bestScore,
          lastPracticedAt: nextStats.lastPracticedAt ?? 0,
          updatedAt: serverTimestamp(),
        });
      }

      if (!userSnap.exists() && user.email) {
        const privateRef = doc(db, 'users', uid, 'private', 'info');
        batch.set(privateRef, {
          uid,
          email: user.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const s of localSessionsToMigrate.slice(0, 10)) {
        const sid = sanitizeId(s.id, `sess-${s.finishedAt}`);
        batch.set(doc(db, 'users', uid, 'sessions', sid), toSessionPayload(uid, { ...s, id: sid }));
      }

      const buckets: N5BucketId[] = ['vocab', 'kanji', 'bunpou'];
      for (const b of buckets) {
        if (mergedN5[b].length > cloudProgress[b].length) {
          batch.set(doc(db, 'users', uid, 'n5Progress', b), {
            uid,
            bucketId: b,
            masteredIds: mergedN5[b].map((x) => x.slice(0, 64)),
            updatedAt: serverTimestamp(),
          });
        }
      }

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userDocPath);
    }
  } else if (user.email) {
    // Ensure private info doc exists for existing users if missing
    try {
      const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
      if (!privSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email: user.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privateDocPath);
    }
  }

  const combinedHistory = [...localSessionsToMigrate, ...cloudSessions].sort(
    (a, b) => b.finishedAt - a.finishedAt
  );

  return {
    stats: nextStats,
    history: combinedHistory,
    n5Progress: mergedN5,
    config: nextConfig,
    migratedCount: localSessionsToMigrate.length,
    hasMoreHistory,
    lastHistoryDoc,
  };
}

export async function fetchMoreCloudHistory(
  user: User,
  cursorDoc: QueryDocumentSnapshot<DocumentData> | null,
  pageSize = CLOUD_HISTORY_PAGE_SIZE
): Promise<{
  sessions: QuizSessionSummary[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  if (!user.emailVerified || !cursorDoc) {
    return { sessions: [], lastDoc: null, hasMore: false };
  }

  const uid = user.uid;
  const sessionsPath = `users/${uid}/sessions`;

  try {
    const nextQ = query(
      collection(db, 'users', uid, 'sessions'),
      where('uid', '==', uid),
      orderBy('finishedAt', 'desc'),
      startAfter(cursorDoc),
      limit(pageSize + 1)
    );
    const snap = await getDocs(nextQ);
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = snap.docs.slice(0, pageSize);
    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    return {
      sessions: pageDocs.map(mapSessionSnapshot),
      lastDoc,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }
}

export async function saveCompletedSessionToCloud(
  user: User,
  summary: QuizSessionSummary,
  nextStats: LifetimeStats,
  preferredModule: QuizModule,
  preferredDuration: QuizDurationMinutes
): Promise<void> {
  if (!user.emailVerified) return;

  const uid = user.uid;
  const sid = sanitizeId(summary.id, `sess-${summary.finishedAt}`);
  const userRef = doc(db, 'users', uid);
  const sessionRef = doc(db, 'users', uid, 'sessions', sid);

  try {
    const userSnap = await getDoc(userRef);
    const batch = writeBatch(db);

    if (!userSnap.exists()) {
      batch.set(userRef, {
        uid,
        displayName: sanitizeDisplayName(user),
        totalSessions: nextStats.totalSessions,
        totalAnswered: nextStats.totalAnswered,
        totalCorrect: Math.max(0, Math.min(nextStats.totalAnswered, nextStats.totalCorrect)),
        bestScore: nextStats.bestScore,
        lastPracticedAt: nextStats.lastPracticedAt ?? summary.finishedAt,
        preferredModule: sanitizeModule(preferredModule),
        preferredDuration: sanitizeDuration(preferredDuration),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (user.email) {
        batch.set(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email: user.email.slice(0, 254),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.update(userRef, {
        totalSessions: nextStats.totalSessions,
        totalAnswered: nextStats.totalAnswered,
        totalCorrect: Math.max(0, Math.min(nextStats.totalAnswered, nextStats.totalCorrect)),
        bestScore: nextStats.bestScore,
        lastPracticedAt: nextStats.lastPracticedAt ?? summary.finishedAt,
        preferredModule: sanitizeModule(preferredModule),
        preferredDuration: sanitizeDuration(preferredDuration),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(sessionRef, toSessionPayload(uid, { ...summary, id: sid }));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/sessions/${sid}`);
  }
}

export async function saveN5ProgressBucketToCloud(
  user: User,
  bucketId: N5BucketId,
  masteredIds: string[]
): Promise<void> {
  if (!user.emailVerified) return;

  const uid = user.uid;
  const userRef = doc(db, 'users', uid);
  const bucketRef = doc(db, 'users', uid, 'n5Progress', bucketId);
  const sanitizedIds = Array.from(new Set(masteredIds))
    .map((x) => String(x).trim().slice(0, 64))
    .filter((x) => x.length > 0)
    .slice(0, 1000);

  try {
    const userSnap = await getDoc(userRef);
    const batch = writeBatch(db);

    if (!userSnap.exists()) {
      batch.set(userRef, {
        uid,
        displayName: sanitizeDisplayName(user),
        totalSessions: 0,
        totalAnswered: 0,
        totalCorrect: 0,
        bestScore: 0,
        lastPracticedAt: 0,
        preferredModule: `n5_${bucketId}` as QuizModule,
        preferredDuration: 5,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(bucketRef, {
      uid,
      bucketId,
      masteredIds: sanitizedIds,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/n5Progress/${bucketId}`);
  }
}

export async function resetCloudHistoryAndStats(user: User): Promise<void> {
  if (!user.emailVerified) return;

  const uid = user.uid;
  const userRef = doc(db, 'users', uid);

  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const statsBatch = writeBatch(db);
      statsBatch.update(userRef, {
        totalSessions: 0,
        totalAnswered: 0,
        totalCorrect: 0,
        bestScore: 0,
        lastPracticedAt: 0,
        updatedAt: serverTimestamp(),
      });
      await statsBatch.commit();
    }

    // Loop paginated batch deletes so users with > 100 sessions are completely cleared
    while (true) {
      const sessionsSnap = await getDocs(
        query(collection(db, 'users', uid, 'sessions'), where('uid', '==', uid), limit(100))
      );
      if (sessionsSnap.empty) break;
      const deleteBatch = writeBatch(db);
      for (const d of sessionsSnap.docs) {
        deleteBatch.delete(d.ref);
      }
      await deleteBatch.commit();
      if (sessionsSnap.docs.length < 100) break;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/sessions`);
  }
}
