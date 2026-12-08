/**
 * LeetGrid Auto-Sync — Content Script (isolated world)
 *
 * Responsibilities:
 *  - Detects signed-in LeetCode username (URL -> __NEXT_DATA__ -> GraphQL me)
 *  - Listens for real-time submission events from intercept.js
 *  - Relays submission events and page navigations to background.js
 */

const api = typeof browser !== 'undefined' ? browser : chrome;

let lastUrl = location.href;
let lastSentUsername = null;

/* ------------------------------------------------------------------ */
/* Username detection (layered, most-reliable first)                   */
/* ------------------------------------------------------------------ */

function usernameFromUrl() {
  const m = location.pathname.match(/^\/u\/([^/]+)\/?/);
  return m ? decodeURIComponent(m[1]) : null;
}

function usernameFromPageData() {
  try {
    const el = document.getElementById('__NEXT_DATA__');
    if (!el) return null;
    const data = JSON.parse(el.textContent);
    const us =
      (data && data.props && data.props.pageProps && data.props.pageProps.userStatus) ||
      (data && data.props && data.props.userStatus);
    if (us && us.username) return us.username;
    const raw = JSON.stringify(data);
    const m = raw.match(/"userStatus":\s*\{[^{}]*?"username"\s*:\s*"([^"]+)"/);
    return m ? m[1] : null;
  } catch (e) {
    return null;
  }
}

async function usernameFromGraphql() {
  try {
    const res = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        query: 'query globalData { userStatus { isSignedIn username } }',
      }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (
      (json &&
        json.data &&
        json.data.userStatus &&
        json.data.userStatus.isSignedIn &&
        json.data.userStatus.username) ||
      null
    );
  } catch (e) {
    return null;
  }
}

async function detectUsername() {
  return usernameFromUrl() || usernameFromPageData() || (await usernameFromGraphql());
}

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

function send(msg) {
  try {
    const p = api.runtime.sendMessage(msg);
    if (p && p.catch) p.catch(() => {});
  } catch (e) {
    /* extension context invalidated — ignore */
  }
}

async function reportPageReady() {
  const username = await detectUsername();
  if (username && username !== lastSentUsername) {
    lastSentUsername = username;
    send({ type: 'PAGE_READY', username });
  } else {
    send({ type: 'PAGE_READY' });
  }
}

/* ------------------------------------------------------------------ */
/* Real-time submission listener                                       */
/* ------------------------------------------------------------------ */

window.addEventListener('leetgrid:submission_success', async (e) => {
  const detail = e.detail;
  if (!detail || !detail.slug) return;

  const username = await detectUsername();
  send({
    type: 'NEW_SUBMISSION',
    username: username || lastSentUsername || null,
    submission: detail,
  });
});

/* ------------------------------------------------------------------ */
/* SPA navigation watcher                                              */
/* ------------------------------------------------------------------ */

setInterval(() => {
  if (location.href !== lastUrl) {
    lastUrl = location.href;
    reportPageReady();
  }
}, 1500);

/* ------------------------------------------------------------------ */
/* Background & popup message handler                                  */
/* ------------------------------------------------------------------ */

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'GET_USERNAME') {
    detectUsername()
      .then((u) => sendResponse({ username: u || null }))
      .catch(() => sendResponse({ username: null }));
    return true;
  }
  return undefined;
});

// Initial report on load
reportPageReady();
