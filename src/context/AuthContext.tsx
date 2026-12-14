import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { readJsonSafe } from '../lib/http';

const ADMIN_EMAIL_SHA256 =
  'f6a8263bf8430037b3dbd7b94b7741f3660a361abf652f2c0445ccd7badbafc6';

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function isAuthorizedStaticAdmin(firebaseUser: User): Promise<boolean> {
  const email = (firebaseUser.email || '').trim().toLowerCase();
  if (!email || !firebaseUser.emailVerified) return false;
  const hash = await sha256Hex(email);
  return hash === ADMIN_EMAIL_SHA256;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  adminToken: string | null;
  isAdminAuthenticated: boolean;
  authError: string | null;
  authLoading: boolean;
  loginWithAdminGmail: () => Promise<boolean>;
  logoutAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const adminTokenRef = useRef<string | null>(null);
  const manualLogoutRef = useRef(false);
  const loginInFlightRef = useRef(false);

  useEffect(() => {
    adminTokenRef.current = adminToken;
  }, [adminToken]);

  const exchangeGoogleAdminToken = useCallback(
    async (firebaseUser: User, silent: boolean): Promise<boolean> => {
      try {
        const idToken = await firebaseUser.getIdToken(true);
        const res = await fetch('/api/admin/google-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const contentType = res.headers.get('content-type') || '';

        // Backend API active
        if (contentType.includes('application/json')) {
          const data = await readJsonSafe<{ token?: string; error?: string }>(
            res,
            'Xaqiijinta Google way fashilantay.',
          );
          if (!res.ok || !data.token) {
            await signOut(auth).catch(() => {});
            setAdminToken(null);
            if (!silent) {
              setAuthError(
                data.error ||
                  'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
              );
            }
            return false;
          }
          setAdminToken(data.token);
          return true;
        }

        // Static-host fallback (e.g. Netlify without server.ts)
        const allowedStatic = await isAuthorizedStaticAdmin(firebaseUser);
        if (!allowedStatic) {
          await signOut(auth).catch(() => {});
          setAdminToken(null);
          if (!silent) {
            setAuthError(
              'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
            );
          }
          return false;
        }
        setAdminToken(idToken);
        return true;
      } catch {
        // Network error talking to /api/admin/google-login: fallback to Firebase user verification
        const allowedStatic = await isAuthorizedStaticAdmin(firebaseUser);
        if (allowedStatic) {
          const idToken = await firebaseUser.getIdToken().catch(() => '');
          if (idToken) {
            setAdminToken(idToken);
            return true;
          }
        }
        if (!silent) {
          setAuthError('Xiriirka xaqiijinta Google wuu go’ay. Fadlan mar kale isku day.');
        }
        return false;
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;

    // Handle redirect return if popup was blocked on mobile/webview
    void (async () => {
      try {
        const redirectResult = await getRedirectResult(auth);
        if (active && redirectResult?.user) {
          manualLogoutRef.current = false;
          loginInFlightRef.current = true;
          setAuthLoading(true);
          await exchangeGoogleAdminToken(redirectResult.user, false);
          if (active) setAuthLoading(false);
          loginInFlightRef.current = false;
        }
      } catch (err) {
        if (active) {
          setAuthLoading(false);
          loginInFlightRef.current = false;
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          if (code === 'auth/unauthorized-domain') {
            const host = typeof window !== 'undefined' ? window.location.hostname : '';
            setAuthError(
              `Domain-kan (${host}) laguma darin Firebase Authorized Domains. Ku dar Firebase Console -> Authentication -> Settings -> Authorized domains.`,
            );
          } else if (code) {
            setAuthError('Gelitaanka Google waa la dhammaystiri waayey. Fadlan mar kale isku day.');
          }
        }
      }
    })();

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (
        firebaseUser &&
        !adminTokenRef.current &&
        !manualLogoutRef.current &&
        !loginInFlightRef.current
      ) {
        void exchangeGoogleAdminToken(firebaseUser, true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [exchangeGoogleAdminToken]);

  const loginWithAdminGmail = async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    manualLogoutRef.current = false;
    loginInFlightRef.current = true;

    try {
      const credential = await signInWithPopup(auth, googleProvider);
      return await exchangeGoogleAdminToken(credential.user, false);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return false;
        } catch {
          setAuthError(
            'Browser-ku wuu xiray daaqadda Google Sign-In. Fadlan oggolow popups oo mar kale isku day.',
          );
          return false;
        }
      }

      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain-kan (${host}) weli laguma darin Firebase Authorized Domains. Ku dar Firebase Console -> Authentication -> Settings -> Authorized domains.`,
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError('Gelitaanka Google waa la joojiyay. Fadlan mar kale isku day.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google Sign-In kama shidna Firebase Console. Ka shid Authentication -> Sign-in method.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Xiriirka internet-ka ayaa go’an. Hubi shabakadda oo mar kale isku day.');
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Khalad ayaa ka dhacay gelitaanka Google.',
        );
      }
      return false;
    } finally {
      loginInFlightRef.current = false;
      setAuthLoading(false);
    }
  };

  const logoutAdmin = async () => {
    manualLogoutRef.current = true;
    setAuthError(null);
    if (adminToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // Ignore
      }
    }
    setAdminToken(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        adminToken,
        isAdminAuthenticated: Boolean(adminToken),
        authError,
        authLoading,
        loginWithAdminGmail,
        logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
