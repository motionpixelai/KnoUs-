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
import {
  doc,
  enableNetwork,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createResilientFirestore(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId;
  if (typeof window === 'undefined') {
    return getFirestore(app, dbId);
  }
  try {
    // Use long-polling so proxies, mobile carriers, and embedded iframes that buffer
    // streaming WebChannel responses don't stall for 10s and drop into offline mode.
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {timeoutSeconds: 20},
        ignoreUndefinedProperties: true,
      },
      dbId
    );
  } catch {
    return getFirestore(app, dbId);
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

// Configure persistence non-blockingly at boot (never await before signInWithPopup!)
setPersistence(auth, browserLocalPersistence)
  .catch(() => setPersistence(auth, browserSessionPersistence))
  .catch(() => setPersistence(auth, inMemoryPersistence))
  .catch(() => {});

export function isTopLevelWindow(): boolean {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
}

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code?: unknown}).code || '')
      : '';
  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and tap Continue with Google again (or use Redirect Sign-In below).';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Tap "Continue with Google" to try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup is already open. Please finish it or tap Continue with Google again.';
    case 'auth/unauthorized-domain':
      return `This domain (${typeof window !== 'undefined' ? window.location.hostname : 'current site'}) is not authorized in Firebase Authentication settings.`;
    case 'auth/network-request-failed':
      return 'Network error while reaching Google Sign-In. Check your internet connection and retry.';
    case 'auth/web-storage-unsupported':
      return 'Browser storage/cookies are blocked. Enable cookies or try outside Incognito/Private mode.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'This embedded browser does not support Google popup login. Please open KnoUs directly in Chrome or Safari.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a minute and try again.';
    default: {
      const msg = err instanceof Error ? err.message : 'Google sign-in could not complete.';
      return code ? `${msg} (${code})` : msg;
    }
  }
}

export function signInWithGoogleResilient(): Promise<UserCredential> {
  // MUST invoke signInWithPopup synchronously inside the click handler (no await before it)
  // so mobile Chrome, Safari, and desktop browsers preserve user-gesture transient activation.
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithGoogleRedirectFallback(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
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

export function isFirestoreOfflineError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');
  return (
    code === 'unavailable' ||
    msg.toLowerCase().includes('the client is offline') ||
    msg.toLowerCase().includes('could not reach cloud firestore')
  );
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      try {
        await enableNetwork(db);
        await getDocFromServer(doc(db, 'test', 'connection'));
        return;
      } catch (retryError) {
        if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
        }
      }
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
