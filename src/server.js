import http from 'node:http';
import { readFileSync } from 'node:fs';

const indexHtml = readFileSync(new URL('./public/index.html', import.meta.url));

const MAX_HOURS = 24 * 31;

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

/** Keep only the requested top-level sections (ts is always kept). */
function pick(sample, fields) {
  if (!fields) return sample;
  const out = { ts: sample.ts };
  for (const f of fields) if (f in sample) out[f] = sample[f];
  return out;
}

export function createServer(storage) {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });

    const fields = url.searchParams.get('fields')?.split(',').map((f) => f.trim()).filter(Boolean) || null;

    try {
      switch (url.pathname) {
        case '/':
        case '/index.html':
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
          return res.end(indexHtml);

        case '/health':
          return send(res, 200, { ok: true, lastSampleAt: storage.latest?.ts ?? null });

        case '/api/latest':
          if (!storage.latest) return send(res, 503, { error: 'no sample collected yet' });
          return send(res, 200, pick(storage.latest, fields));

        case '/api/history': {
          const hours = Number(url.searchParams.get('hours') || 24);
          if (!Number.isFinite(hours) || hours <= 0 || hours > MAX_HOURS) {
            return send(res, 400, { error: `hours must be in (0, ${MAX_HOURS}]` });
          }
          const to = new Date();
          const samples = await storage.range(new Date(to.getTime() - hours * 3600_000), to);
          return send(res, 200, { count: samples.length, samples: samples.map((s) => pick(s, fields)) });
        }

        default:
          return send(res, 404, { error: 'not found', endpoints: ['/', '/health', '/api/latest', '/api/history?hours=24&fields=cpu,memory'] });
      }
    } catch (err) {
      console.error('[server] request failed:', err);
      return send(res, 500, { error: 'internal error' });
    }
  });
}
