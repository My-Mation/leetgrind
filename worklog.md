
---
Task ID: 1
Agent: main (Z.ai Code)
Task: Build full Leetcode analytics dashboard with profile scraping, suggestion algorithm, and dev-tool UI

Work Log:
- Wrote prisma schema (Problem, Topic, UserSync, TopicStat, SolvedMarker, SyncLog) — pushed to SQLite
- Built src/lib/leetcode.ts — server-side GraphQL client for matchedUser, recentSubmissionList, questionList, questionData (public, no auth)
- Built /api/leetcode/sync-problems — streaming NDJSON, parallel batches of 8 pages, caches 3000+ problems + topics to DB
- Built /api/leetcode/sync — POST syncs user profile + topic badges + recent submissions; GET returns cached profile
- Built /api/suggestions — runs the scoring algorithm against cached problems + user's topic coverage
- Built /api/problems — paginated list with search/topic/difficulty/solved filters
- Built /api/ingest — POST endpoint for future browser extension or manual paste of solved IDs (dedupes by userSyncId+slug)
- Built /api/llm/hint — GET returns stub problem descriptor (cached Leetcode content + tags); POST reserved for future real LLM
- Built src/lib/suggestions.ts — multi-factor scoring algorithm (topicGap 0-30, difficultyProgress 0-20, spacedRepetition 0-15, prerequisite 0-15, acceptanceRate 0-10, freshness 0-10) + hardcoded prerequisite graph; clusters into 3 stayInLane + 5 fillGap + 2 stretch with score breakdown
- Built Zustand store (username, tab, autoPoll) with localStorage persistence
- Built TanStack Query hooks (useProfile, useSyncProfile, useSuggestions, useProblems, useProblemCache, useSyncProblems, useIngest, useHint)
- Set up dark dev-tool theme: emerald accent on near-black bg, grid background, custom scrollbar, font-mono-num utility
- Built page.tsx orchestrator with sticky header + sticky footer + 4 tabs
- Built UsernameSyncBar — input + sync button + status badges + stale-cache banner
- Built OverviewPanel — stat cards (total/easy/medium/hard) + TopicHeatmap (color-coded grid) + MasteryBars (tier badges) + RecentActivity (click-to-open Leetcode)
- Built SuggestionsPanel — 3 cluster sections with rationale; SuggestionCard shows total score + collapsible ScoreBreakdown (6 factor bars) + open/describe/mark-solved actions
- Built ProblemHintDialog — opens on click, fetches /api/llm/hint, shows stub descriptor with summary/concepts/hints/edge-cases/code-snippets
- Built ProblemsPanel — search + topic + difficulty + solved filters, paginated list, mark-solved inline
- Built SettingsPanel — active session + auto-poll toggle + problem DB sync with progress bar + paste-solved textarea + future extension docs (browser extension + LLM POST)
- Fixed duplicate useIngest import in problems-panel; verified page returns 200

Stage Summary:
- Single-page dashboard at / — username sync flow → 4 tabs (Overview, Suggestions, Problems, Settings)
- All backend endpoints live and lint-clean
- Public scraping only (no auth); fallback paths: manual paste of IDs + future extension POST endpoint
- Algorithm is deterministic multi-factor scoring with visible breakdown per suggestion
- LLM endpoint scaffolded with stub output; POST reserved for real LLM later
- Next: browser verification with agent-browser

---
Task ID: 2 (verification)
Agent: main (Z.ai Code)
Task: End-to-end browser verification of leetgrid

