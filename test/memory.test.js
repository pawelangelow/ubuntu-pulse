import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMeminfo, summarizeMeminfo } from '../src/collectors/memory.js';

const sample = `MemTotal:        8000000 kB
MemFree:         1000000 kB
MemAvailable:    6000000 kB
Buffers:          100000 kB
Cached:          2000000 kB
SwapTotal:       2000000 kB
SwapFree:        1500000 kB
HugePages_Total:       0
`;

test('parseMeminfo converts kB to bytes', () => {
  const mi = parseMeminfo(sample);
  assert.equal(mi.MemTotal, 8000000 * 1024);
  assert.equal(mi.HugePages_Total, 0);
});

test('summarizeMeminfo uses MemAvailable', () => {
  const s = summarizeMeminfo(parseMeminfo(sample));
  assert.equal(s.usedPercent, 25);
  assert.equal(s.swapUsedPercent, 25);
  assert.equal(s.availableBytes, 6000000 * 1024);
});
