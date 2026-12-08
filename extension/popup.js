/**
 * LeetGrid Auto-Sync — Popup Logic
 * Settings live in chrome.storage.sync; sync state & auth live in storage.local.
 */

const api = typeof browser !== 'undefined' ? browser : chrome;

// Configure these with your own Supabase project credentials
// or set them via chrome.storage.sync in the extension settings
const SUPABASE_URL = ""; // e.g. "https://your-project.supabase.co"
const SUPABASE_ANON_KEY = ""; // e.g. "your-anon-key"

const $ = (id) => document.getElementById(id);
const els = {
  url: $('url'),
  username: $('username'),
  uhint: $('uhint'),
  autosync: $('autosync'),
  syncNow: $('syncNow'),
  detect: $('detect'),
  lastSync: $('lastSync'),
  count: $('count'),
  langs: $('langs'),
  status: $('status'),
  dot: $('dot'),
  dest: $('dest'),

  // Auth elements
  authLoggedOut: $('authLoggedOut'),
  authLoggedIn: $('authLoggedIn'),
  toggleAuthForm: $('toggleAuthForm'),
  authForm: $('authForm'),
  authEmail: $('authEmail'),
  authPassword: $('authPassword'),
  btnAuthLogin: $('btnAuthLogin'),
  btnAuthSignup: $('btnAuthSignup'),
  btnAuthLogout: $('btnAuthLogout'),
  authMsg: $('authMsg'),
  authUserEmail: $('authUserEmail'),
};

let inputsLoaded = false;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function normalizeUrl(u) {
  let v = (u || '').trim().replace(/\/+$/, '');
  if (v && !/^https?:\/\//i.test(v)) v = 'http://' + v;
  return v;
}

function fmtTime(ts) {
  if (!ts) return '\u2014';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch (e) {
    return '\u2014';
  }
}

function setDot(cls) {
  els.dot.className = 'dot ' + cls;
}

function send(msg) {
  try {
    const p = api.runtime.sendMessage(msg);
    if (p && p.catch) p.catch(() => {});
    return p;
  } catch (e) {
    return Promise.resolve(null);
  }
}

/* ------------------------------------------------------------------ */
/* Authentication (Supabase)                                           */
/* ------------------------------------------------------------------ */

async function refreshAuthState() {
  const local = await api.storage.local.get(['supabaseToken', 'supabaseEmail']);
  if (local.supabaseToken && local.supabaseEmail) {
    els.authLoggedOut.classList.add('hidden-field');
    els.authLoggedIn.classList.remove('hidden-field');
    els.authUserEmail.textContent = '✓ ' + local.supabaseEmail;
  } else {
    els.authLoggedOut.classList.remove('hidden-field');
    els.authLoggedIn.classList.add('hidden-field');
    els.authUserEmail.textContent = '';
  }
}

els.toggleAuthForm.addEventListener('click', () => {
  els.authForm.classList.toggle('hidden-field');
  els.authMsg.textContent = '';
});

els.btnAuthLogin.addEventListener('click', async () => {
  const email = (els.authEmail.value || '').trim();
  const password = (els.authPassword.value || '').trim();
  if (!email || !password) {
    els.authMsg.textContent = 'Enter email & password';
    return;
  }

  els.btnAuthLogin.disabled = true;
  els.authMsg.textContent = 'signing in…';

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error_description || json.msg || 'Invalid login');
    }

    await api.storage.local.set({
      supabaseToken: json.access_token,
      supabaseEmail: email,
    });

    els.authForm.classList.add('hidden-field');
    els.authPassword.value = '';
    await refreshAuthState();
  } catch (err) {
    els.authMsg.textContent = err.message || 'Login error';
  } finally {
    els.btnAuthLogin.disabled = false;
  }
});

els.btnAuthSignup.addEventListener('click', async () => {
  const email = (els.authEmail.value || '').trim();
  const password = (els.authPassword.value || '').trim();
  if (!email || !password) {
    els.authMsg.textContent = 'Enter email & password';
    return;
  }

  els.btnAuthSignup.disabled = true;
  els.authMsg.textContent = 'registering…';

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.msg || json.error || 'Signup error');
    }

    if (json.access_token) {
      await api.storage.local.set({
        supabaseToken: json.access_token,
        supabaseEmail: email,
      });
      els.authForm.classList.add('hidden-field');
      els.authPassword.value = '';
      await refreshAuthState();
    } else {
      els.authMsg.textContent = 'Account created! Check email or sign in.';
    }
  } catch (err) {
    els.authMsg.textContent = err.message || 'Signup error';
  } finally {
    els.btnAuthSignup.disabled = false;
  }
});

els.btnAuthLogout.addEventListener('click', async () => {
  await api.storage.local.remove(['supabaseToken', 'supabaseEmail']);
  await refreshAuthState();
});

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