Work Log:
- Tested with user "My_Mation" (Leetcode user, 127 solved: 60E/64M/3H, rank 1.3M)
- Fixed 4 Leetcode GraphQL schema mismatches discovered during testing:
  - Removed invalid `about`, `userSolvedPara` fields on UserProfile
  - Moved `userCalendar` from inside `profile` block to root level (requires auth, removed since user privacy)
  - Renamed `tagBadges` → `tagProblemCounts` with nested `advanced`/`intermediate`/`fundamental` arrays (Leetcode's actual schema)
  - Renamed `frontendQuestionId` → `questionFrontendId` on QuestionNode (questionList)
- Added `level` column to TopicStat to persist the topic-category info across syncs
- Fixed bug in /api/llm/hint where content was only fetched when the whole Problem row was missing (now also fetches when `content` is null)
- Synced problem DB: 4,055 problems + 175 topics cached in ~16s (parallel batches of 8)
- Browser-verified all interactive flows:
  - Username sync → profile loads with 30 topic badges, all stats, mastery bars
  - Topic coverage heatmap (30 tiles, color-coded by solve count)
  - Skill mastery bars with tier badges (advanced/proficient/developing/novice)
  - Suggestions: 3 stay-in-lane + 5 fill-gap + 2 stretch cards, each with score 0-100
  - Score breakdown expansion shows all 6 factors: topicGap(0-30), difficultyProgress(0-20), spacedRepetition(0-15), prerequisite(0-15), acceptanceRate(0-10), freshness(0-10)
  - Example card #2749 "Minimum Operations to Make the Integer Zero" scored 93/100 with rationale "topic gap: Bit Manipulation has only 6 solved vs your avg 10.9 · matches expected MEDIUM difficulty for this topic · healthy ac-rate 58%"
  - Problem hint dialog opens with full content (HTML-stripped), 3 cached approach steps, concepts, edge cases, sample test case, code snippets
  - Mark-solved: clicking ✓ on a card calls /api/ingest with the frontend ID, persists SolvedMarker with source=PASTE, invalidates suggestions query
  - Verified marked problem is excluded from next suggestions generation
  - Problems tab: 3,272 free problems shown, paginated, with search/filter by topic/difficulty/solved
  - Open-in-Leetcode button opens problem URL in new tab
- Verified responsive layout at 375px (mobile) — tab labels collapse to "Stats/Suggest/List/Set", stat cards stack
- Verified sticky footer on short page (bodyH=viewportH, footer stuckToBottom=true) and on long Suggestions page (footer pushed down naturally, visible on scroll)
- Final lint: clean (no errors)

Stage Summary:
- Site is live at / with full functionality
- Leetcode public scraping covers: profile stats, difficulty counts, topic-wise solve counts (via tagProblemCounts), on-demand problem content+tags+hints+code-snippets
- Public scraping does NOT cover: recent submissions for My_Mation (privacy setting hides them — user can update Leetcode privacy to enable, OR use the manual paste endpoint, OR future browser extension)
- All suggestion factors produce a visible breakdown so the user sees WHY each problem was suggested
- LLM endpoint returns structured stub; POST hook reserved for future real LLM integration
- /api/ingest endpoint ready for future browser extension to push full solved-problem list

---
Task ID: 3
Agent: main (Z.ai Code)
Task: Remove neon colors, add 30 named themes, add calendar heatmap, progress chart, days-to-master estimate, goals, achievements, and difficulty donut

Work Log:
- Removed the neon emerald/amber/rose color scheme from globals.css default dark theme
- Created src/lib/themes.ts with 30 named color schemes grouped into 6 categories:
  - Minimal (3): Monochrome Light, Monochrome Dark, Paper
  - Dark Neutral (5): Slate (default), Graphite, Noir, Midnight, Obsidian
  - Dark Tinted (5): Forest, Dusk, Deep Sea, Cocoa, Twilight
  - Light Neutral (4): Linen, Mist, Cloud, Pearl
  - Light Tinted (4): Sage Light, Sand, Ivory, Sakura
  - Colorful (9): Autumn, Ocean, Sunset, Meadow, Violet Dream, Terracotta, Mint, Cyber, Aurora
- All palettes use muted OKLCH chroma (≤0.12) — no neon anywhere
- Added ThemeInjector component that applies theme CSS variables inline on <html> at runtime (overrides globals.css :root and .dark rules)
- Added ThemePicker compact dropdown in Header + full-size grid in Settings
- Removed hardcoded `className="dark"` from layout.tsx — theme is now controlled by injector
- Added `themeId` and `dailyTarget` to Zustand store with localStorage persistence
- Added Goal model to Prisma schema (kind, target, scope, label, deadline, completedAt) with unique constraint on [userSyncId, kind, scope]; made scope non-null with default ""
- Created API routes:
  - /api/calendar — per-day solve counts (from SolvedMarkers) for the GitHub-style heatmap
  - /api/mastery — per-topic estimate of days-to-master based on daily target rate (mastery = 70% of topic problems solved)
  - /api/goals — GET (list with progress), POST (create), DELETE
- Added TanStack Query hooks: useCalendar, useMastery, useGoals, useCreateGoal, useDeleteGoal
- Built new dashboard components:
  - CalendarHeatmap — 53-week × 7-day grid, color-coded by solve count with month labels + DOW legend
  - ProgressChart — Recharts AreaChart of cumulative solves over time
  - MasteryPanel — overall summary (overall %, remaining, estimated time, topics mastered) + slider for daily target (1-10/day) + per-topic breakdown
  - GoalsPanel — list existing goals with progress bars + quick presets (200/500 solves, 100 easy/medium, 50 hard, 30 topics) + custom goal form
  - AchievementsPanel — 19 auto-computed achievements (first-solve, centurion, double-century, 500-club, four-digit, hardened, hardcore, well-rounded, topic-explorer, polyglot, comprehensive, topic-master, grandmaster, reputed, climber, top-100k) with tier badges (bronze/silver/gold/platinum) and progress bars for locked ones
  - DifficultyDonut — Recharts PieChart showing easy/medium/hard split with center total
- Restructured OverviewPanel to include all new components in a logical layout:
  Stat cards → inline badges → Calendar heatmap → Progress + Difficulty donut → Mastery panel → Topic heatmap + Recent activity → Goals + Achievements → Skill mastery bars
- Fixed Dow → DOW typo in calendar-heatmap.tsx (was breaking the page)
- Fixed Prisma composite-unique constraint issue (scope null → empty string)
- Refactored progress-chart.tsx to use useMemo with reduce (avoids reassign-after-render lint error)

Stage Summary:
- 30 named muted themes, instantly switchable via header dropdown or Settings grid, saved to localStorage
- For My_Mation: calendar shows 1 active day, progress chart shows 1 solve, mastery estimate = 9.8 years at 2/day to master everything (7,163 of 7,489 problems needed across all topics)
- Topic-by-topic: Array 67/1914 (1.7y), String 33/769 (36w), Hash Table 19/705 (34w), etc.
- Achievements: 11/19 unlocked (58%) — Grandmaster (platinum, 67 array solves), Comprehensive (gold, 30 topics), Topic Master (gold, 30+ in any topic) all unlocked
- Goals endpoint verified: created "Hit 500 solves" goal, progress shows 127/500 = 25.4%
- All endpoints tested via curl, all components verified via agent-browser
- Lint clean
