"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Grid3x3 } from "lucide-react";
import type { TopicBadge } from "@/lib/api";

function heatColor(solved: number, max: number): string {
  // 0 -> card bg / very dark ; max -> primary ; mid -> blend
  if (max === 0) return "transparent";
  const ratio = solved / max;
  if (ratio === 0) return "var(--muted)";
  // Use primary color at varying intensities via color-mix
  const pct = Math.round(20 + 60 * ratio); // 20% -> 80% primary
  return `color-mix(in oklch, var(--primary) ${pct}%, var(--muted))`;
}

function textColor(solved: number, max: number): string {
  if (max === 0 || solved === 0) return "var(--muted-foreground)";
  const ratio = solved / max;
  return ratio > 0.4 ? "var(--background)" : "var(--foreground)";
}

export function TopicHeatmap({ topicBadges }: { topicBadges: TopicBadge[] }) {
  // Sort by solved count desc, take top 48 (12 cols × 4 rows)
  const sorted = [...topicBadges].sort((a, b) => b.problemsSolved - a.problemsSolved);
  const max = sorted[0]?.problemsSolved ?? 0;
  const tiles = sorted.slice(0, 60);

  return (
    <Card className="bg-card/40 border-border/60 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Grid3x3 className="h-4 w-4 text-primary" />
          topic coverage
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {tiles.length} of {sorted.length} shown
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
          {tiles.map((t) => (
            <div
              key={t.slug}
              className="group relative aspect-square rounded-sm border border-border/40 transition-all hover:scale-105 hover:border-primary/60 cursor-default"
              style={{ background: heatColor(t.problemsSolved, max) }}
              title={`${t.tagName}: ${t.problemsSolved} solved`}
            >
              <div
                className="absolute inset-0 flex items-center justify-center text-[10px] font-mono-num font-semibold"
                style={{ color: textColor(t.problemsSolved, max) }}
              >
                {t.problemsSolved}
              </div>
              {/* Tooltip on hover */}
              <div className="pointer-events-none absolute z-50 -top-9 left-1/2 -translate-x-1/2 hidden group-hover:block bg-popover border border-border rounded px-2 py-1 text-[10px] whitespace-nowrap shadow-lg">
                {t.tagName}
              </div>
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center justify-between mt-3 text-[10px] font-mono-num text-muted-foreground">
          <span>0 solved</span>
          <div className="flex items-center gap-1">
            {[0, 0.25, 0.5, 0.75, 1].map((r) => (
              <div
                key={r}
                className="h-2 w-6 rounded-sm"
                style={{ background: heatColor(r * max, max) }}
              />
            ))}
          </div>
          <span>{max} solved (top)</span>
        </div>
      </CardContent>
    </Card>
  );
}
