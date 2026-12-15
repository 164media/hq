// Worker entry: same two API handlers as functions/api/, plus the static pages from ./public.
import { onRequestGet as getAll } from '../functions/api/all.js';
import { onRequestPost as writeRec } from '../functions/api/write.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/all' && request.method === 'GET') return getAll({ request, env });
    if (pathname === '/api/write' && request.method === 'POST') return writeRec({ request, env });
    return env.ASSETS.fetch(request);
  }
};
