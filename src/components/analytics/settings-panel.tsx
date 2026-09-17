"use client";

import { useState } from "react";
import { useAppStore } from "@/store/useAppStore";
import {
  useProblemCache,
  useSyncProblems,
  useIngest,
  useExportData,
  useResetData,
} from "@/lib/api";
import { SyncLogsPanel } from "./sync-logs-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ThemePicker } from "@/components/theme-picker";
import { THEMES } from "@/lib/themes";
import {
  Database,
  Download,
  ClipboardList,
  Radio,
  Code,
  Loader2,
  ExternalLink,
  Terminal,
  Palette,
  Check,
  Trash2,
  Upload,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function SettingsPanel() {
  const { username, setUsername, autoPoll, setAutoPoll } = useAppStore();
  const cache = useProblemCache();
  const syncProblems = useSyncProblems();
  const ingest = useIngest();
  const exportMut = useExportData();
  const resetMut = useResetData();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [pasteText, setPasteText] = useState("");
  const { toast } = useToast();

  const onExport = async () => {
    if (!username) {
      toast({ title: "No profile to export", variant: "destructive" });
      return;
    }
    try {
      const r = await exportMut.mutateAsync(username);
      toast({
        title: "Exported",
        description: r.filename,
      });
    } catch (e: any) {
      toast({
        title: "Export failed",
        description: e?.message,
        variant: "destructive",
      });
    }
  };

  const onReset = async () => {
    if (!username) return;
    try {
      const r = await resetMut.mutateAsync(username);
      toast({
        title: "Data wiped",
        description: r.deleted ? `cleared ${r.deleted.username} (was ${r.deleted.totalSolved} solved)` : "no data",
      });
      // Clear local store too
      setUsername("");
    } catch (e: any) {
      toast({
        title: "Reset failed",
        description: e?.message,
        variant: "destructive",
      });
    }
  };

  const onSyncProblems = async () => {
    setProgress({ done: 0, total: 0 });
    try {
      const result = await syncProblems.mutateAsync((p) => setProgress(p));
      toast({
        title: "Problem DB synced",
        description: `${result?.problems ?? 0} problems · ${result?.topics ?? 0} topics`,
      });
    } catch (e: any) {
      toast({
        title: "Sync failed",
        description: e?.message,
        variant: "destructive",
      });
    } finally {
      setProgress(null);
    }
  };

  const onIngestPaste = async () => {
    if (!username) {
      toast({
        title: "Set a username first",
        variant: "destructive",
      });
      return;
    }
    // Parse comma/newline/space separated list of integers or slugs
    const tokens = pasteText
      .split(/[\s,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const ids = tokens
      .map((t) => parseInt(t, 10))
      .filter((n) => !isNaN(n));
    if (ids.length === 0) {
      toast({
        title: "No valid IDs found",
        description: "paste comma/space/newline separated problem IDs",
        variant: "destructive",
      });
      return;
    }
    try {
      const r = await ingest.mutateAsync({ username, ids });
      toast({
        title: `Ingested ${r.ingested} markers`,
        description: `of ${r.requested} requested`,
      });
      setPasteText("");
    } catch (e: any) {
      toast({
        title: "Ingest failed",
        description: e?.message,
        variant: "destructive",
      });
    }
  };

  const cachePct = progress && progress.total > 0 ? (progress.done / progress.total) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* Current user */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Terminal className="h-4 w-4 text-primary" />
            active session
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
            <span className="text-muted-foreground">username:</span>
            <span className="text-foreground">{username || "—"}</span>
            {username && (
              <Button
                size="sm"
                variant="ghost"
                className="h-6 text-[10px] font-mono-num text-muted-foreground hover:text-[var(--muted-foreground)]"
                onClick={() => setUsername("")}
              >
                clear
              </Button>
            )}
          </div>
          <div className="flex items-center justify-between rounded-md border border-border/40 px-3 py-2">
            <div className="flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-primary" />
              <Label htmlFor="autopoll" className="text-xs font-mono-num cursor-pointer">
                auto-poll every 5 min while tab open
              </Label>
            </div>
            <Switch
              id="autopoll"
              checked={autoPoll}
              onCheckedChange={setAutoPoll}
            />
          </div>
        </CardContent>
      </Card>

      {/* Theme picker — full grid */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Palette className="h-4 w-4 text-primary" />
            color scheme
            <span className="text-muted-foreground text-xs font-normal ml-1">
              {THEMES.length} themes · saved locally
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <ThemePicker />
          <ThemeGrid />
          <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
            All palettes use muted chroma (no neon). Switch instantly — picked
            theme is saved to localStorage and applied across all tabs.
          </p>
        </CardContent>
      </Card>

      {/* Problem DB */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Database className="h-4 w-4 text-primary" />
            problem database
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
            <div className="rounded-md border border-border/40 px-3 py-2">
              <div className="text-muted-foreground">cached problems</div>
              <div className="text-lg text-foreground">
                {cache.data?.cached.toLocaleString() ?? "—"}
              </div>
            </div>
            <div className="rounded-md border border-border/40 px-3 py-2">
              <div className="text-muted-foreground">topics</div>
              <div className="text-lg text-foreground">
                {cache.data?.topics ?? "—"}
              </div>
            </div>
          </div>
          <div className="text-[10px] font-mono-num text-muted-foreground">
            last sync:{" "}
            {cache.data?.lastSyncedAt
              ? new Date(cache.data.lastSyncedAt).toLocaleString()
              : "never"}
            {cache.data?.durationMs ? ` · ${cache.data.durationMs}ms` : ""}
          </div>

          {progress ? (
            <div className="space-y-2">
              <Progress value={cachePct} className="h-2" />
              <div className="flex items-center justify-between text-[10px] font-mono-num text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  syncing from leetcode…
                </span>
                <span>
                  {progress.done} / {progress.total}
                </span>
              </div>
            </div>
          ) : (
            <Button
              onClick={onSyncProblems}
              disabled={syncProblems.isPending}
              className="gap-2 font-mono-num w-full sm:w-auto"
              size="sm"
            >
              {syncProblems.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              sync problem db (3000+)
            </Button>
          )}
          <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
            Fetches all free Leetcode problems with topic tags, caches to
            SQLite. Refreshes the topic-tag counts so the suggestion engine
            knows what pool exists per topic. Runs ~5-10s with parallel batches.
          </p>
        </CardContent>
      </Card>

      {/* Paste solved list (fallback) */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <ClipboardList className="h-4 w-4 text-primary" />
            manually paste solved problem IDs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <Textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={"1, 2, 3, 5, 7\n11 14 15\n20\n..."}
            className="font-mono-num text-xs min-h-24 bg-card/60"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10px] text-muted-foreground font-mono-num">
              comma / space / newline separated. Paste from Leetcode&apos;s
              &quot;Accepted&quot; column or copy from your notes.
            </div>
            <Button
              onClick={onIngestPaste}
              disabled={ingest.isPending || !pasteText.trim()}
              size="sm"
              className="gap-2 font-mono-num shrink-0"
            >
              {ingest.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ClipboardList className="h-3.5 w-3.5" />
              )}
              ingest
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Future extension */}
      <Card className="bg-card/40 border-border/60 border-dashed">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Code className="h-4 w-4 text-[var(--muted-foreground)]" />
            future: browser extension
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Public scraping only sees the last ~20 accepted submissions. For a
            full solved-problem history, a browser extension can push the list
            to:
          </p>
          <pre className="bg-muted/30 border border-border/40 rounded p-2 text-[10px] font-mono-num overflow-x-auto">
{`POST /api/ingest
Content-Type: application/json

{
  "username": "${username || "your_username"}",
  "source": "EXTENSION",
  "problems": [1, 2, 3, 11, 14, ...]   // frontend IDs
}`}
          </pre>
          <div className="flex flex-wrap gap-2 items-center text-[10px] font-mono-num text-muted-foreground">
            <Badge variant="outline" className="gap-1">
              <span className="text-[var(--muted-foreground)]">status:</span> endpoint
              ready · extension TBD
            </Badge>
            <Badge variant="outline" className="gap-1">
              <ExternalLink className="h-3 w-3" />
              dedup: by userSyncId + problemSlug
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* LLM hook status */}
      <Card className="bg-card/40 border-border/60 border-dashed">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Code className="h-4 w-4 text-[var(--muted-foreground)]" />
            future: LLM hints &amp; problem description
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          <p className="text-xs text-muted-foreground leading-relaxed">
            The describe-problem dialog (✨ on any suggestion card, or click a
            problem title in the browser) already calls{" "}
            <code className="text-foreground">GET /api/llm/hint?slug=…</code>{" "}
            and renders the structure with cached Leetcode content + topic tags.
            When an LLM API key is wired, implement POST to flip the output from
            stub to AI-generated.
          </p>
          <pre className="bg-muted/30 border border-border/40 rounded p-2 text-[10px] font-mono-num overflow-x-auto">
{`POST /api/llm/hint   // not yet implemented
{
  "slug": "two-sum",
  "attempt": "function twoSum... user's WIP",
  "depth": "summary" | "hint" | "solution"
}`}
          </pre>
        </CardContent>
      </Card>

      {/* Data management — export / reset */}
      <Card className="bg-card/40 border-border/60">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
            <Database className="h-4 w-4 text-primary" />
            data management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Export your solved-marker history, topic coverage, and profile stats
            as a downloadable JSON file. Or wipe everything for this username
            (UserSync, TopicStats, SolvedMarkers, Goals). SyncLogs are kept for audit.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={onExport}
              disabled={!username || exportMut.isPending}
              variant="outline"
              size="sm"
              className="gap-2 font-mono-num"
            >
              {exportMut.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              export json
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  disabled={!username || resetMut.isPending}
                  variant="outline"
                  size="sm"
                  className="gap-2 font-mono-num text-[var(--muted-foreground)] hover:text-[var(--muted-foreground)] hover:bg-[var(--muted-foreground)]/10"
                >
                  {resetMut.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  reset all data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-mono-num">
                    wipe all data for {username}?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently deletes your synced profile, topic stats,
                    solved markers, and goals from the local database. SyncLogs
                    are kept. The action is irreversible — but you can re-sync
                    from Leetcode afterwards.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="font-mono-num">cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onReset}
                    className="font-mono-num bg-[var(--muted-foreground)] text-white hover:bg-[var(--muted-foreground)]/90"
                  >
                    wipe
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* Sync log */}
      <SyncLogsPanel />
    </div>
  );
}

// Visual theme grid — shows all 30 themes as clickable swatches
function ThemeGrid() {
  const themeId = useAppStore((s) => s.themeId);
  const setThemeId = useAppStore((s) => s.setThemeId);
  const GROUPS = [
    "Minimal",
    "Dark Neutral",
    "Dark Tinted",
    "Light Neutral",
    "Light Tinted",
    "Colorful",
  ] as const;
  return (
    <div className="space-y-3">
      {GROUPS.map((g) => {
        const themes = THEMES.filter((t) => t.group === g);
        if (themes.length === 0) return null;
        return (
          <div key={g} className="space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
              {g}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
              {themes.map((t) => {
                const selected = t.id === themeId;
                return (
                  <button
                    key={t.id}
                    onClick={() => setThemeId(t.id)}
                    className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left transition-all hover:scale-[1.02] ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border/40 hover:border-primary/40 bg-muted/10"
                    }`}
                    title={t.description}
                  >
                    {/* Swatch: 4 mini-cells showing bg/card/primary/chart1 */}
                    <div
                      className="flex shrink-0 h-6 w-6 rounded overflow-hidden border border-border/40"
                      style={{ background: t.colors.background }}
                    >
                      <div
                        className="flex-1"
                        style={{ background: t.colors.card }}
                      />
                      <div
                        className="flex-1"
                        style={{ background: t.colors.primary }}
                      />
                      <div
                        className="flex-1"
                        style={{ background: t.colors.chart2 }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-mono-num text-foreground/90 truncate flex items-center gap-1">
                        {t.name}
                        {selected && <Check className="h-2.5 w-2.5 text-primary" />}
                      </div>
                      <div className="text-[9px] text-muted-foreground truncate">
                        {t.mode}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
