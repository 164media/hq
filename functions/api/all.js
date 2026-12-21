// GET /api/all  -> every HQ table, cached so we stay inside Airtable's free call limit.
const TABLES = {
  areas: 'Areas', tasks: 'Tasks', pipeline: 'Pipeline', clients: 'Clients',
  work: 'Monthly work', results: 'Results', content: 'Content calendar',
  renewals: 'Renewals', weekly: 'Weekly review', money: 'Money', requests: 'Requests'
};
const TTL = 1800; // seconds. The Refresh button bypasses this.

async function fetchTable(env, name) {
  let out = [], offset = '';
  do {
    const url = `https://api.airtable.com/v0/${env.AIRTABLE_BASE || "apphz0vNUvTytAToB"}/${encodeURIComponent(name)}?pageSize=100${offset ? '&offset=' + offset : ''}`;
    const r = await fetch(url, { headers: { Authorization: `Bearer ${env.AIRTABLE_TOKEN}` } });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const j = await r.json();
    out = out.concat(j.records.map(x => ({ id: x.id, ...x.fields })));
    offset = j.offset || '';
  } while (offset);
  return out;
}

export async function onRequestGet({ request, env, waitUntil }) {
  if (env.REQUIRE_ACCESS === '1' && !request.headers.get('Cf-Access-Jwt-Assertion'))
    return new Response('Login needed', { status: 403 });
  const u = new URL(request.url);
  const cache = caches.default;
  const key = new Request(u.origin + '/api/all?v=1');
  if (!u.searchParams.has('fresh')) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }
  try {
    const entries = await Promise.all(Object.entries(TABLES).map(async ([k, n]) => [k, k === 'requests' ? await fetchTable(env, n).catch(() => []) : await fetchTable(env, n)]));
    const body = JSON.stringify({ at: new Date().toISOString(), ...Object.fromEntries(entries) });
    const res = new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': `private, max-age=${TTL}` } });
    await cache.put(key, res.clone());
    return res;
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { 'content-type': 'application/json' } });
  }
}
