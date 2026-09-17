"use client";

import { useState, useMemo, useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useProblems, useIngest } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Search,
  ExternalLink,
  CheckCircle2,
  Circle,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { ProblemHintDialog } from "./problem-hint-dialog";

const DIFF_COLOR: Record<string, string> = {
  EASY: "var(--muted-foreground)",
  MEDIUM: "var(--muted-foreground)",
  HARD: "var(--muted-foreground)",
};

export function ProblemsPanel() {
  const username = useAppStore((s) => s.username);
  const presetTopic = useAppStore((s) => s.presetTopic);
  const setPresetTopic = useAppStore((s) => s.setPresetTopic);
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState<string>(presetTopic ?? "__all__");
  const [difficulty, setDifficulty] = useState<string>("__all__");
  const [solved, setSolved] = useState<"true" | "false" | "any">("any");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [hintSlug, setHintSlug] = useState<string | null>(null);
  const [hintTitle, setHintTitle] = useState<string>("");

  // Apply presetTopic (deep-linked from WeaknessAnalysis / TopicHeatmap) once
  useEffect(() => {
    if (presetTopic) {
      setTopic(presetTopic);
      setPresetTopic(null);
      setPage(1);
    }
  }, [presetTopic, setPresetTopic]);

  // Debounce search input
  const [debouncedQ, setDebouncedQ] = useState("");
  useMemo(() => {
    const id = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(id);
  }, [q]);

  const problems = useProblems({
    q: debouncedQ || undefined,
    topic: topic === "__all__" ? undefined : topic,
    difficulty: difficulty === "__all__" ? undefined : difficulty,
    solved,
    username: username || undefined,
    page,
    pageSize,
  });

  const { toast } = useToast();
  const ingest = useIngest();
  const [marking, setMarking] = useState<string | null>(null);

  const onMark = async (frontendId: number, slug: string, title: string) => {
    if (!username) {
      toast({
        title: "Sync a profile first",
        description: "Markers are tracked per username",
        variant: "destructive",
      });
      return;
    }
    setMarking(slug);
    try {
      await ingest.mutateAsync({ username, ids: [frontendId] });
      toast({
        title: "Marked solved",
        description: `#${frontendId} ${title}`,
      });
    } catch (e: any) {
      toast({
        title: "Mark failed",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setMarking(null);
    }
  };

  // Reset page on filter change
  const onFilterChange = <T,>(setter: (v: T) => void, v: T) => {
    setter(v);
    setPage(1);
  };

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="search by title (e.g. two-sum, dynamic)…"
            className="pl-9 font-mono-num bg-card/60"
          />
        </div>
        <Select
          value={difficulty}
          onValueChange={(v) => onFilterChange(setDifficulty, v)}
        >
          <SelectTrigger className="w-full sm:w-36 font-mono-num bg-card/60">
            <SelectValue placeholder="difficulty" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">all difficulties</SelectItem>
            <SelectItem value="EASY">easy</SelectItem>
            <SelectItem value="MEDIUM">medium</SelectItem>
            <SelectItem value="HARD">hard</SelectItem>
          </SelectContent>
        </Select>
        <Select value={topic} onValueChange={(v) => onFilterChange(setTopic, v)}>
          <SelectTrigger className="w-full sm:w-44 font-mono-num bg-card/60">
            <SelectValue placeholder="topic" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">all topics</SelectItem>
            <SelectItem value="array">array</SelectItem>
            <SelectItem value="string">string</SelectItem>
            <SelectItem value="hash-table">hash table</SelectItem>
            <SelectItem value="dynamic-programming">dynamic programming</SelectItem>
            <SelectItem value="math">math</SelectItem>
            <SelectItem value="sorting">sorting</SelectItem>
            <SelectItem value="greedy">greedy</SelectItem>
            <SelectItem value="depth-first-search">dfs</SelectItem>
            <SelectItem value="breadth-first-search">bfs</SelectItem>
            <SelectItem value="binary-search">binary search</SelectItem>
            <SelectItem value="tree">tree</SelectItem>
            <SelectItem value="linked-list">linked list</SelectItem>
            <SelectItem value="two-pointers">two pointers</SelectItem>
            <SelectItem value="sliding-window">sliding window</SelectItem>
            <SelectItem value="stack">stack</SelectItem>
            <SelectItem value="heap-priority-queue">heap</SelectItem>
            <SelectItem value="graph">graph</SelectItem>
            <SelectItem value="backtracking">backtracking</SelectItem>
            <SelectItem value="recursion">recursion</SelectItem>
            <SelectItem value="matrix">matrix</SelectItem>
            <SelectItem value="bit-manipulation">bit manipulation</SelectItem>
          </SelectContent>
        </Select>
        {username && (
          <Select
            value={solved}
            onValueChange={(v) =>
              onFilterChange(setSolved, v as "true" | "false" | "any")
            }
          >
            <SelectTrigger className="w-full sm:w-32 font-mono-num bg-card/60">
              <SelectValue placeholder="solved" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">any</SelectItem>
              <SelectItem value="false">unsolved</SelectItem>
              <SelectItem value="true">solved</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Result count + page info */}
      <div className="flex items-center justify-between text-xs font-mono-num text-muted-foreground">
        <span>
          {problems.data
            ? `${problems.data.total.toLocaleString()} problems`
            : "loading…"}
          {debouncedQ && (
            <span className="text-muted-foreground/60"> matching &quot;{debouncedQ}&quot;</span>
          )}
        </span>
        {problems.data && (
          <span>
            page {page} / {problems.data.pageCount}
          </span>
        )}
      </div>

      {/* List */}
      <Card className="bg-card/40 border-border/60">
        <CardContent className="p-0">
          {problems.isLoading ? (
            <div className="p-3 space-y-2">
              {[...Array(8)].map((_, i) => (
                <Skeleton key={i} className="h-9" />
              ))}
            </div>
          ) : problems.isError ? (
            <div className="p-6 text-sm text-[var(--muted-foreground)] font-mono-num">
              failed to load — problem DB may be empty
            </div>
          ) : problems.data && problems.data.items.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground font-mono-num">
              no problems match
            </div>
          ) : (
            <ul className="divide-y divide-border/40">
              {problems.data?.items.map((p) => {
                const diffColor = DIFF_COLOR[p.difficulty];
                return (
                  <li
                    key={p.slug}
                    className="flex items-center gap-3 px-3 py-2 hover:bg-muted/30 transition-colors group"
                  >
                    {/* solved indicator */}
                    <div className="shrink-0">
                      {p.solved === true ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" />
                      ) : p.solved === false ? (
                        <Circle className="h-4 w-4 text-muted-foreground/40" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground/20" />
                      )}
                    </div>
                    <span className="font-mono-num text-xs text-muted-foreground w-12 shrink-0">
                      #{p.frontendId}
                    </span>
                    <span
                      className="text-[9px] uppercase tracking-wider font-mono-num px-1.5 py-0.5 rounded shrink-0"
                      style={{ color: diffColor, background: `${diffColor}15` }}
                    >
                      {p.difficulty[0]}
                    </span>
                    <button
                      onClick={() => {
                        setHintSlug(p.slug);
                        setHintTitle(p.title);
                      }}
                      className="text-sm text-left truncate hover:text-primary transition-colors flex-1 min-w-0"
                      title={p.title}
                    >
                      {p.title}
                    </button>
                    {/* tags */}
                    <div className="hidden md:flex gap-1 shrink-0">
                      {p.topicTags.slice(0, 2).map((t) => (
                        <Badge
                          key={t.slug}
                          variant="outline"
                          className="text-[9px] font-mono-num h-4 px-1"
                        >
                          {t.name}
                        </Badge>
                      ))}
                    </div>
                    <span className="hidden sm:inline text-[10px] font-mono-num text-muted-foreground shrink-0 w-12 text-right">
                      {p.acRate.toFixed(0)}%
                    </span>
                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0"
                        onClick={() =>
                          window.open(p.url, "_blank", "noopener,noreferrer")
                        }
                        title="open in leetcode"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                      {username && p.solved !== true && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 w-7 p-0"
                          disabled={marking === p.slug}
                          onClick={() => onMark(p.frontendId, p.slug, p.title)}
                          title="mark solved"
                        >
                          {marking === p.slug ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {problems.data && problems.data.pageCount > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="font-mono-num"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            prev
          </Button>
          <span className="font-mono-num text-xs text-muted-foreground">
            {page} / {problems.data.pageCount}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= problems.data.pageCount}
            onClick={() => setPage((p) => p + 1)}
            className="font-mono-num"
          >
            next
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {hintSlug && (
        <ProblemHintDialog
          slug={hintSlug}
          title={hintTitle}
          open={!!hintSlug}
          onOpenChange={(v) => !v && setHintSlug(null)}
        />
      )}
    </div>
  );
}
