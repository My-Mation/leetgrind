"use client";

import { Header } from "@/components/analytics/header";
import { Footer } from "@/components/analytics/footer";
import { OverviewPanel } from "@/components/analytics/overview-panel";
import { SuggestionsPanel } from "@/components/analytics/suggestions-panel";
import { ProblemsPanel } from "@/components/analytics/problems-panel";
import { SettingsPanel } from "@/components/analytics/settings-panel";
import { AchievementsPanel } from "@/components/analytics/achievements-panel";
import { AIPage } from "@/components/analytics/ai-page";
import { UsernameSyncBar } from "@/components/analytics/username-sync-bar";
import { LeetcodeVerifyBanner } from "@/components/auth/leetcode-verify-banner";
import { useAppStore } from "@/store/useAppStore";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Sparkles, LayoutDashboard, ListTree, Settings as SettingsIcon, Trophy, BrainCircuit } from "lucide-react";

export default function Home() {
  const username = useAppStore((s) => s.username);
  const setUsername = useAppStore((s) => s.setUsername);
  const tab = useAppStore((s) => s.tab);
  const setTab = useAppStore((s) => s.setTab);

  return (
    <>
      <Header />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-6 space-y-6">
        <LeetcodeVerifyBanner />
        <UsernameSyncBar />
        {!username && (
          <div className="rounded-lg border border-primary/30 bg-card/50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-lg font-semibold flex items-center gap-2">
                <BrainCircuit className="h-5 w-5 text-primary" />
                Context-Aware DSA &amp; Interview Prep Coach
              </h1>
              <p className="text-sm text-muted-foreground">
                Sync a LeetCode username above, or launch the interactive demo to test live context-based recommendations (time budget, energy level, focus mode, and interview deadline).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setUsername("demo-candidate");
                setTab("suggestions");
              }}
              className="shrink-0 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Sparkles className="h-4 w-4" />
              Try Demo Assistant
            </button>
          </div>
        )}
        {username && (
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as any)}
            className="w-full"
          >
            <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 h-auto bg-card/50 border border-border/60">
              <TabsTrigger value="overview" className="gap-2 data-[state=active]:text-primary">
                <LayoutDashboard className="h-4 w-4" />
                <span className="hidden sm:inline">Overview</span>
                <span className="sm:hidden">Stats</span>
              </TabsTrigger>
              <TabsTrigger value="suggestions" className="gap-2 data-[state=active]:text-primary">
                <Sparkles className="h-4 w-4" />
                <span className="hidden sm:inline">Suggestions</span>
                <span className="sm:hidden">Suggest</span>
              </TabsTrigger>
              <TabsTrigger value="problems" className="gap-2 data-[state=active]:text-primary">
                <ListTree className="h-4 w-4" />
                <span className="hidden sm:inline">Problems</span>
                <span className="sm:hidden">List</span>
              </TabsTrigger>
              <TabsTrigger value="achievements" className="gap-2 data-[state=active]:text-primary">
                <Trophy className="h-4 w-4" />
                <span className="hidden sm:inline">Achievements</span>
                <span className="sm:hidden">Awards</span>
              </TabsTrigger>
              <TabsTrigger value="ai" className="gap-2 data-[state=active]:text-primary">
                <BrainCircuit className="h-4 w-4" />
                <span className="hidden sm:inline">AI Coach</span>
                <span className="sm:hidden">AI</span>
              </TabsTrigger>
              <TabsTrigger value="settings" className="gap-2 data-[state=active]:text-primary">
                <SettingsIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Settings</span>
                <span className="sm:hidden">Set</span>
              </TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-4">
              <OverviewPanel />
            </TabsContent>
            <TabsContent value="suggestions" className="mt-4">
              <SuggestionsPanel />
            </TabsContent>
            <TabsContent value="problems" className="mt-4">
              <ProblemsPanel />
            </TabsContent>
            <TabsContent value="achievements" className="mt-4">
              <AchievementsPanel />
            </TabsContent>
            <TabsContent value="ai" className="mt-4">
              <AIPage />
            </TabsContent>
            <TabsContent value="settings" className="mt-4">
              <SettingsPanel />
            </TabsContent>
          </Tabs>
        )}
      </main>
      <Footer />
    </>
  );
}
