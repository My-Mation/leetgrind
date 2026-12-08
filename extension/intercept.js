/**
 * LeetGrid Auto-Sync — MAIN-world interceptor
 *
 * Runs directly in the page context (world: "MAIN") at document_start.
 * Intercepts LeetCode submission POST requests and the subsequent /check/ polling
 * responses to capture:
 *  - Problem slug
 *  - Programming language (e.g. python3, cpp, java, rust, golang, etc.)
 *  - Solution code (typed_code)
 *  - Submission result (Accepted)
 *  - Runtime, memory, and percentiles
 *
 * Dispatches 'leetgrid:submission_success' to the DOM, which content.js
 * receives in the isolated extension world and relays to background.js.
 */
(() => {
  if (window.__leetgridIntercepted) return;
  window.__leetgridIntercepted = true;

  // Track pending submissions: submission_id -> { slug, lang, code, timestamp }
  const pendingSubmissions = new Map();
  let latestSubmitPayload = null;

  function extractSlugFromUrl(url) {
    if (!url) return null;
    const m = String(url).match(/\/problems\/([^/]+)\/(?:submit|interpret_solution|\$|\?)/i) ||
              window.location.pathname.match(/\/problems\/([^/]+)/i);
    return m ? m[1] : null;
  }

  function handleSubmissionPost(url, bodyText) {
    try {
      const slug = extractSlugFromUrl(url);
      if (!bodyText) return;
      const parsed = typeof bodyText === 'string' ? JSON.parse(bodyText) : bodyText;
      if (parsed) {
        latestSubmitPayload = {
          slug: slug || extractSlugFromUrl(window.location.pathname),
          lang: parsed.lang || null,
          code: parsed.typed_code || parsed.code || null,
          questionId: parsed.question_id || null,
          timestamp: Date.now()
        };
      }
    } catch (e) {
      /* ignore JSON parse errors */
    }
  }

  function handleSubmissionResponse(url, json) {
    if (!json) return;
    try {
      // 1. Initial submit response returning submission_id: { submission_id: 12345678 }
      if (json.submission_id && latestSubmitPayload) {
        const subId = String(json.submission_id);
        pendingSubmissions.set(subId, {
          ...latestSubmitPayload,
          submissionId: subId
        });
        return;
      }

      // 2. Submission check result: /submissions/detail/<id>/check/
      const checkMatch = String(url).match(/\/submissions\/detail\/([^/]+)\/check\/?/i);
      const subId = checkMatch ? checkMatch[1] : (json.submission_id ? String(json.submission_id) : null);

      const statusMsg = json.status_msg || (json.state === 'SUCCESS' && json.status_code === 10 ? 'Accepted' : null);

      if (statusMsg === 'Accepted' || json.status_code === 10) {
        const pending = subId ? pendingSubmissions.get(subId) : null;
        const slug = (pending && pending.slug) || extractSlugFromUrl(window.location.pathname);
        const lang = json.lang || (pending && pending.lang) || null;
        const code = (pending && pending.code) || null;

        const payload = {
          submissionId: subId,
          slug,
          lang,
          code,
          questionId: json.question_id || (pending && pending.questionId) || null,
          statusDisplay: 'Accepted',
          runtime: json.status_runtime || (json.runtime ? String(json.runtime) : null),
          memory: json.status_memory || (json.memory ? String(json.memory) : null),
          runtimePercentile: typeof json.runtime_percentile === 'number' ? json.runtime_percentile : null,
          memoryPercentile: typeof json.memory_percentile === 'number' ? json.memory_percentile : null,
          totalCorrect: json.total_correct ?? null,
          totalTestcases: json.total_testcases ?? null,
          timestamp: Date.now()
        };

        window.dispatchEvent(new CustomEvent('leetgrid:submission_success', { detail: payload }));

        if (subId) pendingSubmissions.delete(subId);
      } else if (json.state === 'SUCCESS' && statusMsg && statusMsg !== 'Accepted') {
        // Submission completed with non-accepted verdict (Wrong Answer, Time Limit, etc.)
        if (subId) pendingSubmissions.delete(subId);
      }
    } catch (e) {
      /* ignore */
    }
  }

  // --- Hook window.fetch ---
  const origFetch = window.fetch;
  if (typeof origFetch === 'function') {
    window.fetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        const method = (init && init.method) || (input && input.method) || 'GET';
        const body = (init && init.body) || null;

        if (String(method).toUpperCase() === 'POST' && /\/problems\/[^/]+\/submit\/?/i.test(url)) {
          handleSubmissionPost(url, body);
        }
      } catch (e) {}

      const fetchPromise = origFetch.apply(this, arguments);

      try {
        const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        if (/\/problems\/[^/]+\/submit\/?/i.test(url) || /\/submissions\/detail\/[^/]+\/check\/?/i.test(url)) {
          fetchPromise
            .then((res) => {
              try {
                const clone = res.clone();
                clone.json().then((json) => handleSubmissionResponse(url, json)).catch(() => {});
              } catch (e) {}
              return res;
            })
            .catch(() => {});
        }
      } catch (e) {}

      return fetchPromise;
    };
  }

  // --- Hook XMLHttpRequest ---
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url) {
    try {
      this.__lgUrl = String(url || '');
      this.__lgMethod = String(method || 'GET').toUpperCase();
    } catch (e) {}
    return origOpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function (body) {
    try {
      const url = this.__lgUrl;
      const method = this.__lgMethod;
      if (method === 'POST' && /\/problems\/[^/]+\/submit\/?/i.test(url)) {
        handleSubmissionPost(url, body);
      }

      if (url && (/\/problems\/[^/]+\/submit\/?/i.test(url) || /\/submissions\/detail\/[^/]+\/check\/?/i.test(url))) {
        this.addEventListener('load', function () {
          try {
            if (this.responseText) {
              const json = JSON.parse(this.responseText);
              handleSubmissionResponse(url, json);
            }
          } catch (e) {}
        });
      }
    } catch (e) {}

    return origSend.apply(this, arguments);
  };
})();
