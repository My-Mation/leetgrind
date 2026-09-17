"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_THEME_ID } from "@/lib/themes";

export type TabId = "overview" | "suggestions" | "problems" | "achievements" | "ai" | "settings";

interface AppState {
  username: string;
  setUsername: (u: string) => void;
  clearUsername: () => void;
  tab: TabId;
  setTab: (t: TabId) => void;
  // Auto-poll toggle
  autoPoll: boolean;
  setAutoPoll: (b: boolean) => void;
  // Theme
  themeId: string;
  setThemeId: (t: string) => void;
  // Daily target for mastery estimates (problems/day)
  dailyTarget: number;
  setDailyTarget: (n: number) => void;
  // Preset topic filter — when set, Problems tab auto-applies this topic filter
  // then clears it. Used by WeaknessAnalysisPanel to deep-link into the
  // problems list scoped to a specific topic.
  presetTopic: string | null;
  setPresetTopic: (t: string | null) => void;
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
    }),
    {
      name: "leetgrid-store",
      partialize: (s) => ({
        username: s.username,
        autoPoll: s.autoPoll,
        themeId: s.themeId,
        dailyTarget: s.dailyTarget,
      }),
    }
  )
);
