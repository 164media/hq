// GET /api/requests -> just the Requests table (one Airtable call), so "Needs you" is always fresh.
export async function onRequestGet({ request, env }) {
  if (env.REQUIRE_ACCESS === '1' && !request.headers.get('Cf-Access-Jwt-Assertion'))
    return new Response('Login needed', { status: 403 });
  let out = [], offset = '';
  try {
    do {
      const url = `https://api.airtable.com/v0/${env.AIRTABLE_BASE || 'apphz0vNUvTytAToB'}/Requests?pageSize=100${offset ? '&offset=' + offset : ''}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${env.AIRTABLE_TOKEN}` } });
      if (!r.ok) throw new Error('Requests: ' + r.status);
      const j = await r.json();
      out = out.concat(j.records.map(x => ({ id: x.id, ...x.fields })));
      offset = j.offset || '';
    } while (offset);
    return new Response(JSON.stringify({ requests: out }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: { 'content-type': 'application/json' } });
  }
}