function formatLanguages(state) {
  if (Array.isArray(state.languageStats) && state.languageStats.length > 0) {
    return state.languageStats
      .map((l) => `${l.languageName} (${l.problemsSolved})`)
      .slice(0, 3)
      .join(' \u2022 ');
  }

  if (state.languagesDetected && typeof state.languagesDetected === 'object') {
    const entries = Object.entries(state.languagesDetected).sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) {
      return entries
        .map(([lang, cnt]) => `${lang} (${cnt})`)
        .slice(0, 3)
        .join(' \u2022 ');
    }
  }

  return '\u2014';
}

function render(settings, state) {
  if (!inputsLoaded) {
    els.url.value = settings.websiteUrl || '';
    els.username.value = settings.username || '';
    els.autosync.checked = !!settings.autoSync;
    inputsLoaded = true;
  }

  els.count.textContent =
    typeof state.problemsSynced === 'number' ? String(state.problemsSynced) : '\u2014';
  els.lastSync.textContent = state.lastSyncOk ? fmtTime(state.lastSyncOk) : '\u2014';
  els.langs.textContent = formatLanguages(state);

  const destUrl = settings.websiteUrl || 'http://localhost:3000';
  els.dest.textContent = destUrl.replace(/^https?:\/\//, '');
  els.dest.href = destUrl;

  els.uhint.textContent =
    state.detectedUsername && !settings.username
      ? 'detected on leetcode: ' + state.detectedUsername
      : '';

  els.syncNow.disabled = !!state.syncing;

  renderStatus(state);
}

function renderStatus(state) {
  if (state.syncing) {
    setDot('syncing');
    els.status.textContent = 'syncing\u2026';
    els.status.className = 'v';
    return;
  }
  if (state.lastError) {
    setDot('err');
    els.status.textContent = 'error: ' + state.lastError;
    els.status.className = 'v err';
    return;
  }
  if (state.lastSyncOk) {
    setDot('ok');
    els.status.textContent =
      state.statusNote ||
      (state.lastIngested != null
        ? 'ok \u2014 ' + state.lastIngested + ' solved problems synced'
        : 'ok');
    els.status.className = 'v ok';
    return;
  }
  setDot('off');
  els.status.textContent = state.statusNote || 'not synced yet';
  els.status.className = 'v';
}

async function refreshAll() {
  try {
    const resp = await send({ type: 'GET_STATE' });
    if (resp && resp.ok) {
      render(resp.settings, resp.state);
      if (!resp.settings.username && !resp.state.detectedUsername) {
        send({ type: 'DETECT_USERNAME' }).then((r) => {
          if (r && r.ok && r.username) {
            els.username.value = r.username;
            els.uhint.textContent = 'auto-detected: ' + r.username;
            doSave();
          }
        });
      }
    }
    await refreshAuthState();
  } catch (e) {}
}

/* ------------------------------------------------------------------ */
/* Settings Persistence & Permissions                                  */
/* ------------------------------------------------------------------ */

async function ensureHostPermission(originUrl) {
  if (!api.permissions || !api.permissions.request) return;
  try {
    const origin = new URL(originUrl).origin + '/*';
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\*$/.test(origin)) return;
    if (/^https:\/\/leetcode\.com\/\*$/.test(origin)) return;
    const has = await api.permissions.contains({ origins: [origin] });
    if (!has) {
      await api.permissions.request({ origins: [origin] });
    }
  } catch (e) {}
}

async function doSave() {
  const patch = {
    websiteUrl: normalizeUrl(els.url.value) || 'http://localhost:3000',
    username: els.username.value.trim(),
    autoSync: els.autosync.checked,
  };
  try {
    await api.storage.sync.set(patch);
    await ensureHostPermission(patch.websiteUrl);
    send({ type: 'SETTINGS_UPDATED' });
  } catch (e) {}
}

let saveTimer = null;
function debouncedSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(doSave, 300);
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

els.url.addEventListener('change', debouncedSave);
els.username.addEventListener('change', debouncedSave);
els.autosync.addEventListener('change', debouncedSave);

els.syncNow.addEventListener('click', async () => {
  await doSave();
  els.syncNow.disabled = true;
  setDot('syncing');
  els.status.textContent = 'syncing\u2026';
  els.status.className = 'v';
  send({ type: 'SYNC_NOW' });
});

els.detect.addEventListener('click', async () => {
  els.detect.textContent = '\u2026';
  els.detect.disabled = true;
  try {
    const resp = await send({ type: 'DETECT_USERNAME' });
    if (resp && resp.ok && resp.username) {
      els.username.value = resp.username;
      await doSave();
      els.uhint.textContent = 'detected: ' + resp.username;
    } else {
      els.uhint.textContent = 'could not detect \u2014 open leetcode.com in a tab';
    }
  } finally {
    els.detect.textContent = 'detect';
    els.detect.disabled = false;
  }
});

try {
  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && (changes.state || changes.supabaseToken)) refreshAll();
  });
} catch (e) {}

refreshAll();
