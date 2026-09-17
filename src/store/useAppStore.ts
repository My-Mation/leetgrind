"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TabId = "overview" | "suggestions" | "problems" | "settings";

interface AppState {
  username: string;
  setUsername: (u: string) => void;
  clearUsername: () => void;
  tab: TabId;
  setTab: (t: TabId) => void;
  // Auto-poll toggle
  autoPoll: boolean;
  setAutoPoll: (b: boolean) => void;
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
    }),
    {
      name: "leetgrid-store",
      partialize: (s) => ({
        username: s.username,
        autoPoll: s.autoPoll,
      }),
    }
  )
);
