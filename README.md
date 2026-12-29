# Taiwan SITREP

Chinese military activity around Taiwan, key events, US travel advice and betting odds. Plain HTML and JavaScript, hosted on GitHub Pages from `main`, root folder.

- `collect.mjs` runs hourly in GitHub Actions and saves `data/`: daily activity counts (Taiwan's Ministry of National Defense, compiled by [Taiwan Strait Watch](https://taiwanstraitwatch.org/data/), CC BY 4.0) and Polymarket odds. No keys, no cost.
- `situation.json` (headline status, travel advice) and `events.json` (timeline) are edited by hand or by a scheduled check. If the status is over 14 hours old, the page says "Not checked recently".
- `status.js` holds the status rules.
- `map.js` draws the flight-area map (`data/zones.json`, from Taiwan Strait Watch, CC BY 4.0) on Natural Earth coastlines (`map.json`). `sat.js` adds NASA GIBS satellite pictures; the same file is used in cuba-flight-tracker.
