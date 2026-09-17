// Leetcode GraphQL client (server-side only).
// All public endpoints — no auth required. CORS doesn't apply server-to-server.
//
// Endpoints used:
//   1. matchedUser(username)         -> profile, submitStats, tagBadges, calendar
//   2. recentSubmissionList(...)     -> last ~20 accepted submissions
//   3. questionList(...)             -> paginated full problem list (3000+)
//   4. questionData(titleSlug)       -> single problem details (on-demand)
//   5. questionContent(titleSlug)    -> problem statement HTML

const LEETCODE_GQL = "https://leetcode.com/graphql";

const HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Origin: "https://leetcode.com",
  Referer: "https://leetcode.com",
  Accept: "application/json",
};

async function gql<T = any>(query: string, variables: Record<string, any>): Promise<T> {
  const res = await fetch(LEETCODE_GQL, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ query, variables }),
    // Leetcode can be slow; allow 30s
    signal: AbortSignal.timeout(30000),
    cache: "no-store" as RequestCache,
  });
  if (!res.ok) {
    throw new Error(`Leetcode HTTP ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`Leetcode GQL error: ${JSON.stringify(json.errors)}`);
  }
  return json.data as T;
}

// ---------- Public types ----------

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface TopicTag {
  name: string;
  slug: string;
}

export interface QuestionListItem {
  acRate: number;
  difficulty: Difficulty;
  freqBar: number | null;
  questionFrontendId: string;
  isFavor: boolean;
  isPaidOnly: boolean;
  status: string | null;
  title: string;
  titleSlug: string;
  topicTags: TopicTag[];
  hasSolution: boolean;
  hasVideoSolution: boolean;
}

export interface QuestionListPage {
  total: number;
  questions: QuestionListItem[];
}

export interface RecentSubmission {
  id: string;
  title: string;
  titleSlug: string;
  timestamp: string; // epoch seconds as string
  statusDisplay: string; // "Accepted" | "Wrong Answer" | ...
  lang: string;
  runtime: string;
  memory: string;
}

export interface TagBadge {
  id?: string;
  name?: string;
  tagName: string;
  slug: string;
  tagType?: string;
  problemsSolved: number;
  level?: "advanced" | "intermediate" | "fundamental";
}

export interface AcSubmissionNum {
  difficulty: string; // "All" | "Easy" | "Medium" | "Hard"
  count: number;
  submissions: number;
}

export interface MatchedUser {
  username: string;
  githubUrl: string | null;
  twitterUrl: string | null;
  linkedinUrl: string | null;
  profile: {
    ranking: number;
    reputation: number;
  };
  userCalendar?: {
    streak: number;
    totalActiveDays: number;
    activeYears?: string[];
  };
  submitStatsGlobal?: {
    acSubmissionNum: AcSubmissionNum[];
  };
  // Official Leetcode submission calendar: a JSON-encoded string mapping
  // epoch-second timestamps (as strings) to submission counts.
  // e.g. '{"1767744000": 2, "1785974400": 20}'
  submissionCalendar?: string;
  tagProblemCounts?: {
    advanced?: TagBadge[];
    intermediate?: TagBadge[];
    fundamental?: TagBadge[];
  };
  tagBadges?: TagBadge[]; // kept for backwards-compat (always empty now)
}

// ---------- GraphQL queries ----------

const Q_MATCHED_USER = `
  query matchedUser($username: String!) {
    matchedUser(username: $username) {
      username
      githubUrl
      twitterUrl
      linkedinUrl
      profile {
        ranking
        reputation
      }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
          submissions
        }
      }
      submissionCalendar
      tagProblemCounts {
        advanced { tagName tagSlug problemsSolved }
        intermediate { tagName tagSlug problemsSolved }
        fundamental { tagName tagSlug problemsSolved }
      }
    }
  }
`;

const Q_RECENT_SUBMISSIONS = `
  query recentSubmissions($username: String!, $limit: Int!) {
    recentSubmissionList(username: $username, limit: $limit) {
      id
      title
      titleSlug
      timestamp
      statusDisplay
      lang
      runtime
      memory
    }
  }
