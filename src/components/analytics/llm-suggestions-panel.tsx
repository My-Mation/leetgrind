"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLLMInsights, type LLMSuggestion } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { Sparkles, ExternalLink, Loader2, RefreshCw, ArrowRight } from "lucide-react";

const PRIORITY_LABEL: Record<string, string> = {
  high: "high",
  medium: "medium",
  low: "low",
};

export function LLMSuggestionsPanel() {
  const username = useAppStore((s) => s.username);
  const insights = useLLMInsights(username || undefined);

  if (!username) return null;

  const suggestions = insights.data?.suggestions ?? [];

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <Sparkles className="h-4 w-4 text-primary" />
          AI-suggested problems
          {suggestions.length > 0 && (
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
              {suggestions.length}
            </Badge>
          )}
          <span className="text-muted-foreground text-xs font-normal ml-1">
            complementary to the algorithm's picks
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => insights.refetch()}
            disabled={insights.isFetching}
            className="h-5 ml-auto text-[10px] font-mono-num gap-1 text-muted-foreground hover:text-primary"
          >
            {insights.isFetching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            refresh
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {insights.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        ) : insights.isError || !insights.data ? (
          <div className="text-xs text-muted-foreground font-mono-num">
            failed to load AI suggestions
          </div>
        ) : suggestions.length === 0 ? (
          <div className="text-xs text-muted-foreground py-4 text-center">
            no AI suggestions available
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {suggestions.map((s) => (
              <LLMSuggestionCard key={s.slug} s={s} />
            ))}
          </div>
        )}

        {insights.data?.source === "stub" && suggestions.length > 0 && (
          <div className="text-[10px] text-muted-foreground/70 leading-relaxed pt-2 mt-2 border-t border-border/40">
            <span className="font-mono-num text-primary">stub mode:</span>{" "}
            AI suggestions are derived from the algorithm's scoring data with
            LLM-style reasoning. When an LLM API key is configured, these will
            be real AI picks with unique problem recommendations.
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LLMSuggestionCard({ s }: { s: LLMSuggestion }) {
  const priorityColor =
    s.priority === "high"
      ? "var(--primary)"
      : s.priority === "medium"
      ? "var(--muted-foreground)"
      : "var(--muted-foreground)";

  return (
    <div className="rounded-lg border border-border/40 bg-card/40 p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            {s.frontendId && (
              <span className="font-mono-num text-[10px] text-muted-foreground">
                #{s.frontendId}
              </span>
            )}
            {s.difficulty && (
              <span className="text-[9px] font-mono-num text-muted-foreground">
                {s.difficulty.toLowerCase()}
              </span>
            )}
            <span
              className="text-[9px] font-mono-num px-1.5 py-0.5 rounded"
              style={{ color: priorityColor, background: `color-mix(in oklch, ${priorityColor} 8%, transparent)` }}
            >
              {PRIORITY_LABEL[s.priority]} priority
            </span>
          </div>
          <button
            onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
            className="text-sm font-medium leading-tight line-clamp-2 text-left hover:text-primary transition-colors"
          >
            {s.title}
          </button>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
          className="h-7 w-7 p-0 shrink-0"
        >
          <ExternalLink className="h-3 w-3" />
        </Button>
      </div>

      {/* Topic tags */}
      {s.topicTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {s.topicTags.slice(0, 3).map((t) => (
            <span
              key={t.slug}
              className="text-[9px] font-mono-num px-1.5 py-0.5 rounded-sm bg-muted/40 text-muted-foreground"
            >
              {t.name}
            </span>
          ))}
        </div>
      )}

      {/* AI reasoning */}
      <div className="text-[10px] text-muted-foreground/80 leading-snug font-mono-num bg-muted/20 border border-border/40 rounded px-2 py-1.5 flex items-start gap-1.5">
        <ArrowRight className="h-3 w-3 mt-0.5 shrink-0 text-primary" />
        <span>{s.reason}</span>
      </div>
    </div>
  );
}
