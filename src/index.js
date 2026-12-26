import { config } from './config.js';
import { collectAll } from './collect.js';

const once = process.argv.includes('--once');

async function tick() {
  try {
    const sample = await collectAll();
    console.log(JSON.stringify(sample));
  } catch (err) {
    console.error('[collector] tick failed:', err);
  }
}

if (once) {
  await tick();
} else {
  console.error(`[collector] sampling every ${config.intervalSeconds}s`);
  await tick();
  const timer = setInterval(tick, config.intervalSeconds * 1000);

  const shutdown = (signal) => {
    console.error(`[collector] ${signal} received, shutting down`);
    clearInterval(timer);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
