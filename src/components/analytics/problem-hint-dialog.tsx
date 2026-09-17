"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { BrainCircuit, ExternalLink, AlertTriangle } from "lucide-react";
import { useHint } from "@/lib/api";

export function ProblemHintDialog({
  slug,
  title,
  open,
  onOpenChange,
}: {
  slug: string;
  title: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const hint = useHint(open ? slug : undefined);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto bg-card border-border/60">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono-num text-base">
            <BrainCircuit className="h-4 w-4 text-primary" />
            {title}
          </DialogTitle>
          <DialogDescription className="font-mono-num text-xs">
            problem descriptor · stub mode (real LLM not wired)
          </DialogDescription>
        </DialogHeader>

        {hint.isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        )}

        {hint.isError && (
          <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)] font-mono-num">
            <AlertTriangle className="h-4 w-4" />
            failed to fetch problem — may be rate-limited
          </div>
        )}

        {hint.data && (
          <div className="space-y-4 text-sm">
            {/* Stub badge */}
            <div className="flex items-center gap-2 text-[10px] font-mono-num text-[var(--muted-foreground)] bg-[var(--muted-foreground)]/10 border border-[var(--muted-foreground)]/30 rounded px-2 py-1.5">
              <AlertTriangle className="h-3 w-3" />
              stub output — not AI-generated yet. When an LLM API key is wired
              up (POST /api/llm/hint), this same UI will show real generated hints.
            </div>

            {/* Summary */}
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-mono-num">
                summary
              </div>
              <div className="text-foreground/90 leading-relaxed">
                {hint.data.summary || "(no cached summary)"}
              </div>
            </div>

            {/* Concepts */}
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-mono-num">
                concepts
              </div>
              <div className="flex flex-wrap gap-1.5">
                {hint.data.concepts.map((c: string, i: number) => (
                  <Badge
                    key={i}
                    variant="outline"
                    className="text-[10px] font-mono-num"
                  >
                    {c}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Approach hints */}
            {hint.data.approachHints.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-mono-num">
                  approach steps (cached)
                </div>
                <ol className="space-y-1.5 list-none">
                  {hint.data.approachHints.map(
                    (h: { step: number; text: string }, i: number) => (
                      <li
                        key={i}
                        className="flex gap-2 text-foreground/85 leading-relaxed"
                      >
                        <span className="font-mono-num text-primary shrink-0">
                          {h.step}.
                        </span>
                        <span>{h.text}</span>
                      </li>
                    )
                  )}
                </ol>
              </div>
            )}

            {/* Edge cases */}
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-mono-num">
                edge cases to consider
              </div>
              <ul className="space-y-1 list-disc list-inside text-foreground/80">
                {hint.data.edgeCases.map((e: string, i: number) => (
                  <li key={i} className="text-xs">
                    {e}
                  </li>
                ))}
              </ul>
            </div>

            {/* Sample test case */}
            {hint.data.sampleTestCase && (
              <div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-mono-num">
                  sample test case
                </div>
                <pre className="bg-muted/30 border border-border/40 rounded p-2 text-xs font-mono-num overflow-x-auto">
                  {hint.data.sampleTestCase}
                </pre>
              </div>
            )}

            <div className="flex gap-2 pt-2 border-t border-border/40">
              <Button
                size="sm"
                onClick={() =>
                  window.open(hint.data.url, "_blank", "noopener,noreferrer")
                }
                className="gap-1.5 font-mono-num"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                open in leetcode
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled
                className="gap-1.5 font-mono-num text-xs"
                title="POST /api/llm/hint not yet implemented"
              >
                <BrainCircuit className="h-3.5 w-3.5" />
                ask LLM (soon)
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
