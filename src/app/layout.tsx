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
  title: "leetgrid — Leetcode analytics & next-problem engine",
  description:
    "Dev-tool dashboard for your Leetcode profile. See topic coverage, get scored next-problem suggestions, and track what to solve next.",
  keywords: ["Leetcode", "analytics", "algorithm", "next problem", "topics"],
  authors: [{ name: "leetgrid" }],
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
