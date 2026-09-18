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

  // Don't render anything until mounted (avoids flash of wizard on refresh
  // when the user has already completed onboarding)
  if (!mounted) return null;

  if (!onboardingComplete) {
    return <OnboardingWizard />;
  }

  return <>{children}</>;
}
