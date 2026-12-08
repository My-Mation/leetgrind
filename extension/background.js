/**
 * LeetGrid Auto-Sync — Background Service Worker (Manifest V3)
 *
 * Responsibilities:
 *  - Paginates all accepted LeetCode problems (both old/historical and newly solved)
 *  - Resolves programming languages, runtimes, memory, solution code, and timestamps
 *  - Handles real-time submission events intercepted by intercept.js & content.js
 *  - Pushes full rich problem records & language breakdowns to /api/ingest
 *  - Maintains local cache to avoid duplicate API fetches and respect LeetCode rate limits
 *  - Manages alarms, retries, and toolbar badges
 */

const api = typeof browser !== 'undefined' ? browser : chrome;

/* ------------------------------------------------------------------ */
/* Constants & Configuration                                           */
/* ------------------------------------------------------------------ */

const DEFAULTS = {
  websiteUrl: 'http://localhost:3000',
  username: '',
  autoSync: true,
  syncInterval: 5, // minutes
};

const LC_GRAPHQL = 'https://leetcode.com/graphql';
const ALARM_SYNC = 'leetgrid-autosync';
const ALARM_RETRY = 'leetgrid-retry';
const STATE_KEY = 'state';
const CACHE_KEY = 'problem_cache';

const PAGE_SIZE = 100;
const MAX_PAGES = 50;
const PAGINATION_DELAY_MS = 250;
const AUTO_SYNC_MIN_GAP_MS = 60 * 1000;

const LC_BADGE_GREEN = '#10b981'; // emerald
const LC_BADGE_AMBER = '#f59e0b'; // amber
const LC_BADGE_GREY = '#6b7280';  // neutral grey

const SPIN_FRAMES = ['\u280b', '\u2819', '\u2839', '\u2838', '\u283c', '\u2834', '\u2826', '\u2827', '\u2807', '\u280f'];

class LcError extends Error {}
class IngestError extends Error {}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ------------------------------------------------------------------ */
/* GraphQL Queries                                                     */
/* ------------------------------------------------------------------ */

// Authenticated query for all questions solved by the current user
const Q_SOLVED_QUESTIONS = `
  query solvedQuestionList($skip: Int!, $limit: Int!, $filters: QuestionListFilterInput) {
    questionList(
      categorySlug: ""
      limit: $limit
      skip: $skip
      filters: $filters
    ) {
      totalNum
      data {
        questionFrontendId
        title
        titleSlug
        difficulty
        acRate
        status
        topicTags { name slug }
      }
    }
  }
`;

// User profile language breakdown
const Q_MATCHED_USER = `
  query matchedUser($username: String!) {
    matchedUser(username: $username) {
      username
      languageProblemCount {
        languageName
        problemsSolved
      }
    }
  }
`;

// Recent accepted submissions with language, runtime, memory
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

// Submission list for a specific question (to extract language for historical problems)
const Q_QUESTION_SUBMISSIONS = `
  query questionSubmissions($offset: Int!, $limit: Int!, $questionSlug: String!) {
    submissionList(offset: $offset, limit: $limit, questionSlug: $questionSlug) {
      hasNext
      submissions {
        id
        statusDisplay
        lang
        runtime
        timestamp
        memory
      }
    }
  }
`;

const Q_QUESTION_INFO = `
  query questionInfo($titleSlug: String!) {
    question(titleSlug: $titleSlug) {
      questionFrontendId
      title
      titleSlug
      difficulty
      topicTags { name slug }
    }
  }
`;

const Q_CURRENT_USER = `
  query globalData {
    userStatus {
      isSignedIn
      username
    }
  }
`;

