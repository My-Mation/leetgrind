"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ChevronDown,
  ChevronUp,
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
  EASY: "oklch(0.78 0.18 160)",
  MEDIUM: "oklch(0.82 0.16 80)",
  HARD: "oklch(0.65 0.22 25)",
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

  return (
    <Card className="bg-card/40 border-border/60 hover:border-primary/40 transition-colors overflow-hidden">
      <CardContent className="p-4 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono-num text-xs text-muted-foreground">
                #{s.frontendId}
              </span>
              <span
                className="text-[9px] uppercase tracking-wider font-mono-num px-1.5 py-0.5 rounded"
                style={{ color: diffColor, background: `${diffColor}15` }}
              >
                {s.difficulty}
              </span>
            </div>
            <div className="text-sm font-medium leading-tight line-clamp-2">
              {s.title}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono-num text-2xl font-semibold leading-none">
              {s.score}
            </div>
            <div className="text-[9px] text-muted-foreground font-mono-num">
              /100
            </div>
          </div>
        </div>

        {/* Topic tags */}
        <div className="flex flex-wrap gap-1">
          {s.topicTags.slice(0, 4).map((t) => (
            <Badge
              key={t.slug}
              variant="outline"
              className="text-[9px] font-mono-num h-4 px-1"
            >
              {t.name}
            </Badge>
          ))}
        </div>

        {/* Rationale */}
        <div className="text-[10px] text-muted-foreground leading-relaxed font-mono-num bg-muted/20 border border-border/40 rounded px-2 py-1.5">
          {s.rationale}
        </div>

        {/* Score breakdown toggle */}
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1 text-[10px] font-mono-num text-muted-foreground hover:text-primary transition-colors w-full"
        >
          {open ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
          score breakdown
          <span className="text-muted-foreground/60 ml-auto">
            {s.scoreBreakdown.topicGap +
              s.scoreBreakdown.difficultyProgress +
              s.scoreBreakdown.spacedRepetition +
              s.scoreBreakdown.prerequisite +
              s.scoreBreakdown.acceptanceRate +
              s.scoreBreakdown.freshness}
            /100
          </span>
        </button>

        {open && <ScoreBreakdown b={s.scoreBreakdown} />}

        {/* Actions */}
        <div className="flex gap-1.5 pt-1">
          <Button
            size="sm"
            onClick={onOpenLeetcode}
            className="flex-1 gap-1.5 font-mono-num text-xs h-8"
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
                  onClick={() => setHintOpen(true)}
                  className="font-mono-num text-xs h-8 w-8 p-0"
                >
                  <BrainCircuit className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">describe problem (LLM stub)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onMarkSolved}
                  disabled={marking}
                  className={cn(
                    "font-mono-num text-xs h-8 w-8 p-0",
                    "data-[state=open]:border-[var(--dev-success)]"
                  )}
                >
                  {marking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">mark as solved (manual)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardContent>

      {hintOpen && (
        <ProblemHintDialog
          slug={s.slug}
          title={s.title}
          open={hintOpen}
          onOpenChange={setHintOpen}
        />
      )}
    </Card>
  );
}
