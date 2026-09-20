"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/store/useAppStore";
import { ShieldCheck, ShieldAlert, Loader2, CheckCircle2, ArrowRight } from "lucide-react";

export function LeetcodeVerifyBanner() {
  const [loading, setLoading] = useState(false);
  const [inputUsername, setInputUsername] = useState("");
  const [status, setStatus] = useState<{
    authenticated: boolean;
    leetcodeUsername: string | null;
    isVerified: boolean;
  } | null>(null);

  const { setUsername } = useAppStore();
  const { toast } = useToast();

  const fetchStatus = () => {
    fetch("/api/user/link-leetcode")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.authenticated) {
          setStatus(data);
          if (data.leetcodeUsername) {
            setUsername(data.leetcodeUsername);
          }
        } else {
          setStatus(null);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputUsername.trim();
    if (!clean) return;

    setLoading(true);
    try {
      const res = await fetch("/api/user/link-leetcode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leetcodeUsername: clean }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to link LeetCode username");
      }

      toast({
        title: "LeetCode Account Linked!",
        description: `Verified and locked to "${data.leetcodeUsername}". Extension sync is now authorized.`,
      });

      setUsername(data.leetcodeUsername);
      setInputUsername("");
      fetchStatus();
    } catch (err: any) {
      toast({
        title: "Verification Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Only render banner if user is logged in but hasn't verified their LeetCode username yet
  if (!status || !status.authenticated || status.isVerified) {
    return null;
  }

  return (
    <div className="rounded-lg border border-primary/50 bg-primary/5 p-4 mb-4 font-mono-num animate-in fade-in">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-md bg-primary/10 border border-primary/20 text-primary shrink-0 mt-0.5">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            Link Your LeetCode Account
            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
              Required for Extension Sync
            </span>
          </h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            Enter your exact LeetCode username. For security, the Chrome Extension cross-verifies its detected username against this account before writing any data to your database.
          </p>

          <form onSubmit={handleLink} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-3 max-w-md">
            <Input
              type="text"
              required
              value={inputUsername}
              onChange={(e) => setInputUsername(e.target.value)}
              placeholder="e.g. My_Mation"
              className="h-8 text-xs bg-card border-border/80"
            />
            <Button type="submit" disabled={loading} size="sm" className="h-8 text-xs gap-1.5 shrink-0">
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Verify & Link</span>
                </>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