async function fetchCurrentLeetcodeUser() {
  try {
    const data = await lcGraphql(Q_CURRENT_USER, {}, 5000);
    if (data && data.userStatus && data.userStatus.isSignedIn && data.userStatus.username) {
      return data.userStatus.username;
    }
  } catch (e) {}

  try {
    const res = await fetch('https://leetcode.com/api/problems/all/', {
      credentials: 'include',
      headers: { 'accept': 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const json = await res.json();
      if (json && json.user_name) return json.user_name;
    }
  } catch (e) {}

  return null;
}

/* ------------------------------------------------------------------ */
/* Settings & Local State Persistence                                  */
/* ------------------------------------------------------------------ */

function normalizeUrl(u) {
  if (!u || typeof u !== 'string') return DEFAULTS.websiteUrl;
  let v = u.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
  try {
    return new URL(v).origin;
  } catch {
    return DEFAULTS.websiteUrl;
  }
}

async function getSettings() {
  const s = await api.storage.sync.get(DEFAULTS);
  return {
    websiteUrl: normalizeUrl(s.websiteUrl),
    username: (s.username || '').trim(),
    autoSync: s.autoSync !== false,
    syncInterval: Math.max(1, Number(s.syncInterval) || DEFAULTS.syncInterval),
  };
}

async function getState() {
  const o = await api.storage.local.get(STATE_KEY);
  return o[STATE_KEY] || {};
}

async function patchState(patch) {
  const cur = await getState();
  const next = Object.assign({}, cur, patch);
  await api.storage.local.set({ [STATE_KEY]: next });
  return next;
}

async function getProblemCache() {
  const o = await api.storage.local.get(CACHE_KEY);
  return o[CACHE_KEY] || {};
}

async function updateProblemCache(patch) {
  const cur = await getProblemCache();
  const next = Object.assign({}, cur, patch);
  await api.storage.local.set({ [CACHE_KEY]: next });
  return next;
}

/* ------------------------------------------------------------------ */
/* Toolbar Badge & Spinners                                            */
/* ------------------------------------------------------------------ */

let spinTimer = null;
let spinIdx = 0;

function setBadge(text, color) {
  try {
    api.action.setBadgeText({ text });
    api.action.setBadgeBackgroundColor({ color });
  } catch (e) {}
}

function badgeOk() {
  stopSpinner();
  setBadge('\u25cf', LC_BADGE_GREEN);
}

function badgeErr() {
  stopSpinner();
  setBadge('\u25cf', LC_BADGE_AMBER);
}

function badgeOff() {
  stopSpinner();
  setBadge('\u25cf', LC_BADGE_GREY);
}

function badgeSyncing() {
  if (spinTimer) return;
  spinIdx = 0;
  setBadge(SPIN_FRAMES[0], LC_BADGE_GREEN);
  spinTimer = setInterval(() => {
    spinIdx = (spinIdx + 1) % SPIN_FRAMES.length;
    setBadge(SPIN_FRAMES[spinIdx], LC_BADGE_GREEN);
  }, 150);
}

function stopSpinner() {
  if (spinTimer) {
    clearInterval(spinTimer);
    spinTimer = null;
  }
}

async function refreshBadgeFromState() {
  const [settings, state] = await Promise.all([getSettings(), getState()]);
  if (state.syncing) return badgeSyncing();
  const effective = settings.username || state.detectedUsername;
  if (!effective) return badgeOff();
  if (state.lastError) return badgeErr();
  if (state.lastSyncOk) return badgeOk();
  return badgeOff();
}

/* ------------------------------------------------------------------ */
/* LeetCode GraphQL Client                                             */
/* ------------------------------------------------------------------ */

async function lcGraphql(query, variables, timeoutMs = 15000) {
  let res;
  try {
    res = await fetch(LC_GRAPHQL, {
      method: 'POST',
      credentials: 'include', // includes user's leetcode.com session cookies
      headers: {
        'content-type': 'application/json',
        'accept': 'application/json'
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new LcError('LeetCode request failed: ' + (e && e.message ? e.message : 'network error'));
  }

  if (res.status === 429) throw new LcError('LeetCode rate-limited (429) — will retry shortly');
  if (!res.ok) throw new LcError('LeetCode API returned HTTP ' + res.status);

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new LcError('LeetCode returned invalid JSON');
  }

  if (json.errors && json.errors.length) {
    const msg = json.errors[0]?.message || 'GraphQL error';
    throw new LcError('LeetCode GraphQL: ' + msg);
  }
  return json.data;
}

/* ------------------------------------------------------------------ */
/* Data Collection: Solved Problems, Languages, and Metadata          */
/* ------------------------------------------------------------------ */

/**
 * Fetches all accepted problems in a single instant request.
 */
async function fetchAllSolvedQuestions() {
  const questionsMap = new Map();

  // 1. Primary ultra-fast method: LeetCode REST API (returns all solved problems in ~200ms)
  try {
    const res = await fetch('https://leetcode.com/api/problems/all/', {
      credentials: 'include',
      headers: { 'accept': 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const json = await res.json();
      const pairs = json && json.stat_status_pairs;
      if (Array.isArray(pairs)) {
        for (const item of pairs) {
          if (item.status === 'ac' && item.stat) {
            const fid = item.stat.frontend_question_id;
            const slug = item.stat.question__title_slug;
            const title = item.stat.question__title;
            const diffMap = { 1: 'EASY', 2: 'MEDIUM', 3: 'HARD' };
            const difficulty = (item.difficulty && diffMap[item.difficulty.level]) || 'MEDIUM';
            if (slug) {
              questionsMap.set(slug, {
                frontendId: fid,
                slug,
                title,
                difficulty,
                status: 'Accepted',
              });
            }
          }
        }
        if (questionsMap.size > 0) {
          return questionsMap;
        }
      }
    }
  } catch (e) {
    console.warn('[LeetGrid] REST problems/all failed, falling back:', e);
  }

  // 2. Fallback: GraphQL solvedQuestionList
  try {
    const data = await lcGraphql(Q_SOLVED_QUESTIONS, {
      skip: 0,
      limit: 1000,
      filters: { status: 'AC' }
    }, 8000);
    const items = (data && data.questionList && data.questionList.data) || [];
    for (const item of items) {
      if (item.titleSlug) {
        questionsMap.set(item.titleSlug, {
          frontendId: parseInt(item.questionFrontendId, 10) || null,
          slug: item.titleSlug,
          title: item.title,
          difficulty: item.difficulty ? item.difficulty.toUpperCase() : null,
          status: 'Accepted'
        });
      }
    }
  } catch (e) {
    console.warn('[LeetGrid] GraphQL questions failed:', e);
  }

  return questionsMap;
}

/**
 * Fetches user profile language breakdown stats.
 */
async function fetchUserLanguageStats(username) {
  if (!username) return [];
  try {
    const data = await lcGraphql(Q_MATCHED_USER, { username });
    return (data && data.matchedUser && data.matchedUser.languageProblemCount) || [];
  } catch (e) {
    return [];
  }
}

/**
 * Fetches recent submissions to capture language, runtime, memory for recent solves.
 */
async function fetchRecentSubmissions(username) {
  if (!username) return [];
  try {
    const data = await lcGraphql(Q_RECENT_SUBMISSIONS, { username, limit: 50 });
    return (data && data.recentSubmissionList) || [];
  } catch (e) {
    return [];
  }
}

/**
 * Blazing-fast problem collector:
 * Runs all 3 queries concurrently in parallel with Promise.all (< 1 second total).
 */
async function collectFullSolvedData(username) {
  const [questionsMap, languageStats, recentSubs, cache] = await Promise.all([
    fetchAllSolvedQuestions(),
    fetchUserLanguageStats(username),
    fetchRecentSubmissions(username),
    getProblemCache()
  ]);

  // Apply recent submissions to the map and cache
  for (const sub of recentSubs) {
    if (sub.statusDisplay !== 'Accepted' || !sub.titleSlug) continue;
    const existing = questionsMap.get(sub.titleSlug) || {
      slug: sub.titleSlug,
      title: sub.title,
      frontendId: null,
      difficulty: null,
      topicTags: []
    };

    const solvedAt = sub.timestamp ? new Date(parseInt(sub.timestamp, 10) * 1000).toISOString() : null;

    questionsMap.set(sub.titleSlug, {
      ...existing,
      language: sub.lang || existing.language || null,
      runtime: sub.runtime || existing.runtime || null,
      memory: sub.memory || existing.memory || null,
      solvedAt: solvedAt || existing.solvedAt || null,
    });

    cache[sub.titleSlug] = {
      ...(cache[sub.titleSlug] || {}),
      language: sub.lang || null,
      runtime: sub.runtime || null,
      memory: sub.memory || null,
      solvedAt: solvedAt || null,
    };
  }

  // Apply previously cached metadata to questions
  for (const [slug, q] of questionsMap.entries()) {
    const cached = cache[slug];
    if (cached) {
      if (!q.language && cached.language) q.language = cached.language;
      if (!q.runtime && cached.runtime) q.runtime = cached.runtime;
      if (!q.memory && cached.memory) q.memory = cached.memory;
      if (!q.solvedAt && cached.solvedAt) q.solvedAt = cached.solvedAt;
      if (!q.code && cached.code) q.code = cached.code;
    }
  }

  // Persist updated cache
  await updateProblemCache(cache);

  const problemsList = Array.from(questionsMap.values());
  return {
    problems: problemsList,
    languageStats,
  };
}

/* ------------------------------------------------------------------ */
/* Ingest API Communication                                            */
/* ------------------------------------------------------------------ */

async function ingestToLeetgrid(websiteUrl, username, problems, languageStats = []) {
  let res = null;
  const urlsToTry = [websiteUrl];
  if (websiteUrl.includes('localhost')) {
    urlsToTry.push(websiteUrl.replace('localhost', '127.0.0.1'));
  } else if (websiteUrl.includes('127.0.0.1')) {
    urlsToTry.push(websiteUrl.replace('127.0.0.1', 'localhost'));
  }

  // Read Supabase Auth token if signed in
  const auth = await api.storage.local.get(['supabaseToken']);
  const headers = { 'content-type': 'application/json' };
  if (auth && auth.supabaseToken) {
    headers['Authorization'] = `Bearer ${auth.supabaseToken}`;
  }

  let lastError = null;
  for (const baseUrl of urlsToTry) {
    const endpoint = baseUrl.replace(/\/+$/, '') + '/api/ingest';
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username,
          source: 'EXTENSION',
          languageStats,
          problems, // Array of rich problem objects
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (res) break;
    } catch (e) {
      lastError = e;
    }
  }

  if (!res) {
    const detail = lastError ? (lastError.message || String(lastError)) : 'network error';
    throw new IngestError(`Cannot reach dashboard at ${websiteUrl} (${detail}) — verify it is running.`);
  }

  if (!res.ok) {
    let errMsg = 'Dashboard API ' + res.status;
    try {
      const errJson = await res.json();
      if (errJson && errJson.message) {
        errMsg = errJson.message;
      } else if (errJson && errJson.error) {
        errMsg = errJson.error;
      }
    } catch {
      const text = await res.text().catch(() => '');
      if (text) errMsg += ': ' + text.slice(0, 140);
    }
    throw new IngestError(errMsg);
  }

  try {
    return await res.json();
  } catch (e) {
    return {};
  }
}

/* ------------------------------------------------------------------ */
/* Sync Orchestration                                                  */
/* ------------------------------------------------------------------ */

let syncing = false;
let queuedReason = null;
let lastAttempt = 0;

async function resolveUsername(settings, state) {
  if (settings.username) return settings.username;
  if (state.detectedUsername) return state.detectedUsername;

  // 1. Direct GraphQL check using LeetCode session
  const direct = await fetchCurrentLeetcodeUser();
  if (direct) {
    await patchState({ detectedUsername: direct });
    return direct;
  }

  // 2. Open tabs check
  const detected = await detectFromTabs();
  if (detected) {
    await patchState({ detectedUsername: detected });
    return detected;
  }
  return null;
}

async function runSync(reason) {
  if (syncing) {
    queuedReason = reason;
    return { ok: false, skipped: true };
  }

  const now = Date.now();
  if ((reason === 'pageload' || reason === 'alarm') && now - lastAttempt < AUTO_SYNC_MIN_GAP_MS) {
    return { ok: false, skipped: true };
  }

  syncing = true;
  lastAttempt = now;
  queuedReason = null;

  badgeSyncing();
  await patchState({ syncing: true });

  try {
    const settings = await getSettings();
    const state = await getState();
    const username = await resolveUsername(settings, state);

    if (!username) {
      badgeOff();
      await patchState({
        syncing: false,
        statusNote: 'No username detected — open LeetCode or enter username in popup.',
      });
      return { ok: false, error: 'no-username' };
    }

    const { problems, languageStats } = await collectFullSolvedData(username);
    const resp = await ingestToLeetgrid(settings.websiteUrl, username, problems, languageStats);

    // Compute top language counts for popup display
    const langCounts = {};
    for (const p of problems) {
      if (p.language) {
        langCounts[p.language] = (langCounts[p.language] || 0) + 1;
      }
    }

    badgeOk();
    await patchState({
      syncing: false,
      lastSyncOk: Date.now(),
      lastError: null,
      statusNote: null,
      retryCount: 0,
      problemsSynced: problems.length,
      languagesDetected: langCounts,
      languageStats,
      lastIngested: typeof resp.ingested === 'number' ? resp.ingested : problems.length,
      lastUsername: username,
      lastWebsiteUrl: settings.websiteUrl,
    });

    console.log('[LeetGrid] Sync OK:', username, problems.length, 'problems with languages ->', settings.websiteUrl);
    return { ok: true, count: problems.length };
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    badgeErr();
    await patchState({ syncing: false, lastError: msg, lastErrorAt: Date.now() });
    scheduleRetry(e);
    console.warn('[LeetGrid] Sync failed (' + reason + '):', msg);
    return { ok: false, error: msg };
  } finally {
    syncing = false;
    if (queuedReason) {
      const r = queuedReason;
      queuedReason = null;
      setTimeout(() => runSync(r), 1000);
    }
  }
}

/**
 * Handle real-time submission directly from content script.
 */
async function handleNewSubmission(submission, detectedUser) {
  try {
    const settings = await getSettings();
    const state = await getState();
    const username = settings.username || detectedUser || state.detectedUsername;

    if (!username || !submission || !submission.slug) return;

    // Cache the submitted problem details immediately
    const cache = await getProblemCache();
    const existing = cache[submission.slug] || {};
    const updated = {
      ...existing,
      slug: submission.slug,
      language: submission.lang || existing.language || null,
      code: submission.code || existing.code || null,
      runtime: submission.runtime || existing.runtime || null,
      memory: submission.memory || existing.memory || null,
      runtimePercentile: submission.runtimePercentile || existing.runtimePercentile || null,
      memoryPercentile: submission.memoryPercentile || existing.memoryPercentile || null,
      solvedAt: new Date(submission.timestamp || Date.now()).toISOString(),
      frontendId: parseInt(submission.questionId, 10) || existing.frontendId || null,
    };
    cache[submission.slug] = updated;
    await updateProblemCache(cache);

    // Fetch problem title/difficulty if missing
    if (!updated.title || !updated.difficulty) {
      try {
        const qData = await lcGraphql(Q_QUESTION_INFO, { titleSlug: submission.slug }, 5000);
        if (qData && qData.question) {
          updated.title = qData.question.title;
          updated.difficulty = qData.question.difficulty ? qData.question.difficulty.toUpperCase() : null;
          updated.topicTags = qData.question.topicTags || [];
          if (!updated.frontendId && qData.question.questionFrontendId) {
            updated.frontendId = parseInt(qData.question.questionFrontendId, 10);
          }
          cache[submission.slug] = updated;
          await updateProblemCache(cache);
        }
      } catch (e) {}
    }

    // Immediately push to backend ingest
    badgeSyncing();
    await ingestToLeetgrid(settings.websiteUrl, username, [updated]);
    badgeOk();

    await patchState({
      lastSyncOk: Date.now(),
      lastError: null,
      statusNote: `Submitted & synced: ${updated.title || updated.slug} (${updated.language || 'code'})`,
    });

    console.log('[LeetGrid] Real-time submission synced:', updated.slug, updated.language);
  } catch (e) {
    console.warn('[LeetGrid] Real-time submission sync failed:', e);
  }
}

function scheduleRetry(err) {
  (async () => {
    const st = await getState();
    const count = (st.retryCount || 0) + 1;
    if (count > 3) return;
    const delay = err instanceof IngestError ? 60000 : 30000;
    try {
      api.alarms.create(ALARM_RETRY, { when: Date.now() + delay });
      await patchState({ retryCount: count });
    } catch (e) {}
  })();
}

/* ------------------------------------------------------------------ */
/* Alarms & Tab Detection                                              */
/* ------------------------------------------------------------------ */

async function ensureAlarm() {
  try {
    await api.alarms.clear(ALARM_SYNC);
  } catch (e) {}
}

async function leetcodeTabOpen() {
  try {
    const tabs = await api.tabs.query({ url: 'https://leetcode.com/*' });
    return tabs.length > 0;
  } catch (e) {
    return true;
  }
}

api.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_SYNC) {
    leetcodeTabOpen().then((open) => {
      if (open) runSync('alarm');
    });
  } else if (alarm.name === ALARM_RETRY) {
    runSync('retry');
  }
});

async function detectFromTabs() {
  let tabs = [];
  try {
    tabs = await api.tabs.query({ url: 'https://leetcode.com/*' });
  } catch (e) {
    return null;
  }
  for (const t of tabs.slice(0, 20)) {
    if (!t || !t.id) continue;
    try {
      const resp = await api.tabs.sendMessage(t.id, { type: 'GET_USERNAME' });
      if (resp && resp.username) return resp.username;
    } catch (e) {}
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Message Router                                                      */
/* ------------------------------------------------------------------ */

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      switch (msg && msg.type) {
        case 'NEW_SUBMISSION': {
          if (msg.submission) {
            await handleNewSubmission(msg.submission, msg.username);
          }
          sendResponse({ ok: true });
          break;
        }
        case 'PAGE_READY': {
          if (msg.username) {
            await patchState({ detectedUsername: msg.username });
          }
          const settings = await getSettings();
          if (settings.autoSync) await runSync('pageload');
          sendResponse({ ok: true });
          break;
        }
        case 'SYNC_NOW': {
          runSync('manual');
          sendResponse({ ok: true });
          break;
        }
        case 'GET_STATE': {
          const [settings, state] = await Promise.all([getSettings(), getState()]);
          sendResponse({ ok: true, settings, state });
          break;
        }
        case 'DETECT_USERNAME': {
          let username = await fetchCurrentLeetcodeUser();
          if (!username) username = await detectFromTabs();
          if (username) {
            await patchState({ detectedUsername: username });
            await api.storage.sync.set({ username });
          }
          sendResponse({ ok: true, username: username || null });
          break;
        }
        case 'SETTINGS_UPDATED': {
          await ensureAlarm();
          await refreshBadgeFromState();
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ ok: false, error: 'unknown-message' });
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
  })();
  return true;
});

/* ------------------------------------------------------------------ */
/* Service Worker Lifecycle                                            */
/* ------------------------------------------------------------------ */

api.runtime.onInstalled.addListener(() => {
  patchState({ syncing: false }).catch(() => {});
  ensureAlarm();
  refreshBadgeFromState();
});

api.runtime.onStartup.addListener(() => {
  patchState({ syncing: false }).catch(() => {});
  ensureAlarm();
  refreshBadgeFromState();
});

patchState({ syncing: false }).catch(() => {});
ensureAlarm().catch(() => {});
refreshBadgeFromState();
