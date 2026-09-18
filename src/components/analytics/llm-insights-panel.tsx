"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLLMInsights, type LLMInsight } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import {
  BrainCircuit, Sparkles, CheckCircle2, AlertTriangle, Lightbulb, ArrowRight,
  Loader2, RefreshCw, Target, Calendar, ListChecks,
} from "lucide-react";
import { cn } from "@/lib/utils";

const INSIGHT_ICON: Record<string, any> = {
  strength: CheckCircle2,
  weakness: AlertTriangle,
  observation: Lightbulb,
  recommendation: ArrowRight,
};

export function LLMInsightsPanel() {
  const username = useAppStore((s) => s.username);
  const insights = useLLMInsights(username || undefined);

  if (!username) return null;

  return (
    <Card className="bg-card/40 border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-mono-num flex-wrap">
          <BrainCircuit className="h-4 w-4 text-primary" />
          AI insights
          {insights.data && (
            <Badge variant="outline" className="text-[9px] font-mono-num h-4 px-1 gap-1">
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
            variant="ghost"
            onClick={() => insights.refetch()}
            disabled={insights.isFetching}
            className="h-5 ml-auto text-[10px] font-mono-num gap-1 text-muted-foreground hover:text-primary"
          >
            {insights.isFetching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            refresh
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        {insights.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        ) : insights.isError || !insights.data ? (
          <div className="text-xs text-muted-foreground font-mono-num">
            failed to load insights
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="text-sm leading-relaxed text-foreground/90 bg-muted/20 border border-border/40 rounded-md p-3">
              {insights.data.summary}
            </div>

            {/* Insights list */}
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
                insights
              </div>
              {insights.data.insights.map((insight, i) => (
                <InsightRow key={i} insight={insight} />
              ))}
            </div>

            {/* Recommendations */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/40">
              <RecommendationList
                title="do next"
                items={insights.data.recommendations.doNext}
                icon={ArrowRight}
              />
              <RecommendationList
                title="avoid"
                items={insights.data.recommendations.avoid}
                icon={AlertTriangle}
              />
              <RecommendationList
                title="focus on"
                items={insights.data.recommendations.focus}
                icon={Target}
              />
            </div>

            {/* Study plan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/40">
              <StudyPlanList
                title="this week"
                items={insights.data.studyPlan.thisWeek}
                icon={Calendar}
              />
              <StudyPlanList
                title="this month"
                items={insights.data.studyPlan.thisMonth}
                icon={ListChecks}
              />
            </div>

            {/* Stub mode notice */}
            {insights.data.source === "stub" && (
              <div className="text-[10px] text-muted-foreground/70 leading-relaxed pt-2 border-t border-border/40">
                <span className="font-mono-num text-primary">stub mode:</span>{" "}
                insights are generated from your real data using a template.
                When an LLM API key is configured (env: LLM_API_KEY + LLM_API_URL),
                these will be replaced with real AI-generated insights. The system
                prompt is {insights.data._debug?.systemPromptLength ?? "unknown"}{" "}
                characters long — see the prompt preview in Settings.
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function InsightRow({ insight }: { insight: LLMInsight }) {
  const Icon = INSIGHT_ICON[insight.type] ?? Lightbulb;
  return (
    <div className="flex items-start gap-2 text-xs rounded-md px-2 py-1.5 hover:bg-muted/20 transition-colors">
      <Icon className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-mono-num mb-0.5">
          {insight.type} · {insight.category}
        </div>
        <div className="text-foreground/90 leading-snug">{insight.text}</div>
      </div>
    </div>
  );
}

function RecommendationList({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: any;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
        <Icon className="h-3 w-3" />
        {title}
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-[11px] text-foreground/85 leading-snug flex items-start gap-1">
            <span className="text-muted-foreground/60 mt-0.5">•</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StudyPlanList({
  title,
  items,
  icon: Icon,
}: {
  title: string;
  items: string[];
  icon: any;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground font-mono-num">
        <Icon className="h-3 w-3" />
        {title}
      </div>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-[11px] text-foreground/85 leading-snug flex items-start gap-1">
            <span className="text-primary mt-0.5">→</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
