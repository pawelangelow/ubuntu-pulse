import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseProcStat, cpuUsage, parseLoadavg } from '../src/collectors/cpu.js';

test('parseProcStat reads aggregate cpu line', () => {
  const s = parseProcStat('cpu  100 0 50 800 50 0 0 0 0 0\ncpu0 1 2 3 4\n');
  assert.deepEqual(s, { idle: 850, total: 1000, iowait: 50 });
});

test('cpuUsage computes delta percentages', () => {
  const prev = { idle: 850, total: 1000, iowait: 50 };
  const curr = { idle: 900, total: 1200, iowait: 60 };
  assert.deepEqual(cpuUsage(prev, curr), { usagePercent: 75, iowaitPercent: 5 });
  assert.equal(cpuUsage(null, curr), null);
});

test('parseLoadavg', () => {
  assert.deepEqual(parseLoadavg('0.52 0.40 0.31 2/345 12345'), {
    load1: 0.52, load5: 0.4, load15: 0.31, runningProcs: 2, totalProcs: 345,
  });
});
