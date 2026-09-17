"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ExternalLink,
  BrainCircuit,
  Check,
  Loader2,
} from "lucide-react";
import { ScoreBreakdown } from "./score-breakdown";
import { ProblemHintDialog } from "./problem-hint-dialog";
import { useIngest } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/store/useAppStore";
import type { Suggestion } from "@/lib/api";
import { cn } from "@/lib/utils";

const DIFF_COLOR: Record<string, string> = {
  EASY: "var(--dev-success)",
  MEDIUM: "var(--dev-warn)",
  HARD: "var(--dev-danger)",
};

const DIFF_LABEL: Record<string, string> = {
  EASY: "E",
  MEDIUM: "M",
  HARD: "H",
};

export function SuggestionCard({ s }: { s: Suggestion }) {
  const [open, setOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const username = useAppStore((st) => st.username);
  const ingest = useIngest();
  const { toast } = useToast();
  const [marking, setMarking] = useState(false);

  const diffColor = DIFF_COLOR[s.difficulty];

  const onOpenLeetcode = () => {
    window.open(s.url, "_blank", "noopener,noreferrer");
  };

  const onMarkSolved = async () => {
    if (!username) return;
    setMarking(true);
    try {
      await ingest.mutateAsync({ username, ids: [s.frontendId] });
      toast({
        title: "Marked as solved",
        description: `${s.frontendId}. ${s.title}`,
      });
    } catch (e: any) {
      toast({
        title: "Could not mark",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setMarking(false);
    }
  };

  // Score → ring color
  const scoreColor =
    s.score >= 80
      ? "var(--primary)"
      : s.score >= 60
      ? "var(--chart-2)"
      : "var(--muted-foreground)";

  return (
    <div
      className="group relative rounded-lg border border-border/60 bg-card/40 hover:border-primary/40 transition-all hover:bg-card/60 hover:shadow-lg hover:shadow-primary/5 cursor-default overflow-hidden"
      onClick={() => setOpen((o) => !o)}
    >
      {/* Score ring (left accent bar) */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1"
        style={{ background: scoreColor }}
      />

      <div className="p-3.5 pl-4 space-y-2.5">
        {/* Header: ID + difficulty + score */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="font-mono-num text-[10px] text-muted-foreground">
                #{s.frontendId}
              </span>
              <span
                className="text-[9px] font-mono-num font-semibold px-1 py-0.5 rounded"
                style={{ color: diffColor, background: `color-mix(in oklch, ${diffColor} 12%, transparent)` }}
              >
                {DIFF_LABEL[s.difficulty]}
              </span>
              {/* Primary topic — the most important tag */}
              {s.topicTags[0] && (
                <span
                  className="text-[9px] font-mono-num px-1 py-0.5 rounded border"
                  style={{
                    color: "var(--primary)",
                    borderColor: "color-mix(in oklch, var(--primary) 30%, var(--border))",
                    background: "color-mix(in oklch, var(--primary) 6%, transparent)",
                  }}
                >
                  {s.topicTags[0].name}
                </span>
              )}
            </div>
            <div className="text-sm font-medium leading-tight line-clamp-2 group-hover:text-primary transition-colors">
              {s.title}
            </div>
          </div>
          {/* Score badge */}
          <div className="shrink-0 text-right">
            <div
              className="font-mono-num text-xl font-semibold leading-none"
              style={{ color: scoreColor }}
            >
              {s.score}
            </div>
            <div className="text-[8px] text-muted-foreground font-mono-num mt-0.5">
              /100
            </div>
          </div>
        </div>

        {/* Topic tags — smaller, show names, max 3 */}
        {s.topicTags.length > 1 && (
          <div className="flex flex-wrap gap-1">
            {s.topicTags.slice(1, 4).map((t) => (
              <span
                key={t.slug}
                className="text-[9px] font-mono-num px-1.5 py-0.5 rounded-sm bg-muted/40 text-muted-foreground"
              >
                {t.name}
              </span>
            ))}
            {s.topicTags.length > 4 && (
              <span className="text-[9px] font-mono-num text-muted-foreground/60">
                +{s.topicTags.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Rationale — single line, ellipsis */}
        <div className="text-[10px] text-muted-foreground/80 leading-snug font-mono-num line-clamp-1">
          {s.rationale}
        </div>

        {/* Score breakdown — expandable on click */}
        {open && (
          <div className="pt-2 border-t border-border/40">
            <ScoreBreakdown b={s.scoreBreakdown} />
          </div>
        )}

        {/* Actions — appear on hover */}
        <div className="flex items-center gap-1 pt-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLeetcode();
            }}
            className="h-7 gap-1.5 font-mono-num text-xs flex-1"
          >
            <ExternalLink className="h-3 w-3" />
            open
          </Button>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHintOpen(true);
                  }}
                  className="font-mono-num text-xs h-7 w-7 p-0"
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">describe problem</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkSolved();
                  }}
                  disabled={marking}
                  className="font-mono-num text-xs h-7 w-7 p-0"
                >
                  {marking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">mark solved</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Click hint when not hovered */}
      {!open && (
        <div className="px-3.5 pb-1 text-[9px] text-muted-foreground/40 font-mono-num">
          click for breakdown
        </div>
      )}

      {hintOpen && (
        <ProblemHintDialog
          slug={s.slug}
          title={s.title}
          open={hintOpen}
          onOpenChange={setHintOpen}
        />
      )}
    </div>
  );
}
