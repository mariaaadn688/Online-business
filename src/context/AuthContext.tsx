import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { readJsonSafe } from '../lib/http';

export interface AdminAuthStatus {
  envConfigured: boolean;
  passwordClaimed: boolean;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  adminToken: string | null;
  isAdminAuthenticated: boolean;
  adminAuthMethod: 'password' | 'google' | null;
  adminStatus: AdminAuthStatus | null;
  authError: string | null;
  authLoading: boolean;
  refreshAdminStatus: () => Promise<void>;
  claimAdminPassword: (password: string) => Promise<boolean>;
  loginWithAdminPassword: (password: string) => Promise<boolean>;
  loginWithAdminGmail: () => Promise<boolean>;
  logoutAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthMethod, setAdminAuthMethod] = useState<'password' | 'google' | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminAuthStatus | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const adminTokenRef = useRef<string | null>(null);
  const manualLogoutRef = useRef(false);

  useEffect(() => {
    adminTokenRef.current = adminToken;
  }, [adminToken]);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth-status');
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as AdminAuthStatus;
        setAdminStatus(data);
      }
    } catch {
      // Ignore network hiccup
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && !adminTokenRef.current && !manualLogoutRef.current) {
        void (async () => {
          try {
            const idToken = await firebaseUser.getIdToken();
            const res = await fetch('/api/admin/google-login', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken }),
            });
            const contentType = res.headers.get('content-type') || '';
            if (res.ok && contentType.includes('application/json')) {
              const data = (await res.json()) as { token?: string };
              if (data.token) {
                setAdminToken(data.token);
                setAdminAuthMethod('google');
              }
            }
          } catch {
            // Silent check only on restore
          }
        })();
      }
    });
    void refreshAdminStatus();
    return unsubscribe;
  }, [refreshAdminStatus]);

  const claimAdminPassword = async (password: string): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/claim-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await readJsonSafe<{ token?: string; error?: string }>(
        res,
        'Password-ka lama dejin karin. Hubi in server-ku shaqaynayo.',
      );
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Password-ka lama dejin karin.');
        return false;
      }
      setAdminToken(data.token);
      setAdminAuthMethod('password');
      await refreshAdminStatus();
      return true;
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Xiriirka server-ka ayaa go’ay.',
      );
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithAdminPassword = async (password: string): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await readJsonSafe<{ token?: string; error?: string }>(
        res,
        'Gelitaanka maamulka wuxuu u baahan yahay server shaqaynaya.',
      );
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Password-ku wuu khaldan yahay.');
        return false;
      }
      setAdminToken(data.token);
      setAdminAuthMethod('password');
      return true;
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Xiriirka server-ka ayaa go’ay.',
      );
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithAdminGmail = async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    manualLogoutRef.current = false;
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const idToken = await credential.user.getIdToken();
      const res = await fetch('/api/admin/google-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = await readJsonSafe<{ token?: string; error?: string }>(
        res,
        'Server-ka xaqiijinta lama gaari karin goobtan.',
      );
      if (!res.ok || !data.token) {
        await signOut(auth);
        setAuthError(
          data.error || 'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
        );
        return false;
      }
      setAdminToken(data.token);
      setAdminAuthMethod('google');
      return true;
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain-kan (${host}) weli laguma darin Firebase Authorized Domains. Ku dar Firebase Console ama ku gal ADMIN Password hoose.`,
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser-ku wuu xiray daaqadda Google Sign-In. Fadlan oggolow popups ama isticmaal ADMIN Password.',
        );
      } else if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError('Gelitaanka Google waa la joojiyay. Fadlan mar kale isku day.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google Sign-In kama shidna Firebase Console. Ka shid Authentication -> Sign-in method ama isticmaal ADMIN Password.',
        );
      } else {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Khalad ayaa ka dhacay gelitaanka Google.',
        );
      }
      return false;
    } finally {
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
    setAdminAuthMethod(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        adminToken,
        isAdminAuthenticated: Boolean(adminToken),
        adminAuthMethod,
        adminStatus,
        authError,
        authLoading,
        refreshAdminStatus,
        claimAdminPassword,
        loginWithAdminPassword,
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
