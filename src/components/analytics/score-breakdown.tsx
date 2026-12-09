"use client";

import { Progress } from "@/components/ui/progress";
import type { ScoreBreakdown } from "@/lib/api";

const FACTORS: { key: keyof ScoreBreakdown; label: string; max: number; hint: string }[] = [
  { key: "topicGap", label: "topic gap", max: 30, hint: "boosts topics you've barely touched" },
  { key: "difficultyProgress", label: "diff. progress", max: 20, hint: "matches your expected next difficulty" },
  { key: "spacedRepetition", label: "spaced rep.", max: 15, hint: "revisits topics gone cold (>14d)" },
  { key: "prerequisite", label: "prereqs met", max: 15, hint: "hardcoded topic prerequisite graph" },
  { key: "acceptanceRate", label: "accept rate", max: 10, hint: "avoids <25% (too hard) and >90% (too easy)" },
  { key: "freshness", label: "freshness", max: 10, hint: "prefers problems with no attempt record" },
];

export function ScoreBreakdown({ b }: { b: ScoreBreakdown }) {
  return (
    <div className="space-y-1.5 pt-1 border-t border-border/40 mt-1">
      {FACTORS.map((f) => {
        const v = b[f.key] ?? 0;
        const pct = Math.max(0, Math.min(100, (v / f.max) * 100));
        // color: green for high, amber mid, red low (low means weak factor)
        const color =
          pct >= 70
            ? "oklch(0.78 0.18 160)"
            : pct >= 40
            ? "oklch(0.82 0.16 80)"
            : "oklch(0.55 0.01 240)";
        return (
          <div key={f.key} className="space-y-0.5">
            <div className="flex items-center justify-between text-[10px] font-mono-num">
              <span className="text-muted-foreground">{f.label}</span>
              <span className="text-foreground/80">
                {v}/{f.max}
              </span>
            </div>
            <Progress
              value={pct}
              className="h-1 bg-muted/40"
              style={{ "--progress-color": color } as any}
            />
          </div>
        );
      })}
      <div className="text-[9px] text-muted-foreground/60 pt-1 leading-snug">
        Weights: topicGap × 0.30, difficulty × 0.20, spaced-rep × 0.15, prereq × 0.15,
        accept × 0.10, freshness × 0.10{typeof b.contextBonus === "number" ? `, context bonus: ${b.contextBonus >= 0 ? "+" : ""}${b.contextBonus}` : ""}.
      </div>
    </div>
  );
}
