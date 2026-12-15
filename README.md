# 164 HQ

Dashboard for 164 Media. Static page in `public/`, two Cloudflare Pages Functions in `functions/api/`.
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
