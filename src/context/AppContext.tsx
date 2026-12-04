import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiGet, apiPatch, apiPost, setCsrfToken, setUnauthorizedHandler } from "../lib/api";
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
  focusMode: boolean;
  tutorOpen: boolean;
  tutorTarget: TutorContextTarget;
  toggleTheme: () => Promise<void>;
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
  const [focusMode, setFocusMode] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorTarget, setTutorTarget] = useState<TutorContextTarget>({});

  const refreshProfile = useCallback(async () => {
    try {
      const res = await apiGet<{ profile: LearnerProfile }>("/api/user/profile");
      setProfile(res.profile);
      setTheme(res.profile.theme);
      document.documentElement.setAttribute("data-theme", res.profile.theme);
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
        focusMode,
        tutorOpen,
        tutorTarget,
        toggleTheme,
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
