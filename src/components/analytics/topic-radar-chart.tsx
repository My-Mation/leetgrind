"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from "recharts";
import { useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { Activity } from "lucide-react";
import { useMemo } from "react";

// Topic radar — visualize solve counts across all touched topics.
// Limited to top N topics to avoid an unreadable radar.

const MAX_AXES = 12;

export function TopicRadarChart() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  const data = useMemo(() => {
    if (!profile.data) return [];
    // Sort desc, take top MAX_AXES
    const sorted = [...profile.data.topicBadges]
      .sort((a, b) => b.problemsSolved - a.problemsSolved)
      .slice(0, MAX_AXES);
    return sorted.map((t) => ({
      topic: t.tagName,
      solves: t.problemsSolved,
    }));
  }, [profile.data]);

  if (!username || !profile.data) return null;
  if (data.length < 3) {
    // Need at least 3 axes for a meaningful radar
    return null;
  }

  const maxVal = Math.max(...data.map((d) => d.solves), 1);

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Activity className="h-4 w-4 text-primary" />
          topic radar
          <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
            top {data.length} topics
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={data} outerRadius="75%">
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis
                dataKey="topic"
                tick={{
                  fill: "var(--muted-foreground)",
                  fontSize: 9,
                  fontFamily: "var(--font-geist-mono)",
                }}
              />
              <PolarRadiusAxis
                domain={[0, maxVal]}
                tick={{
                  fill: "var(--muted-foreground)",
                  fontSize: 8,
                  fontFamily: "var(--font-geist-mono)",
                }}
                tickCount={5}
                axisLine={false}
              />
              <Radar
                dataKey="solves"
                stroke="var(--chart-1)"
                strokeWidth={1.5}
                fill="var(--chart-1)"
                fillOpacity={0.35}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
