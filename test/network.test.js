import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNetDev, parseWireless } from '../src/collectors/network.js';

test('parseNetDev skips loopback and docker interfaces', () => {
  const text = `Inter-|   Receive                                                |  Transmit
 face |bytes    packets errs drop fifo frame compressed multicast|bytes    packets errs drop fifo colls carrier compressed
    lo:  1000      10    0    0    0     0          0         0     1000      10    0    0    0     0       0          0
wlp2s0: 5000      50    1    0    0     0          0         0     3000      30    2    0    0     0       0          0
docker0: 1 1 0 0 0 0 0 0 1 1 0 0 0 0 0 0
vethabc: 1 1 0 0 0 0 0 0 1 1 0 0 0 0 0 0`;
  assert.deepEqual(parseNetDev(text), {
    wlp2s0: { rxBytes: 5000, rxErrors: 1, txBytes: 3000, txErrors: 2 },
  });
});

test('parseWireless', () => {
  const text = `Inter-| sta-|   Quality        |   Discarded packets               | Missed | WE
 face | tus | link level noise |  nwid  crypt   frag  retry   misc | beacon | 22
wlp2s0: 0000   58.  -52.  -256        0      0      0      0     12        0`;
  assert.deepEqual(parseWireless(text), { wlp2s0: { linkQuality: 58, signalDbm: -52 } });
});
