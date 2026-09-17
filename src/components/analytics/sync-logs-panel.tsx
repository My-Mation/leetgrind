"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  useSyncLogs,
  useClearSyncLogs,
} from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";
import { History, CheckCircle2, AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<string, string> = {
  PROBLEMS: "problem db sync",
  PROFILE: "profile sync",
  SUGGESTIONS: "suggestions",
  INGEST: "ingest",
  LLM_HINT: "llm hint",
  RESET: "reset",
};

function fmtAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function SyncLogsPanel() {
  const username = useAppStore((s) => s.username);
  const logs = useSyncLogs(username || undefined, 100);
  const clearMut = useClearSyncLogs();
  const { toast } = useToast();

  const onClear = async () => {
    if (!username) return;
    try {
      const r = await clearMut.mutateAsync(username);
      toast({
        title: "Sync logs cleared",
        description: `${r.deleted} entries removed`,
      });
    } catch (e: any) {
      toast({
        title: "Clear failed",
        description: e?.message,
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <History className="h-4 w-4 text-primary" />
          sync log
          {logs.data && (
            <>
              <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1 gap-1">
                <CheckCircle2 className="h-2.5 w-2.5 text-[var(--primary)]" />
                {logs.data.stats.ok} ok
              </Badge>
              {logs.data.stats.error > 0 && (
                <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1 gap-1 border-[var(--muted-foreground)]/40 text-[var(--muted-foreground)]">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {logs.data.stats.error} err
                </Badge>
              )}
              <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
                avg {logs.data.stats.avgDurationMs}ms
              </Badge>
              {logs.data.logs.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onClear}
                  disabled={clearMut.isPending}
                  className="h-5 ml-auto text-[10px] font-mono-num text-muted-foreground hover:text-[var(--muted-foreground)] gap-1"
                >
                  {clearMut.isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  clear
                </Button>
              )}
            </>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {!username ? (
          <div className="text-xs text-muted-foreground py-6 text-center">
            sync a profile to see logs
          </div>
        ) : logs.isLoading ? (
          <div className="space-y-1.5">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-6" />
            ))}
          </div>
        ) : logs.isError || !logs.data ? (
          <div className="text-xs text-[var(--muted-foreground)] font-mono-num">
            failed to load sync logs
          </div>
        ) : logs.data.logs.length === 0 ? (
          <div className="text-xs text-muted-foreground py-6 text-center">
            no sync events yet
          </div>
        ) : (
          <ScrollArea className="max-h-80">
            <ul className="space-y-0.5 pr-2">
              {logs.data.logs.map((l) => {
                const ok = l.status === "OK";
                return (
                  <li
                    key={l.id}
                    className={cn(
                      "flex items-start gap-2 px-2 py-1.5 rounded text-xs",
                      ok ? "hover:bg-muted/30" : "bg-[var(--muted-foreground)]/8 hover:bg-[var(--muted-foreground)]/12"
                    )}
                  >
                    {ok ? (
                      <CheckCircle2 className="h-3 w-3 mt-0.5 text-[var(--primary)] shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3 w-3 mt-0.5 text-[var(--muted-foreground)] shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[10px] uppercase tracking-wider text-muted-foreground">
                          {KIND_LABEL[l.kind] ?? l.kind.toLowerCase()}
                        </span>
                        <span className="font-mono-num text-[9px] text-muted-foreground/80 shrink-0">
                          {l.durationMs}ms · {fmtAgo(l.createdAt)} ago
                        </span>
                      </div>
                      {l.detail && (
                        <div
                          className={cn(
                            "font-mono-num text-[10px] truncate mt-0.5",
                            ok ? "text-muted-foreground" : "text-[var(--muted-foreground)]"
                          )}
                          title={l.detail}
                        >
                          {l.detail}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
