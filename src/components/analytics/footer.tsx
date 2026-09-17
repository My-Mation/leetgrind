"use client";

import { useAppStore } from "@/store/useAppStore";
import { useProfile, useProblemCache } from "@/lib/api";
import { Database, Activity, Clock } from "lucide-react";

export function Footer() {
  const username = useAppStore((s) => s.username);
  const autoPoll = useAppStore((s) => s.autoPoll);
  const profile = useProfile(username || undefined, !!username);
  const cache = useProblemCache();

  const lastSync = profile.data?.syncedAt
    ? new Date(profile.data.syncedAt)
    : null;
  const cacheAge = cache.data?.lastSyncedAt
    ? new Date(cache.data.lastSyncedAt)
    : null;

  const fmtAgo = (d: Date | null) => {
    if (!d) return "never";
    const s = Math.floor((Date.now() - d.getTime()) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };

  return (
    <footer className="mt-auto border-t border-border/60 bg-background/80 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-10 flex items-center justify-between text-[11px] font-mono-num text-muted-foreground">
        <div className="flex items-center gap-4 min-w-0">
          <span className="flex items-center gap-1.5 truncate">
            <Clock className="h-3 w-3" />
            last sync:
            <span className="text-foreground/80">{username ? fmtAgo(lastSync) : "—"}</span>
          </span>
          <span className="hidden sm:flex items-center gap-1.5">
            <Database className="h-3 w-3" />
            db:
            <span className="text-foreground/80">{cache.data?.cached.toLocaleString() ?? "0"}</span>
            <span className="text-muted-foreground/60">/{cache.data?.topics ?? 0} topics</span>
          </span>
          <span className="hidden md:flex items-center gap-1.5">
            <Activity className="h-3 w-3" />
            poll:
            <span className={autoPoll ? "text-primary" : "text-foreground/80"}>
              {autoPoll ? "5m on" : "off"}
            </span>
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5">
          <span className="text-muted-foreground/60">v0.1 · public-scrape · no-auth</span>
        </div>
      </div>
    </footer>
  );
}
