import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseWho, parseSs } from '../src/collectors/ssh.js';

test('parseWho extracts remote origin', () => {
  const text = `pavel    tty1         2026-12-20 10:00
pavel    pts/0        2026-12-26 08:00 (192.168.1.5)
alice    pts/1        2026-12-26 08:05 (laptop.lan)
`;
  assert.deepEqual(parseWho(text), [
    { user: 'pavel', tty: 'tty1', since: '2026-12-20 10:00', from: null },
    { user: 'pavel', tty: 'pts/0', since: '2026-12-26 08:00', from: '192.168.1.5' },
    { user: 'alice', tty: 'pts/1', since: '2026-12-26 08:05', from: 'laptop.lan' },
  ]);
});

test('parseSs groups peers (IPv4, IPv6, mapped)', () => {
  const text = `0      0      192.168.1.10:22     192.168.1.5:51234
0      0      192.168.1.10:22     192.168.1.5:51235
0      0      [::ffff:192.168.1.10]:22 [::ffff:10.0.0.7]:40000
0      0      [fe80::1]:22        [fe80::2]:40001
`;
  assert.deepEqual(parseSs(text), { '192.168.1.5': 2, '10.0.0.7': 1, 'fe80::2': 1 });
});
