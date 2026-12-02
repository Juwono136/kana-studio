import { User } from 'firebase/auth';

export const AUTH_SESSION_MAX_AGE_DAYS = 7;
export const AUTH_SESSION_MAX_AGE_MS = AUTH_SESSION_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
const LS_AUTH_SESSION_KEY = 'ks_auth_session_v1';

export interface StoredAuthSession {
  uid: string;
  loggedInAt: number;
  expiresAt: number;
}

export function getStoredAuthSession(expectedUid?: string): StoredAuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LS_AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.loggedInAt !== 'number' ||
      typeof parsed.expiresAt !== 'number'
    ) {
      return null;
    }
    if (expectedUid && parsed.uid !== expectedUid) {
      return null;
    }
    return {
      uid: parsed.uid,
      loggedInAt: parsed.loggedInAt,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function recordAuthSession(uid: string, loginTimestamp = Date.now()): StoredAuthSession {
  const session: StoredAuthSession = {
    uid,
    loggedInAt: loginTimestamp,
    expiresAt: loginTimestamp + AUTH_SESSION_MAX_AGE_MS,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LS_AUTH_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore if localStorage is blocked
    }
  }
  return session;
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LS_AUTH_SESSION_KEY);
  } catch {
    // Ignore
  }
}

export function evaluateAuthSession(
  user: User,
  now = Date.now()
): { expired: boolean; session: StoredAuthSession } {
  const existing = getStoredAuthSession(user.uid);
  if (existing) {
    return {
      expired: now >= existing.expiresAt,
      session: existing,
    };
  }

  // Fallback to Firebase Auth lastSignInTime if storage entry doesn't exist yet
  const parsedSignIn = user.metadata?.lastSignInTime
    ? Date.parse(user.metadata.lastSignInTime)
    : Number.NaN;
  const baselineLogin =
    Number.isFinite(parsedSignIn) && parsedSignIn > 0 && parsedSignIn <= now
      ? parsedSignIn
      : now;

  const created = recordAuthSession(user.uid, baselineLogin);
  return {
    expired: now >= created.expiresAt,
    session: created,
  };
}
