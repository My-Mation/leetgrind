"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSolvedHistory, type SolvedHistoryItem } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { CheckCircle2, ExternalLink, History, ArrowRight } from "lucide-react";

const DIFF_COLOR: Record<string, string> = {
  EASY: "var(--muted-foreground)",
  MEDIUM: "var(--muted-foreground)",
  HARD: "var(--muted-foreground)",
};

const DIFF_LABEL: Record<string, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

const SOURCE_LABEL: Record<string, string> = {
  RECENT: "recent",
  PASTED: "pasted",
  PASTE: "pasted",
  EXTENSION: "extension",
};

const SOURCE_COLOR: Record<string, string> = {
  RECENT: "var(--primary)",
  PASTED: "var(--primary)",
  PASTE: "var(--primary)",
  EXTENSION: "var(--primary)",
};

type SortBy = "id" | "title" | "difficulty" | "recent";

function fmtAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function sortItems(items: SolvedHistoryItem[], sortBy: SortBy): SolvedHistoryItem[] {
  const sorted = [...items];
  switch (sortBy) {
    case "id":
      return sorted.sort((a, b) => (a.frontendId ?? 0) - (b.frontendId ?? 0));
    case "title":
      return sorted.sort((a, b) => (a.title ?? a.slug).localeCompare(b.title ?? b.slug));
    case "difficulty":
      // EASY < MEDIUM < HARD, then by id
      const order = { EASY: 0, MEDIUM: 1, HARD: 2 };
      return sorted.sort((a, b) => {
        const d = (order[a.difficulty ?? "HARD"] ?? 2) - (order[b.difficulty ?? "HARD"] ?? 2);
        if (d !== 0) return d;
        return (a.frontendId ?? 0) - (b.frontendId ?? 0);
      });
    case "recent":
      return sorted.sort((a, b) => b.solvedAt.localeCompare(a.solvedAt));
  }
}

