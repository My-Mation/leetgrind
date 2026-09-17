"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useMastery } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { AlertTriangle, EyeOff, TrendingDown } from "lucide-react";
import { useMemo } from "react";

// Weakness analysis — identifies topics the user hasn't touched (blind spots)
// and topics with very low solve counts (under-developed). Computed from the
// mastery endpoint which returns all cached topics with their solve counts.

const BLIND_THRESHOLD = 0; // 0 solves = blind spot
const WEAK_THRESHOLD = 5; // <5 solves = under-developed
const MIN_TOPIC_SIZE = 10; // ignore topics with very few problems (likely tag-only)

export function WeaknessAnalysisPanel() {
  const username = useAppStore((s) => s.username);
  const dailyTarget = useAppStore((s) => s.dailyTarget);
  const m = useMastery(username || undefined, dailyTarget);

  const { blindSpots, underdeveloped } = useMemo(() => {
    if (!m.data) return { blindSpots: [], underdeveloped: [] };
    const topics = m.data.topics.filter((t) => t.total >= MIN_TOPIC_SIZE);
    return {
      blindSpots: topics
        .filter((t) => t.solved <= BLIND_THRESHOLD)
        .sort((a, b) => b.total - a.total)
        .slice(0, 8),
      underdeveloped: topics
        .filter((t) => t.solved > BLIND_THRESHOLD && t.solved < WEAK_THRESHOLD)
        .sort((a, b) => a.solved - b.solved)
        .slice(0, 8),
    };
  }, [m.data]);

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <AlertTriangle className="h-4 w-4 text-[var(--muted-foreground)]" />
            weakness analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to see blind spots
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
            <AlertTriangle className="h-4 w-4 text-[var(--muted-foreground)]" />
            weakness analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-24 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (m.isError || !m.data) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <AlertTriangle className="h-4 w-4 text-[var(--muted-foreground)]" />
            weakness analysis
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

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <AlertTriangle className="h-4 w-4 text-[var(--muted-foreground)]" />
          weakness analysis
          <span className="text-muted-foreground text-xs font-normal ml-1">
            gaps in your coverage
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {/* Blind spots */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            <EyeOff className="h-3 w-3 text-[var(--muted-foreground)]" />
            blind spots · 0 solves
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
              {blindSpots.length}
            </Badge>
          </div>
          {blindSpots.length === 0 ? (
            <div className="text-xs text-muted-foreground italic px-1">
              no blind spots — every topic has at least 1 solve
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {blindSpots.map((t) => (
                <button
                  key={t.slug}
                  onClick={() =>
                    window.open(
                      `https://leetcode.com/tag/${t.slug}/`,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="text-[10px] font-mono-num px-2 py-1 rounded border border-[var(--muted-foreground)]/30 bg-[var(--muted-foreground)]/8 text-[var(--muted-foreground)] hover:bg-[var(--muted-foreground)]/15 transition-colors"
                  title={`${t.total} problems in this topic — click to open on Leetcode`}
                >
                  {t.name}{" "}
                  <span className="opacity-60">({t.total})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Under-developed */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            <TrendingDown className="h-3 w-3 text-[var(--muted-foreground)]" />
            under-developed · &lt;{WEAK_THRESHOLD} solves
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
              {underdeveloped.length}
            </Badge>
          </div>
          {underdeveloped.length === 0 ? (
            <div className="text-xs text-muted-foreground italic px-1">
              every touched topic has {WEAK_THRESHOLD}+ solves
            </div>
          ) : (
            <div className="space-y-1">
              {underdeveloped.map((t) => (
                <button
                  key={t.slug}
                  onClick={() =>
                    window.open(
                      `https://leetcode.com/tag/${t.slug}/`,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="w-full flex items-center justify-between gap-2 rounded border border-[var(--muted-foreground)]/30 bg-[var(--muted-foreground)]/5 px-2 py-1.5 hover:bg-[var(--muted-foreground)]/10 transition-colors text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs text-foreground/90 truncate">
                      {t.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-num text-[10px] text-muted-foreground">
                    <span>
                      <span className="text-foreground/80">{t.solved}</span>
                      <span className="text-muted-foreground/60">/{t.total}</span>
                    </span>
                    <span className="text-[var(--muted-foreground)]">
                      {(t.masteryPct).toFixed(0)}%
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="text-[10px] text-muted-foreground/70 leading-relaxed pt-1 border-t border-border/40">
          Topics with &lt; {MIN_TOPIC_SIZE} total problems are ignored (too
          small to be meaningful). Click any topic to open it on Leetcode.
        </div>
      </CardContent>
    </Card>
  );
}
