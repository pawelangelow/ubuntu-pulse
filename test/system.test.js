import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFailedUnits } from '../src/collectors/system.js';

test('parseFailedUnits', () => {
  const text = `● nginx.service loaded failed failed A high performance web server
snapd.seeded.service loaded failed failed Wait until snapd is fully seeded
`;
  assert.deepEqual(parseFailedUnits(text), ['nginx.service', 'snapd.seeded.service']);
  assert.deepEqual(parseFailedUnits(''), []);
});
