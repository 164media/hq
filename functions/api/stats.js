// GET /api/stats -> visit and tap totals for every website, from the D1 database bound as STATS.
// The counts are written by 164media.co.uk/api/count (164media-site repo).
export async function onRequestGet({ request, env }) {
  if (env.REQUIRE_ACCESS === '1' && !request.headers.get('Cf-Access-Jwt-Assertion'))
    return new Response('Login needed', { status: 403 });
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  if (!env.STATS) return reply({ ready: false });
  // 100 days of daily rows covers "last month" and the month before it; older history comes as monthly totals.
  const from = new Date(Date.now() - 100 * 864e5).toISOString().slice(0, 10);
  try {
    const [first, daily, monthly] = await Promise.all([
      env.STATS.prepare('SELECT MIN(day) AS day FROM stats').all(),
      env.STATS.prepare('SELECT site, day, metric, source, n FROM stats WHERE day >= ?1').bind(from).all(),
      env.STATS.prepare('SELECT site, substr(day, 1, 7) AS month, metric, SUM(n) AS n FROM stats GROUP BY site, month, metric').all(),
    ]);
    return reply({ ready: true, since: first.results[0]?.day || null, daily: daily.results, monthly: monthly.results });
  } catch (e) {
    if (/no such table/i.test(String(e))) return reply({ ready: true, since: null, daily: [], monthly: [] });
    return reply({ error: String(e) }, 502);
  }
}
