import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiGet, apiPatch, apiPost, apiPut, setCsrfToken, setUnauthorizedHandler } from "../lib/api";
import type { BilingualMode } from "@shared/schemas/bilingual";
import type { LearnerProfile } from "@shared/schemas/user";

interface TutorContextTarget {
  skill?: string;
  itemId?: string;
  itemTitle?: string;
  userInput?: string;
}

export interface AuthState {
  loading: boolean;
  authRequired: boolean;
  configured: boolean;
  authenticated: boolean;
  username: string | null;
}

interface AppContextValue {
  profile: LearnerProfile | null;
  authStatus: AuthState;
  theme: "light" | "dark";
  bilingualMode: BilingualMode;
  beginnerSupport: boolean;
  focusMode: boolean;
  tutorOpen: boolean;
  tutorTarget: TutorContextTarget;
  toggleTheme: () => Promise<void>;
  setBilingualMode: (mode: BilingualMode) => Promise<void>;
  setBeginnerSupport: (enabled: boolean) => Promise<void>;
  setFocusMode: (value: boolean) => void;
  openTutor: (target?: TutorContextTarget) => void;
  closeTutor: () => void;
  refreshProfile: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthState>({
    loading: true,
    authRequired: false,
    configured: true,
    authenticated: true,
    username: null,
  });
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [bilingualMode, setBilingualModeState] = useState<BilingualMode>(() => {
    try {
      const saved = localStorage.getItem("ielts_bilingual_mode");
      if (saved === "bilingual" || saved === "on_demand" || saved === "independent" || saved === "exam") {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return "on_demand";
  });
  const [beginnerSupport, setBeginnerSupportState] = useState<boolean>(() => {
    try {
      return localStorage.getItem("ielts_beginner_support") === "true";
    } catch {
      return false;
    }
  });
  const [focusMode, setFocusMode] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorTarget, setTutorTarget] = useState<TutorContextTarget>({});

  const refreshProfile = useCallback(async () => {
    try {
      const [res, prefs] = await Promise.all([
        apiGet<{ profile: LearnerProfile }>("/api/user/profile"),
        apiGet<{ bilingualMode?: BilingualMode; beginnerSupport?: boolean }>(
          "/api/user/preferences",
        ).catch(() => null),
      ]);
      setProfile(res.profile);
      setTheme(res.profile.theme);
      document.documentElement.setAttribute("data-theme", res.profile.theme);
      if (prefs?.bilingualMode) {
        setBilingualModeState(prefs.bilingualMode);
        try {
          localStorage.setItem("ielts_bilingual_mode", prefs.bilingualMode);
        } catch {
          // ignore
        }
      }
      if (typeof prefs?.beginnerSupport === "boolean") {
        setBeginnerSupportState(prefs.beginnerSupport);
        try {
          localStorage.setItem("ielts_beginner_support", String(prefs.beginnerSupport));
        } catch {
          // ignore
        }
      }
    } catch {
      // Keep default theme if request fails
    }
  }, []);

  const bootstrapAuth = useCallback(async () => {
    try {
      const status = await apiGet<{
        authRequired: boolean;
        configured: boolean;
        authenticated: boolean;
        username: string | null;
        csrfToken: string | null;
      }>("/api/auth/status");

      setCsrfToken(status.csrfToken ?? null);
      setAuthStatus({
        loading: false,
        authRequired: status.authRequired,
        configured: status.configured,
        authenticated: status.authenticated,
        username: status.username,
      });

      if (!status.authRequired || status.authenticated) {
        await refreshProfile();
      }
    } catch {
      setAuthStatus((prev) => ({ ...prev, loading: false }));
    }
  }, [refreshProfile]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCsrfToken(null);
      setProfile(null);
      setAuthStatus((prev) => ({
        ...prev,
        loading: false,
        authRequired: true,
        authenticated: false,
        username: null,
      }));
    });
    bootstrapAuth();
    return () => setUnauthorizedHandler(null);
  }, [bootstrapAuth]);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await apiPost<{
        authenticated: boolean;
        username: string | null;
        csrfToken: string | null;
      }>("/api/auth/login", { username, password });

      setCsrfToken(res.csrfToken ?? null);
      setAuthStatus({
        loading: false,
        authRequired: true,
        configured: true,
        authenticated: res.authenticated,
        username: res.username,
      });
      if (res.authenticated) {
        await refreshProfile();
      }
    },
    [refreshProfile],
  );

  const logout = useCallback(async () => {
    try {
      await apiPost("/api/auth/logout", {});
    } finally {
      setCsrfToken(null);
      setProfile(null);
      setAuthStatus((prev) => ({
        ...prev,
        authenticated: false,
        username: null,
      }));
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try {
      const res = await apiPatch<{ profile: LearnerProfile }>("/api/user/profile", { theme: next });
      setProfile(res.profile);
    } catch {
      // local visual toggle still applies
    }
  }, [theme]);

  const setBilingualMode = useCallback(async (mode: BilingualMode) => {
    setBilingualModeState(mode);
    try {
      localStorage.setItem("ielts_bilingual_mode", mode);
    } catch {
      // ignore
    }
    try {
      await apiPut("/api/user/preferences", { bilingualMode: mode });
    } catch {
      // local setting still applies
    }
  }, []);

  const setBeginnerSupport = useCallback(async (enabled: boolean) => {
    setBeginnerSupportState(enabled);
    try {
      localStorage.setItem("ielts_beginner_support", String(enabled));
    } catch {
      // ignore
    }
    try {
      await apiPut("/api/user/preferences", { beginnerSupport: enabled });
    } catch {
      // local setting still applies
    }
  }, []);

  const openTutor = useCallback((target?: TutorContextTarget) => {
    if (target) setTutorTarget(target);
    setTutorOpen(true);
  }, []);

  const closeTutor = useCallback(() => setTutorOpen(false), []);

  return (
    <AppContext.Provider
      value={{
        profile,
        authStatus,
        theme,
        bilingualMode,
        beginnerSupport,
        focusMode,
        tutorOpen,
        tutorTarget,
        toggleTheme,
        setBilingualMode,
        setBeginnerSupport,
        setFocusMode,
        openTutor,
        closeTutor,
        refreshProfile,
        login,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
