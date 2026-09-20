# LeetGrind

A full-stack LeetCode analytics dashboard built with Next.js, Prisma, and PostgreSQL. Track your solving progress, get AI-powered coaching insights, mastery estimates, and personalized problem recommendations — all from a single beautiful interface.

## Features

- **Dashboard Overview** — Total solved, difficulty breakdown, streak, active days, contest ranking
- **AI Coach** — LLM-powered analysis of your strengths, weaknesses, and study plan (supports NVIDIA GPT-OSS / any OpenAI-compatible API)
- **LLM-Recommended Topics** — AI suggests which topics to study next based on your solved history
- **Mastery Estimates** — Per-topic mastery percentage, days-to-target projections, and topic tier classification (novice → mastered)
- **Problem Suggestions** — Multi-factor weighted scoring algorithm (stay-in-lane, fill-gap, stretch clusters)
- **Problem Set Browser** — Search, filter by topic/difficulty/solved-status, view solutions and hints
- **Contest Tracking** — Rating history, global ranking, participation stats
- **Calendar Heatmap** — GitHub-style activity visualization
- **Goals System** — Set and track custom goals with deadlines
- **Auto-Sync Extension** — Companion Chrome extension syncs solved problems, languages, runtimes, and solution code in real-time
- **Multi-Theme Support** — 20+ themes (Ocean Light, Midnight, Nord, Dracula, Tokyo Night, etc.)
- **Supabase Auth** — Email/password and Google OAuth sign-in
- **Data Export/Reset** — Full JSON export of all your data

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Turbopack) |
| Language | TypeScript |
| Styling | [Tailwind CSS v4](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/) |
| Database | PostgreSQL (Supabase) |
| ORM | [Prisma](https://www.prisma.io/) |
| State | [Zustand](https://zustand-demo.pmnd.rs/) + [React Query](https://tanstack.com/query) |
| Auth | [Supabase Auth](https://supabase.com/auth) |
| AI | NVIDIA GPT-OSS / OpenAI-compatible LLM |
| Charts | [Recharts](https://recharts.org/) |
| Animations | [Framer Motion](https://www.framer.com/motion/) |

## Getting Started

### Prerequisites

- Node.js 18+ (or Bun)
- PostgreSQL database (e.g. [Supabase](https://supabase.com/) free tier)
- pnpm (recommended) or npm

### 1. Clone & Install

```bash
git clone https://github.com/My-Mation/leetgrind.git
cd leetgrind
pnpm install
```

### 2. Configure Environment

Copy the example env file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env` with your values:

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL="https://your-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-anon-key"

# PostgreSQL (Supabase connection string)
DATABASE_URL="postgresql://postgres:PASSWORD@HOST:5432/postgres?sslmode=require"

# AI (optional — app works without this, just no LLM insights)
NVIDIA_API_KEY="your-nvapi-key"
NVIDIA_BASE_URL="https://integrate.api.nvidia.com/v1"
NVIDIA_MODEL="openai/gpt-oss-20b"
LLM_API_KEY="your-nvapi-key"
LLM_API_URL="https://integrate.api.nvidia.com/v1/chat/completions"
LLM_MODEL="openai/gpt-oss-20b"
```

### 3. Set Up Database

```bash
pnpm db:generate   # Generate Prisma client
pnpm db:push       # Push schema to database
```

### 4. Run Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Build for Production

```bash
pnpm build
pnpm start
```

## Project Structure

```
src/
├── app/
│   ├── api/              # API routes
│   │   ├── auth/         # Supabase auth endpoints
│   │   ├── calendar/     # Activity heatmap data
│   │   ├── goals/        # Goal CRUD
│   │   ├── ingest/       # Extension data ingestion
│   │   ├── leetcode/     # LeetCode sync & problem cache
│   │   ├── llm/          # AI insights, hints, next-topics
│   │   ├── mastery/      # Mastery estimates
│   │   ├── problems/     # Problem list queries
│   │   ├── suggestions/  # Problem recommendation engine
│   │   └── ...
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Main dashboard page
├── components/
│   ├── analytics/        # Dashboard panels (overview, AI, problems, etc.)
│   ├── auth/             # Auth modal & flows
│   ├── onboarding/       # First-run setup wizard
│   ├── ui/               # shadcn/ui primitives
│   └── theme-picker.tsx  # Theme selector
├── lib/
│   ├── api.ts            # React Query hooks
│   ├── ai-client.ts      # LLM client (OpenAI-compatible)
│   ├── db.ts             # Prisma client
│   ├── leetcode.ts       # LeetCode GraphQL client
│   ├── llm-prompt.ts     # System prompt builder
│   ├── suggestions.ts    # Problem recommendation algorithm
│   ├── supabase.ts       # Supabase auth client
│   └── themes.ts         # Theme definitions
├── store/
│   └── useAppStore.ts    # Zustand global state
└── hooks/                # Custom React hooks
prisma/
└── schema.prisma         # Database schema
```

## Companion Extension

The [LeetGrind Auto-Sync Extension](https://github.com/My-Mation/leetgrind-extension) automatically syncs your solved problems, languages, runtimes, memory stats, and solution code to this dashboard in real-time.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/POST | `/api/leetcode/sync` | Sync LeetCode profile |
| POST | `/api/leetcode/sync-problems` | Cache all 4000+ problems |
| POST | `/api/ingest` | Extension data ingestion |
| GET | `/api/problems` | Problem list with filters |
| GET | `/api/suggestions` | Problem recommendations |
| GET | `/api/mastery` | Mastery estimates |
| GET | `/api/llm/insights` | AI coach analysis |
| POST | `/api/llm/next-topics` | AI-recommended topics |
| GET | `/api/calendar` | Activity heatmap |
| GET/POST/DELETE | `/api/goals` | Goal management |
| GET | `/api/solved-history` | Solved problem history |

## License

MIT
