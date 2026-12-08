import 'server-only';

import { cookies } from 'next/headers';
import { adminAuth } from '@/lib/firebase-admin';
import { EMULATOR_EMAIL, USE_EMULATORS } from '@/lib/emulator';

export const COOKIE_NAME = process.env.AUTH_COOKIE_NAME ?? 'fina_session';

export type SessionUser = {
  uid: string;
  email: string;
};

type SessionOptions = {
  /**
   * Asks Google whether the session was revoked. Safer, but costs a full
   * network round trip BEFORE the page renders.
   *
   * Default false: real data is already guarded by firestore.rules per uid.
   *
   * Set true where the wait is worth it: costly APIs, or session-checking APIs.
   */
  checkRevoked?: boolean;
};

/** The one account allowed in. Emulator mode: the fake emulator account. */
export function allowedUserEmail(): string | undefined {
  return USE_EMULATORS ? EMULATOR_EMAIL : process.env.ALLOWED_USER_EMAIL;
}

/**
 * Reads the session cookie and returns the user, or null if invalid.
 *
 * The allowlist is checked HERE, not only at login: a cookie can be carried
 * elsewhere, and the Firebase email can change after the cookie was issued.
 */
export async function getSessionUser(
  { checkRevoked = false }: SessionOptions = {},
): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const raw = store.get(COOKIE_NAME)?.value;
    if (!raw) return null;

    const decoded = await adminAuth.verifySessionCookie(raw, checkRevoked);

    const allowed = allowedUserEmail();
    const email = decoded.email;
    if (!allowed || !email) return null;
    if (email.toLowerCase() !== allowed.toLowerCase()) return null;

    return { uid: decoded.uid, email };
  } catch {
    return null;
  }
}

/** Used in every API route. No valid session → throw. */
export async function requireSessionUser(): Promise<SessionUser> {
  const user = await getSessionUser({ checkRevoked: true });
  if (!user) throw new Error('UNAUTHORIZED');
  return user;
}
