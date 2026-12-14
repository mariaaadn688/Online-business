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

function sha256Fallback(ascii: string): string {
  const bytes = new TextEncoder().encode(ascii);
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + k[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  return h.map((v) => v.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(value: string): Promise<string> {
  const normalized = value.trim().toLowerCase();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return sha256Fallback(normalized);
}

async function isAuthorizedStaticAdmin(firebaseUser: User): Promise<boolean> {
  const providerEmail =
    firebaseUser.providerData?.find((p) => Boolean(p?.email))?.email || '';
  const email = (firebaseUser.email || providerEmail).trim().toLowerCase();
  const isGoogle = firebaseUser.providerData?.some(
    (p) => p?.providerId === 'google.com',
  );
  if (!email || (!firebaseUser.emailVerified && !isGoogle)) return false;
  const hash = await sha256Hex(email);
  return hash === ADMIN_EMAIL_SHA256;
}

function extractFirebaseAuthCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code || '');
  }
  if (err instanceof Error) {
    const m = err.message.match(/\((auth\/[a-z0-9-]+)\)/i);
    if (m) return m[1];
  }
  return '';
}

function formatAuthErrorMessage(err: unknown): string {
  const code = extractFirebaseAuthCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain-kan (${host}) weli looma oggola Google Sign-In. Ku dar "${host}" gudaha Firebase Console -> Authentication -> Settings -> Authorized domains, ama ka fur app-ka link-ga rasmiga ah.`;
    case 'auth/popup-blocked':
      return 'Browser-ku wuu xiray daaqadda Google Sign-In. Fadlan oggolow popups ama ku fur app-ka daaqad cusub (New Tab) kadib mar kale isku day.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Gelitaanka Google waa la joojiyay. Fadlan mar kale riix badhanka oo dhammaystir doorashada Gmail-ka.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In kama shidna Firebase Console. Ka shid Authentication -> Sign-in method.';
    case 'auth/network-request-failed':
      return 'Xiriirka internet-ka ayaa go’an ama la gaari waayey Google. Hubi shabakadda oo mar kale isku day.';
    case 'auth/web-storage-unsupported':
      return 'Browser-kan wuxuu xannibay kaydinta cookies-ka Google Sign-In. Fadlan ku fur Chrome ama Safari caadi ah oo oggolow cookies.';
    case 'auth/too-many-requests':
      return 'Isku dayo badan ayaa dhacay. Fadlan sug daqiiqad kadibna mar kale isku day.';
    case 'auth/user-disabled':
      return 'Akoonkan waa la xannibay. Fadlan ka hubi Firebase Console.';
    default:
      return 'Gelitaanka Google wuu fashilmay. Fadlan mar kale isku day.';
  }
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

    // Handle redirect return if popup was blocked on top-level mobile browser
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
          if (extractFirebaseAuthCode(err)) {
            setAuthError(formatAuthErrorMessage(err));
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
      const code = extractFirebaseAuthCode(err);

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported'
      ) {
        let inIframe = false;
        try {
          inIframe = window.self !== window.top;
        } catch {
          inIframe = true;
        }

        if (!inIframe) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return false;
          } catch (redirectErr) {
            setAuthError(formatAuthErrorMessage(redirectErr));
            return false;
          }
        }
      }

      setAuthError(formatAuthErrorMessage(err));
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
