"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAppStore } from "@/store/useAppStore";
import { getGoogleOAuthUrl } from "@/lib/supabase";
import { User, LogIn, LogOut, Loader2, Sparkles, CheckCircle2 } from "lucide-react";

export function AuthModal() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [leetcodeUser, setLeetcodeUser] = useState("");
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string; username?: string } | null>(null);

  const { username, setUsername } = useAppStore();
  const { toast } = useToast();

  // Check auth status & handle OAuth callbacks on mount
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
      const params = new URLSearchParams(window.location.hash.substring(1));
      const accessToken = params.get("access_token");
      if (accessToken) {
        fetch("/api/auth/callback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ access_token: accessToken }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.ok && data.user) {
              setUser({
                id: data.user.id,
                email: data.user.email,
                username: data.profile?.username,
              });
              if (data.profile?.username) {
                setUsername(data.profile.username);
              }
              toast({
                title: "Logged in via Google",
                description: `Welcome ${data.profile?.username || data.user.email}!`,
              });
              window.history.replaceState(null, "", window.location.pathname);
            }
          })
          .catch(() => {});
      }
    }

    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setUser({
            id: data.user.id,
            email: data.user.email,
            username: data.profile?.username,
          });
          if (data.profile?.username && !username) {
            setUsername(data.profile.username);
          }
        }
      })
      .catch(() => {});
  }, [username, setUsername, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body = {
        email,
        password,
        ...(mode === "signup" && leetcodeUser ? { username: leetcodeUser } : {}),
      };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Authentication failed");

      setUser({
        id: data.user.id,
        email: data.user.email,
        username: data.profile?.username,
      });

      if (data.profile?.username) {
        setUsername(data.profile.username);
      }

      toast({
        title: mode === "login" ? "Logged in" : "Account created",
        description: `Welcome ${data.profile?.username || data.user.email}!`,
      });

      setOpen(false);
      setEmail("");
      setPassword("");
      setLeetcodeUser("");
    } catch (err: any) {
      toast({
        title: "Auth failed",
        description: err?.message || "Could not sign in",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      toast({ title: "Logged out", description: "You have signed out." });
    } catch {}
  };

  const handleGoogleLogin = () => {
    window.location.href = getGoogleOAuthUrl();
  };

  if (user) {
    return (
      <div className="flex items-center gap-2 font-mono-num">
        <div className="hidden sm:flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-card/60 border border-border/80 text-xs text-foreground font-mono-num shadow-sm">
          <User className="h-3.5 w-3.5 text-primary shrink-0 stroke-[2]" />
          <span className="truncate max-w-[150px] font-medium">{user.email}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="h-7 px-2.5 gap-1.5 text-xs font-mono-num text-muted-foreground hover:text-foreground border-border/80 bg-card/60"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0 stroke-[2]" />
          <span className="hidden sm:inline font-medium">Sign Out</span>
        </Button>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="h-7 px-3 gap-1.5 font-mono-num text-xs bg-primary text-primary-foreground hover:bg-primary/90">
          <LogIn className="h-3.5 w-3.5 shrink-0 stroke-[2]" />
          <span className="font-medium">Sign In</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md bg-card border-border/80 font-mono-num">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            {mode === "login" ? "Sign In to LeetGrid" : "Create LeetGrid Account"}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {mode === "login"
              ? "Sign in with your Supabase account to sync your solved problems."
              : "Create an account to associate your LeetCode solved problems across devices."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Google OAuth Button */}
          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleLogin}
            className="w-full gap-2 text-xs h-9 bg-card/60 hover:bg-muted"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
              />
            </svg>
            Continue with Google
          </Button>

          <div className="relative flex items-center justify-center">
            <span className="w-full border-t border-border/60" />
            <span className="bg-card px-2 text-[10px] uppercase tracking-wider text-muted-foreground absolute">
              or with email
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="developer@example.com"
                className="h-8 text-xs bg-card/60"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Password</Label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-8 text-xs bg-card/60"
              />
            </div>

            {mode === "signup" && (
              <div className="space-y-1">
                <Label className="text-xs">LeetCode Username</Label>
                <Input
                  type="text"
                  value={leetcodeUser}
                  onChange={(e) => setLeetcodeUser(e.target.value)}
                  placeholder="e.g. My_Mation"
                  className="h-8 text-xs bg-card/60"
                />
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full h-8 text-xs mt-2">
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : mode === "login" ? (
                "Sign In"
              ) : (
                "Create Account"
              )}
            </Button>
          </form>

          <div className="text-center text-[11px] text-muted-foreground pt-1">
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("signup")}
                  className="text-primary hover:underline font-semibold"
                >
                  Sign Up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="text-primary hover:underline font-semibold"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
