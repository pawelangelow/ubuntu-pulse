import { config } from './config.js';
import { collectAll } from './collect.js';
import { Storage } from './storage.js';
import { createServer } from './server.js';
import { summarize } from './summary.js';

const once = process.argv.includes('--once');

if (once) {
  console.log(JSON.stringify(await collectAll(), null, 2));
  process.exit(0);
}

const storage = new Storage(config);
await storage.init();

let lastPruneDay = new Date().toISOString().slice(0, 10);
let running = false;

async function tick() {
  if (running) return; // never overlap if a collection is unusually slow
  running = true;
  try {
    const sample = await collectAll();
    await storage.append(sample);
    console.log(`[collector] ${summarize(sample)}`);

    const today = sample.ts.slice(0, 10);
    if (today !== lastPruneDay) {
      lastPruneDay = today;
      const removed = await storage.prune();
      if (removed.length) console.log(`[storage] pruned ${removed.join(', ')}`);
    }
  } catch (err) {
    console.error('[collector] tick failed:', err);
  } finally {
    running = false;
  }
}

const server = createServer(storage);
server.listen(config.port, config.host, () => {
  console.log(`[server] listening on http://${config.host}:${config.port}`);
});

console.log(`[collector] sampling every ${config.intervalSeconds}s, data in ${config.dataDir}, keeping ${config.retentionDays} days`);
await tick();
const timer = setInterval(tick, config.intervalSeconds * 1000);

const shutdown = (signal) => {
  console.log(`[collector] ${signal} received, shutting down`);
  clearInterval(timer);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
