import { describe, it, expect } from "vitest";
import { DEMO_USERNAME, DEMO_PROFILE, getDemoMastery, getDemoCalendar } from "@/lib/demo-profile";

describe("demo-profile helpers", () => {
  it("exposes a valid demo candidate profile", () => {
    expect(DEMO_PROFILE.username).toBe(DEMO_USERNAME);
    expect(DEMO_PROFILE.stats.total).toBe(52);
    expect(DEMO_PROFILE.topicBadges.length).toBeGreaterThan(0);
  });

  it("computes daysAtTarget inversely proportional to dailyTarget", () => {
    const m1 = getDemoMastery(1);
    const m4 = getDemoMastery(4);
    const dp1 = m1.topics.find((t) => t.slug === "dynamic-programming")!;
    const dp4 = m4.topics.find((t) => t.slug === "dynamic-programming")!;
    expect(dp1.daysAtTarget).toBeGreaterThan(dp4.daysAtTarget);
    expect(dp1.masteryPct).toBeGreaterThanOrEqual(0);
    expect(dp1.masteryPct).toBeLessThanOrEqual(100);
  });

  it("generates bounded activity calendar window", () => {
    const cal = getDemoCalendar(30);
    expect(cal.days.length).toBe(30);
    expect(cal.activeDays).toBeGreaterThan(0);
  });
});
