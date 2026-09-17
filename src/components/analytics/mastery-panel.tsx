"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Target, Gauge, Clock } from "lucide-react";
import { useMastery } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useState } from "react";
import { cn } from "@/lib/utils";

const LEVEL_COLOR: Record<string, string> = {
  novice: "oklch(0.55 0.01 240)",
  developing: "oklch(0.6 0.06 200)",
  proficient: "oklch(0.82 0.06 80)",
  mastered: "var(--primary)",
};

function fmtDays(d: number | null): string {
  if (d === null) return "—";
  if (d < 30) return `${d}d`;
  if (d < 365) return `${Math.round(d / 7)}w`;
  return `${(d / 365).toFixed(1)}y`;
}

export function MasteryPanel() {
  const username = useAppStore((s) => s.username);
  const storedTarget = useAppStore((s) => s.dailyTarget);
  const setDailyTarget = useAppStore((s) => s.setDailyTarget);
  const [showAll, setShowAll] = useState(false);
  const m = useMastery(username || undefined, storedTarget);

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Gauge className="h-4 w-4 text-primary" />
            days to mastery
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to estimate
          </div>
        </CardContent>
      </Card>
    );
  }

  if (m.isLoading) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Gauge className="h-4 w-4 text-primary" />
            days to mastery
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-32 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (m.isError || !m.data) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Gauge className="h-4 w-4 text-primary" />
            days to mastery
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-[var(--muted-foreground)] font-mono-num">
            failed to load
          </div>
        </CardContent>
      </Card>
    );
  }

  const d = m.data;
  const o = d.overall;
  const topics = showAll ? d.topics : d.topics.slice(0, 12);

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Gauge className="h-4 w-4 text-primary" />
          days to mastery
          <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
            threshold {Math.round(d.masteryThreshold * 100)}%
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {/* Overall summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <SummaryStat
            label="overall progress"
            value={`${o.masteryPct}%`}
            sub={`${o.totalSolved.toLocaleString()} / ${o.totalProblems.toLocaleString()}`}
            color="var(--primary)"
          />
          <SummaryStat
            label="remaining to master"
            value={o.remaining.toLocaleString()}
            sub={`of ${o.masteryNeeded.toLocaleString()} needed`}
            color="oklch(0.82 0.06 80)"
          />
          <SummaryStat
            label="estimated time"
            value={fmtDays(o.daysAtTarget)}
            sub={`at ${d.dailyTarget}/day`}
            color="oklch(0.7 0.07 220)"
          />
          <SummaryStat
            label="topics mastered"
            value={`${o.mastered}/${o.totalTopics}`}
            sub={`${o.proficient} prof · ${o.developing} dev · ${o.novice} new`}
            color="var(--primary)"
          />
        </div>

        {/* Daily target slider */}
        <div className="rounded-md border border-border/40 px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-mono-num text-muted-foreground">
              <Target className="h-3.5 w-3.5" />
              daily solve target
            </span>
            <span className="font-mono-num text-foreground">
              {d.dailyTarget}/day
            </span>
          </div>
          <Slider
            value={[storedTarget]}
            onValueChange={(v) => setDailyTarget(v[0])}
            min={1}
            max={10}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between text-[9px] font-mono-num text-muted-foreground">
            <span>1 (casual)</span>
            <span>5 (serious)</span>
            <span>10 (grind)</span>
          </div>
        </div>

        {/* Topic list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3 w-3" />
              topic-by-topic estimate
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowAll((v) => !v)}
              className="h-5 text-[10px] font-mono-num text-muted-foreground hover:text-primary"
            >
              {showAll ? "show top 12" : `show all ${d.topics.length}`}
            </Button>
          </div>
          {topics.map((t) => (
            <TopicRow
              key={t.slug}
              name={t.name}
              solved={t.solved}
              total={t.total}
              remaining={t.remaining}
              days={t.daysAtTarget}
              masteryPct={t.masteryPct}
              level={t.level}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryStat({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div className="rounded-md border border-border/40 px-3 py-2 bg-muted/10">
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num">
        {label}
      </div>
      <div className="font-mono-num text-lg font-semibold leading-tight mt-0.5" style={{ color }}>
        {value}
      </div>
      <div className="text-[9px] text-muted-foreground font-mono-num mt-0.5">
        {sub}
      </div>
    </div>
  );
}

function TopicRow({
  name,
  solved,
  total,
  remaining,
  days,
  masteryPct,
  level,
}: {
  name: string;
  solved: number;
  total: number;
  remaining: number;
  days: number | null;
  masteryPct: number;
  level: string;
}) {
  const color = LEVEL_COLOR[level];
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-foreground/90">{name}</span>
          <span
            className="text-[9px] uppercase tracking-wider px-1 py-0.5 rounded font-mono-num shrink-0"
            style={{ color, background: `color-mix(in oklch, ${color} 12%, transparent)` }}
          >
            {level}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono-num text-[10px] text-muted-foreground shrink-0">
          <span>
            <span className="text-foreground/80">{solved}</span>
            <span className="text-muted-foreground/60">/{total}</span>
          </span>
          <span className="w-12 text-right">
            {remaining > 0 ? (
              <>
                <span style={{ color }}>{fmtDays(days)}</span>
                <span className="text-muted-foreground/60 ml-1">·{remaining}</span>
              </>
            ) : (
              <span style={{ color }}>mastered</span>
            )}
          </span>
        </div>
      </div>
      <Progress
        value={Math.min(100, masteryPct)}
        className={cn("h-1 bg-muted/40")}
        style={{ "--progress-color": color } as any}
      />
    </div>
  );
}
