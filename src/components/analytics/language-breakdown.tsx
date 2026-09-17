"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Code2 } from "lucide-react";
import { useProfile } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { useMemo } from "react";

// Language breakdown — aggregates the `lang` field from recent submissions.
// Note: for users with privacy settings hiding recent submissions, this will
// show 0 entries. The UI is ready for when submissions are public.

const LANG_DISPLAY: Record<string, string> = {
  cpp: "C++",
  c: "C",
  java: "Java",
  python: "Python",
  python3: "Python 3",
  javascript: "JavaScript",
  typescript: "TypeScript",
  go: "Go",
  rust: "Rust",
  ruby: "Ruby",
  swift: "Swift",
  kotlin: "Kotlin",
  scala: "Scala",
  php: "PHP",
  csharp: "C#",
  csharpnet: "C# .NET",
  bash: "Bash",
  mysql: "MySQL",
  mssql: "MS SQL",
  oraclesql: "Oracle SQL",
  pandassql: "Pandas",
};

export function LanguageBreakdown() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);

  const langs = useMemo(() => {
    if (!profile.data) return [];
    const counts = new Map<string, number>();
    for (const r of profile.data.recent) {
      if (!r.lang) continue;
      counts.set(r.lang, (counts.get(r.lang) ?? 0) + 1);
    }
    const arr = Array.from(counts.entries())
      .map(([lang, count]) => ({ lang, count, display: LANG_DISPLAY[lang] ?? lang }))
      .sort((a, b) => b.count - a.count);
    return arr;
  }, [profile.data]);

  if (!username || !profile.data) return null;

  const total = langs.reduce((s, l) => s + l.count, 0);

  return (
    <Card className="bg-card/40 border-border/60 h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num">
          <Code2 className="h-4 w-4 text-primary" />
          languages
          <span className="text-muted-foreground text-xs font-normal ml-1">
            {langs.length} used · {total} submissions
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {langs.length === 0 ? (
          <div className="text-xs text-muted-foreground py-4 text-center space-y-1">
            <div>no language data available</div>
            <div className="text-[10px] text-muted-foreground/70">
              recent submissions are hidden by your Leetcode privacy settings.
              update them to see language breakdown.
            </div>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {langs.slice(0, 6).map((l) => {
              const pct = total > 0 ? (l.count / total) * 100 : 0;
              return (
                <li key={l.lang} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground/90 truncate">
                      {l.display}
                    </span>
                    <span className="font-mono-num text-[10px] text-muted-foreground">
                      {l.count} · {pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-1 bg-muted/40 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: "var(--primary)" }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
