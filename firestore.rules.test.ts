/**
 * Security Rules TDD Suite for Kana Studio (Firebase Emulator / Rules Unit Testing)
 * Verifies all 12 Dirty Dozen adversarial payloads return PERMISSION_DENIED.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, serverTimestamp, Timestamp } from 'firebase/firestore';

let testEnv: RulesTestEnvironment;

async function runTests() {
  testEnv = await initializeTestEnvironment({
    projectId: 'kana-studio-security-test',
    firestore: {
      rules: fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  });

  const validProfile = (uid: string) => ({
    uid,
    displayName: 'Pelajar Kana',
    totalSessions: 1,
    totalAnswered: 10,
    totalCorrect: 8,
    bestScore: 80,
    lastPracticedAt: Date.now(),
    preferredModule: 'kana',
    preferredDuration: 5,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const u1Ctx = testEnv.authenticatedContext('u1', { email: 'u1@example.com', email_verified: true });
  const u1Unverified = testEnv.authenticatedContext('u1', { email: 'u1@example.com', email_verified: false });
  const u2Ctx = testEnv.authenticatedContext('u2', { email: 'u2@example.com', email_verified: true });

  // Setup valid baseline user u1 and u2
  await assertSucceeds(setDoc(doc(u1Ctx.firestore(), 'users/u1'), validProfile('u1')));
  await assertSucceeds(setDoc(doc(u2Ctx.firestore(), 'users/u2'), validProfile('u2')));
  await assertSucceeds(
    setDoc(doc(u2Ctx.firestore(), 'users/u2/private/info'), {
      uid: 'u2',
      email: 'u2@example.com',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 1. Unverified Email Write
  await assertFails(setDoc(doc(u1Unverified.firestore(), 'users/u1'), validProfile('u1')));

  // 2. Cross-User Identity Spoofing
  await assertFails(setDoc(doc(u1Ctx.firestore(), 'users/u2'), validProfile('u2')));

  // 3. Ghost / Shadow Field Injection
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u3'), {
      ...validProfile('u1'),
      isAdmin: true,
    })
  );

  // 4. PII Blanket Cross-Read
  await assertFails(getDoc(doc(u1Ctx.firestore(), 'users/u2/private/info')));

  // 5. Client-Forged Timestamp
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u1/n5Progress/vocab'), {
      uid: 'u1',
      bucketId: 'vocab',
      masteredIds: ['n5-v-1'],
      updatedAt: Timestamp.fromMillis(1577836800000),
    })
  );

  // 6. Immutable createdAt Tampering
  await assertFails(
    updateDoc(doc(u1Ctx.firestore(), 'users/u1'), {
      displayName: 'Hacker',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );

  // 7. Path ID Poisoning (oversized ID)
  const longId = 'a'.repeat(200);
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), `users/u1/sessions/${longId}`), {
      uid: 'u1',
      sessionId: longId,
      module: 'kana',
      script: 'hiragana',
      category: 'all',
      questionType: 'all',
      durationMinutes: 5,
      startedAt: 1000,
      finishedAt: 2000,
      durationSecondsUsed: 10,
      totalQuestions: 1,
      correctCount: 1,
      wrongCount: 0,
      score: 100,
      answers: [],
      createdAt: serverTimestamp(),
    })
  );

  // 8. Score / Math Integrity Tamper
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u1/sessions/sess-bad-math'), {
      uid: 'u1',
      sessionId: 'sess-bad-math',
      module: 'kana',
      script: 'hiragana',
      category: 'all',
      questionType: 'all',
      durationMinutes: 5,
      startedAt: 1000,
      finishedAt: 2000,
      durationSecondsUsed: 10,
      totalQuestions: 10,
      correctCount: 9,
      wrongCount: 5,
      score: 150,
      answers: [],
      createdAt: serverTimestamp(),
    })
  );

  // 9. Unbounded Answers Exhaustion (>100 answers)
  const tooManyAnswers = Array.from({ length: 101 }, (_, idx) => ({
    id: `q-${idx}`,
    prompt: 'あ',
    selectedAnswer: 'a',
    correctAnswer: 'a',
    isCorrect: true,
  }));
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u1/sessions/sess-too-big'), {
      uid: 'u1',
      sessionId: 'sess-too-big',
      module: 'kana',
      script: 'hiragana',
      category: 'all',
      questionType: 'all',
      durationMinutes: 5,
      startedAt: 1000,
      finishedAt: 2000,
      durationSecondsUsed: 10,
      totalQuestions: 101,
      correctCount: 101,
      wrongCount: 0,
      score: 100,
      answers: tooManyAnswers,
      createdAt: serverTimestamp(),
    })
  );

  // 10. Invalid Bucket / Array Poison
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u1/n5Progress/admin'), {
      uid: 'u1',
      bucketId: 'admin',
      masteredIds: ['ok'],
      updatedAt: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(u1Ctx.firestore(), 'users/u1/n5Progress/vocab'), {
      uid: 'u1',
      bucketId: 'vocab',
      masteredIds: [12345],
      updatedAt: serverTimestamp(),
    })
  );

  // 11. Orphaned Subcollection Write (user doc u3 doesn't exist)
  const u3Ctx = testEnv.authenticatedContext('u3', { email: 'u3@example.com', email_verified: true });
  await assertFails(
    setDoc(doc(u3Ctx.firestore(), 'users/u3/n5Progress/vocab'), {
      uid: 'u3',
      bucketId: 'vocab',
      masteredIds: [],
      updatedAt: serverTimestamp(),
    })
  );

  // 12. Blanket Collection Scrape
  await assertFails(getDocs(collection(u1Ctx.firestore(), 'users')));
  await assertFails(getDocs(query(collection(u1Ctx.firestore(), 'users/u2/sessions'), where('uid', '==', 'u2'))));

  await testEnv.cleanup();
  console.log('All 12 Dirty Dozen security assertions passed.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
