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
import { useIngest, useLLMUpdate } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/store/useAppStore";
import type { Suggestion } from "@/lib/api";

export function SuggestionCard({ s }: { s: Suggestion }) {
  const [open, setOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const username = useAppStore((st) => st.username);
  const ingest = useIngest();
  const llmUpdate = useLLMUpdate();
  const { toast } = useToast();
  const [marking, setMarking] = useState(false);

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
      // Trigger LLM update — 1 prompt to refresh insights/suggestions
      try {
        await llmUpdate.mutateAsync({
          username,
          event: { type: "solve", detail: `solved #${s.frontendId} ${s.title}` },
        });
      } catch (e) {
        // LLM update failure is non-blocking — stub mode is fine
        console.warn("LLM update failed:", e);
      }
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

  // Score → only 2 colors: primary for high scores, muted for low
  const scoreColor =
    s.score >= 60 ? "var(--primary)" : "var(--muted-foreground)";

  return (
    <div
      className="group relative rounded-lg border border-border/40 bg-card/40 transition-colors cursor-default overflow-hidden"
      onClick={() => setOpen((o) => !o)}
    >
      <div className="p-5 space-y-4">
        {/* Header: ID + primary topic + score */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-mono-num text-[10px] text-muted-foreground">
                #{s.frontendId}
              </span>
              {/* Primary topic — the most important tag */}
              {s.topicTags[0] && (
                <span
                  className="text-[9px] font-mono-num px-1.5 py-0.5 rounded"
                  style={{
                    color: "var(--primary)",
                    background: "color-mix(in oklch, var(--primary) 8%, transparent)",
                  }}
                >
                  {s.topicTags[0].name}
                </span>
              )}
            </div>
            <div className="text-sm font-medium leading-tight line-clamp-2">
              {s.title}
            </div>
          </div>
          {/* Score badge */}
          <div className="shrink-0 text-right">
            <div
              className="font-mono-num text-2xl font-semibold leading-none"
              style={{ color: scoreColor }}
            >
              {s.score}
            </div>
            <div className="text-[8px] text-muted-foreground font-mono-num mt-1">
              /100
            </div>
          </div>
        </div>

        {/* Topic tags — smaller, show names, max 3 */}
        {s.topicTags.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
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

        {/* Why this recommendation */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[9px] font-mono-num uppercase text-primary/80">
            <span>Why this?</span>
            {s.estimatedMinutes && <span>~{s.estimatedMinutes}m est.</span>}
          </div>
          <div className="text-[10px] text-muted-foreground/90 leading-snug font-mono-num line-clamp-2">
            {(s.decisionReasons && s.decisionReasons.length > 0
              ? s.decisionReasons.slice(0, 2).join(" · ")
              : s.rationale)}
          </div>
        </div>

        {/* Score breakdown — expandable on click */}
        {open && (
          <div className="pt-3 border-t border-border/40">
            <ScoreBreakdown b={s.scoreBreakdown} />
          </div>
        )}

        {/* Actions — appear on hover */}
        <div className="flex items-center gap-1.5 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLeetcode();
            }}
            className="h-8 gap-1.5 font-mono-num text-xs flex-1"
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
                  className="font-mono-num text-xs h-8 w-8 p-0"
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
                  className="font-mono-num text-xs h-8 w-8 p-0"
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
        <div className="px-5 pb-2 text-[9px] text-muted-foreground/40 font-mono-num">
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
