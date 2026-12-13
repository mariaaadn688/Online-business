import { getAnalytics, isSupported } from 'firebase/analytics';
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: 'AIzaSyD5NUQMF1WHJQgg_J00W-jgGWM0Kd1puss',
  authDomain: 'online-business-ec249.firebaseapp.com',
  projectId: 'online-business-ec249',
  storageBucket: 'online-business-ec249.firebasestorage.app',
  messagingSenderId: '164529657848',
  appId: '1:164529657848:web:dcfbf5b23236c5bb68680d',
  measurementId: 'G-1MRWNX28F0',
};

const app = initializeApp(firebaseConfig);

const isOwnDomain =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.includes('online-business-ec249'));

const authApp = isOwnDomain
  ? app
  : initializeApp(
      {
        apiKey: appletFirebaseConfig.apiKey,
        authDomain: appletFirebaseConfig.authDomain,
        projectId: appletFirebaseConfig.projectId,
        storageBucket: appletFirebaseConfig.storageBucket,
        messagingSenderId: appletFirebaseConfig.messagingSenderId,
        appId: appletFirebaseConfig.appId,
      },
      'aistudio-auth',
    );

export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
});
export const auth = getAuth(authApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

void isSupported()
  .then((supported) => {
    if (supported) {
      getAnalytics(app);
    }
  })
  .catch(() => {
    // Analytics unavailable in restricted browser contexts
  });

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
  path: string | null,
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

let firestoreCheckPromise: Promise<boolean> | null = null;

/**
 * Checks via our server endpoint whether the (default) Firestore database exists
 * on the user's Firebase project, avoiding browser console 404s or 10s SDK timeouts
 * if Firestore has not been provisioned yet in the Firebase Console.
 */
export async function checkFirestoreAvailable(): Promise<boolean> {
  if (firestoreCheckPromise) {
    return firestoreCheckPromise;
  }

  firestoreCheckPromise = (async () => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);
      const res = await fetch('/api/firebase-status', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) return false;
      const body = (await res.json()) as { firestoreAvailable?: boolean };
      return Boolean(body.firestoreAvailable);
    } catch {
      return false;
    }
  })();

  return firestoreCheckPromise;
}
