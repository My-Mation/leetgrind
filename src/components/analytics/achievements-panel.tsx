"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import {
  Trophy, Flame, Brain, Star, Target, Award, Layers, Zap, Crown,
  Shield, Medal, Rocket, Calendar, TrendingUp,
  Lock, CheckCircle2, Diamond, Search, Network,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ---------- Achievement definitions ----------

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: any;
  tier: "bronze" | "silver" | "gold" | "platinum";
  category: string;
  check: (ctx: AchievementCtx) => boolean;
  progress: (ctx: AchievementCtx) => { current: number; target: number; label: string };
}

interface AchievementCtx {
  total: number;
  easy: number;
  medium: number;
  hard: number;
  ranking: number | null;
  reputation: number;
  streak: number;
  totalActiveDays: number;
  topicsTouched: number;
  topicBadges: Array<{ slug: string; tagName: string; problemsSolved: number; level?: string }>;
  recent: Array<{ slug: string }>;
}

export const ACHIEVEMENTS: Achievement[] = [
  // ---------- SOLVE MILESTONES ----------
  { id: "first-solve", name: "First Steps", description: "Solve your first problem", icon: Rocket, tier: "bronze", category: "Solve Milestones",
    check: (c) => c.total >= 1, progress: (c) => ({ current: c.total, target: 1, label: "problems solved" }) },
  { id: "ten-solves", name: "Getting Started", description: "Solve 10 problems", icon: Zap, tier: "bronze", category: "Solve Milestones",
    check: (c) => c.total >= 10, progress: (c) => ({ current: c.total, target: 10, label: "problems solved" }) },
  { id: "fifty-solves", name: "Half Century", description: "Solve 50 problems", icon: Star, tier: "bronze", category: "Solve Milestones",
    check: (c) => c.total >= 50, progress: (c) => ({ current: c.total, target: 50, label: "problems solved" }) },
  { id: "century", name: "Centurion", description: "Solve 100 problems", icon: Medal, tier: "silver", category: "Solve Milestones",
    check: (c) => c.total >= 100, progress: (c) => ({ current: c.total, target: 100, label: "problems solved" }) },
  { id: "double-century", name: "Double Century", description: "Solve 200 problems", icon: Trophy, tier: "silver", category: "Solve Milestones",
    check: (c) => c.total >= 200, progress: (c) => ({ current: c.total, target: 200, label: "problems solved" }) },
  { id: "five-hundred", name: "500 Club", description: "Solve 500 problems", icon: Crown, tier: "gold", category: "Solve Milestones",
    check: (c) => c.total >= 500, progress: (c) => ({ current: c.total, target: 500, label: "problems solved" }) },
  { id: "thousand", name: "Four-Digit", description: "Solve 1000 problems", icon: Crown, tier: "platinum", category: "Solve Milestones",
    check: (c) => c.total >= 1000, progress: (c) => ({ current: c.total, target: 1000, label: "problems solved" }) },
  { id: "two-thousand", name: "2000 Club", description: "Solve 2000 problems", icon: Diamond, tier: "platinum", category: "Solve Milestones",
    check: (c) => c.total >= 2000, progress: (c) => ({ current: c.total, target: 2000, label: "problems solved" }) },

  // ---------- EASY MASTERS ----------
  { id: "first-easy", name: "First Easy", description: "Solve your first EASY problem", icon: Target, tier: "bronze", category: "Easy Masters",
    check: (c) => c.easy >= 1, progress: (c) => ({ current: c.easy, target: 1, label: "easy solved" }) },
  { id: "easy-picker", name: "Easy Picker", description: "Solve 10 easy problems", icon: Target, tier: "bronze", category: "Easy Masters",
    check: (c) => c.easy >= 10, progress: (c) => ({ current: c.easy, target: 10, label: "easy solved" }) },
  { id: "easy-champion", name: "Easy Champion", description: "Solve 50 easy problems", icon: Target, tier: "silver", category: "Easy Masters",
    check: (c) => c.easy >= 50, progress: (c) => ({ current: c.easy, target: 50, label: "easy solved" }) },
  { id: "easy-master", name: "Easy Master", description: "Solve 100 easy problems", icon: Target, tier: "gold", category: "Easy Masters",
    check: (c) => c.easy >= 100, progress: (c) => ({ current: c.easy, target: 100, label: "easy solved" }) },
  { id: "easy-legend", name: "Easy Legend", description: "Solve 200 easy problems", icon: Target, tier: "platinum", category: "Easy Masters",
    check: (c) => c.easy >= 200, progress: (c) => ({ current: c.easy, target: 200, label: "easy solved" }) },

  // ---------- MEDIUM MASTERS ----------
  { id: "first-medium", name: "First Medium", description: "Solve your first MEDIUM problem", icon: TrendingUp, tier: "bronze", category: "Medium Masters",
    check: (c) => c.medium >= 1, progress: (c) => ({ current: c.medium, target: 1, label: "medium solved" }) },
  { id: "medium-picker", name: "Medium Picker", description: "Solve 10 medium problems", icon: TrendingUp, tier: "bronze", category: "Medium Masters",
    check: (c) => c.medium >= 10, progress: (c) => ({ current: c.medium, target: 10, label: "medium solved" }) },
  { id: "medium-champion", name: "Medium Champion", description: "Solve 50 medium problems", icon: TrendingUp, tier: "silver", category: "Medium Masters",
    check: (c) => c.medium >= 50, progress: (c) => ({ current: c.medium, target: 50, label: "medium solved" }) },
  { id: "medium-master", name: "Medium Master", description: "Solve 100 medium problems", icon: TrendingUp, tier: "gold", category: "Medium Masters",
    check: (c) => c.medium >= 100, progress: (c) => ({ current: c.medium, target: 100, label: "medium solved" }) },
  { id: "medium-legend", name: "Medium Legend", description: "Solve 200 medium problems", icon: TrendingUp, tier: "platinum", category: "Medium Masters",
    check: (c) => c.medium >= 200, progress: (c) => ({ current: c.medium, target: 200, label: "medium solved" }) },

  // ---------- HARD MASTERS ----------
  { id: "first-hard", name: "Hardened", description: "Solve your first HARD problem", icon: Flame, tier: "silver", category: "Hard Masters",
    check: (c) => c.hard >= 1, progress: (c) => ({ current: c.hard, target: 1, label: "hard solved" }) },
  { id: "ten-hards", name: "Hardcore", description: "Solve 10 hard problems", icon: Flame, tier: "gold", category: "Hard Masters",
    check: (c) => c.hard >= 10, progress: (c) => ({ current: c.hard, target: 10, label: "hard solved" }) },
  { id: "fifty-hards", name: "Hard Master", description: "Solve 50 hard problems", icon: Flame, tier: "platinum", category: "Hard Masters",
    check: (c) => c.hard >= 50, progress: (c) => ({ current: c.hard, target: 50, label: "hard solved" }) },
  { id: "hundred-hards", name: "Hard Legend", description: "Solve 100 hard problems", icon: Flame, tier: "platinum", category: "Hard Masters",
    check: (c) => c.hard >= 100, progress: (c) => ({ current: c.hard, target: 100, label: "hard solved" }) },

  // ---------- TOPIC COVERAGE ----------
  { id: "topic-explorer", name: "Topic Explorer", description: "Touch 10 different topics", icon: Layers, tier: "bronze", category: "Topic Coverage",
    check: (c) => c.topicsTouched >= 10, progress: (c) => ({ current: c.topicsTouched, target: 10, label: "topics touched" }) },
  { id: "topic-polyglot", name: "Polyglot", description: "Touch 20 different topics", icon: Layers, tier: "silver", category: "Topic Coverage",
    check: (c) => c.topicsTouched >= 20, progress: (c) => ({ current: c.topicsTouched, target: 20, label: "topics touched" }) },
  { id: "topic-comprehensive", name: "Comprehensive", description: "Touch 30 different topics", icon: Brain, tier: "gold", category: "Topic Coverage",
    check: (c) => c.topicsTouched >= 30, progress: (c) => ({ current: c.topicsTouched, target: 30, label: "topics touched" }) },
  { id: "topic-renaissance", name: "Renaissance", description: "Touch 50 different topics", icon: Brain, tier: "platinum", category: "Topic Coverage",
    check: (c) => c.topicsTouched >= 50, progress: (c) => ({ current: c.topicsTouched, target: 50, label: "topics touched" }) },
  { id: "topic-polymath", name: "Polymath", description: "Touch 80 different topics", icon: Brain, tier: "platinum", category: "Topic Coverage",
    check: (c) => c.topicsTouched >= 80, progress: (c) => ({ current: c.topicsTouched, target: 80, label: "topics touched" }) },

  // ---------- TOPIC MASTERY ----------
  { id: "topic-master", name: "Topic Master", description: "Solve 30+ in any single topic", icon: Award, tier: "gold", category: "Topic Mastery",
    check: (c) => c.topicBadges.some((t) => t.problemsSolved >= 30),
    progress: (c) => ({ current: Math.max(0, ...c.topicBadges.map((t) => t.problemsSolved)), target: 30, label: "max solves in one topic" }) },
  { id: "topic-grandmaster", name: "Grandmaster", description: "Solve 50+ in any single topic", icon: Crown, tier: "platinum", category: "Topic Mastery",
    check: (c) => c.topicBadges.some((t) => t.problemsSolved >= 50),
    progress: (c) => ({ current: Math.max(0, ...c.topicBadges.map((t) => t.problemsSolved)), target: 50, label: "max solves in one topic" }) },
  { id: "multi-master", name: "Multi-Master", description: "Solve 30+ in 3 different topics", icon: Crown, tier: "platinum", category: "Topic Mastery",
    check: (c) => c.topicBadges.filter((t) => t.problemsSolved >= 30).length >= 3,
    progress: (c) => ({ current: c.topicBadges.filter((t) => t.problemsSolved >= 30).length, target: 3, label: "topics with 30+ solves" }) },
  { id: "poly-master", name: "Poly-Master", description: "Solve 30+ in 5 different topics", icon: Crown, tier: "platinum", category: "Topic Mastery",
    check: (c) => c.topicBadges.filter((t) => t.problemsSolved >= 30).length >= 5,
    progress: (c) => ({ current: c.topicBadges.filter((t) => t.problemsSolved >= 30).length, target: 5, label: "topics with 30+ solves" }) },
  { id: "topic-omnimaster", name: "Omnimaster", description: "Solve 50+ in 5 different topics", icon: Crown, tier: "platinum", category: "Topic Mastery",
    check: (c) => c.topicBadges.filter((t) => t.problemsSolved >= 50).length >= 5,
    progress: (c) => ({ current: c.topicBadges.filter((t) => t.problemsSolved >= 50).length, target: 5, label: "topics with 50+ solves" }) },

  // ---------- STREAKS ----------
  { id: "daily-grind", name: "Daily Grind", description: "Maintain a 3-day streak", icon: Flame, tier: "bronze", category: "Streaks",
    check: (c) => c.streak >= 3, progress: (c) => ({ current: c.streak, target: 3, label: "day streak" }) },
  { id: "week-warrior", name: "Week Warrior", description: "Maintain a 7-day streak", icon: Flame, tier: "silver", category: "Streaks",
    check: (c) => c.streak >= 7, progress: (c) => ({ current: c.streak, target: 7, label: "day streak" }) },
  { id: "marathon", name: "Marathon", description: "Maintain a 30-day streak", icon: Flame, tier: "gold", category: "Streaks",
    check: (c) => c.streak >= 30, progress: (c) => ({ current: c.streak, target: 30, label: "day streak" }) },
  { id: "unstoppable", name: "Unstoppable", description: "Maintain a 100-day streak", icon: Flame, tier: "platinum", category: "Streaks",
    check: (c) => c.streak >= 100, progress: (c) => ({ current: c.streak, target: 100, label: "day streak" }) },

  // ---------- ACTIVITY ----------
  { id: "active-week", name: "Active Week", description: "Be active on 7 different days", icon: Calendar, tier: "bronze", category: "Activity",
    check: (c) => c.totalActiveDays >= 7, progress: (c) => ({ current: c.totalActiveDays, target: 7, label: "active days" }) },
  { id: "active-month", name: "Active Month", description: "Be active on 30 different days", icon: Calendar, tier: "silver", category: "Activity",
    check: (c) => c.totalActiveDays >= 30, progress: (c) => ({ current: c.totalActiveDays, target: 30, label: "active days" }) },
  { id: "active-year", name: "Active Year", description: "Be active on 365 different days", icon: Calendar, tier: "platinum", category: "Activity",
    check: (c) => c.totalActiveDays >= 365, progress: (c) => ({ current: c.totalActiveDays, target: 365, label: "active days" }) },

  // ---------- REPUTATION ----------
  { id: "reputed", name: "Reputed", description: "Reach 10 reputation", icon: Star, tier: "bronze", category: "Reputation",
    check: (c) => c.reputation >= 10, progress: (c) => ({ current: c.reputation, target: 10, label: "reputation" }) },
  { id: "prominent", name: "Prominent", description: "Reach 100 reputation", icon: Star, tier: "silver", category: "Reputation",
    check: (c) => c.reputation >= 100, progress: (c) => ({ current: c.reputation, target: 100, label: "reputation" }) },
  { id: "famous", name: "Famous", description: "Reach 500 reputation", icon: Star, tier: "gold", category: "Reputation",
    check: (c) => c.reputation >= 500, progress: (c) => ({ current: c.reputation, target: 500, label: "reputation" }) },

  // ---------- RANKING ----------
  { id: "ranking-1m", name: "Climber", description: "Reach top 1,000,000 ranking", icon: Target, tier: "bronze", category: "Ranking",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 1_000_000,
    progress: (c) => ({ current: c.ranking ? Math.max(0, 2_000_000 - c.ranking) : 0, target: 1_000_000, label: "climb from 2M" }) },
  { id: "ranking-500k", name: "Top 500K", description: "Reach top 500,000 ranking", icon: Trophy, tier: "silver", category: "Ranking",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 500_000,
    progress: (c) => ({ current: c.ranking ? Math.max(0, 1_000_000 - c.ranking) : 0, target: 500_000, label: "climb from 1M" }) },
  { id: "ranking-100k", name: "Top 100K", description: "Reach top 100,000 ranking", icon: Trophy, tier: "gold", category: "Ranking",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 100_000,
    progress: (c) => ({ current: c.ranking ? Math.max(0, 200_000 - c.ranking) : 0, target: 100_000, label: "climb from 200K" }) },
  { id: "ranking-10k", name: "Elite", description: "Reach top 10,000 ranking", icon: Crown, tier: "platinum", category: "Ranking",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 10_000,
    progress: (c) => ({ current: c.ranking ? Math.max(0, 20_000 - c.ranking) : 0, target: 10_000, label: "climb from 20K" }) },

  // ---------- BALANCE ----------
  { id: "well-rounded", name: "Well-Rounded", description: "Solve at least 1 of each difficulty", icon: Shield, tier: "silver", category: "Balance",
    check: (c) => c.easy >= 1 && c.medium >= 1 && c.hard >= 1,
    progress: (c) => ({ current: Math.min(c.easy, c.medium, c.hard), target: 1, label: "min across difficulties" }) },
  { id: "balanced", name: "Balanced", description: "Solve 10+ of each difficulty", icon: Shield, tier: "gold", category: "Balance",
    check: (c) => c.easy >= 10 && c.medium >= 10 && c.hard >= 10,
    progress: (c) => ({ current: Math.min(c.easy, c.medium, c.hard), target: 10, label: "min across difficulties" }) },
  { id: "perfectly-balanced", name: "Perfectly Balanced", description: "Solve 50+ of each difficulty", icon: Shield, tier: "platinum", category: "Balance",
    check: (c) => c.easy >= 50 && c.medium >= 50 && c.hard >= 50,
    progress: (c) => ({ current: Math.min(c.easy, c.medium, c.hard), target: 50, label: "min across difficulties" }) },

  // ---------- TOPIC SPECIALISTS ----------
  { id: "array-specialist", name: "Array Specialist", description: "Solve 50+ Array problems", icon: Layers, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "array")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "array")?.problemsSolved ?? 0, target: 50, label: "array solves" }) },
  { id: "string-specialist", name: "String Specialist", description: "Solve 50+ String problems", icon: Layers, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "string")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "string")?.problemsSolved ?? 0, target: 50, label: "string solves" }) },
  { id: "math-specialist", name: "Math Specialist", description: "Solve 50+ Math problems", icon: Layers, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "math")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "math")?.problemsSolved ?? 0, target: 50, label: "math solves" }) },
  { id: "hash-specialist", name: "Hash Table Specialist", description: "Solve 50+ Hash Table problems", icon: Layers, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "hash-table")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "hash-table")?.problemsSolved ?? 0, target: 50, label: "hash table solves" }) },
  { id: "dp-specialist", name: "DP Specialist", description: "Solve 50+ Dynamic Programming problems", icon: Brain, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "dynamic-programming")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "dynamic-programming")?.problemsSolved ?? 0, target: 50, label: "DP solves" }) },
  { id: "tree-specialist", name: "Tree Specialist", description: "Solve 50+ Tree problems", icon: Brain, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "tree")?.problemsSolved ?? 0) >= 50,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "tree")?.problemsSolved ?? 0, target: 50, label: "tree solves" }) },
  { id: "graph-specialist", name: "Graph Specialist", description: "Solve 30+ Graph problems", icon: Network, tier: "gold", category: "Topic Specialists",
    check: (c) => (c.topicBadges.find((t) => t.slug === "graph")?.problemsSolved ?? 0) >= 30,
    progress: (c) => ({ current: c.topicBadges.find((t) => t.slug === "graph")?.problemsSolved ?? 0, target: 30, label: "graph solves" }) },

  // ---------- DEDICATION ----------
  { id: "first-blood", name: "First Blood", description: "Solve your first problem of any difficulty", icon: Zap, tier: "bronze", category: "Dedication",
    check: (c) => c.total >= 1, progress: (c) => ({ current: c.total, target: 1, label: "problems solved" }) },
  { id: "consistent", name: "Consistent", description: "Maintain a 7-day active streak", icon: Calendar, tier: "silver", category: "Dedication",
    check: (c) => c.totalActiveDays >= 7, progress: (c) => ({ current: c.totalActiveDays, target: 7, label: "active days" }) },
  { id: "dedicated", name: "Dedicated", description: "Be active on 50 different days", icon: Calendar, tier: "gold", category: "Dedication",
    check: (c) => c.totalActiveDays >= 50, progress: (c) => ({ current: c.totalActiveDays, target: 50, label: "active days" }) },
  { id: "devoted", name: "Devoted", description: "Be active on 200 different days", icon: Calendar, tier: "platinum", category: "Dedication",
    check: (c) => c.totalActiveDays >= 200, progress: (c) => ({ current: c.totalActiveDays, target: 200, label: "active days" }) },
];

