"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Grid3x3 } from "lucide-react";
import type { TopicBadge } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";

function heatColor(solved: number, max: number): string {
  if (max === 0 || solved === 0) return "var(--muted)";
  const ratio = solved / max;
  const pct = Math.round(15 + 65 * ratio); // 15% -> 80% primary
  return `color-mix(in oklch, var(--primary) ${pct}%, var(--muted))`;
}

export function TopicHeatmap({ topicBadges }: { topicBadges: TopicBadge[] }) {
  const setPresetTopic = useAppStore((s) => s.setPresetTopic);
  const setTab = useAppStore((s) => s.setTab);
  const sorted = [...topicBadges].sort((a, b) => b.problemsSolved - a.problemsSolved);
  const max = sorted[0]?.problemsSolved ?? 0;
  const tiles = sorted.slice(0, 60);

  const openTopicInProblems = (slug: string) => {
    setPresetTopic(slug);
    setTab("problems");
  };

  return (
    <Card className="bg-card/40 border-border/60 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Grid3x3 className="h-4 w-4 text-primary" />
          topic coverage
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {tiles.length} of {sorted.length} shown · click to browse
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
          {tiles.map((t) => {
            const color = heatColor(t.problemsSolved, max);
            const isHot = t.problemsSolved / Math.max(1, max) > 0.4;
            return (
              <button
                key={t.slug}
                onClick={() => openTopicInProblems(t.slug)}
                className="group rounded-md border border-border/40 px-2 py-1.5 text-left transition-all hover:border-primary/40 hover:bg-muted/20"
                style={{ background: `color-mix(in oklch, ${color} 10%, transparent)` }}
                title={`${t.tagName}: ${t.problemsSolved} solved · click to browse problems`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="text-[10px] font-medium truncate flex-1"
                    style={{ color: isHot ? "var(--foreground)" : "var(--muted-foreground)" }}
                  >
                    {t.tagName}
                  </span>
                  <span
                    className="font-mono-num text-[10px] font-semibold shrink-0"
                    style={{ color: "var(--primary)" }}
                  >
                    {t.problemsSolved}
                  </span>
                </div>
                {/* Mini progress bar */}
                <div className="h-0.5 bg-muted/40 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(t.problemsSolved / Math.max(1, max)) * 100}%`,
                      background: "var(--primary)",
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
        {/* Legend */}
        <div className="flex items-center justify-between mt-3 text-[10px] font-mono-num text-muted-foreground">
          <span>0 solved</span>
          <div className="flex items-center gap-1">
            {[0, 0.25, 0.5, 0.75, 1].map((r) => (
              <div
                key={r}
                className="h-2 w-6 rounded-sm"
                style={{ background: r === 0 ? "var(--muted)" : heatColor(r * max, max) }}
              />
            ))}
          </div>
          <span>{max} solved (top)</span>
        </div>
      </CardContent>
    </Card>
  );
}
