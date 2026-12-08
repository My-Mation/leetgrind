"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAppStore, type UserProfile } from "@/store/useAppStore";
import { useSyncProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import {
  Terminal, ArrowRight, ArrowLeft, Check, Loader2,
  Target, Calendar, TrendingUp, Flame, Brain, Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TOTAL_STEPS = 10;

const GOALS = [
  { id: "interview", label: "Crack interviews", desc: "FAANG / big tech prep", icon: Target },
  { id: "contest", label: "Contest prep", desc: "Weekly contests + rating", icon: Trophy },
  { id: "fundamentals", label: "Learn CS fundamentals", desc: "Build deep understanding", icon: Brain },
  { id: "stay-sharp", label: "Stay sharp", desc: "Maintain problem-solving skills", icon: Sparkles },
];

const TIMELINES = [
  { id: "1m", label: "1 month", desc: "Intensive sprint" },
  { id: "3m", label: "3 months", desc: "Steady push" },
  { id: "6m", label: "6 months", desc: "Long-term plan" },
  { id: "1y", label: "1 year", desc: "Marathon" },
];

const EXPERIENCE = [
  { id: "beginner", label: "Beginner", desc: "New to DSA" },
  { id: "intermediate", label: "Intermediate", desc: "Some experience" },
  { id: "advanced", label: "Advanced", desc: "Comfortable with most topics" },
];

const DIFFICULTIES = [
  { id: "easy", label: "Easy-heavy", desc: "Build foundation" },
  { id: "medium", label: "Medium-heavy", desc: "Core problem-solving" },
  { id: "hard", label: "Hard-heavy", desc: "Challenge yourself" },
  { id: "balanced", label: "Balanced", desc: "Mix of all" },
];

function Trophy(props: any) {
  return (
    <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

export function OnboardingWizard() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [googleLoggedIn, setGoogleLoggedIn] = useState(false);
  const [leetcodeUsername, setLeetcodeUsername] = useState("");
  const [experience, setExperience] = useState("");
  const [dailyTarget, setDailyTarget] = useState(2);
  const [goal, setGoal] = useState("");
  const [timeline, setTimeline] = useState("");
  const [difficultyFocus, setDifficultyFocus] = useState("");
  const [syncing, setSyncing] = useState(false);

  const { setUsername, setDailyTarget: storeDailyTarget, setOnboardingComplete, setUserProfile, setTab } = useAppStore();
  const syncProfile = useSyncProfile();
  const { toast } = useToast();

  const handleTryDemo = () => {
    setUsername("demo-candidate");
    setTab("suggestions");
    setOnboardingComplete(true);
  };

  const canProceed = () => {
    switch (step) {
      case 0: return true;
      case 1: return name.trim().length > 0;
      case 2: return true; // Google login is optional
      case 3: return leetcodeUsername.trim().length > 0;
      case 4: return !!experience;
      case 5: return dailyTarget > 0;
      case 6: return !!goal;
      case 7: return !!timeline;
      case 8: return !!difficultyFocus;
      case 9: return true; // summary
      default: return true;
    }
  };

  const handleFinish = async () => {
    setSyncing(true);
    // Set username + daily target in store
    setUsername(leetcodeUsername.trim());
    storeDailyTarget(dailyTarget);

    // Sync the profile
    try {
      await syncProfile.mutateAsync(leetcodeUsername.trim());
    } catch (e: any) {
      toast({
        title: "Sync failed",
        description: e?.message ?? "Could not fetch Leetcode profile",
        variant: "destructive",
      });
    }

    // Save user profile
    const profile: UserProfile = {
      name: name.trim(),
      email: googleLoggedIn ? `${name.trim().toLowerCase().replace(/\s+/g, "")}@gmail.com` : "",
      googleLoggedIn,
      primaryGoal: goal,
      timeline,
      difficultyFocus,
      focusTopics: [],
      experienceLevel: experience,
    };
    setUserProfile(profile);
    setOnboardingComplete(true);

    toast({
      title: `Welcome, ${name.trim()}!`,
      description: "Your profile is set up. Let's grind.",
    });
    setSyncing(false);
  };

  const handleGoogleLogin = () => {
    // Mock Google login — stores name + simulated email
    setGoogleLoggedIn(true);
    toast({
      title: "Connected to Google",
      description: `Signed in as ${name.trim()}`,
    });
  };

  const next = () => step < TOTAL_STEPS - 1 && setStep(step + 1);
  const back = () => step > 0 && setStep(step - 1);

  return (
    <div className="fixed inset-0 z-50 bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex items-center justify-center h-9 w-9 rounded-sm bg-primary/10 border border-primary/30">
            <Terminal className="h-5 w-5 text-primary" />
          </div>
          <span className="font-mono-num text-lg font-semibold tracking-tight">leetgrid</span>
        </div>

        {/* Progress */}
        {step > 0 && (
          <div className="space-y-1.5">
            <Progress value={(step / (TOTAL_STEPS - 1)) * 100} className="h-1 bg-muted/40" style={{ "--progress-color": "var(--primary)" } as any} />
            <div className="flex justify-between text-[10px] font-mono-num text-muted-foreground">
              <span>step {step} of {TOTAL_STEPS - 1}</span>
              <span>{Math.round((step / (TOTAL_STEPS - 1)) * 100)}% done</span>
            </div>
          </div>
        )}

        {/* Step content */}
        <div className="min-h-[280px] flex items-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full"
            >
              <StepContent
                step={step}
                name={name} setName={setName}
                googleLoggedIn={googleLoggedIn} onGoogleLogin={handleGoogleLogin}
                leetcodeUsername={leetcodeUsername} setLeetcodeUsername={setLeetcodeUsername}
                experience={experience} setExperience={setExperience}
                dailyTarget={dailyTarget} setDailyTarget={setDailyTarget}
                goal={goal} setGoal={setGoal}
                timeline={timeline} setTimeline={setTimeline}
                difficultyFocus={difficultyFocus} setDifficultyFocus={setDifficultyFocus}
                onFinish={handleFinish}
                syncing={syncing}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between gap-3">
          {step === 0 && (
            <Button
              variant="outline"
              onClick={handleTryDemo}
              className="gap-2 font-mono-num text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Try Demo (No Signup)
            </Button>
          )}
          {step > 0 && (
            <Button variant="ghost" onClick={back} className="gap-2 font-mono-num text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              back
            </Button>
          )}
          {step < TOTAL_STEPS - 1 ? (
            <Button
              onClick={next}
              disabled={!canProceed()}
              className="gap-2 font-mono-num ml-auto"
            >
              continue
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleFinish}
              disabled={syncing}
              className="gap-2 font-mono-num ml-auto"
            >
              {syncing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {syncing ? "syncing..." : "start grinding"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepContent(props: any) {
  const { step } = props;

  switch (step) {
    case 0: return <WelcomeStep />;
    case 1: return <NameStep {...props} />;
    case 2: return <GoogleStep {...props} />;
    case 3: return <LeetcodeStep {...props} />;
    case 4: return <ExperienceStep {...props} />;
    case 5: return <DailyTargetStep {...props} />;
    case 6: return <GoalStep {...props} />;
    case 7: return <TimelineStep {...props} />;
    case 8: return <DifficultyStep {...props} />;
    case 9: return <SummaryStep {...props} />;
    default: return null;
  }
}

function WelcomeStep() {
  return (
    <div className="text-center space-y-4">
      <h1 className="text-2xl font-semibold">Welcome to leetgrid</h1>
      <p className="text-sm text-muted-foreground leading-relaxed max-w-sm mx-auto">
        Your personal Leetcode analytics dashboard. Let&apos;s set up your
        profile so the AI coach can give you personalized guidance.
      </p>
      <div className="flex items-center justify-center gap-2 pt-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <span className="text-[10px] font-mono-num text-muted-foreground">
          takes 30 seconds
        </span>
      </div>
    </div>
  );
}

function NameStep({ name, setName }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">What should we call you?</h2>
        <p className="text-xs text-muted-foreground">Your name is used to personalize your dashboard.</p>
      </div>
      <Input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && name.trim() && (document.querySelector("[data-next-btn]") as HTMLElement)?.click()}
        placeholder="Your name"
        className="font-mono-num bg-card/60"
        autoFocus
      />
    </div>
  );
}

function GoogleStep({ name, googleLoggedIn, onGoogleLogin }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Connect your Google account</h2>
        <p className="text-xs text-muted-foreground">Optional — lets you sync your profile across devices.</p>
      </div>
      {googleLoggedIn ? (
        <div className="flex items-center gap-3 rounded-md border border-border/40 bg-muted/20 px-4 py-3">
          <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10 border border-primary/30">
            <Check className="h-4 w-4 text-primary" />
          </div>
          <div>
            <div className="text-sm font-medium">Connected as {name}</div>
            <div className="text-[10px] text-muted-foreground font-mono-num">
              {name.toLowerCase().replace(/\s+/g, "")}@gmail.com
            </div>
          </div>
        </div>
      ) : (
        <button
          onClick={onGoogleLogin}
          className="flex items-center gap-3 w-full rounded-md border border-border/60 bg-card/60 px-4 py-3 hover:bg-muted/20 transition-colors"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.99-2.32z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
          </svg>
          <span className="text-sm font-medium">Continue with Google</span>
        </button>
      )}
      <p className="text-[10px] text-muted-foreground/70">
        mock login — when Google OAuth is configured, this will use real authentication.
      </p>
    </div>
  );
}

function LeetcodeStep({ leetcodeUsername, setLeetcodeUsername }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">What&apos;s your Leetcode username?</h2>
        <p className="text-xs text-muted-foreground">Case-sensitive. We&apos;ll fetch your solved problems + topic coverage.</p>
      </div>
      <Input
        value={leetcodeUsername}
        onChange={(e) => setLeetcodeUsername(e.target.value)}
        placeholder="e.g. My_Mation"
        className="font-mono-num bg-card/60"
        autoFocus
      />
    </div>
  );
}

function ExperienceStep({ experience, setExperience }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">How experienced are you?</h2>
        <p className="text-xs text-muted-foreground">Helps the AI calibrate its suggestions.</p>
      </div>
      <div className="space-y-2">
        {EXPERIENCE.map((opt) => (
          <OptionCard
            key={opt.id}
            label={opt.label}
            desc={opt.desc}
            selected={experience === opt.id}
            onClick={() => setExperience(opt.id)}
          />
        ))}
      </div>
    </div>
  );
}

function DailyTargetStep({ dailyTarget, setDailyTarget }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">How many problems per day?</h2>
        <p className="text-xs text-muted-foreground">Your daily solve target. Used for mastery estimates + streak tracking.</p>
      </div>
      <div className="space-y-4 pt-2">
        <div className="text-center">
          <span className="font-mono-num text-4xl font-semibold text-primary">{dailyTarget}</span>
          <span className="text-sm text-muted-foreground ml-1">/day</span>
        </div>
        <Slider
          value={[dailyTarget]}
          onValueChange={(v) => setDailyTarget(v[0])}
          min={1}
          max={10}
          step={1}
          className="w-full"
        />
        <div className="flex justify-between text-[10px] font-mono-num text-muted-foreground">
          <span>1 (casual)</span>
          <span>5 (serious)</span>
          <span>10 (grind)</span>
        </div>
      </div>
    </div>
  );
}

function GoalStep({ goal, setGoal }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">What&apos;s your main goal?</h2>
        <p className="text-xs text-muted-foreground">The AI will tailor suggestions to your objective.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {GOALS.map((opt) => {
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              onClick={() => setGoal(opt.id)}
              className={cn(
                "rounded-md border p-3 text-left transition-all",
                goal === opt.id
                  ? "border-primary bg-primary/10"
                  : "border-border/40 hover:border-primary/40"
              )}
            >
              <Icon className="h-4 w-4 text-primary mb-1.5" />
              <div className="text-sm font-medium">{opt.label}</div>
              <div className="text-[10px] text-muted-foreground">{opt.desc}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TimelineStep({ timeline, setTimeline }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">When do you want to reach your goal?</h2>
        <p className="text-xs text-muted-foreground">Sets the pace of your study plan.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {TIMELINES.map((opt) => (
          <OptionCard
            key={opt.id}
            label={opt.label}
            desc={opt.desc}
            selected={timeline === opt.id}
            onClick={() => setTimeline(opt.id)}
          />
        ))}
      </div>
    </div>
  );
}

function DifficultyStep({ difficultyFocus, setDifficultyFocus }: any) {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Which difficulty to focus on?</h2>
        <p className="text-xs text-muted-foreground">The AI will prioritize problems in your chosen range.</p>
      </div>
      <div className="space-y-2">
        {DIFFICULTIES.map((opt) => (
          <OptionCard
            key={opt.id}
            label={opt.label}
            desc={opt.desc}
            selected={difficultyFocus === opt.id}
            onClick={() => setDifficultyFocus(opt.id)}
          />
        ))}
      </div>
    </div>
  );
}

function SummaryStep({ name, leetcodeUsername, dailyTarget, goal, timeline, difficultyFocus, experience, syncing, onFinish }: any) {
  const goalLabel = GOALS.find((g) => g.id === goal)?.label ?? goal;
  const timelineLabel = TIMELINES.find((t) => t.id === timeline)?.label ?? timeline;
  const expLabel = EXPERIENCE.find((e) => e.id === experience)?.label ?? experience;
  const diffLabel = DIFFICULTIES.find((d) => d.id === difficultyFocus)?.label ?? difficultyFocus;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold mb-1">Your plan</h2>
        <p className="text-xs text-muted-foreground">Here&apos;s what we&apos;ve set up for you.</p>
      </div>
      <div className="rounded-md border border-border/40 bg-muted/20 p-4 space-y-2">
        <SummaryRow label="name" value={name} />
        <SummaryRow label="leetcode" value={leetcodeUsername} />
        <SummaryRow label="experience" value={expLabel} />
        <SummaryRow label="daily target" value={`${dailyTarget}/day`} />
        <SummaryRow label="goal" value={goalLabel} />
        <SummaryRow label="timeline" value={timelineLabel} />
        <SummaryRow label="difficulty" value={diffLabel} />
      </div>
      <p className="text-[10px] text-muted-foreground/70 text-center">
        We&apos;ll sync your Leetcode profile and generate AI insights when you start.
      </p>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-muted-foreground font-mono-num">{label}</span>
      <span className="text-foreground font-medium">{value}</span>
    </div>
  );
}

function OptionCard({ label, desc, selected, onClick }: { label: string; desc: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center justify-between rounded-md border px-4 py-3 text-left transition-all w-full",
        selected ? "border-primary bg-primary/10" : "border-border/40 hover:border-primary/40"
      )}
    >
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-[10px] text-muted-foreground">{desc}</div>
      </div>
      {selected && <Check className="h-4 w-4 text-primary shrink-0" />}
    </button>
  );
}
