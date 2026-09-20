"use client";

import { useAppStore } from "@/store/useAppStore";
import { THEMES } from "@/lib/themes";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Palette } from "lucide-react";

const GROUPS = [
  "Minimal",
  "Dark Neutral",
  "Dark Tinted",
  "Light Neutral",
  "Light Tinted",
  "Colorful",
] as const;

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const themeId = useAppStore((s) => s.themeId);
  const setThemeId = useAppStore((s) => s.setThemeId);

  return (
    <Select value={themeId} onValueChange={setThemeId}>
      <SelectTrigger
        className={
          compact
            ? "h-7 w-[130px] sm:w-[160px] font-mono-num text-xs py-0 px-2.5 gap-1.5 bg-card/60 border-border/80"
            : "h-9 w-full font-mono-num text-xs gap-1.5 bg-card/60"
        }
        aria-label="theme picker"
      >
        <Palette className="h-3.5 w-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-80 overflow-y-auto">
        {GROUPS.map((g) => {
          const themesInGroup = THEMES.filter((t) => t.group === g);
          if (themesInGroup.length === 0) return null;
          return (
            <SelectGroup key={g}>
              <SelectLabel className="text-[10px] uppercase tracking-wider font-mono-num text-muted-foreground">
                {g}
              </SelectLabel>
              {themesInGroup.map((t) => (
                <SelectItem
                  key={t.id}
                  value={t.id}
                  className="font-mono-num text-xs"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-sm border border-border/60"
                      style={{ background: `var(--theme-${t.id}-swatch, ${t.colors.primary})` }}
                    />
                    {t.name}
                    <span className="text-[9px] text-muted-foreground">
                      {t.mode === "dark" ? "dark" : "light"}
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
