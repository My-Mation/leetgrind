"use client";

import { useAppStore } from "@/store/useAppStore";
import { useProfile } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { TopicHeatmap } from "./topic-heatmap";
import { MasteryBars } from "./mastery-bars";
import { RecentActivity } from "./recent-activity";
import { CalendarHeatmap } from "./calendar-heatmap";
import { ProgressChart } from "./progress-chart";
import { MasteryPanel } from "./mastery-panel";
import { GoalsPanel } from "./goals-panel";
import { DifficultyDonut } from "./difficulty-donut";
import { TopicRadarChart } from "./topic-radar-chart";
import { WeaknessAnalysisPanel } from "./weakness-analysis-panel";
import { WeeklySummary } from "./weekly-summary";
import { LanguageBreakdown } from "./language-breakdown";
import { ContestPanel } from "./contest-panel";
import { LLMInsightsPanel } from "./llm-insights-panel";
import { Trophy, Flame, Target, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

function StatCard({
  label,
  value,
  total,
  color,
  icon: Icon,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
  icon: any;
}) {
  const pct = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return (
    <Card className="bg-card/40 border-border/60">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {label}
            </div>
            <div className="font-mono-num text-2xl font-semibold mt-1">
              {value.toLocaleString()}
            </div>
          </div>
          <div
            className="flex items-center justify-center h-8 w-8 rounded-md border"
            style={{ background: `color-mix(in oklch, ${color} 12%, transparent)`, borderColor: `color-mix(in oklch, ${color} 35%, var(--border))` }}
          >
            <Icon className="h-4 w-4" style={{ color }} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Progress value={pct} className="h-1.5 bg-muted/40" style={{ "--progress-color": color } as any} />
          <div className="flex justify-between text-[10px] font-mono-num text-muted-foreground">
            <span>{pct.toFixed(0)}% of cache</span>
            <span>{total.toLocaleString()} avail</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function OverviewPanel() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  if (!username) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Trophy className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <div className="font-mono-num text-lg text-muted-foreground">
          no profile loaded
        </div>
        <div className="text-sm text-muted-foreground/60 max-w-md mt-1">
          Enter your Leetcode username above and hit Sync.
        </div>
      </div>
    );
  }

  if (profile.isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="bg-card/40 border-border/60 animate-pulse h-32" />
        ))}
      </div>
    );
  }

  if (profile.isError || !profile.data) {
    return (
      <Card className="bg-card/40 border-[var(--muted-foreground)]/30">
        <CardContent className="p-6">
          <div className="font-mono-num text-sm text-[var(--muted-foreground)]">
            profile not loaded — sync your username above
          </div>
        </CardContent>
      </Card>
    );
  }

  const d = profile.data;
  const easyTotal = 800;
  const medTotal = 1700;
  const hardTotal = 700;

  return (
    <div className="space-y-4">
      {/* Weekly summary — compact 4-cell row at top */}
      <WeeklySummary />

      {/* AI insights */}
      <LLMInsightsPanel />

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          label="Total Solved"
          value={d.stats.total}
          total={3200}
          color="var(--primary)"
          icon={Trophy}
        />
        <StatCard
          label="Easy"
          value={d.stats.easy}
          total={easyTotal}
          color="var(--primary)"
          icon={Target}
        />
        <StatCard
          label="Medium"
          value={d.stats.medium}
          total={medTotal}
          color="var(--primary)"
          icon={TrendingUp}
        />
        <StatCard
          label="Hard"
          value={d.stats.hard}
          total={hardTotal}
          color="var(--primary)"
          icon={Flame}
        />
      </div>

      {/* Streak + rank inline */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline" className="font-mono-num gap-1.5">
          <Flame className="h-3 w-3 text-primary" />
          streak: <span className="text-foreground">{d.streak}d</span>
        </Badge>
        <Badge variant="outline" className="font-mono-num gap-1.5">
          <Trophy className="h-3 w-3 text-primary" />
          rank:{" "}
          <span className="text-foreground">
            {d.ranking?.toLocaleString() ?? "—"}
          </span>
        </Badge>
        <Badge variant="outline" className="font-mono-num gap-1.5">
          <Target className="h-3 w-3 text-primary" />
          active: <span className="text-foreground">{d.totalActiveDays}d</span>
        </Badge>
        <Badge variant="outline" className="font-mono-num gap-1.5">
          reputation: <span className="text-foreground">{d.reputation}</span>
        </Badge>
        <Badge variant="outline" className="font-mono-num gap-1.5">
          topics touched:{" "}
          <span className="text-foreground">{d.topicBadges.length}</span>
        </Badge>
      </div>

      {/* Calendar heatmap — full width */}
      <CalendarHeatmap />

      {/* Progress + Difficulty donut + Language breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-2">
          <ProgressChart />
        </div>
        <DifficultyDonut />
        <LanguageBreakdown />
      </div>

      <ContestPanel />

      <TopicRadarChart />

      {/* Mastery panel — full width */}
      <MasteryPanel />

      {/* Topic heatmap + Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <TopicHeatmap topicBadges={d.topicBadges} />
        </div>
        <RecentActivity recent={d.recent} />
      </div>

      {/* Weakness analysis + Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <WeaknessAnalysisPanel />
        <GoalsPanel />
      </div>

      {/* Mastery bars */}
      <MasteryBars topicBadges={d.topicBadges} />
    </div>
  );
}
