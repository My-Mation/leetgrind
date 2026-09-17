"use client";

import { useAppStore } from "@/store/useAppStore";
import { useSuggestions } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SuggestionCard } from "./suggestion-card";
import { Sparkles, Layers, Target, Flame, BrainCircuit } from "lucide-react";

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
        style={{ background: `${color}15`, borderColor: `${color}40` }}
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
  const suggestions = useSuggestions(username || undefined);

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
      <Card className="bg-card/40 border-[var(--dev-danger)]/30">
        <CardContent className="p-6">
          <div className="font-mono-num text-sm text-[var(--dev-danger)]">
            suggestions unavailable — sync your profile first
          </div>
        </CardContent>
      </Card>
    );
  }

  const d = suggestions.data;

  return (
    <div className="space-y-8">
      {/* Meta header */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-muted-foreground">
        <Badge variant="outline" className="gap-1.5">
          <BrainCircuit className="h-3 w-3 text-primary" />
          engine: weighted multi-factor
        </Badge>
        <span>
          candidates scanned:{" "}
          <span className="text-foreground">{d.meta.candidateCount.toLocaleString()}</span>
        </span>
        <span>
          known solved:{" "}
          <span className="text-foreground">{d.meta.solvedCount}</span>
        </span>
        <span>
          topics touched:{" "}
          <span className="text-foreground">{d.meta.topicsTouched}</span>
        </span>
        <span>
          generated in:{" "}
          <span className="text-foreground">{d.meta.durationMs}ms</span>
        </span>
      </div>

      {/* Stay in lane */}
      <section>
        <ClusterHeader
          icon={Layers}
          label="stay-in-lane"
          hint="continue in topics you've solved this week, next difficulty up"
          count={d.stayInLane.length}
          color="oklch(0.78 0.13 200)"
        />
        {d.stayInLane.length === 0 ? (
          <div className="text-xs text-muted-foreground italic px-1">
            no recent topic activity — solve something first
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
          color="oklch(0.78 0.18 160)"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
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
          color="oklch(0.65 0.22 25)"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {d.stretch.map((s) => (
            <SuggestionCard key={s.slug} s={s} />
          ))}
        </div>
      </section>
    </div>
  );
}
