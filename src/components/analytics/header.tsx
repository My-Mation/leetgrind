"use client";

import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";
import { useProfile, useSuggestions } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Terminal, Github, Radio } from "lucide-react";
import { ThemePicker } from "@/components/theme-picker";
import { AuthModal } from "@/components/auth/auth-modal";

export function Header() {
  const username = useAppStore((s) => s.username);
  const autoPoll = useAppStore((s) => s.autoPoll);
  const profile = useProfile(username || undefined, !!username);
  const suggestions = useSuggestions(username || undefined);

  // Heartbeat pulse for auto-poll indicator
  useEffect(() => {
    if (autoPoll && username) {
      const id = setInterval(() => {}, 60_000);
      return () => clearInterval(id);
    }
  }, [autoPoll, username]);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center justify-center h-7 w-7 rounded-sm bg-primary/10 border border-primary/30">
            <Terminal className="h-4 w-4 text-primary" />
          </div>
          <div className="leading-none">
            <div className="font-mono-num text-sm font-semibold tracking-tight">
              leetgrid
            </div>
            <div className="text-[10px] text-muted-foreground hidden sm:block">
              leetcode analytics · next-problem engine
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Suggestion count badge */}
          {suggestions.data && username && (
            <Badge variant="outline" className="h-7 px-2.5 flex items-center font-mono-num gap-1.5 border-border/80 bg-card/60">
              <span className="text-muted-foreground">queued:</span>
              <span className="text-primary font-medium">
                {suggestions.data.stayInLane.length +
                  suggestions.data.fillGap.length +
                  suggestions.data.stretch.length}
              </span>
            </Badge>
          )}
          {profile.data && (
            <Badge variant="outline" className="h-7 px-2.5 hidden md:flex items-center font-mono-num gap-1.5 border-border/80 bg-card/60">
              <Github className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-muted-foreground">rank:</span>
              <span className="text-foreground font-medium">
                {profile.data.ranking?.toLocaleString() ?? "—"}
              </span>
            </Badge>
          )}
          {/* Theme picker */}
          <div className="hidden sm:block">
            <ThemePicker compact />
          </div>

          {/* User Auth Modal */}
          <AuthModal />
        </div>
      </div>
    </header>
  );
}
