"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSolvedHistory } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { CheckCircle2, ExternalLink, Loader2, History, ArrowRight } from "lucide-react";
import { useState } from "react";

const DIFF_COLOR: Record<string, string> = {
  EASY: "var(--dev-success)",
  MEDIUM: "var(--dev-warn)",
  HARD: "var(--dev-danger)",
};

const SOURCE_LABEL: Record<string, string> = {
  RECENT: "recent",
  PASTED: "pasted",
  PASTE: "pasted",
  EXTENSION: "extension",
};

const SOURCE_COLOR: Record<string, string> = {
  RECENT: "var(--chart-3)",
  PASTED: "var(--chart-2)",
  PASTE: "var(--chart-2)",
  EXTENSION: "var(--chart-4)",
};

function fmtAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function SolvedHistoryPanel() {
  const username = useAppStore((s) => s.username);
  const setTab = useAppStore((s) => s.setTab);
  const [sourceFilter, setSourceFilter] = useState<string>("");
  const [pageSize, setPageSize] = useState(50);
  const history = useSolvedHistory(username || undefined, {
    page: 1,
    pageSize,
    source: sourceFilter || undefined,
  });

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
          <div className="text-xs text-[var(--dev-danger)] font-mono-num">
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
              <ul className="space-y-0.5 pr-2">
                {history.data.items.map((item) => {
                  const diffColor = item.difficulty ? DIFF_COLOR[item.difficulty] : "var(--muted-foreground)";
                  const sourceColor = SOURCE_COLOR[item.source] ?? "var(--muted-foreground)";
                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded text-xs hover:bg-muted/30 transition-colors group"
                    >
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
                      {/* Tags (hidden on small) */}
                      <div className="hidden md:flex gap-1 shrink-0">
                        {item.topicTags.slice(0, 2).map((t) => (
                          <Badge
                            key={t.slug}
                            variant="outline"
                            className="text-[9px] font-mono-num h-4 px-1"
                          >
                            {t.name}
                          </Badge>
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
                })}
              </ul>
            </ScrollArea>
            {/* Footer with load more / see all */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40 mt-2">
              <span className="text-[10px] font-mono-num text-muted-foreground">
                showing {history.data.items.length} of {history.data.total}
              </span>
              <div className="flex gap-1.5">
                {history.data.items.length < history.data.total && (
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