export function SolvedHistoryPanel() {
  const username = useAppStore((s) => s.username);
  const setTab = useAppStore((s) => s.setTab);
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortBy>("id");
  const [pageSize, setPageSize] = useState(50);
  const history = useSolvedHistory(username || undefined, {
    page: 1,
    pageSize: 200, // fetch all up to 200
    source: sourceFilter || undefined,
  });

  // Sort client-side
  const sortedItems = useMemo(() => {
    if (!history.data) return [];
    return sortItems(history.data.items, sortBy);
  }, [history.data, sortBy]);

  // Slice to pageSize for display
  const visibleItems = sortedItems.slice(0, pageSize);

  // Group by difficulty when sorting by difficulty
  const groupedByDifficulty = useMemo(() => {
    if (sortBy !== "difficulty" || !history.data) return null;
    const groups: Record<string, SolvedHistoryItem[]> = { EASY: [], MEDIUM: [], HARD: [] };
    for (const item of visibleItems) {
      const d = item.difficulty ?? "HARD";
      if (!groups[d]) groups[d] = [];
      groups[d].push(item);
    }
    return groups;
  }, [visibleItems, sortBy, history.data]);

  if (!username) {
    return (
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <History className="h-4 w-4 text-primary" />
            solved history
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-muted-foreground py-8 text-center">
            sync a profile to see solved history
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <History className="h-4 w-4 text-primary" />
          solved history
          {history.data && (
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
              {history.data.total.toLocaleString()} tracked
            </Badge>
          )}
          {/* Sort selector */}
          {history.data && history.data.total > 0 && (
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
              <SelectTrigger className="h-6 ml-auto w-32 text-[10px] font-mono-num bg-card/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id" className="font-mono-num text-xs">by problem #</SelectItem>
                <SelectItem value="title" className="font-mono-num text-xs">by title</SelectItem>
                <SelectItem value="difficulty" className="font-mono-num text-xs">by difficulty</SelectItem>
                <SelectItem value="recent" className="font-mono-num text-xs">most recent</SelectItem>
              </SelectContent>
            </Select>
          )}
        </CardTitle>
        {/* Source filter chips */}
        {history.data && history.data.total > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            <FilterChip
              active={!sourceFilter}
              onClick={() => {
                setSourceFilter("");
                setPageSize(50);
              }}
              label="all"
              count={history.data.total}
            />
            <FilterChip
              active={sourceFilter === "PASTED"}
              onClick={() => {
                setSourceFilter("PASTED");
                setPageSize(50);
              }}
              label="pasted"
              count={history.data.bySource.PASTED}
            />
            <FilterChip
              active={sourceFilter === "RECENT"}
              onClick={() => {
                setSourceFilter("RECENT");
                setPageSize(50);
              }}
              label="recent"
              count={history.data.bySource.RECENT}
            />
            <FilterChip
              active={sourceFilter === "EXTENSION"}
              onClick={() => {
                setSourceFilter("EXTENSION");
                setPageSize(50);
              }}
              label="extension"
              count={history.data.bySource.EXTENSION}
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="pt-0">
        {history.isLoading ? (
          <div className="space-y-1.5">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : history.isError || !history.data ? (
          <div className="text-xs text-[var(--muted-foreground)] font-mono-num">
            failed to load solved history
          </div>
        ) : history.data.items.length === 0 ? (
          <div className="text-xs text-muted-foreground py-8 text-center space-y-1">
            <div>no solved problems tracked yet</div>
            <div className="text-[10px] text-muted-foreground/70">
              paste problem IDs in Settings → Manually paste solved problem IDs
              to populate this list. Or sync your profile if your Leetcode
              privacy shows recent submissions.
            </div>
          </div>
        ) : (
          <>
            <ScrollArea className="max-h-96">
              {groupedByDifficulty ? (
                // Grouped by difficulty
                <div className="space-y-3">
                  {(["EASY", "MEDIUM", "HARD"] as const).map((diff) => {
                    const items = groupedByDifficulty[diff] ?? [];
                    if (items.length === 0) return null;
                    const color = DIFF_COLOR[diff];
                    return (
                      <div key={diff} className="space-y-1">
                        <div
                          className="flex items-center gap-2 text-[10px] uppercase tracking-wider font-mono-num px-1"
                          style={{ color }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: color }}
                          />
                          {DIFF_LABEL[diff]}
                          <span className="text-muted-foreground/60">
                            ({items.length})
                          </span>
                        </div>
                        <ul className="space-y-0.5">
                          {items.map((item) => (
                            <SolvedRow key={item.id} item={item} />
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              ) : (
                // Flat list
                <ul className="space-y-0.5 pr-2">
                  {visibleItems.map((item) => (
                    <SolvedRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </ScrollArea>
            {/* Footer with load more / see all */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 mt-2">
              <span className="text-[10px] font-mono-num text-muted-foreground">
                showing {visibleItems.length} of {history.data.total}
              </span>
              <div className="flex gap-1.5">
                {visibleItems.length < history.data.total && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPageSize((n) => Math.min(history.data!.total, n + 50))}
                    className="h-6 text-[10px] font-mono-num gap-1"
                  >
                    load more
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setTab("problems")}
                  className="h-6 text-[10px] font-mono-num gap-1 text-muted-foreground hover:text-primary"
                >
                  browse all
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function SolvedRow({ item }: { item: SolvedHistoryItem }) {
  const diffColor = item.difficulty ? DIFF_COLOR[item.difficulty] : "var(--muted-foreground)";
  const sourceColor = SOURCE_COLOR[item.source] ?? "var(--muted-foreground)";
  return (
    <li className="flex items-center gap-2 px-2 py-1 rounded text-xs hover:bg-muted/30 transition-colors group">
      <CheckCircle2
        className="h-3 w-3 shrink-0"
        style={{ color: sourceColor }}
      />
      {item.frontendId && (
        <span className="font-mono-num text-[10px] text-muted-foreground w-10 shrink-0">
          #{item.frontendId}
        </span>
      )}
      {item.difficulty && (
        <span
          className="text-[9px] uppercase tracking-wider font-mono-num px-1 py-0.5 rounded shrink-0"
          style={{ color: diffColor, background: `color-mix(in oklch, ${diffColor} 12%, transparent)` }}
        >
          {item.difficulty[0]}
        </span>
      )}
      <button
        onClick={() =>
          window.open(item.url, "_blank", "noopener,noreferrer")
        }
        className="text-xs text-left truncate hover:text-primary transition-colors flex-1 min-w-0"
        title={item.title ?? item.slug}
      >
        {item.title ?? item.slug}
      </button>
      {/* Tags — smaller, max 2 */}
      <div className="hidden md:flex gap-1 shrink-0">
        {item.topicTags.slice(0, 2).map((t) => (
          <span
            key={t.slug}
            className="text-[9px] font-mono-num px-1.5 py-0.5 rounded-sm bg-muted/40 text-muted-foreground"
          >
            {t.name}
          </span>
        ))}
      </div>
      <span
        className="text-[9px] font-mono-num uppercase tracking-wider shrink-0"
        style={{ color: sourceColor }}
      >
        {SOURCE_LABEL[item.source] ?? item.source.toLowerCase()}
      </span>
      <span className="font-mono-num text-[9px] text-muted-foreground/70 shrink-0 w-10 text-right">
        {fmtAgo(item.solvedAt)}
      </span>
      <Button
        size="sm"
        variant="ghost"
        className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={() =>
          window.open(item.url, "_blank", "noopener,noreferrer")
        }
      >
        <ExternalLink className="h-3 w-3" />
      </Button>
    </li>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`text-[10px] font-mono-num px-2 py-0.5 rounded border transition-colors ${
        active
          ? "border-primary bg-primary/10 text-primary"
          : "border-border/40 text-muted-foreground hover:border-primary/40"
      }`}
    >
      {label} <span className="opacity-60">({count})</span>
    </button>
  );
}
