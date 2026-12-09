"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_THEME_ID } from "@/lib/themes";
import type { FocusMode, EnergyLevel } from "@/lib/suggestions";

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
  // Live Assistant Context
  availableMinutes: number;
  setAvailableMinutes: (m: number) => void;
  focusMode: FocusMode;
  setFocusMode: (m: FocusMode) => void;
  energyLevel: EnergyLevel;
  setEnergyLevel: (e: EnergyLevel) => void;
  targetDays: number;
  setTargetDays: (d: number) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      username: "My_Mation",
      setUsername: (u) => set({ username: u.trim() }),
      clearUsername: () => set({ username: "" }),
      tab: "suggestions",
      setTab: (t) => set({ tab: t }),
      autoPoll: true,
      setAutoPoll: (b) => set({ autoPoll: b }),
      themeId: DEFAULT_THEME_ID,
      setThemeId: (t) => set({ themeId: t }),
      dailyTarget: 2,
      setDailyTarget: (n) => set({ dailyTarget: Math.max(1, Math.min(20, n)) }),
      presetTopic: null,
      setPresetTopic: (t) => set({ presetTopic: t }),
      onboardingComplete: true,
      setOnboardingComplete: (v) => set({ onboardingComplete: v }),
      userProfile: {
        name: "Debargha Sarkar",
        email: "debarghasarkar175@gmail.com",
        googleLoggedIn: true,
        primaryGoal: "interview",
        timeline: "3m",
        difficultyFocus: "balanced",
        focusTopics: [],
        experienceLevel: "intermediate",
      },
      setUserProfile: (p) => set({ userProfile: p }),
      availableMinutes: 45,
      setAvailableMinutes: (m) => set({ availableMinutes: m }),
      focusMode: "interview-sprint",
      setFocusMode: (m) => set({ focusMode: m }),
      energyLevel: "medium",
      setEnergyLevel: (e) => set({ energyLevel: e }),
      targetDays: 14,
      setTargetDays: (d) => set({ targetDays: Math.max(1, Math.min(365, d)) }),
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
        availableMinutes: s.availableMinutes,
        focusMode: s.focusMode,
        energyLevel: s.energyLevel,
        targetDays: s.targetDays,
      }),
    }
  )
);
