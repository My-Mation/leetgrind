"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useSuggestions } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SuggestionCard } from "./suggestion-card";
import { Sparkles, Layers, Target, Flame, BrainCircuit, Info, X } from "lucide-react";

const FACTOR_EXPLANATIONS = [
  { name: "topic gap", weight: "0.30", range: "0–30", desc: "boosts topics you've barely touched (solved < your avg)" },
  { name: "difficulty progress", weight: "0.20", range: "0–20", desc: "matches the next difficulty you're ready for per topic" },
  { name: "spaced repetition", weight: "0.15", range: "0–15", desc: "re-suggests topics gone cold (>14d since last solve)" },
  { name: "prerequisite", weight: "0.15", range: "0–15", desc: "checks a hardcoded topic-prerequisite graph (e.g. sliding-window needs array+two-pointers)" },
  { name: "acceptance rate", weight: "0.10", range: "0–10", desc: "penalizes extremes (<25% too hard, >90% too easy)" },
  { name: "freshness", weight: "0.10", range: "0–10", desc: "prefers problems with no attempt record" },
];

function ClusterHeader({
  icon: Icon,
  label,
  hint,
  count,
  color,
}: {
  icon: any;
  label: string;
  hint: string;
  count: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <div
        className="flex items-center justify-center h-7 w-7 rounded-md border"
        style={{ background: `color-mix(in oklch, ${color} 12%, transparent)`, borderColor: `color-mix(in oklch, ${color} 35%, var(--border))` }}
      >
        <Icon className="h-3.5 w-3.5" style={{ color }} />
      </div>
      <div>
        <div className="font-mono-num text-sm font-semibold flex items-center gap-2">
          {label}
          <Badge
            variant="outline"
            className="text-[9px] font-mono-num h-4 px-1"
          >
            {count}
          </Badge>
        </div>
        <div className="text-[10px] text-muted-foreground">{hint}</div>
      </div>
    </div>
  );
}

