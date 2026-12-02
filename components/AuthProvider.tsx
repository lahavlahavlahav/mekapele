"use client";

// =============================================================================
// AUTH PROVIDER  (client)
// -----------------------------------------------------------------------------
// Exposes the current Firebase user, loading state, and sign-in/out actions to
// the whole app via React context. Also fetches a fresh ID token for API calls.
// =============================================================================

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import type { User } from "firebase/auth";
import {
  watchAuth,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  signOut as fbSignOut,
  getIdToken,
} from "@/lib/firebase/client";
import { useStore } from "@/lib/store";
import { track } from "@/lib/analytics";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  getToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signIn: async () => {},
  signInEmail: async () => {},
  signUpEmail: async () => {},
  signOut: async () => {},
  getToken: async () => null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub = () => {};
    try {
      unsub = watchAuth((u) => {
        setUser(u);
        setLoading(false);
        // localStorage is per-browser, not per-account - without this, a
        // second account signing in on the same device would inherit
        // whatever image/pattern the previous account left behind. No-op if
        // it's the same account that was last active here.
        useStore.getState().syncUser(u?.uid ?? null);
        if (u) {
          // Fire-and-forget: claims any guest-checkout subscription bought
          // under this email before this sign-in.
          u.getIdToken()
            .then((token) =>
              fetch("/api/auth/sync", {
                method: "POST",
                headers: { Authorization: `Bearer ${token}` },
              })
            )
            .catch(() => {});
        }
      });
    } catch {
      // Firebase not configured yet (no env vars) — run in guest-only mode.
      setLoading(false);
    }
    return () => unsub();
  }, []);

  const signIn = useCallback(async () => {
    await signInWithGoogle();
    track("login", { method: "google" });
  }, []);

  const signInEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmail(email, password);
    track("login", { method: "email" });
  }, []);

  const signUpEmail = useCallback(async (email: string, password: string) => {
    await signUpWithEmail(email, password);
    track("sign_up", { method: "email" });
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut();
  }, []);

  const getToken = useCallback(() => getIdToken(), []);

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signInEmail, signUpEmail, signOut, getToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
