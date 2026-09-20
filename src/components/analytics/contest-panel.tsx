"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useProfile, type ContestHistoryEntry } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
} from "recharts";
import { Trophy, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useMemo } from "react";

function fmtDate(epochSec: number): string {
  const d = new Date(epochSec * 1000);
  return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

export function ContestPanel() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  const chartData = useMemo(() => {
    if (!profile.data?.contestHistory || !Array.isArray(profile.data.contestHistory)) return [];
    return profile.data.contestHistory.map((h: ContestHistoryEntry) => ({
      date: fmtDate(h.contest?.startTime ?? 0),
      rating: Math.round(h.rating ?? 0),
      ranking: h.ranking ?? 0,
      title: h.contest?.title ?? "",
    }));
  }, [profile.data]);

  if (!username || !profile.data) return null;

  const ranking = profile.data.contestRanking;
  if (!ranking || !ranking.rating || !ranking.attendedContestsCount || ranking.attendedContestsCount === 0) {
    // No contests attended or contest rating missing — don't show the panel
    return null;
  }

  const trendIcon =
    ranking.trendDirection === "UP"
      ? TrendingUp
      : ranking.trendDirection === "DOWN"
      ? TrendingDown
      : Minus;
  const TrendIcon = trendIcon;

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Trophy className="h-4 w-4 text-primary" />
          contest performance
          <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1 gap-1">
            <TrendIcon className="h-2.5 w-2.5" />
            {ranking.trendDirection?.toLowerCase() ?? "flat"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <ContestStat label="rating" value={typeof ranking.rating === "number" ? ranking.rating.toFixed(0) : "—"} />
          <ContestStat
            label="global rank"
            value={ranking.globalRanking != null ? `#${ranking.globalRanking.toLocaleString()}` : "—"}
          />
          <ContestStat
            label="top %"
            value={typeof ranking.topPercentage === "number" ? `${ranking.topPercentage.toFixed(2)}%` : "—"}
          />
          <ContestStat
            label="contests"
            value={(ranking.attendedContestsCount ?? 0).toString()}
          />
        </div>

        {/* Rating history chart */}
        {chartData.length > 1 && (
          <div className="h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: -16 }}>
                <defs>
                  <linearGradient id="gradRating" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                  interval="preserveStartEnd"
                  minTickGap={20}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                  width={32}
                  domain={["dataMin - 50", "dataMax + 50"]}
                />
                <RTooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    fontSize: 11,
                    fontFamily: "var(--font-geist-mono)",
                  }}
                  formatter={(v: number) => [`${v} rating`, "rating"]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.title ?? ""}
                />
                <Area
                  dataKey="rating"
                  type="monotone"
                  stroke="var(--primary)"
                  strokeWidth={1.5}
                  fill="url(#gradRating)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Recent contests list */}
        {chartData.length > 0 && (
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
              recent contests
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-32 overflow-y-auto">
              {[...chartData].reverse().slice(0, 8).map((c, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-[10px] font-mono-num px-2 py-1 rounded hover:bg-muted/30"
                >
                  <span className="truncate text-foreground/90">{c.title}</span>
                  <span className="text-primary shrink-0 ml-2">
                    {c.rating}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ContestStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/40 px-2 py-1.5 bg-muted/10">
      <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num">
        {label}
      </div>
      <div className="font-mono-num text-sm font-semibold mt-0.5 text-primary">
        {value}
      </div>
    </div>
  );
}
