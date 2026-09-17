"use client";

import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import { useCalendar } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, CartesianGrid } from "recharts";

const chartConfig = {
  cumulative: {
    label: "cumulative solves",
    color: "var(--chart-1)",
  },
  daily: {
    label: "daily solves",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

interface ChartPoint {
  date: string;
  fullDate: string;
  daily: number;
  cumulative: number;
}

function buildChartData(days: Array<{ date: string; count: number }>): ChartPoint[] {
  const firstActiveIdx = days.findIndex((x) => x.count > 0);
  const startIdx = firstActiveIdx === -1 ? 0 : Math.max(0, firstActiveIdx - 7);
  return days.slice(startIdx).reduce((acc: ChartPoint[], day) => {
    const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
    acc.push({
      date: day.date.slice(5), // MM-DD
      fullDate: day.date,
      daily: day.count,
      cumulative: prev + day.count,
    });
    return acc;
  }, []);
}

export function ProgressChart() {
  const username = useAppStore((s) => s.username);
  const cal = useCalendar(username || undefined, 365);
  const data = useMemo(
    () => (cal.data ? buildChartData(cal.data.days) : []),
    [cal.data]
  );

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <TrendingUp className="h-4 w-4 text-primary" />
            progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to see your progress
          </div>
        </CardContent>
      </Card>
    );
  }

  if (cal.isLoading) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <TrendingUp className="h-4 w-4 text-primary" />
            progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-48 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (cal.isError || !cal.data) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <TrendingUp className="h-4 w-4 text-primary" />
            progress
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-[var(--muted-foreground)] font-mono-num">
            failed to load progress
          </div>
        </CardContent>
      </Card>
    );
  }

  const totalInWindow = cal.data.totalInWindow;
  const peak = cal.data.maxInDay;
  const cumulative = data.length > 0 ? data[data.length - 1].cumulative : 0;

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <TrendingUp className="h-4 w-4 text-primary" />
          progress
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {totalInWindow.toLocaleString()} solves · peak {peak}/day · cumulative {cumulative.toLocaleString()}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {totalInWindow === 0 ? (
          <div className="text-xs text-muted-foreground py-12 text-center">
            no solve activity to chart — paste solved IDs in Settings or update
            Leetcode privacy to show recent submissions
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: -8 }}>
                <defs>
                  <linearGradient id="gradCumulative" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-cumulative)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--color-cumulative)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                  interval="preserveStartEnd"
                  minTickGap={24}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 9, fontFamily: "var(--font-geist-mono)" }}
                  width={28}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelKey="fullDate"
                      labelFormatter={(_, payload) => {
                        return payload?.[0]?.payload?.fullDate ?? "";
                      }}
                    />
                  }
                />
                <Area
                  dataKey="cumulative"
                  type="step"
                  stroke="var(--color-cumulative)"
                  strokeWidth={1.5}
                  fill="url(#gradCumulative)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
