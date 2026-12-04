import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiGet, apiPatch } from "../lib/api";
import type { LearnerProfile } from "@shared/schemas/user";

interface TutorContextTarget {
  skill?: string;
  itemId?: string;
  itemTitle?: string;
  userInput?: string;
}

interface AppContextValue {
  profile: LearnerProfile | null;
  theme: "light" | "dark";
  focusMode: boolean;
  tutorOpen: boolean;
  tutorTarget: TutorContextTarget;
  toggleTheme: () => Promise<void>;
  setFocusMode: (value: boolean) => void;
  openTutor: (target?: TutorContextTarget) => void;
  closeTutor: () => void;
  refreshProfile: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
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
      // Keep default light theme when API is offline
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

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
        theme,
        focusMode,
        tutorOpen,
        tutorTarget,
        toggleTheme,
        setFocusMode,
        openTutor,
        closeTutor,
        refreshProfile,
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
