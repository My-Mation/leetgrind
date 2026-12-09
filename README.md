# LeetGrind — Context-Aware DSA & Interview Prep Coach

[![CI](https://github.com/My-Mation/leetgrind/actions/workflows/ci.yml/badge.svg)](https://github.com/My-Mation/leetgrind/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**An adaptive technical interview preparation assistant that rebuilds your coding practice plan around your live context—available time, energy level, topic mastery, and interview deadline.**

> **Interactive Demo Mode:** Click **"Try Demo (No Signup)"** (or **"Try Demo Assistant"**) on the home page to test live context-based recommendations and `"Why this?"` decision explanations immediately—no account required.

---

## Chosen Vertical & Persona

- **Vertical:** Technical Interview Preparation & Algorithmic Problem Solving
- **Persona:** **Personal DSA & Interview Prep Coach** — a smart, dynamic assistant that replaces random problem grinding with context-driven daily decisions tailored to a candidate's solved history, weak topics, time budget, and cognitive energy.

## The Problem

Candidates preparing for technical interviews waste hours picking problems blindly: attempting Hard dynamic programming problems when they only have 15 minutes and low energy, over-practicing comfortable array problems while neglecting weak interview topics, or jumping into advanced topics without prerequisite foundations.

## Approach & Decision Logic

LeetGrind combines a deterministic **Multi-Factor Context Scoring Engine** (`src/lib/suggestions.ts`) with an **LLM Coaching Layer** (`src/lib/ai-client.ts`, `src/lib/llm-prompt.ts`):

### Decision Score Formula

Each candidate problem is scored (`0–120`) from **6 profile signals + live user context adjustment**:

$$\text{Score} = \text{TopicGap}_{[0..30]} + \text{DifficultyProgress}_{[0..20]} + \text{SpacedRepetition}_{[0..15]} + \text{Prerequisite}_{[0..15]} + \text{AcceptanceRate}_{[0..10]} + \text{Freshness}_{[0..10]} + \text{ContextBonus}_{[-20..+20]}$$

### Context-Based Decision Rules

| Live Context Input | Decision Behavior |
| :--- | :--- |
| **Time Budget** (`15m`, `30m`, `45m`, `60m`, `90m`) | Estimates solve duration (`Easy=15m`, `Medium=30m`, `Hard=50m`). Fits-budget problems earn `+6`; over-budget problems receive `-14`. |
| **Energy Level** (`low`, `medium`, `high`) | `low` boosts `Easy` (`+8`) and penalizes `Hard` (`-14`); `medium` boosts `Medium` (`+6`); `high` boosts `Hard` (`+9`) and `Medium` (`+4`). |
| **Focus Mode** (`interview-sprint`, `weakness-repair`, `daily-warmup`) | `weakness-repair` scales `topicGap` (`+0.25×`); `interview-sprint` boosts prerequisite-ready `Medium` problems; `daily-warmup` boosts spaced-repetition reviews (`+0.30×`). |
| **Interview Deadline** (`7d`, `14d`, `30d`) | Urgent deadlines (`≤14d`) increase the sprint multiplier (`+10`) on high-yield interview topics. |

Every recommendation surfaces transparent **`Why this?`** decision reasons (e.g., *"Fits 30m budget (~30m est.) · Urgent sprint (7d left): high-yield Medium · topic gap: Dynamic Programming"*) and groups tasks into **Stay in Lane**, **Fill Gap**, and **Stretch** clusters.

## How It Works

```
User Context (Time / Energy / Mode / Deadline) + Solved History
                        │
                        ▼
        /api/suggestions (Context Scoring Engine)
          ├── Multi-factor scoring + PREREQUISITES DAG
          ├── ContextBonus adjustment + DecisionReasons[]
          └── Clusters: Stay in Lane · Fill Gap · Stretch
                        │
                        ▼
    /api/llm/{insights,next-topics,hint} (AI Coach Layer)
                        │
                        ▼
   Adaptive UI + One-Click Companion Browser Extension
```

1. **Context Capture:** Users set today's **Time Budget**, **Focus Mode**, **Energy Level**, and **Interview Deadline** in the Coaching Context bar—or use **Try Demo (No Signup)** for an instant pre-loaded candidate profile.
2. **Real-Time Sync (Optional):** Users can sync any public LeetCode username or click **Get Extension** to download the bundled browser extension (`public/leetgrind-extension.zip`).
3. **Explainable Decisions:** Every recommended problem displays its estimated duration, score breakdown, and explicit **`Why this?`** reasoning.

## Assumptions

- Problem durations are modeled by difficulty tier (`Easy: 15m`, `Medium: 30m`, `Hard: 50m`).
- Prerequisite readiness uses a curated algorithmic topic DAG (`PREREQUISITES` in `src/lib/suggestions.ts`) with a threshold of 3 solved prerequisite problems.
- Live AI coaching uses `NVIDIA_API_KEY` / `LLM_API_KEY` when configured and falls back cleanly when omitted; PostgreSQL (`DATABASE_URL`) stores synced profiles and cached problems.

## Testing

- **12 unit tests across 3 test suites** run via Vitest (`pnpm test`):
  - [tests/suggestions.test.ts](tests/suggestions.test.ts): multi-factor scoring, solved/paid filtering, time-budget & energy penalties, urgent sprint weighting, and `decisionReasons`.
  - [tests/llm-coach.test.ts](tests/llm-coach.test.ts): LLM context prompt builder (`buildSystemPrompt`, `buildUpdatePrompt`) and deterministic coach fallback (`generateStubResponse`).
  - [tests/demo-profile.test.ts](tests/demo-profile.test.ts): interactive demo profile, mastery tier calculations, and activity calendar bounds.
- GitHub Actions CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs `pnpm test` automatically on every push to `main`.

## Security

- Secrets are loaded strictly via environment variables (`.env.example` template provided; `.env` is gitignored).
- HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) are enforced in `next.config.ts`.
- Production container runs as a non-root `nextjs` user (`Dockerfile`).

## Efficiency

- Multi-stage Docker build (`deps` → `builder` → `runner`) using Next.js `output: "standalone"` keeps runtime footprint minimal.
- Suggestion scoring runs in single-pass $O(N)$ over candidate problems (`< 5ms` typical) with React Query caching keyed by context parameters.

## Accessibility

- Semantic HTML landmarks (`<main>`, `<header>`, `<footer>`), keyboard-accessible controls, `aria-label` attributes on inputs and icon actions, and SSR-rendered landing content for assistive technologies and crawlers.

## Getting Started

```bash
git clone https://github.com/My-Mation/leetgrind.git
cd leetgrind
cp .env.example .env   # fill DATABASE_URL, Supabase, and optional LLM keys
pnpm install
pnpm db:generate && pnpm db:push
pnpm test
pnpm dev
```

## License

MIT — see [LICENSE](LICENSE).
