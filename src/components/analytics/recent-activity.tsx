"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { useSolvedHistory, type RecentSolved } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useToast } from "@/hooks/use-toast";

function timeAgo(ts: number): string {
  const s = Math.floor((Date.now() - ts * 1000) / 1000);
  if (s < 60) return `${Math.max(1, s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function timeAgoIso(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.max(1, s)}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function RecentActivity({ recent }: { recent: RecentSolved[] }) {
  const username = useAppStore((s) => s.username);
  const setTab = useAppStore((s) => s.setTab);
  const { toast } = useToast();
  const solvedHistory = useSolvedHistory(username || undefined, { page: 1, pageSize: 5 });

  const hasPublicRecent = recent && recent.length > 0;
  const fallbackItems = solvedHistory.data?.items ?? [];
  const displayItems = hasPublicRecent ? null : fallbackItems.slice(0, 5);
  const count = hasPublicRecent ? recent.length : (displayItems?.length ?? 0);

  return (
    <Card className="bg-card/40 border-border/60 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Clock className="h-4 w-4 text-primary" />
          recent solves
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {hasPublicRecent ? `public feed · last ${count}` : `latest ${count} solves`}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {hasPublicRecent ? (
          <ul className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
            {recent.map((r, i) => (
              <li
                key={`${r.slug}-${i}`}
                className="flex items-center justify-between gap-2 rounded-sm border border-transparent hover:border-border/60 hover:bg-muted/30 px-2 py-1.5 transition-colors cursor-pointer group"
                onClick={() => {
                  window.open(
                    `https://leetcode.com/problems/${r.slug}/`,
                    "_blank",
                    "noopener,noreferrer"
                  );
                  toast({
                    title: "Opened in Leetcode",
                    description: r.title,
                  });
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs truncate text-foreground/90 group-hover:text-primary">
                    {r.title}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <Badge
                      variant="outline"
                      className="text-[9px] font-mono-num py-0 px-1 h-4"
                    >
                      {r.lang}
                    </Badge>
                  </div>
                </div>
                <div className="text-[10px] font-mono-num text-muted-foreground shrink-0">
                  {timeAgo(r.timestamp)}
                </div>
              </li>
            ))}
          </ul>
        ) : displayItems && displayItems.length > 0 ? (
          <ul className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
            {displayItems.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-sm border border-transparent hover:border-border/60 hover:bg-muted/30 px-2 py-1.5 transition-colors cursor-pointer group"
                onClick={() => {
                  window.open(
                    `https://leetcode.com/problems/${item.slug}/`,
                    "_blank",
                    "noopener,noreferrer"
                  );
                  toast({
                    title: "Opened in Leetcode",
                    description: item.title || item.slug,
                  });
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs truncate text-foreground/90 group-hover:text-primary font-medium">
                    {item.frontendId ? `#${item.frontendId} ` : ""}
                    {item.title || item.slug}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {item.difficulty && (
                      <Badge
                        variant="outline"
                        className="text-[9px] font-mono-num py-0 px-1 h-4"
                      >
                        {item.difficulty.toLowerCase()}
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className="text-[9px] font-mono-num py-0 px-1 h-4"
                    >
                      {item.language || item.source.toLowerCase()}
                    </Badge>
                    {item.runtime && (
                      <span className="text-[9px] font-mono-num text-muted-foreground">
                        {item.runtime}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[10px] font-mono-num text-muted-foreground shrink-0">
                  {timeAgoIso(item.solvedAt)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-xs text-muted-foreground py-8 text-center font-mono-num">
            no recent submissions found
          </div>
        )}
        <div className="mt-3 pt-2 border-t border-border/40">
          <button
            onClick={() => setTab("problems")}
            className="text-[10px] font-mono-num text-muted-foreground hover:text-primary transition-colors"
          >
            → browse all problems
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
