import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@krikbuzz/shared';
import { getAuth, onIdTokenChanged } from 'firebase/auth';
import {
  getClientApp,
  isFirebaseClientConfigured,
  signInWithGooglePopup,
} from '../../lib/firebase';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  googleEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
}

const STORAGE_KEY = 'krikbuzz_auth';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { token: string; user: User };
          if (parsed.token && parsed.user) {
            // Verify token is still valid (not expired after 1h)
            const res = await fetch('/api/auth/me', {
              headers: { Authorization: `Bearer ${parsed.token}` },
            });
            if (!cancelled && res.ok) {
              const data = (await res.json()) as { user: User };
              setToken(parsed.token);
              setUser(data.user);
            } else if (!cancelled && res.status === 401) {
              localStorage.removeItem(STORAGE_KEY);
            }
          }
        }
      } catch {
        // Keep stored session if offline
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw && !cancelled) {
            const parsed = JSON.parse(raw) as { token: string; user: User };
            setToken(parsed.token);
            setUser(parsed.user);
          }
        } catch {
          localStorage.removeItem(STORAGE_KEY);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    hydrate();

    // Keep Firebase ID token fresh automatically when signed in via Firebase client SDK
    let unsub = () => {};
    if (isFirebaseClientConfigured()) {
      const auth = getAuth(getClientApp());
      unsub = onIdTokenChanged(auth, async (fbUser) => {
        if (!fbUser || cancelled) return;
        try {
          const freshToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${freshToken}` },
          });
          if (res.ok && !cancelled) {
            const data = (await res.json()) as { user: User };
            setToken(freshToken);
            setUser(data.user);
            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ token: freshToken, user: data.user })
            );
          }
        } catch {
          // ignore
        }
      });
    }

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const persist = useCallback((nextToken: string, nextUser: User) => {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token: nextToken, user: nextUser }));
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Login failed');
      persist(data.token, data.user);
    },
    [persist]
  );

  const signup = useCallback(
    async (email: string, password: string, name: string) => {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Signup failed');
      persist(data.token, data.user);
    },
    [persist]
  );

  const loginWithGoogle = useCallback(async () => {
    const idToken = await signInWithGooglePopup();
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? 'Google sign-in failed');
    persist(data.token, data.user);
  }, [persist]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        googleEnabled: isFirebaseClientConfigured(),
        login,
        signup,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
