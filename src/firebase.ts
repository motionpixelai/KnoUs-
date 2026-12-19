import {initializeApp} from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  UserCredential,
} from 'firebase/auth';
import {doc, getDocFromServer, getFirestore} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

// Resolve persistence cleanly before login attempts so it never races signInWithPopup
export const authPersistenceReady: Promise<void> = (async () => {
  for (const mode of [
    browserLocalPersistence,
    browserSessionPersistence,
    inMemoryPersistence,
  ]) {
    try {
      await setPersistence(auth, mode);
      return;
    } catch {
      // Try next supported persistence mode (handles mobile WebViews & strict iframes)
    }
  }
})();

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';
  switch (code) {
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site or open KnoUs in a regular Chrome tab and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Tap "Continue with Google" to try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in attempt is already open. Please finish it or try again.';
    case 'auth/unauthorized-domain':
      return `This domain (${typeof window !== 'undefined' ? window.location.hostname : 'current site'}) is not authorized in Firebase Authentication settings.`;
    case 'auth/network-request-failed':
      return 'Network error while reaching Google Sign-In. Check your internet connection and retry.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage is blocked or disabled. Enable cookies/storage or try outside Private/Incognito mode.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'This embedded browser does not support Google popup login. Please open KnoUs in Chrome or Safari.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a minute and try again.';
    default: {
      const msg = err instanceof Error ? err.message : 'Google sign-in could not complete.';
      return code ? `${msg} (${code})` : msg;
    }
  }
}

export async function signInWithGoogleResilient(): Promise<UserCredential | null> {
  await Promise.race([
    authPersistenceReady,
    new Promise<void>((resolve) => setTimeout(resolve, 1500)),
  ]);
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code?: unknown}).code || '')
        : '';
    const isTopWindow = (() => {
      try {
        return typeof window !== 'undefined' && window.self === window.top;
      } catch {
        return false;
      }
    })();
    if (
      isTopWindow &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completePendingGoogleRedirect(): Promise<void> {
  try {
    await getRedirectResult(auth);
  } catch {
    // Popup is primary; ignore redirect probe errors when no redirect occurred
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export const ADMIN_EMAIL = 'knous074@gmail.com';
export const ADMIN_EMAILS = ['knous074@gmail.com', 'kudleadgo@gmail.com'];
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.toLowerCase().trim());
}
export const FIREBASE_CONFIG = firebaseConfig;
