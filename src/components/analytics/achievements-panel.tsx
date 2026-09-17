"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Trophy,
  Flame,
  Brain,
  Star,
  Target,
  Award,
  Layers,
  Zap,
  Crown,
  Shield,
  Medal,
  Rocket,
  Lock,
} from "lucide-react";
import { useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: any;
  tier: "bronze" | "silver" | "gold" | "platinum";
  check: (ctx: AchievementCtx) => boolean;
  progress?: (ctx: AchievementCtx) => { current: number; target: number };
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

const TIER_COLOR: Record<string, string> = {
  bronze: "oklch(0.65 0.07 55)",
  silver: "oklch(0.7 0.01 240)",
  gold: "oklch(0.78 0.12 80)",
  platinum: "var(--primary)",
};

export const ACHIEVEMENTS: Achievement[] = [
  // Solved count milestones
  {
    id: "first-solve",
    name: "First Steps",
    description: "Solve your first problem",
    icon: Rocket,
    tier: "bronze",
    check: (c) => c.total >= 1,
    progress: (c) => ({ current: c.total, target: 1 }),
  },
  {
    id: "ten-solves",
    name: "Getting Started",
    description: "Solve 10 problems",
    icon: Zap,
    tier: "bronze",
    check: (c) => c.total >= 10,
    progress: (c) => ({ current: c.total, target: 10 }),
  },
  {
    id: "fifty-solves",
    name: "Half Century",
    description: "Solve 50 problems",
    icon: Star,
    tier: "bronze",
    check: (c) => c.total >= 50,
    progress: (c) => ({ current: c.total, target: 50 }),
  },
  {
    id: "century",
    name: "Centurion",
    description: "Solve 100 problems",
    icon: Medal,
    tier: "silver",
    check: (c) => c.total >= 100,
    progress: (c) => ({ current: c.total, target: 100 }),
  },
  {
    id: "double-century",
    name: "Double Century",
    description: "Solve 200 problems",
    icon: Trophy,
    tier: "silver",
    check: (c) => c.total >= 200,
    progress: (c) => ({ current: c.total, target: 200 }),
  },
  {
    id: "five-hundred",
    name: "500 Club",
    description: "Solve 500 problems",
    icon: Crown,
    tier: "gold",
    check: (c) => c.total >= 500,
    progress: (c) => ({ current: c.total, target: 500 }),
  },
  {
    id: "thousand",
    name: "Four-Digit",
    description: "Solve 1000 problems",
    icon: Crown,
    tier: "platinum",
    check: (c) => c.total >= 1000,
    progress: (c) => ({ current: c.total, target: 1000 }),
  },

  // Difficulty milestones
  {
    id: "first-hard",
    name: "Hardened",
    description: "Solve your first HARD problem",
    icon: Flame,
    tier: "silver",
    check: (c) => c.hard >= 1,
    progress: (c) => ({ current: c.hard, target: 1 }),
  },
  {
    id: "ten-hards",
    name: "Hardcore",
    description: "Solve 10 HARD problems",
    icon: Flame,
    tier: "gold",
    check: (c) => c.hard >= 10,
    progress: (c) => ({ current: c.hard, target: 10 }),
  },
  {
    id: "fifty-hards",
    name: "Hard Master",
    description: "Solve 50 HARD problems",
    icon: Flame,
    tier: "platinum",
    check: (c) => c.hard >= 50,
    progress: (c) => ({ current: c.hard, target: 50 }),
  },
  {
    id: "balanced",
    name: "Well-Rounded",
    description: "Solve at least 1 of each difficulty",
    icon: Shield,
    tier: "silver",
    check: (c) => c.easy >= 1 && c.medium >= 1 && c.hard >= 1,
    progress: (c) => ({ current: Math.min(c.easy, c.medium, c.hard), target: 1 }),
  },

  // Topic coverage
  {
    id: "topic-explorer",
    name: "Topic Explorer",
    description: "Touch 10 different topics",
    icon: Layers,
    tier: "bronze",
    check: (c) => c.topicsTouched >= 10,
    progress: (c) => ({ current: c.topicsTouched, target: 10 }),
  },
  {
    id: "topic-polyglot",
    name: "Polyglot",
    description: "Touch 20 different topics",
    icon: Layers,
    tier: "silver",
    check: (c) => c.topicsTouched >= 20,
    progress: (c) => ({ current: c.topicsTouched, target: 20 }),
  },
  {
    id: "topic-comprehensive",
    name: "Comprehensive",
    description: "Touch 30 different topics",
    icon: Brain,
    tier: "gold",
    check: (c) => c.topicsTouched >= 30,
    progress: (c) => ({ current: c.topicsTouched, target: 30 }),
  },

  // Topic mastery
  {
    id: "topic-master",
    name: "Topic Master",
    description: "Solve 30+ in any single topic",
    icon: Award,
    tier: "gold",
    check: (c) => c.topicBadges.some((t) => t.problemsSolved >= 30),
    progress: (c) => ({
      current: Math.max(0, ...c.topicBadges.map((t) => t.problemsSolved)),
      target: 30,
    }),
  },
  {
    id: "topic-grandmaster",
    name: "Grandmaster",
    description: "Solve 50+ in any single topic",
    icon: Crown,
    tier: "platinum",
    check: (c) => c.topicBadges.some((t) => t.problemsSolved >= 50),
    progress: (c) => ({
      current: Math.max(0, ...c.topicBadges.map((t) => t.problemsSolved)),
      target: 50,
    }),
  },

  // Reputation / ranking
  {
    id: "reputation-100",
    name: "Reputed",
    description: "Reach 100 reputation",
    icon: Star,
    tier: "silver",
    check: (c) => c.reputation >= 100,
    progress: (c) => ({ current: c.reputation, target: 100 }),
  },
  {
    id: "ranking-1m",
    name: "Climber",
    description: "Reach top 1,000,000 ranking",
    icon: Target,
    tier: "bronze",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 1_000_000,
    progress: (c) => ({
      current: c.ranking ? Math.max(0, 2_000_000 - c.ranking) : 0,
      target: 1_000_000,
    }),
  },
  {
    id: "ranking-100k",
    name: "Top 100K",
    description: "Reach top 100,000 ranking",
    icon: Trophy,
    tier: "platinum",
    check: (c) => c.ranking !== null && c.ranking > 0 && c.ranking <= 100_000,
    progress: (c) => ({
      current: c.ranking ? Math.max(0, 200_000 - c.ranking) : 0,
      target: 100_000,
    }),
  },
];

export function AchievementsPanel() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  const { unlocked, locked, totalUnlocked, totalPossible, completionPct } = useMemo(() => {
    if (!profile.data) {
      return { unlocked: [], locked: [], totalUnlocked: 0, totalPossible: ACHIEVEMENTS.length, completionPct: 0 };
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
    const unlocked = ACHIEVEMENTS.filter((a) => a.check(ctx));
    const locked = ACHIEVEMENTS.filter((a) => !a.check(ctx));
    return {
      unlocked,
      locked,
      totalUnlocked: unlocked.length,
      totalPossible: ACHIEVEMENTS.length,
      completionPct: (unlocked.length / ACHIEVEMENTS.length) * 100,
    };
  }, [profile.data]);

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Trophy className="h-4 w-4 text-primary" />
            achievements
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to unlock achievements
          </div>
        </CardContent>
      </Card>
    );
  }

  if (profile.isLoading) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Trophy className="h-4 w-4 text-primary" />
            achievements
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-24 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (profile.isError || !profile.data) {
    return null;
  }

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Trophy className="h-4 w-4 text-primary" />
          achievements
          <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
            {totalUnlocked} / {totalPossible}
          </Badge>
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {completionPct.toFixed(0)}% complete
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {/* Unlocked */}
        {unlocked.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {unlocked.map((a) => (
              <AchievementCard key={a.id} a={a} ctx={profile.data!} unlocked />
            ))}
          </div>
        )}
        {/* Locked */}
        {locked.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
              locked · in progress
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {locked.map((a) => (
                <AchievementCard key={a.id} a={a} ctx={profile.data!} unlocked={false} />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AchievementCard({
  a,
  ctx,
  unlocked,
}: {
  a: Achievement;
  ctx: AchievementCtx;
  unlocked: boolean;
}) {
  const color = TIER_COLOR[a.tier];
  const progress = a.progress?.(ctx);
  const pct = progress ? Math.min(100, (progress.current / progress.target) * 100) : 0;
  const Icon = a.icon;

  return (
    <div
      className={cn(
        "rounded-md border p-2.5 space-y-1.5 transition-colors",
        unlocked
          ? "bg-muted/15 border-border/60 hover:border-primary/40"
          : "bg-muted/5 border-border/40 opacity-70"
      )}
      style={unlocked ? { borderColor: `color-mix(in oklch, ${color} 35%, var(--border))` } : undefined}
    >
      <div className="flex items-start gap-2">
        <div
          className="flex items-center justify-center h-7 w-7 rounded-md shrink-0"
          style={{
            background: unlocked ? `color-mix(in oklch, ${color} 18%, transparent)` : "var(--muted)",
          }}
        >
          {unlocked ? (
            <Icon className="h-3.5 w-3.5" style={{ color }} />
          ) : (
            <Lock className="h-3 w-3 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-foreground/90 truncate">
            {a.name}
          </div>
          <div className="text-[10px] text-muted-foreground line-clamp-2 leading-tight">
            {a.description}
          </div>
        </div>
      </div>
      {progress && !unlocked && (
        <div className="space-y-0.5">
          <div className="flex justify-between text-[9px] font-mono-num text-muted-foreground">
            <span>{progress.current}</span>
            <span>{progress.target}</span>
          </div>
          <div className="h-0.5 bg-muted/40 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: color }}
            />
          </div>
        </div>
      )}
      {unlocked && (
        <div
          className="text-[9px] uppercase tracking-wider font-mono-num"
          style={{ color }}
        >
          {a.tier} · unlocked
        </div>
      )}
    </div>
  );
}
