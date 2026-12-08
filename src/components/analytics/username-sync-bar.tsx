"use client";

import { useEffect, useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useProfile, useSyncProfile, useProblemCache } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Search, AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function UsernameSyncBar() {
  const { username, setUsername } = useAppStore();
  const [input, setInput] = useState(username);
  const { toast } = useToast();
  const sync = useSyncProfile();
  const profile = useProfile(username || undefined, false); // don't auto-poll until synced
  const cache = useProblemCache();

  useEffect(() => {
    setInput(username);
  }, [username]);

  const onSync = async (u: string) => {
    if (!u.trim()) {
      toast({ title: "Enter a Leetcode username first", variant: "destructive" });
      return;
    }
    setUsername(u.trim());
    try {
      await sync.mutateAsync(u.trim());
      toast({ title: "Synced", description: `Loaded profile for ${u.trim()}` });
    } catch (e: any) {
      toast({
        title: "Sync failed",
        description: e?.message ?? "unknown error",
        variant: "destructive",
      });
    }
  };

  // Show cache-status banner if cache is empty or stale (>7d)
  const cacheAge = cache.data?.lastSyncedAt
    ? Date.now() - new Date(cache.data.lastSyncedAt).getTime()
    : null;
  const cacheStale = cache.data && (cache.data.cached === 0 || (cacheAge ?? 0) > 7 * 86400 * 1000);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onSync(input)}
            placeholder="Leetcode username (case-sensitive) — e.g. My_Mation"
            className="pl-9 font-mono-num bg-card/60 border-border/60"
            aria-label="Leetcode username"
          />
        </div>
        <Button
          onClick={() => onSync(input)}
          disabled={sync.isPending}
          className="gap-2 font-mono-num"
        >
          {sync.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {username ? "Re-sync" : "Sync"}
        </Button>
        <Button variant="outline" asChild className="gap-2 font-mono-num">
          <a
            href="/leetgrind-extension.zip"
            download="leetgrind-extension.zip"
            aria-label="Download browser extension"
            title="Download, unzip, and Load Unpacked in chrome://extensions"
          >
            Get Extension
          </a>
        </Button>
      </div>

      {/* Status badges */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {username && (
          <Badge variant="outline" className="gap-1.5 font-mono-num">
            <span className="text-muted-foreground">user:</span>
            <span className="text-foreground">{username}</span>
          </Badge>
        )}
        {profile.data && (
          <Badge variant="outline" className="gap-1.5 font-mono-num">
            <CheckCircle2 className="h-3 w-3 text-[var(--primary)]" />
            <span className="text-muted-foreground">solved:</span>
            <span className="text-foreground">{profile.data.stats.total}</span>
          </Badge>
        )}
        {profile.isError && (
          <Badge variant="outline" className="gap-1.5 border-[var(--muted-foreground)]/40 text-[var(--muted-foreground)] font-mono-num">
            <AlertTriangle className="h-3 w-3" />
            profile load error
          </Badge>
        )}
        {cache.data && (
          <Badge
            variant="outline"
            className={cn(
              "gap-1.5 font-mono-num",
              cacheStale && "border-[var(--muted-foreground)]/40 text-[var(--muted-foreground)]"
            )}
          >
            <span className="text-muted-foreground">problem db:</span>
            <span className="text-foreground">{cache.data.cached.toLocaleString()}</span>
          </Badge>
        )}
      </div>

      {/* Stale cache banner */}
      {cacheStale && (
        <div className="rounded-md border border-[var(--muted-foreground)]/30 bg-[var(--muted-foreground)]/5 px-3 py-2 text-xs text-[var(--muted-foreground)] flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div>
            <span className="font-mono-num">{cache.data?.cached === 0 ? "Problem DB is empty" : "Problem DB is stale"}</span>
            <span className="text-muted-foreground"> — head to Settings → Problem Database → Sync to populate it. Suggestions won&apos;t work without it.</span>
          </div>
        </div>
      )}
    </div>
  );
}