`;

const Q_QUESTION_LIST = `
  query questionList($categorySlug: String, $skip: Int!, $limit: Int!, $filters: QuestionListFilterInput) {
    questionList: questionList(
      categorySlug: $categorySlug
      limit: $limit
      skip: $skip
      filters: $filters
    ) {
      totalNum
      data {
        acRate
        difficulty
        freqBar
        questionFrontendId
        isFavor
        isPaidOnly
        status
        title
        titleSlug
        topicTags {
          name
          slug
        }
        hasSolution
        hasVideoSolution
      }
    }
  }
`;

const Q_QUESTION_DATA = `
  query questionData($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionId
      questionFrontendId
      title
      titleSlug
      content
      difficulty
      topicTags { name slug }
      sampleTestCase
      codeSnippets { lang langSlug code }
      hints
      mysqlSchemas
      dataSchemas
      hasSolution
      hasVideoSolution
      similarQuestions
      stats
      acRate
      isPaidOnly
    }
  }
`;

// ---------- Client functions ----------

export async function fetchMatchedUser(username: string): Promise<MatchedUser | null> {
  const data = await gql<{ matchedUser: MatchedUser | null }>(Q_MATCHED_USER, { username });
  return data.matchedUser;
}

export async function fetchRecentSubmissions(
  username: string,
  limit = 20
): Promise<RecentSubmission[]> {
  const data = await gql<{ recentSubmissionList: RecentSubmission[] | null }>(
    Q_RECENT_SUBMISSIONS,
    { username, limit }
  );
  return data.recentSubmissionList ?? [];
}

export async function fetchQuestionListPage(
  skip: number,
  limit: number
): Promise<QuestionListPage> {
  const data = await gql<{
    questionList: { totalNum: number; data: QuestionListItem[] };
  }>(Q_QUESTION_LIST, {
    categorySlug: "",
    skip,
    limit,
    filters: {},
  });
  return {
    total: data.questionList.totalNum,
    questions: data.questionList.data,
  };
}

export async function fetchAllQuestions(
  onProgress?: (done: number, total: number) => void
): Promise<QuestionListItem[]> {
  const PAGE = 50;
  const all: QuestionListItem[] = [];
  // First request to get total
  const first = await fetchQuestionListPage(0, PAGE);
  all.push(...first.questions);
  onProgress?.(first.questions.length, first.total);
  const totalPages = Math.ceil(first.total / PAGE);
  for (let p = 1; p < totalPages; p++) {
    // Small delay to avoid hammering Leetcode
    await new Promise((r) => setTimeout(r, 250));
    const page = await fetchQuestionListPage(p * PAGE, PAGE);
    all.push(...page.questions);
    onProgress?.(all.length, first.total);
  }
  return all;
}

export async function fetchQuestionData(titleSlug: string) {
  const data = await gql<{ question: any }>(Q_QUESTION_DATA, { titleSlug });
  return data.question;
}

// ---------- Contest data ----------

export interface ContestRanking {
  attendedContestsCount: number;
  rating: number;
  globalRanking: number;
  totalParticipants: number;
  topPercentage: number;
  trendDirection: "UP" | "DOWN" | "FLAT";
}

export interface ContestHistoryEntry {
  contest: {
    title: string;
    startTime: number; // epoch seconds
  };
  rating: number;
  ranking: number;
}

const Q_CONTEST_RANKING = `
  query userContestRanking($username: String!) {
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
      totalParticipants
      topPercentage
      trendDirection
    }
  }
`;

const Q_CONTEST_HISTORY = `
  query userContestRankingHistory($username: String!) {
    userContestRankingHistory(username: $username) {
      contest { title startTime }
      rating
      ranking
    }
  }
`;

export async function fetchContestRanking(username: string): Promise<ContestRanking | null> {
  const data = await gql<{ userContestRanking: ContestRanking | null }>(Q_CONTEST_RANKING, { username });
  return data.userContestRanking;
}

export async function fetchContestHistory(username: string): Promise<ContestHistoryEntry[]> {
  const data = await gql<{ userContestRankingHistory: ContestHistoryEntry[] | null }>(
    Q_CONTEST_HISTORY,
    { username }
  );
  return data.userContestRankingHistory ?? [];
}
