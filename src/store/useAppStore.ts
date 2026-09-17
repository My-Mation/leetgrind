"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_THEME_ID } from "@/lib/themes";

export type TabId = "overview" | "suggestions" | "problems" | "achievements" | "ai" | "settings";

export interface UserProfile {
  name: string;
  email: string;
  googleLoggedIn: boolean;
  primaryGoal: string;
  timeline: string;
  difficultyFocus: string;
  focusTopics: string[];
  experienceLevel: string;
}

interface AppState {
  username: string;
  setUsername: (u: string) => void;
  clearUsername: () => void;
  tab: TabId;
  setTab: (t: TabId) => void;
  autoPoll: boolean;
  setAutoPoll: (b: boolean) => void;
  themeId: string;
  setThemeId: (t: string) => void;
  dailyTarget: number;
  setDailyTarget: (n: number) => void;
  presetTopic: string | null;
  setPresetTopic: (t: string | null) => void;
  // Onboarding
  onboardingComplete: boolean;
  setOnboardingComplete: (v: boolean) => void;
  userProfile: UserProfile | null;
  setUserProfile: (p: UserProfile) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      username: "",
      setUsername: (u) => set({ username: u.trim() }),
      clearUsername: () => set({ username: "" }),
      tab: "overview",
      setTab: (t) => set({ tab: t }),
      autoPoll: true,
      setAutoPoll: (b) => set({ autoPoll: b }),
      themeId: DEFAULT_THEME_ID,
      setThemeId: (t) => set({ themeId: t }),
      dailyTarget: 2,
      setDailyTarget: (n) => set({ dailyTarget: Math.max(1, Math.min(20, n)) }),
      presetTopic: null,
      setPresetTopic: (t) => set({ presetTopic: t }),
      onboardingComplete: false,
      setOnboardingComplete: (v) => set({ onboardingComplete: v }),
      userProfile: null,
      setUserProfile: (p) => set({ userProfile: p }),
    }),
    {
      name: "leetgrid-store",
      partialize: (s) => ({
        username: s.username,
        autoPoll: s.autoPoll,
        themeId: s.themeId,
        dailyTarget: s.dailyTarget,
        onboardingComplete: s.onboardingComplete,
        userProfile: s.userProfile,
      }),
    }
  )
);
