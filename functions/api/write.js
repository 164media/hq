// POST /api/write {table, id?, fields}  -> update (id given) or create a record. Only allow-listed tables.
const ALLOWED = ['Tasks', 'Pipeline', 'Clients', 'Renewals', 'Content calendar', 'Weekly review', 'Monthly work', 'Money', 'Areas', 'Requests'];

export async function onRequestPost({ request, env }) {
  if (env.REQUIRE_ACCESS === '1' && !request.headers.get('Cf-Access-Jwt-Assertion'))
    return new Response('Login needed', { status: 403 });
  const { table, id, fields } = await request.json();
  if (!ALLOWED.includes(table) || !fields || typeof fields !== 'object')
    return new Response('Not allowed', { status: 400 });
  const base = `https://api.airtable.com/v0/${env.AIRTABLE_BASE || "apphz0vNUvTytAToB"}/${encodeURIComponent(table)}`;
  const r = await fetch(id ? `${base}/${id}` : base, {
    method: id ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${env.AIRTABLE_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ fields, typecast: true })
  });
  const j = await r.json();
  if (!r.ok) return new Response(JSON.stringify(j), { status: 502, headers: { 'content-type': 'application/json' } });
  await caches.default.delete(new Request(new URL(request.url).origin + '/api/all?v=1'));
  return new Response(JSON.stringify({ id: j.id, ...j.fields }), { headers: { 'content-type': 'application/json' } });
}
