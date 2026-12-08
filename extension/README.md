# LeetGrind Auto-Sync Extension

Chrome / Firefox browser extension (Manifest V3) that automatically syncs all your LeetCode solved problems, languages, solution code, runtimes, and stats to your [LeetGrind](https://github.com/My-Mation/leetgrind) analytics dashboard.

## Features

- **Real-Time Submission Capture** — Intercepts `fetch`/`XMLHttpRequest` in page context to detect Accepted verdicts instantly, capturing language, solution code, runtime, memory, and percentiles
- **Historical Sync** — Paginates through 100% of your solved problems via LeetCode's GraphQL API with intelligent local caching
- **Language Stats** — Fetches your complete language breakdown (Python3, C++, Java, etc.)
- **Configurable Backend** — Defaults to `http://localhost:3000` with support for any custom deployment URL
- **Supabase Auth** — Sign in with email/password directly from the extension popup
- **Chrome Web Store Compliant** — Manifest V3, minimal permissions (`storage`, `alarms`, `tabs`, `cookies`), strict CSP
- **Dark Dev-Tool UI** — Matches LeetGrind dashboard design with live sync status, problem counts, and top languages

## Installation

### Chrome / Brave / Edge (Developer Mode)

1. Clone this repository:
   ```bash
   git clone https://github.com/My-Mation/leetgrind-extension.git
   ```
2. Open `chrome://extensions` in your browser
3. Enable **Developer mode** toggle (top right)
4. Click **Load unpacked** and select the cloned folder
5. Pin the extension to your toolbar
6. Log in to [leetcode.com](https://leetcode.com), open the extension popup, and click **Sync Now**

### Firefox (Temporary Add-on)

1. Replace `manifest.json` with `manifest.firefox.json` (or copy its contents over)
2. Navigate to `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on** and select `manifest.json`

## Configuration

### Backend URL

By default the extension connects to `http://localhost:3000`. To point it at a production deployment, change the **Dashboard URL** in the extension popup settings.

### Supabase Auth (Optional)

To enable sign-in from the extension popup, set the Supabase URL and anon key in `popup.js`:

```js
const SUPABASE_URL = "https://your-project.supabase.co";
const SUPABASE_ANON_KEY = "your-anon-key";
```

## File Structure

```
├── manifest.json          # Chrome Manifest V3 config
├── manifest.firefox.json  # Firefox-compatible manifest
├── background.js          # Service worker — historical sync, alarms, ingest API calls
├── content.js             # Content script — bridges page ↔ extension messaging
├── intercept.js           # Page-context script — intercepts fetch/XHR for real-time AC detection
├── popup.html             # Extension popup UI
├── popup.css              # Popup styles
├── popup.js               # Popup logic, settings, auth, sync triggers
├── icons/                 # Extension icons (16, 48, 128px)
└── README.md
```

## Ingest API Contract

The extension sends data to `POST /api/ingest` with this payload shape:

```json
{
  "username": "my_username",
  "source": "EXTENSION",
  "languageStats": [
    { "languageName": "Python3", "problemsSolved": 45 },
    { "languageName": "C++", "problemsSolved": 30 }
  ],
  "problems": [
    {
      "frontendId": 1,
      "slug": "two-sum",
      "title": "Two Sum",
      "difficulty": "EASY",
      "language": "python3",
      "runtime": "38 ms",
      "memory": "17.2 MB",
      "runtimePercentile": 89.4,
      "memoryPercentile": 65.2,
      "code": "class Solution:\n    def twoSum(self, nums, target):\n        ...",
      "solvedAt": "2026-09-18T10:00:00.000Z",
      "topicTags": [
        { "name": "Array", "slug": "array" },
        { "name": "Hash Table", "slug": "hash-table" }
      ]
    }
  ]
}
```

## Packaging for Chrome Web Store

```bash
zip -r leetgrid-extension-cws.zip manifest.json background.js content.js intercept.js popup.html popup.css popup.js icons/
```

Upload `leetgrid-extension-cws.zip` to the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Related

- [LeetGrind Dashboard](https://github.com/My-Mation/leetgrind) — The full-stack analytics web app this extension syncs to

## License

MIT
