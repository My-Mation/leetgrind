"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { Donut } from "lucide-react";

export function DifficultyDonut() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  if (!username || !profile.data) return null;

  const d = profile.data.stats;
  // Use 3 shades of the primary color (full, ~70%, ~40% opacity)
  const data = [
    { name: "Easy", value: d.easy, color: "var(--primary)" },
    { name: "Medium", value: d.medium, color: "color-mix(in oklch, var(--primary) 65%, var(--muted))" },
    { name: "Hard", value: d.hard, color: "color-mix(in oklch, var(--primary) 35%, var(--muted))" },
  ].filter((x) => x.value > 0);
  const total = d.easy + d.medium + d.hard;

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Donut className="h-4 w-4 text-primary" />
          difficulty split
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-3">
          <div className="relative h-24 w-24 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="100%"
                  paddingAngle={2}
                  stroke="none"
                >
                  {data.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 4,
                    fontSize: 11,
                    fontFamily: "var(--font-geist-mono)",
                  }}
                  formatter={(v: number, n: string) => [
                    `${v.toLocaleString()} (${((v / total) * 100).toFixed(0)}%)`,
                    n,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-mono-num text-lg font-semibold leading-none">
                {total}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num">
                total
              </span>
            </div>
          </div>
          <div className="flex-1 space-y-1.5">
            {data.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ background: d.color }}
                  />
                  <span className="text-foreground/90">{d.name}</span>
                </div>
                <div className="flex items-center gap-2 font-mono-num text-[10px]">
                  <span className="text-foreground/80">{d.value.toLocaleString()}</span>
                  <span className="text-muted-foreground">
                    {((d.value / total) * 100).toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
