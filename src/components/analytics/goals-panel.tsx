"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Target, Plus, Trash2, Loader2, CheckCircle2 } from "lucide-react";
import { useGoals, useCreateGoal, useDeleteGoal } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { cn } from "@/lib/utils";

const KIND_LABELS: Record<string, string> = {
  TOTAL_SOLVED: "total solved",
  EASY_COUNT: "easy count",
  MEDIUM_COUNT: "medium count",
  HARD_COUNT: "hard count",
  TOPIC_COUNT: "topic count (scoped)",
  TOPICS_TOUCHED: "topics touched",
};

const PRESETS = [
  { kind: "TOTAL_SOLVED", target: 200, label: "Solve 200 problems" },
  { kind: "TOTAL_SOLVED", target: 500, label: "Solve 500 problems" },
  { kind: "EASY_COUNT", target: 100, label: "Crack 100 easy" },
  { kind: "MEDIUM_COUNT", target: 100, label: "Crack 100 medium" },
  { kind: "HARD_COUNT", target: 50, label: "Crack 50 hard" },
  { kind: "TOPICS_TOUCHED", target: 30, label: "Touch 30 topics" },
];

export function GoalsPanel() {
  const username = useAppStore((s) => s.username);
  const goals = useGoals(username || undefined);
  const create = useCreateGoal();
  const del = useDeleteGoal();
  const { toast } = useToast();
  const [kind, setKind] = useState<string>("TOTAL_SOLVED");
  const [target, setTarget] = useState<string>("100");
  const [scope, setScope] = useState<string>("");

  const onCreate = async () => {
    if (!username) {
      toast({ title: "Sync a profile first", variant: "destructive" });
      return;
    }
    const t = parseInt(target, 10);
    if (!t || t <= 0) {
      toast({ title: "Target must be a positive number", variant: "destructive" });
      return;
    }
    if (kind === "TOPIC_COUNT" && !scope.trim()) {
      toast({ title: "Topic slug required for TOPIC_COUNT", variant: "destructive" });
      return;
    }
    try {
      await create.mutateAsync({
        username,
        kind,
        target: t,
        scope: kind === "TOPIC_COUNT" ? scope.trim() : null,
      });
      toast({ title: "Goal added" });
      setTarget("100");
      setScope("");
    } catch (e: any) {
      toast({ title: "Add failed", description: e?.message, variant: "destructive" });
    }
  };

  const onAddPreset = async (p: (typeof PRESETS)[number]) => {
    if (!username) return;
    try {
      await create.mutateAsync({
        username,
        kind: p.kind,
        target: p.target,
        scope: null,
        label: p.label,
      });
      toast({ title: "Goal added", description: p.label });
    } catch (e: any) {
      toast({ title: "Add failed", description: e?.message, variant: "destructive" });
    }
  };

  const onDelete = async (id: string) => {
    if (!username) return;
    try {
      await del.mutateAsync({ username, id });
      toast({ title: "Goal deleted" });
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.message, variant: "destructive" });
    }
  };

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Target className="h-4 w-4 text-primary" />
            goals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to set goals
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Target className="h-4 w-4 text-primary" />
          goals
          {goals.data && (
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
              {goals.data.goals.length} active
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {/* Active goals */}
        <div className="space-y-2">
          {goals.isLoading ? (
            <div className="h-10 animate-pulse bg-muted/30 rounded" />
          ) : goals.data && goals.data.goals.length > 0 ? (
            goals.data.goals.map((g) => {
              const color = g.completed
                ? "var(--primary)"
                : g.pct >= 50
                ? "oklch(0.82 0.06 80)"
                : "oklch(0.6 0.06 200)";
              return (
                <div
                  key={g.id}
                  className="rounded-md border border-border/40 px-3 py-2 space-y-1.5 bg-muted/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {g.completed && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color }} />
                      )}
                      <span className="text-xs text-foreground/90 truncate">
                        {g.label ?? `${KIND_LABELS[g.kind] ?? g.kind}: ${g.target}`}
                        {g.scope && (
                          <span className="text-muted-foreground"> · {g.scope}</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-[10px] text-muted-foreground">
                        <span className="text-foreground/80">{g.current}</span>
                        <span className="text-muted-foreground/60">/{g.target}</span>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDelete(g.id)}
                        className="h-5 w-5 p-0 text-muted-foreground hover:text-[var(--muted-foreground)]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <Progress
                    value={g.pct}
                    className={cn("h-1 bg-muted/40")}
                    style={{ "--progress-color": color } as any}
                  />
                  {g.deadline && (
                    <div className="text-[9px] font-mono-num text-muted-foreground">
                      deadline: {new Date(g.deadline).toLocaleDateString()}
                      {g.remaining > 0 && (
                        <span className="ml-2">
                          {g.remaining} to go · {Math.ceil(g.remaining / Math.max(1, Math.ceil((new Date(g.deadline).getTime() - Date.now()) / 86400_000)))}/day needed
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="text-xs text-muted-foreground py-4 text-center">
              no goals yet — add one below or pick a preset
            </div>
          )}
        </div>

        {/* Presets */}
        <div className="space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            quick presets
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Button
                key={`${p.kind}-${p.target}`}
                size="sm"
                variant="outline"
                onClick={() => onAddPreset(p)}
                disabled={create.isPending}
                className="h-6 text-[10px] font-mono-num gap-1"
              >
                {create.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Plus className="h-3 w-3" />
                )}
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Custom goal form */}
        <div className="space-y-1.5 pt-2 border-t border-border/40">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
            custom goal
          </div>
          <div className="flex flex-col sm:flex-row gap-1.5">
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger className="h-8 font-mono-num text-xs w-full sm:w-44 bg-card/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(KIND_LABELS).map(([k, v]) => (
                  <SelectItem key={k} value={k} className="font-mono-num text-xs">
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {kind === "TOPIC_COUNT" && (
              <Input
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="topic slug (e.g. array)"
                className="h-8 font-mono-num text-xs flex-1 bg-card/60"
              />
            )}
            <Input
              value={target}
              onChange={(e) => setTarget(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="target"
              inputMode="numeric"
              className="h-8 font-mono-num text-xs w-full sm:w-24 bg-card/60"
            />
            <Button
              onClick={onCreate}
              disabled={create.isPending}
              size="sm"
              className="h-8 font-mono-num gap-1.5"
            >
              {create.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              add
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