const CATEGORY_ORDER = [
  "Solve Milestones",
  "Easy Masters",
  "Medium Masters",
  "Hard Masters",
  "Topic Coverage",
  "Topic Mastery",
  "Topic Specialists",
  "Streaks",
  "Activity",
  "Dedication",
  "Reputation",
  "Ranking",
  "Balance",
];

const TIER_TO_LEVEL: Record<string, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
  platinum: 4,
};

const TIER_ORDER = { bronze: 0, silver: 1, gold: 2, platinum: 3 };

export function AchievementsPanel() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "unlocked" | "locked">("all");

  const { byCategory, totalUnlocked, totalPossible, completionPct } = useMemo(() => {
    if (!profile.data) {
      return {
        byCategory: new Map<string, Achievement[]>(),
        totalUnlocked: 0,
        totalPossible: ACHIEVEMENTS.length,
        completionPct: 0,
      };
    }
    const d = profile.data;
    const ctx: AchievementCtx = {
      total: d.stats.total,
      easy: d.stats.easy,
      medium: d.stats.medium,
      hard: d.stats.hard,
      ranking: d.ranking,
      reputation: d.reputation,
      streak: d.streak,
      totalActiveDays: d.totalActiveDays,
      topicsTouched: d.topicBadges.length,
      topicBadges: d.topicBadges,
      recent: d.recent,
    };
    const byCategory = new Map<string, Achievement[]>();
    for (const a of ACHIEVEMENTS) {
      const list = byCategory.get(a.category) ?? [];
      list.push(a);
      byCategory.set(a.category, list);
    }
    // Sort each category by tier then by target
    for (const [cat, list] of byCategory) {
      list.sort((a, b) => {
        const t = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
        if (t !== 0) return t;
        return (a.progress(ctx).target) - (b.progress(ctx).target);
      });
      byCategory.set(cat, list);
    }
    const totalUnlocked = ACHIEVEMENTS.filter((a) => a.check(ctx)).length;
    return {
      byCategory,
      totalUnlocked,
      totalPossible: ACHIEVEMENTS.length,
      completionPct: (totalUnlocked / ACHIEVEMENTS.length) * 100,
    };
  }, [profile.data]);

  if (!username) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Trophy className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <div className="font-mono-num text-lg text-muted-foreground">
          sync a profile to unlock achievements
        </div>
      </div>
    );
  }

  if (profile.isLoading) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardContent className="p-6">
          <div className="h-32 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardContent className="p-6">
          <div className="font-mono-num text-sm text-muted-foreground">
            profile not loaded — sync your username above
          </div>
        </CardContent>
      </Card>
    );
  }

  const ctx: AchievementCtx = {
    total: profile.data.stats.total,
    easy: profile.data.stats.easy,
    medium: profile.data.stats.medium,
    hard: profile.data.stats.hard,
    ranking: profile.data.ranking,
    reputation: profile.data.reputation,
    streak: profile.data.streak,
    totalActiveDays: profile.data.totalActiveDays,
    topicsTouched: profile.data.topicBadges.length,
    topicBadges: profile.data.topicBadges,
    recent: profile.data.recent,
  };

  // Search + filter (computed inline — hooks must run unconditionally)
  const q = query.trim().toLowerCase();
  const isFiltering = q.length > 0 || statusFilter !== "all";
  const filteredAchievements = isFiltering
    ? ACHIEVEMENTS.filter((a) => {
        if (q && !a.name.toLowerCase().includes(q) && !a.description.toLowerCase().includes(q) && !a.category.toLowerCase().includes(q)) {
          return false;
        }
        if (statusFilter === "unlocked" && !a.check(ctx)) return false;
        if (statusFilter === "locked" && a.check(ctx)) return false;
        return true;
      }).sort((a, b) => {
        // Sort: unlocked first, then by tier, then by target
        const ua = a.check(ctx) ? 0 : 1;
        const ub = b.check(ctx) ? 0 : 1;
        if (ua !== ub) return ua - ub;
        const t = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
        if (t !== 0) return t;
        return a.progress(ctx).target - b.progress(ctx).target;
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <Card className="bg-card/40 border-border/60">
        <CardContent className="p-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-primary" />
            <div>
              <div className="font-mono-num text-sm font-semibold">
                {totalUnlocked} / {totalPossible} unlocked
              </div>
              <div className="text-[10px] text-muted-foreground font-mono-num">
                {completionPct.toFixed(0)}% complete · {totalPossible - totalUnlocked} remaining
              </div>
            </div>
          </div>
          <div className="flex-1 max-w-xs min-w-[120px]">
            <Progress value={completionPct} className="h-2 bg-muted/40" style={{ "--progress-color": "var(--primary)" } as any} />
          </div>
        </CardContent>
      </Card>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="search achievements by name, description, or category…"
            className="pl-9 font-mono-num text-xs bg-card/60"
          />
        </div>
        <div className="flex gap-1.5">
          {(["all", "unlocked", "locked"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "text-[10px] font-mono-num px-3 py-1.5 rounded border transition-colors",
                statusFilter === s
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/40 text-muted-foreground hover:border-primary/40"
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Flat grid when filtering, otherwise category sections */}
      {isFiltering ? (
        filteredAchievements && filteredAchievements.length > 0 ? (
          <Card className="bg-card/40 border-border/60">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
                results
                <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
                  {filteredAchievements.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
                {filteredAchievements.map((a) => (
                  <AchievementTile key={a.id} a={a} ctx={ctx} />
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="bg-card/40 border-border/60">
            <CardContent className="p-6 text-center text-xs text-muted-foreground">
              no achievements match &quot;{query}&quot;
            </CardContent>
          </Card>
        )
      ) : (
        /* Categories */
        CATEGORY_ORDER.map((cat) => {
          const items = byCategory.get(cat);
          if (!items || items.length === 0) return null;
          const unlockedInCat = items.filter((a) => a.check(ctx)).length;
          return (
            <Card key={cat} className="bg-card/40 border-border/60">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
                  {cat}
                  <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
                    {unlockedInCat} / {items.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
                  {items.map((a) => (
                    <AchievementTile key={a.id} a={a} ctx={ctx} />
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}

// ---------- Minecraft-style icon tile with hover card ----------

function AchievementTile({ a, ctx }: { a: Achievement; ctx: AchievementCtx }) {
  const unlocked = a.check(ctx);
  const prog = a.progress(ctx);
  const pct = prog ? Math.min(100, (prog.current / prog.target) * 100) : 0;
  const Icon = a.icon;

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <button
          className={cn(
            "aspect-square rounded-md border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer",
            unlocked
              ? "border-border/60 bg-muted/20 hover:bg-muted/40"
              : "border-border/30 bg-muted/5 opacity-50 hover:opacity-80"
          )}
          aria-label={a.name}
        >
          {unlocked ? (
            <Icon className="h-5 w-5 text-primary" />
          ) : (
            <Lock className="h-4 w-4 text-muted-foreground" />
          )}
          {/* Level indicator */}
          <span
            className={cn(
              "text-[8px] font-mono-num font-semibold leading-none",
              unlocked ? "text-primary" : "text-muted-foreground/60"
            )}
          >
            L{TIER_TO_LEVEL[a.tier]}
          </span>
        </button>
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        align="center"
        className="w-72 p-0 border-border/60 bg-popover"
      >
        <div className="p-3 space-y-2">
          {/* Header: icon + name + tier */}
          <div className="flex items-start gap-2">
            <div
              className={cn(
                "flex items-center justify-center h-9 w-9 rounded-md shrink-0",
                unlocked ? "bg-muted/40" : "bg-muted/20"
              )}
            >
              {unlocked ? (
                <Icon className="h-4 w-4 text-primary" />
              ) : (
                <Lock className="h-4 w-4 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium text-foreground truncate">
                  {a.name}
                </span>
              </div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
                {a.tier} · {a.category}
              </div>
            </div>
            {unlocked && (
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
            )}
          </div>

          {/* Description */}
          <div className="text-xs text-muted-foreground leading-snug">
            {a.description}
          </div>

          {/* Requirements + progress */}
          {prog && (
            <div className="space-y-1 pt-1 border-t border-border/40">
              <div className="flex justify-between text-[10px] font-mono-num">
                <span className="text-muted-foreground">requirement</span>
                <span className={unlocked ? "text-primary" : "text-foreground"}>
                  {prog.current.toLocaleString()} / {prog.target.toLocaleString()}
                </span>
              </div>
              <Progress
                value={pct}
                className="h-1 bg-muted/40"
                style={{ "--progress-color": "var(--primary)" } as any}
              />
              <div className="text-[9px] font-mono-num text-muted-foreground">
                {prog.label} · {pct.toFixed(0)}% done
              </div>
            </div>
          )}

          {/* Status line */}
          <div className="text-[10px] font-mono-num text-muted-foreground/80 pt-1 border-t border-border/40">
            {unlocked
              ? "✓ unlocked"
              : `${Math.max(0, prog.target - prog.current).toLocaleString()} more to unlock`}
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
