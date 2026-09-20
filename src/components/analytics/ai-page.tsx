"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLLMInsights, useLLMNextTopics, useProfile, useLLMUpdate, clearAICoachCache, type LLMInsight, type LLMSuggestion } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import {
  BrainCircuit, RefreshCw, Loader2, ArrowRight, AlertTriangle,
  CheckCircle2, Lightbulb, Target, Calendar, ListChecks,
  ExternalLink, Sparkles, FolderTree, Compass,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { TopicTreeNode } from "@/lib/api";
import { cn } from "@/lib/utils";
import { PhysicsTree } from "./physics-tree";

const INSIGHT_ICON: Record<string, any> = {
  strength: CheckCircle2,
  weakness: AlertTriangle,
  observation: Lightbulb,
  recommendation: ArrowRight,
};

export function AIPage() {
  const username = useAppStore((s) => s.username);
  const profile = useProfile(username || undefined, !!username);
  const totalSolved = profile.data?.stats.total;
  const insights = useLLMInsights(username || undefined, totalSolved);
  const llmUpdate = useLLMUpdate();

  // Check if data has changed since the last LLM response
  const dataChanged = useMemo(() => {
    if (!profile.data || !insights.data?._context) return false;
    const ctx = insights.data._context;
    return (
      ctx.totalSolved !== profile.data.stats.total ||
      ctx.easySolved !== profile.data.stats.easy ||
      ctx.mediumSolved !== profile.data.stats.medium ||
      ctx.hardSolved !== profile.data.stats.hard ||
      ctx.topicsTouched !== profile.data.topicBadges.length
    );
  }, [profile.data, insights.data]);

  if (!username) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <BrainCircuit className="h-12 w-12 text-muted-foreground/40 mb-3" />
        <div className="font-mono-num text-lg text-muted-foreground">
          sync a profile to get AI insights
        </div>
      </div>
    );
  }

  const handleRefresh = async () => {
    if (!username) return;
    clearAICoachCache(username);
    try {
      await llmUpdate.mutateAsync({
        username,
        event: { type: "sync", detail: "manual refresh from AI page" },
      });
    } catch (e) {
      // Non-blocking
    }
    insights.refetch();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center h-10 w-10 rounded-lg border border-border/40 bg-muted/20">
            <BrainCircuit className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="font-mono-num text-lg font-semibold">AI Coach</h2>
            <div className="text-[10px] text-muted-foreground font-mono-num">
              {insights.data
                ? `last updated ${new Date(insights.data.generatedAt).toLocaleString()}`
                : "loading..."}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {insights.data && (
            <Badge variant="outline" className="text-[9px] font-mono-num h-5 px-2 gap-1">
              {insights.data.source === "stub" ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                  stub mode
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  live LLM
                </>
              )}
            </Badge>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={insights.isFetching || llmUpdate.isPending}
            className="gap-2 font-mono-num text-xs h-8"
          >
            {insights.isFetching || llmUpdate.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            refresh
          </Button>
        </div>
      </div>

      {/* Data-changed banner */}
      {dataChanged && insights.data && (
        <div className="rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-xs flex items-center gap-2">
          <RefreshCw className="h-3.5 w-3.5 text-primary animate-spin" />
          <span className="font-mono-num text-primary">
            data changed since last AI response — refreshing...
          </span>
        </div>
      )}

      {insights.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-48" />
          <Skeleton className="h-32" />
        </div>
      ) : insights.isError || !insights.data ? (
        <Card className="bg-card/40 border-border/60">
          <CardContent className="p-8 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-muted-foreground/40 mx-auto" />
            <div className="text-sm text-muted-foreground font-mono-num">
              failed to load AI insights
            </div>
            <div className="text-[10px] text-muted-foreground/70">
              {insights.error?.message ?? "the AI service may be unavailable or rate-limited"}
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefresh}
              className="gap-2 font-mono-num text-xs h-8"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              retry
            </Button>
          </CardContent>
        </Card>
      ) : insights.data.insights.length === 0 &&
        insights.data.suggestions.length === 0 ? (
        <Card className="bg-card/40 border-border/60">
          <CardContent className="p-8 text-center space-y-2">
            <BrainCircuit className="h-8 w-8 text-muted-foreground/40 mx-auto" />
            <div className="text-sm text-muted-foreground font-mono-num">
              no AI data available yet
            </div>
            <div className="text-[10px] text-muted-foreground/70">
              sync your profile and solve some problems to get personalized insights
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Summary */}
          <Card className="bg-card/40 border-border/60">
            <CardContent className="p-5">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num mb-2">
                assessment
              </div>
              <p className="text-sm leading-relaxed text-foreground/90">
                {insights.data.summary}
              </p>
            </CardContent>
          </Card>

          {/* Insights */}
          <Card className="bg-card/40 border-border/60">
            <CardContent className="p-5 space-y-3">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
                insights
              </div>
              <div className="space-y-2">
                {insights.data.insights.map((insight, i) => (
                  <InsightRow key={i} insight={insight} />
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <RecCard title="do next" items={insights.data.recommendations.doNext} icon={ArrowRight} />
            <RecCard title="avoid" items={insights.data.recommendations.avoid} icon={AlertTriangle} />
            <RecCard title="focus on" items={insights.data.recommendations.focus} icon={Target} />
          </div>

          {/* Study plan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <RecCard title="this week" items={insights.data.studyPlan.thisWeek} icon={Calendar} />
            <RecCard title="this month" items={insights.data.studyPlan.thisMonth} icon={ListChecks} />
          </div>

          {/* Topic tree — what you've solved */}
          {insights.data.topicTree && insights.data.topicTree.length > 0 && (
            <Card className="bg-card/40 border-border/60">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <FolderTree className="h-4 w-4 text-primary" />
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
                    topic tree — what you&apos;ve solved
                  </span>
                </div>
                <PhysicsTree nodes={insights.data.topicTree} />
              </CardContent>
            </Card>
          )}

          {/* LLM Recommended Topics */}
          <RecommendedTopicsCard totalSolved={totalSolved} />

          {/* AI-suggested problems */}
          {insights.data.suggestions.length > 0 && (
            <Card className="bg-card/40 border-border/60">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
                    AI-suggested problems
                  </span>
                  <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1">
                    {insights.data.suggestions.length}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {insights.data.suggestions.map((s) => (
                    <AISuggestionCard key={s.slug} s={s} />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Stub mode notice */}
          {insights.data.source === "stub" && (
            <div className="text-[10px] text-muted-foreground/70 leading-relaxed text-center pt-2">
              <span className="font-mono-num text-primary">stub mode:</span>{" "}
              insights are generated from your real data using templates. When an
              LLM API key is configured (env: LLM_API_KEY + LLM_API_URL), these
              will be replaced with real AI-generated content. The system prompt
              is {insights.data._debug?.systemPromptLength ?? "unknown"} chars.
            </div>
          )}
        </>
      )}
    </div>
  );
}

function InsightRow({ insight }: { insight: LLMInsight }) {
  const Icon = INSIGHT_ICON[insight.type] ?? Lightbulb;
  return (
    <div className="flex items-start gap-3 py-1">
      <Icon className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num mb-0.5">
          {insight.type} · {insight.category}
        </div>
        <div className="text-sm text-foreground/90 leading-relaxed">
          {insight.text}
        </div>
      </div>
    </div>
  );
}

function RecCard({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: any;
}) {
  return (
    <Card className="bg-card/40 border-border/60">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
          <Icon className="h-3 w-3 text-primary" />
          {title}
        </div>
        <ul className="space-y-1.5">
          {items.map((item, i) => (
            <li key={i} className="text-xs text-foreground/85 leading-snug flex items-start gap-1.5">
              <span className="text-primary mt-0.5 shrink-0">→</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function AISuggestionCard({ s }: { s: LLMSuggestion }) {
  const priorityLabel =
    s.priority === "high" ? "high" : s.priority === "medium" ? "medium" : "low";

  return (
    <div className="rounded-lg border border-border/40 bg-card/40 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            {s.frontendId && (
              <span className="font-mono-num text-[10px] text-muted-foreground">
                #{s.frontendId}
              </span>
            )}
            {s.difficulty && (
              <span className="text-[9px] font-mono-num text-muted-foreground">
                {s.difficulty.toLowerCase()}
              </span>
            )}
            <span className="text-[9px] font-mono-num text-muted-foreground/70">
              {priorityLabel} priority
            </span>
          </div>
          <button
            onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
            className="text-sm font-medium leading-tight line-clamp-2 text-left hover:text-primary transition-colors"
          >
            {s.title}
          </button>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => window.open(s.url, "_blank", "noopener,noreferrer")}
          className="h-7 w-7 p-0 shrink-0"
        >
          <ExternalLink className="h-3 w-3" />
        </Button>
      </div>

      {s.topicTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {s.topicTags.slice(0, 3).map((t) => (
            <span
              key={t.slug}
              className="text-[9px] font-mono-num px-1.5 py-0.5 rounded-sm bg-muted/40 text-muted-foreground"
            >
              {t.name}
            </span>
          ))}
        </div>
      )}

      <div className="text-[10px] text-muted-foreground/80 leading-snug font-mono-num bg-muted/20 border border-border/40 rounded px-2 py-1.5 flex items-start gap-1.5">
        <ArrowRight className="h-3 w-3 mt-0.5 shrink-0 text-primary" />
        <span>{s.reason}</span>
      </div>
    </div>
  );
}

function RecommendedTopicsCard({ totalSolved }: { totalSolved?: number }) {
  const username = useAppStore((s) => s.username);
  const setTab = useAppStore((s) => s.setTab);
  const setPresetTopic = useAppStore((s) => s.setPresetTopic);
  const nextTopics = useLLMNextTopics(username || undefined, totalSolved);

  const handleTopicClick = (slug: string) => {
    setPresetTopic(slug);
    setTab("problems");
  };

  return (
    <Card className="bg-card/40 border-border/60">
      <CardContent className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-primary" />
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
              LLM-Recommended Target Topics
            </span>
            {nextTopics.data && (
              <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1.5">
                {nextTopics.data.topics.length} recommended
              </Badge>
            )}
          </div>
          <span className="text-[10px] text-muted-foreground/70 font-mono-num">
            click topic to view problem set
          </span>
        </div>

        {nextTopics.isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : nextTopics.isError || !nextTopics.data || nextTopics.data.topics.length === 0 ? (
          <div className="text-xs text-muted-foreground font-mono-num py-2 text-center">
            No topic recommendations available at the moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {nextTopics.data.topics.map((t) => (
              <button
                key={t.slug}
                onClick={() => handleTopicClick(t.slug)}
                className="group flex flex-col justify-between p-3 rounded-lg border border-border/40 bg-card/60 hover:bg-muted/30 hover:border-primary/50 text-left transition-all space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-semibold text-sm group-hover:text-primary transition-colors">
                    {t.name}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-primary transition-colors shrink-0" />
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2 font-mono-num">
                  {t.reason}
                </p>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


