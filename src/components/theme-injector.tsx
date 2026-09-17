"use client";

import { useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";
import { getTheme, THEME_COLOR_VARS } from "@/lib/themes";

// Applies the selected theme's CSS variables at runtime by setting them
// inline on <html>. Inline styles have higher specificity than any CSS rule,
// so this overrides the :root and .dark rules in globals.css.
export function ThemeInjector() {
  const themeId = useAppStore((s) => s.themeId);

  useEffect(() => {
    const theme = getTheme(themeId);
    const root = document.documentElement;
    // Apply each color variable
    (Object.keys(theme.colors) as (keyof typeof theme.colors)[]).forEach((key) => {
      const varName = THEME_COLOR_VARS[key];
      const value = theme.colors[key];
      if (varName && value) {
        root.style.setProperty(varName, value);
      }
    });
    // Set color-scheme for native form controls + scrollbar
    root.style.colorScheme = theme.mode;
    // Remove the .dark class so our injected :root wins cleanly
    if (theme.mode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [themeId]);

  return null;
}
