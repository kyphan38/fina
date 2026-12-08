import 'server-only';

// ============================================================
// fina - Firebase Admin SDK
// SERVER-SIDE only. 'server-only' above keeps this file out of the client
// bundle (the build fails if anyone imports it by mistake).
// ============================================================

import { cert, getApps, getApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

import { DB_ID } from '@/lib/db-id';
import {
  EMULATOR_AUTH_HOST,
  EMULATOR_FIRESTORE_HOST,
  EMULATOR_PROJECT_ID,
  USE_EMULATORS,
} from '@/lib/emulator';

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `[firebase-admin] Missing required environment variable: ${name}. ` +
        'Add it to .env.local (local) or Vercel → Settings → Environment Variables.',
    );
  }
  return value;
}

function createAdminApp(): App {
  // With emulator hosts set, the Admin SDK trusts unsigned tokens. Only the
  // local emulator mode may set them.
  if (!USE_EMULATORS && (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST)) {
    throw new Error('[firebase-admin] Emulator host env is set outside emulator mode.');
  }
  if (getApps().length > 0) return getApp();

  if (USE_EMULATORS) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = EMULATOR_AUTH_HOST;
    process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_FIRESTORE_HOST;
    return initializeApp({ projectId: EMULATOR_PROJECT_ID });
  }

  const projectId = readEnv('FIREBASE_ADMIN_PROJECT_ID');
  const clientEmail = readEnv('FIREBASE_ADMIN_CLIENT_EMAIL');
  // The env var stores \n as two literal characters → turn them back into newlines.
  const privateKey = readEnv('FIREBASE_ADMIN_PRIVATE_KEY').replace(/\\n/g, '\n');

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });
}

export const adminApp: App = createAdminApp();
export const adminAuth: Auth = getAuth(adminApp);
export const adminDb: Firestore = getFirestore(adminApp, DB_ID);
