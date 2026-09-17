"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart3 } from "lucide-react";
import type { TopicBadge } from "@/lib/api";
import { cn } from "@/lib/utils";

export function MasteryBars({ topicBadges }: { topicBadges: TopicBadge[] }) {
  // Sorted desc, show top 15 — these are your strongest topics
  const sorted = [...topicBadges].sort((a, b) => b.problemsSolved - a.problemsSolved);
  const max = sorted[0]?.problemsSolved ?? 1;
  const top = sorted.slice(0, 15);

  // Mastery tiers
  const tier = (n: number, max: number) => {
    const r = n / max;
    if (r >= 0.6) return { label: "advanced", color: "oklch(0.65 0.22 25)" };
    if (r >= 0.3) return { label: "proficient", color: "oklch(0.82 0.16 80)" };
    if (r >= 0.1) return { label: "developing", color: "oklch(0.78 0.13 200)" };
    return { label: "novice", color: "oklch(0.55 0.01 240)" };
  };

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <BarChart3 className="h-4 w-4 text-primary" />
          skill mastery
          <span className="text-muted-foreground text-xs font-normal ml-1">
            top {top.length} by solve count
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
          {top.map((t) => {
            const pct = (t.problemsSolved / max) * 100;
            const t_ = tier(t.problemsSolved, max);
            return (
              <div key={t.slug} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="truncate text-foreground/90">{t.tagName}</span>
                    <span
                      className="text-[9px] uppercase tracking-wider px-1 py-0.5 rounded font-mono-num"
                      style={{ color: t_.color, background: `${t_.color}15` }}
                    >
                      {t_.label}
                    </span>
                  </div>
                  <span className="font-mono-num text-muted-foreground">
                    {t.problemsSolved}
                  </span>
                </div>
                <Progress
                  value={pct}
                  className={cn("h-1.5 bg-muted/40")}
                  style={{ "--progress-color": t_.color } as any}
                />
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
