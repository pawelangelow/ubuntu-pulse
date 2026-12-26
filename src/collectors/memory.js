import os from 'node:os';
import { readText, round } from '../util.js';

/** Parse /proc/meminfo into a map of key -> bytes. */
export function parseMeminfo(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^(\w+(?:\(\w+\))?):\s+(\d+)(?:\s+kB)?/);
    if (m) out[m[1]] = Number(m[2]) * (line.includes('kB') ? 1024 : 1);
  }
  return out;
}

export function summarizeMeminfo(mi) {
  const total = mi.MemTotal;
  const available = mi.MemAvailable ?? mi.MemFree + (mi.Buffers || 0) + (mi.Cached || 0);
  const used = total - available;
  const swapTotal = mi.SwapTotal || 0;
  const swapUsed = swapTotal - (mi.SwapFree || 0);
  return {
    totalBytes: total,
    usedBytes: used,
    availableBytes: available,
    usedPercent: round((used / total) * 100),
    swapTotalBytes: swapTotal,
    swapUsedBytes: swapUsed,
    swapUsedPercent: swapTotal ? round((swapUsed / swapTotal) * 100) : 0,
  };
}

export async function collectMemory() {
  const text = await readText('/proc/meminfo');
  if (text) return summarizeMeminfo(parseMeminfo(text));

  // Non-Linux fallback (handy for local development).
  const total = os.totalmem();
  const free = os.freemem();
  return {
    totalBytes: total,
    usedBytes: total - free,
    availableBytes: free,
    usedPercent: round(((total - free) / total) * 100),
    swapTotalBytes: null,
    swapUsedBytes: null,
    swapUsedPercent: null,
  };
}
