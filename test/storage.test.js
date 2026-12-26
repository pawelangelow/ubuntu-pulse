import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Storage } from '../src/storage.js';

test('append, range across days, and prune', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ubuntu-pulse-'));
  try {
    const s = new Storage({ dataDir: dir, retentionDays: 7 });
    await s.init();
    await s.append({ ts: '2026-12-24T23:59:00.000Z', n: 1 });
    await s.append({ ts: '2026-12-25T00:01:00.000Z', n: 2 });
    await s.append({ ts: '2026-12-25T12:00:00.000Z', n: 3 });
    assert.equal(s.latest.n, 3);

    const got = await s.range(new Date('2026-12-24T23:00:00Z'), new Date('2026-12-25T01:00:00Z'));
    assert.deepEqual(got.map((x) => x.n), [1, 2]);

    await writeFile(path.join(dir, 'samples-2026-12-01.jsonl'), '');
    await writeFile(path.join(dir, 'unrelated.txt'), '');
    const removed = await s.prune(new Date('2026-12-26T00:00:00Z'));
    assert.deepEqual(removed, ['samples-2026-12-01.jsonl']);
    assert.deepEqual((await readdir(dir)).sort(), ['samples-2026-12-24.jsonl', 'samples-2026-12-25.jsonl', 'unrelated.txt']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
