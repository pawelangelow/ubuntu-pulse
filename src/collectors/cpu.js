import os from 'node:os';
import { readdir } from 'node:fs/promises';
import { readText, round } from '../util.js';

/** Parse the aggregate "cpu" line of /proc/stat into idle/total jiffies. */
export function parseProcStat(text) {
  const line = text.split('\n').find((l) => l.startsWith('cpu '));
  if (!line) return null;
  const v = line.trim().split(/\s+/).slice(1).map(Number);
  // user nice system idle iowait irq softirq steal guest guest_nice
  const idle = v[3] + (v[4] || 0);
  // guest/guest_nice are already counted in user/nice
  const total = v.slice(0, 8).reduce((a, b) => a + (b || 0), 0);
  const iowait = v[4] || 0;
  return { idle, total, iowait };
}

export function cpuUsage(prev, curr) {
  if (!prev || !curr) return null;
  const dTotal = curr.total - prev.total;
  if (dTotal <= 0) return null;
  return {
    usagePercent: round(((dTotal - (curr.idle - prev.idle)) / dTotal) * 100),
    iowaitPercent: round(((curr.iowait - prev.iowait) / dTotal) * 100),
  };
}

export function parseLoadavg(text) {
  const [l1, l5, l15, procs] = text.split(/\s+/);
  const [running, total] = (procs || '').split('/').map(Number);
  return {
    load1: Number(l1),
    load5: Number(l5),
    load15: Number(l15),
    runningProcs: Number.isFinite(running) ? running : null,
    totalProcs: Number.isFinite(total) ? total : null,
  };
}

async function readTemperatures() {
  const base = '/sys/class/thermal';
  let zones;
  try {
    zones = (await readdir(base)).filter((z) => z.startsWith('thermal_zone'));
  } catch {
    return [];
  }
  const temps = await Promise.all(
    zones.map(async (z) => {
      const [type, temp] = await Promise.all([readText(`${base}/${z}/type`), readText(`${base}/${z}/temp`)]);
      const milli = Number(temp);
      if (!temp || !Number.isFinite(milli) || milli <= 0) return null;
      return { zone: type || z, celsius: round(milli / 1000) };
    }),
  );
  return temps.filter(Boolean);
}

let previousStat = null;

export async function collectCpu() {
  const [statText, loadText, temperatures] = await Promise.all([
    readText('/proc/stat'),
    readText('/proc/loadavg'),
    readTemperatures(),
  ]);

  const stat = statText ? parseProcStat(statText) : null;
  const usage = cpuUsage(previousStat, stat);
  previousStat = stat;

  const load = loadText
    ? parseLoadavg(loadText)
    : (([load1, load5, load15]) => ({ load1, load5, load15 }))(os.loadavg());

  const temps = temperatures.map((t) => t.celsius);

  return {
    cores: os.availableParallelism?.() ?? os.cpus().length,
    // First sample after start has no previous reading to diff against.
    usagePercent: usage?.usagePercent ?? null,
    iowaitPercent: usage?.iowaitPercent ?? null,
    ...load,
    maxTempC: temps.length ? Math.max(...temps) : null,
    temperatures,
  };
}
