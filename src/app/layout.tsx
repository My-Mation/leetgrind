import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "@/components/providers";
import { ThemeInjector } from "@/components/theme-injector";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LeetGrind — Context-Aware DSA & Interview Prep Coach",
  description:
    "Adaptive technical interview prep assistant. Analyzes your solved history, estimates per-topic mastery, and recommends next problems and study plans.",
  keywords: ["LeetCode", "interview prep", "DSA coach", "adaptive learning", "algorithm"],
  authors: [{ name: "LeetGrind" }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
        suppressHydrationWarning
      >
        <Providers>
          <ThemeInjector />
          <OnboardingGate>
            {children}
          </OnboardingGate>
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
