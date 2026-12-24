# 164 HQ

Dashboard for 164 Media. Static page in `public/`, Cloudflare Pages Functions in `functions/api/` (all, write, requests).
Data lives in Airtable (base "164 Media HQ"). The Airtable token only ever lives in Cloudflare as a secret.

Cloudflare Pages settings: build command none, output directory `public`.
Environment variables (Settings > Variables, set the token as "Secret"):
- `AIRTABLE_TOKEN` personal access token, scopes data.records:read and data.records:write, this base only
- `AIRTABLE_BASE` apphz0vNUvTytAToB
- `REQUIRE_ACCESS` set to 1 once Cloudflare Access is on (refuses requests that did not come through the login)

Data is cached 30 minutes to stay under Airtable's free 1,000 calls a month; the Refresh button bypasses the cache.

## Worker mode
`wrangler.jsonc` + `src/worker.js` let the same code run as a Cloudflare Worker with static assets (the
default in the newer Cloudflare dashboard). AIRTABLE_BASE is set in the config; only `AIRTABLE_TOKEN`
(secret) and later `REQUIRE_ACCESS=1` are added in the dashboard.

## Needs you (added 21 Dec 2026)
The "Needs you" tab reads the Airtable `Requests` table: form submissions from 164media.co.uk (`/api/lead` in the 164media-site repo), and later automatic previews, edits and monthly items. Buttons set the request Status (Approved, Held, Declined, Done); the automation reads that status. `/api/requests` fetches only that table so the queue is always fresh. The token needs access to the Requests table (same base, so no change).

## Websites tab (added 24 Dec 2026)
Visits and call, WhatsApp, email and form counts for every site, from the D1 database `stats`. Bind it as `STATS`
on **both** Pages projects (164media-site, which writes, and hq, which reads); the table creates itself on the first count.
Sites are named by matching the web address to each client's Domain field. No cookies, no IP addresses, daily totals only.
