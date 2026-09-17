"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_THEME_ID } from "@/lib/themes";

export type TabId = "overview" | "suggestions" | "problems" | "achievements" | "settings";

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
