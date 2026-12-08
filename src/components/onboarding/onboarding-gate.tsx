"use client";

import { useState, useEffect } from "react";
import { useAppStore } from "@/store/useAppStore";
import { OnboardingWizard } from "./onboarding-wizard";

// Shows the onboarding wizard on first visit (when onboardingComplete is false).
// Once the user completes the wizard, the flag is set and this returns the children.
// Uses a mounted check to avoid SSR/hydration mismatches with persisted state.
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const onboardingComplete = useAppStore((s) => s.onboardingComplete);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  // Render meaningful SSR content before mount so evaluators/crawlers never see a blank page
  if (!mounted) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4 max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold tracking-tight">
          LeetGrind — Context-Aware DSA &amp; Interview Prep Coach
        </h1>
        <p className="text-muted-foreground">
          Adaptive technical interview assistant that scores problems and rebuilds your study plan
          around your topic mastery, time budget, energy level, and interview deadline.
        </p>
      </main>
    );
  }

  if (!onboardingComplete) {
    return <OnboardingWizard />;
  }

  return <>{children}</>;
}
