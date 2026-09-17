"use client";

import { Card, CardContent } from "@/components/ui/card";
import { useCalendar, useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { TrendingUp, Calendar, Flame, Layers } from "lucide-react";
import { useMemo } from "react";

// Weekly summary — compact card showing the last 7 days of activity.
// Computed from the official Leetcode calendar data (no extra API call).

export function WeeklySummary() {
  const username = useAppStore((s) => s.username);
  const cal = useCalendar(username || undefined, 7); // last 7 days
  const profile = useProfile(username || undefined, !!username);

  const stats = useMemo(() => {
    if (!cal.data) return null;
    // API clamps days to >=30, so slice the last 7 for "this week"
    const last7 = cal.data.days.slice(-7);
    const total = last7.reduce((s, d) => s + d.count, 0);
    const active = last7.filter((d) => d.count > 0).length;
    const peak = Math.max(...last7.map((d) => d.count), 0);
    // current streak: walk back from today
    let streak = 0;
    for (let i = last7.length - 1; i >= 0; i--) {
      if (last7[i].count > 0) streak += 1;
      else if (i === last7.length - 1) continue; // today can be 0
      else break;
    }
    return { total, active, peak, streak };
  }, [cal.data]);

  if (!username || !cal.data || !stats || !profile.data) return null;

  // Also show total solved + topics touched
  const totalSolved = profile.data.stats.total;
  const topicsTouched = profile.data.topicBadges.length;

  const cells = [
    {
      label: "this week",
      value: stats.total.toString(),
      sub: `${stats.active}/7 active days`,
      icon: Calendar,
    },
    {
      label: "current streak",
      value: `${stats.streak}d`,
      sub: stats.streak > 0 ? "keep it up" : "solve today to start",
      icon: Flame,
    },
    {
      label: "total solved",
      value: totalSolved.toLocaleString(),
      sub: `${profile.data.stats.easy}E ${profile.data.stats.medium}M ${profile.data.stats.hard}H`,
      icon: TrendingUp,
    },
    {
      label: "topics touched",
      value: topicsTouched.toString(),
      sub: `of 175 cached`,
      icon: Layers,
    },
  ];

  return (
    <Card className="bg-card/40 border-border/60">
      <CardContent className="p-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {cells.map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.label} className="flex items-center gap-2.5">
                <div className="flex items-center justify-center h-8 w-8 rounded-md bg-muted/30 shrink-0">
                  <Icon className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num">
                    {c.label}
                  </div>
                  <div className="font-mono-num text-base font-semibold leading-tight">
                    {c.value}
                  </div>
                  <div className="text-[9px] text-muted-foreground/80 font-mono-num truncate">
                    {c.sub}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