export function SuggestionsPanel() {
  const username = useAppStore((s) => s.username);
  const availableMinutes = useAppStore((s) => s.availableMinutes);
  const setAvailableMinutes = useAppStore((s) => s.setAvailableMinutes);
  const focusMode = useAppStore((s) => s.focusMode);
  const setFocusMode = useAppStore((s) => s.setFocusMode);
  const energyLevel = useAppStore((s) => s.energyLevel);
  const setEnergyLevel = useAppStore((s) => s.setEnergyLevel);
  const targetDays = useAppStore((s) => s.targetDays);
  const setTargetDays = useAppStore((s) => s.setTargetDays);

  const suggestions = useSuggestions(username || undefined, {
    availableMinutes,
    focusMode,
    energyLevel,
    targetDays,
  });
  const [showExplain, setShowExplain] = useState(false);

  if (!username) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Sparkles className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <div className="font-mono-num text-lg text-muted-foreground">
          sync a profile to generate suggestions
        </div>
      </div>
    );
  }

  if (suggestions.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      </div>
    );
  }

  if (suggestions.isError || !suggestions.data) {
    return (
      <Card className="bg-card/40 border-[var(--muted-foreground)]/30">
        <CardContent className="p-6">
          <div className="font-mono-num text-sm text-[var(--muted-foreground)]">
            suggestions unavailable — sync your profile first
          </div>
        </CardContent>
      </Card>
    );
  }

  const d = suggestions.data;

  return (
    <div className="space-y-6">
      {/* Live Context Decision Controls */}
      <Card className="bg-card/50 border-primary/20">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-mono-num text-xs font-semibold">
              <BrainCircuit className="h-4 w-4 text-primary" />
              <span>Today&apos;s Coaching Context</span>
              {d.meta.contextSummary && (
                <Badge variant="secondary" className="text-[10px] font-mono-num">
                  {d.meta.contextSummary}
                </Badge>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num text-muted-foreground uppercase">Time Budget</div>
              <div className="flex flex-wrap gap-1">
                {[15, 30, 45, 60, 90].map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={availableMinutes === m ? "default" : "outline"}
                    className="h-7 px-2 text-[11px] font-mono-num"
                    onClick={() => setAvailableMinutes(m)}
                  >
                    {m}m
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num text-muted-foreground uppercase">Focus Mode</div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ["interview-sprint", "Sprint"],
                    ["weakness-repair", "Repair Gaps"],
                    ["daily-warmup", "Warmup"],
                  ] as const
                ).map(([id, label]) => (
                  <Button
                    key={id}
                    size="sm"
                    variant={focusMode === id ? "default" : "outline"}
                    className="h-7 px-2 text-[11px] font-mono-num"
                    onClick={() => setFocusMode(id)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num text-muted-foreground uppercase">Energy Level</div>
              <div className="flex flex-wrap gap-1">
                {(["low", "medium", "high"] as const).map((lvl) => (
                  <Button
                    key={lvl}
                    size="sm"
                    variant={energyLevel === lvl ? "default" : "outline"}
                    className="h-7 px-2 text-[11px] font-mono-num capitalize"
                    onClick={() => setEnergyLevel(lvl)}
                  >
                    {lvl}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-num text-muted-foreground uppercase">Interview In</div>
              <div className="flex flex-wrap gap-1">
                {[7, 14, 30].map((days) => (
                  <Button
                    key={days}
                    size="sm"
                    variant={targetDays === days ? "default" : "outline"}
                    className="h-7 px-2 text-[11px] font-mono-num"
                    onClick={() => setTargetDays(days)}
                  >
                    {days}d
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Slim meta header */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono-num text-muted-foreground">
          <Badge variant="outline" className="gap-1 h-5">
            <BrainCircuit className="h-3 w-3 text-primary" />
            <span className="text-foreground/80">weighted multi-factor</span>
          </Badge>
          <span>
            <span className="text-foreground">{d.meta.candidateCount.toLocaleString()}</span> candidates
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>
            <span className="text-foreground">{d.meta.solvedCount}</span> solved
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>
            <span className="text-foreground">{d.meta.topicsTouched}</span> topics
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>
            <span className="text-foreground">{d.meta.durationMs}ms</span>
          </span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setShowExplain((v) => !v)}
          className="h-6 text-[10px] font-mono-num gap-1 text-muted-foreground hover:text-primary"
        >
          <Info className="h-3 w-3" />
          {showExplain ? "hide" : "how it works"}
        </Button>
      </div>

      {/* Expandable explanation */}
      {showExplain && (
        <div className="rounded-md border border-border/40 bg-card/30 p-3 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            the 6 factors (each problem scored 0–100)
          </div>
          {FACTOR_EXPLANATIONS.map((f) => (
            <div
              key={f.name}
              className="grid grid-cols-[1fr_auto] gap-2 text-[10px] font-mono-num"
            >
              <div className="flex items-baseline gap-2">
                <span className="text-foreground/90">{f.name}</span>
                <span className="text-muted-foreground/80">{f.desc}</span>
              </div>
              <div className="text-muted-foreground shrink-0">
                weight {f.weight} · {f.range}
              </div>
            </div>
          ))}
          <div className="text-[10px] text-muted-foreground/70 pt-1 leading-relaxed">
            Top 3 by score with a topic solved this week → <span className="text-foreground">stay-in-lane</span>.
            Next 5 by topic-gap → <span className="text-foreground">fill-the-gap</span>.
            Top 2 hard with prereqs met → <span className="text-foreground">stretch</span>.
          </div>
        </div>
      )}

      {/* Stay in lane */}
      <section>
        <ClusterHeader
          icon={Layers}
          label="stay-in-lane"
          hint="continue in topics you've solved this week, next difficulty up"
          count={d.stayInLane.length}
          color="var(--primary)"
        />
        {d.stayInLane.length === 0 ? (
          <div className="text-xs text-muted-foreground italic px-1">
            no recent topic activity — solve something first
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {d.stayInLane.map((s) => (
              <SuggestionCard key={s.slug} s={s} />
            ))}
          </div>
        )}
      </section>

      {/* Fill gap */}
      <section>
        <ClusterHeader
          icon={Target}
          label="fill-the-gap"
          hint="weakest topics — boost coverage where you've barely solved"
          count={d.fillGap.length}
          color="var(--primary)"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {d.fillGap.map((s) => (
            <SuggestionCard key={s.slug} s={s} />
          ))}
        </div>
      </section>

      {/* Stretch */}
      <section>
        <ClusterHeader
          icon={Flame}
          label="stretch"
          hint="hard problems with all prerequisites met — high-value"
          count={d.stretch.length}
          color="var(--primary)"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {d.stretch.map((s) => (
            <SuggestionCard key={s.slug} s={s} />
          ))}
        </div>
      </section>
    </div>
  );
}
