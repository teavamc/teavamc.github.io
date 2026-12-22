# Readership

GitHub Pages serves the articles, publication dates, reading estimates (220 words per minute) and a local dot map. An empty reader-service meta value disables collection. No API credentials belong in the frontend. The public Worker returns only article totals and country aggregates. D1 contains daily counts and at most eight recent country/time groups. Each group represents one or more visit starts in the same country and 15-minute UTC interval. Only the interval start and country code are stored. Historical daily counts cannot populate this list. Recent groups are excluded from the public static snapshots. Cloudflare and GitHub process network requests under their own policies.

Production is already bound to D1 in wrangler.jsonc. From _analytics, use an authenticated Wrangler 4 session on the site owner's account. Before first deploying recent regions, run `wrangler d1 execute teavamc-readers --remote --file=schema.sql` to add the new table. All schema statements use `IF NOT EXISTS`. The home page falls back to region totals on older APIs. For a Worker update, run `node test.mjs` and then `wrangler deploy`. Keep local test data separate. Verify the production API with a read-only request.

```sh
curl -fsS 'https://teavamc-readers.teavamc.workers.dev/summary?days=7'
```

Only for a fresh deployment, run `wrangler d1 create teavamc-readers`, replace the database ID in wrangler.jsonc with the new ID, run `wrangler d1 execute teavamc-readers --remote --file=schema.sql` and deploy the Worker.

Pass the resulting HTTPS workers.dev URL to activate.py. It sets the endpoint in the shared template and all existing pages, and permits that specific origin in the reader CSP. Publish Pages after the live API returns an empty summary. Browser traffic is restricted to the site origin. Client-side analytics can miss blocked requests or count automated traffic. Origin checks do not authenticate visitors. Watch request and row budgets in Cloudflare and keep paid products off.

Use `node test.mjs` with Node 24 to check the Worker on in-memory SQLite. For a local runtime use `wrangler d1 execute teavamc-readers --local --file=schema.sql` then `wrangler dev --local`. With Wrangler on PATH, run `python report.py --days 30` for a private HTML report using the authenticated D1 API, or add `--local` for test data. Keep the resulting temporary file private.

Use lowercase UTM source, medium and campaign slugs of 1–64 letters, digits, underscores or hyphens. Never put personal data in campaign tags. A view counts a visible page load. An entry counts the first view in a tab, a gap of 30 minutes between pages, an external referral or a new tagged source. Tab storage keeps attribution for internal navigation. Engaged reads require 30 focused seconds and at least 50% article depth. GitHub clicks count once per article load. No unique people or exact locations are inferred. UTC periods include today. Map data can lag by five minutes.

The map uses Natural Earth 1:110m land geometry from world-atlas 2.0.2, projected with d3-geo. See [license](../analytics/world-atlas-LICENSE.txt). [Country reference coordinates](https://github.com/mledoze/countries) were projected to SVG positions in centers.json, provided under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Pins represent countries and regions, not individual visitors.

The site build runs `python _build/readership.py` to save all three public map periods and article totals in `analytics/readership.json`. Commit this file with the site. A failed refresh preserves the previous snapshot. The browser can show these dated totals while waiting for live data or when the Worker is unreachable. Snapshot markers never pulse. Failed submissions are not replayed.
