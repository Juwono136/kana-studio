# Security Specification — Kana Studio Firestore

## 1. Data Invariants

1. **Ownership & Verification Law**: All user data lives under `/users/{userId}`. Every write requires an authenticated user with `request.auth.token.email_verified == true` and `request.auth.uid == userId`.
2. **PII Isolation Law**: Email addresses are stored exclusively in `/users/{userId}/private/info` and are never written to `/users/{userId}`, `/sessions`, or `/n5Progress`, nor readable by any other authenticated user.
3. **Path Variable Hardening Law**: All document ID path segments (`userId`, `docId`, `sessionId`, `bucketId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
4. **Master Gate & Atomicity Law**: Subcollection documents under `/users/{userId}/sessions/{sessionId}` and `/users/{userId}/n5Progress/{bucketId}` cannot exist or be mutated without a valid parent `/users/{userId}` document belonging to `request.auth.uid` (verified via `existsAfter`/`getAfter` on create to support atomic batch registration + first session sync, and `exists`/`get` on update/delete/get).
5. **Anti-Update-Gap & Temporal Integrity Law**: Every create and update runs through its `isValid[Entity]()` validator, strictly checks `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, preserves immutable fields (`uid`, `createdAt`, `sessionId`, `bucketId`), and enforces `request.time` for `createdAt`/`updatedAt`.
6. **Bounded Resource Law**: Every string and list has explicit `.size()` upper bounds (`answers.size() <= 100`, `masteredIds.size() <= 1000`, `displayName.size() <= 80`) to prevent Denial-of-Wallet storage exhaustion.
7. **Zero Client-Delegated List Law**: `allow list` on `/users` and `/users/{userId}/private` is `false`. `allow list` on `/sessions` and `/n5Progress` explicitly checks `resource.data.uid == request.auth.uid` without `get()`/`exists()`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Malicious Payload / Action | Expected Result |
|---|---|---|---|---|
| 1 | Unverified Email Write | `/users/u1` (create) | Signed in with `email_verified: false` creating own profile | `PERMISSION_DENIED` |
| 2 | Cross-User Identity Spoofing | `/users/u2` (create) | Signed in as `u1` with `{ uid: "u2", ... }` | `PERMISSION_DENIED` |
| 3 | Ghost / Shadow Field Injection | `/users/u1` (create/update) | Valid profile + `{ isAdmin: true, role: "admin" }` | `PERMISSION_DENIED` |
| 4 | PII Blanket Cross-Read | `/users/u2/private/info` (get) | Signed in as `u1` reading `u2` private email | `PERMISSION_DENIED` |
| 5 | Client-Forged Timestamp | `/users/u1` (create) | `{ ..., createdAt: Timestamp(2020-01-01) }` instead of `request.time` | `PERMISSION_DENIED` |
| 6 | Immutable `createdAt` Tampering | `/users/u1` (update) | Updating `displayName` + changing `createdAt` | `PERMISSION_DENIED` |
| 7 | Path ID Poisoning (1.5KB ID) | `/users/u1/sessions/<1500 chars>` | Creating session with oversized or special-char ID (`../bad`) | `PERMISSION_DENIED` |
| 8 | Score / Math Integrity Tamper | `/users/u1/sessions/s1` | `{ totalQuestions: 10, correctCount: 9, wrongCount: 5, score: 150 }` | `PERMISSION_DENIED` |
| 9 | Unbounded Answers Exhaustion | `/users/u1/sessions/s1` | `{ ..., answers: [ ...101 items... ] }` or `[123]` | `PERMISSION_DENIED` |
| 10 | Invalid Bucket / Array Poison | `/users/u1/n5Progress/admin` | `bucketId: "admin"` or `masteredIds: [12345]` | `PERMISSION_DENIED` |
| 11 | Orphaned Subcollection Write | `/users/u1/sessions/s1` | Creating session when `/users/u1` does not exist in batch or DB | `PERMISSION_DENIED` |
| 12 | Blanket Collection Scrape | `/users` or `/users/u2/sessions` | `getDocs(collection(db, "users"))` or listing `u2` sessions as `u1` | `PERMISSION_DENIED` |
