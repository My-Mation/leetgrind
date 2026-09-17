"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "lucide-react";
import { useCalendar } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

// GitHub-style heatmap of solved days.
// We render the last 53 weeks (so the grid is rectangular), starting Sunday.
// Each cell is colored by solve count relative to maxInDay.

function heatColor(count: number, max: number): string {
  if (count === 0 || max === 0) return "var(--muted)";
  const r = count / max;
  // 4 buckets: subtle, low, mid, high
  if (r < 0.25) return "color-mix(in oklch, var(--primary) 25%, var(--muted))";
  if (r < 0.5) return "color-mix(in oklch, var(--primary) 50%, var(--muted))";
  if (r < 0.75) return "color-mix(in oklch, var(--primary) 75%, var(--muted))";
  return "var(--primary)";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarHeatmap() {
  const username = useAppStore((s) => s.username);
  const cal = useCalendar(username || undefined, 365);

  const weeks = useMemo(() => {
    if (!cal.data) return [];
    // Group days by week (Sun-Sat). Pad start so first column is the week of the earliest day.
    const days = cal.data.days;
    if (days.length === 0) return [];
    const first = new Date(days[0].date + "T00:00:00Z");
    const firstDow = first.getUTCDay(); // 0=Sun
    const padded: (typeof days[number] | null)[] = [
      ...Array(firstDow).fill(null),
      ...days,
    ];
    // Chunk into weeks of 7
    const out: (typeof days[number] | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      out.push(padded.slice(i, i + 7));
    }
    return out;
  }, [cal.data]);

  // Determine which month labels to show
  const monthLabels = useMemo(() => {
    if (weeks.length === 0) return [];
    const labels: { col: number; label: string }[] = [];
    let lastMonth = -1;
    weeks.forEach((w, i) => {
      const firstDay = w.find((d) => d);
      if (!firstDay) return;
      const m = new Date(firstDay.date + "T00:00:00Z").getUTCMonth();
      if (m !== lastMonth) {
        labels.push({ col: i, label: MONTHS[m] });
        lastMonth = m;
      }
    });
    return labels;
  }, [weeks]);

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Calendar className="h-4 w-4 text-primary" />
            solve calendar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to see your solve calendar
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
            <Calendar className="h-4 w-4 text-primary" />
            solve calendar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-32 animate-pulse bg-muted/30 rounded" />
        </CardContent>
      </Card>
    );
  }

  if (cal.isError || !cal.data) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Calendar className="h-4 w-4 text-primary" />
            solve calendar
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-[var(--muted-foreground)] font-mono-num">
            failed to load calendar
          </div>
        </CardContent>
      </Card>
    );
  }

  const d = cal.data;
  const cellSize = 11;
  const gap = 2;
  const totalWidth = weeks.length * (cellSize + gap);

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Calendar className="h-4 w-4 text-primary" />
          solve calendar
          <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1 gap-1">
            {d.source === "official" ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
                official
              </>
            ) : (
              <>derived</>
            )}
          </Badge>
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {d.streak}d streak · {d.activeDays} active days in last {d.windowDays}d
            {d.maxInDay > 0 && (
              <> · peak {d.maxInDay}/day</>
            )}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="overflow-x-auto pb-2">
          <div className="inline-block min-w-full">
            {/* Month labels */}
            <div
              className="relative h-4 mb-1"
              style={{ width: totalWidth }}
            >
              {monthLabels.map((m) => (
                <span
                  key={m.col}
                  className="absolute text-[9px] text-muted-foreground font-mono-num"
                  style={{ left: m.col * (cellSize + gap) }}
                >
                  {m.label}
                </span>
              ))}
            </div>
            {/* Grid + DOW labels */}
            <div className="flex gap-1">
              <div className="flex flex-col gap-[2px] pr-1 text-[9px] text-muted-foreground font-mono-num w-7">
                {DowLabels()}
              </div>
              <div
                className="grid gap-[2px]"
                style={{
                  gridTemplateColumns: `repeat(${weeks.length}, ${cellSize}px)`,
                  gridAutoFlow: "column",
                  gridTemplateRows: `repeat(7, ${cellSize}px)`,
                }}
              >
                {weeks.flatMap((week, wi) =>
                  week.map((day, di) => {
                    if (!day) {
                      return (
                        <div
                          key={`${wi}-${di}`}
                          style={{ width: cellSize, height: cellSize }}
                          className="rounded-[2px] bg-transparent"
                        />
                      );
                    }
                    const dow = new Date(day.date + "T00:00:00Z").getUTCDay();
                    return (
                      <div
                        key={`${wi}-${di}`}
                        className="rounded-[2px] border border-border/20 transition-transform hover:scale-125 cursor-default"
                        style={{
                          width: cellSize,
                          height: cellSize,
                          background: heatColor(day.count, d.maxInDay),
                        }}
                        title={`${day.date} (${DOW[dow]}) — ${day.count} submissions${
                          day.leetcode ? ` · ${day.leetcode} leetcode` : ""
                        }${day.pasted ? ` · ${day.pasted} pasted` : ""}${
                          day.recent ? ` · ${day.recent} recent` : ""
                        }${day.extension ? ` · ${day.extension} ext` : ""
                        }`}
                      />
                    );
                  })
                )}
              </div>
            </div>
            {/* Legend */}
            <div className="flex items-center justify-between mt-3 text-[10px] font-mono-num text-muted-foreground">
              <span>
                {DOW[0]} → {DOW[6]} (columns are weeks)
              </span>
              <div className="flex items-center gap-1.5">
                <span>less</span>
                {[0, 0.25, 0.5, 0.75, 1].map((r) => (
                  <div
                    key={r}
                    className="rounded-[2px]"
                    style={{
                      width: cellSize,
                      height: cellSize,
                      background: r === 0 ? "var(--muted)" : heatColor(r * d.maxInDay, d.maxInDay),
                    }}
                  />
                ))}
                <span>more</span>
              </div>
            </div>
            {d.totalInWindow === 0 && (
              <div className="mt-3 text-[10px] text-muted-foreground/80 leading-relaxed">
                no submission activity in the last {d.windowDays} days. Re-sync
                your profile to refresh the official Leetcode calendar.
              </div>
            )}
            {!d.hasOfficialCalendar && d.totalInWindow > 0 && (
              <div className="mt-3 text-[10px] text-[var(--muted-foreground)]/80 leading-relaxed">
                showing derived data only — official Leetcode submission calendar
                not available. Re-sync your profile to fetch it.
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Compact DOW labels (only show Sun, Wed, Sat to avoid overlap)
function DowLabels() {
  return (
    <>
      <span className="h-[11px] leading-[11px]">Sun</span>
      <span className="h-[11px] leading-[11px] opacity-0">Mon</span>
      <span className="h-[11px] leading-[11px]">Wed</span>
      <span className="h-[11px] leading-[11px] opacity-0">Fri</span>
      <span className="h-[11px] leading-[11px]">Sat</span>
    </>
  );
}
