import os from 'node:os';
import { readText, round } from '../util.js';

const IGNORED = /^(lo|veth|docker|br-|virbr|tailscale-dummy)/;

/** Parse /proc/net/dev into { iface: { rxBytes, txBytes } }. */
export function parseNetDev(text) {
  const out = {};
  for (const line of text.split('\n').slice(2)) {
    const [name, rest] = line.split(':');
    if (!rest) continue;
    const iface = name.trim();
    if (IGNORED.test(iface)) continue;
    const f = rest.trim().split(/\s+/).map(Number);
    out[iface] = { rxBytes: f[0], rxErrors: f[2], txBytes: f[8], txErrors: f[10] };
  }
  return out;
}

/** Parse /proc/net/wireless into { iface: { linkQuality, signalDbm } }. */
export function parseWireless(text) {
  const out = {};
  for (const line of text.split('\n').slice(2)) {
    const m = line.match(/^\s*(\S+):\s+\S+\s+([\d.-]+)\.?\s+([\d.-]+)\.?/);
    if (m) out[m[1]] = { linkQuality: Number.parseFloat(m[2]), signalDbm: Number.parseFloat(m[3]) };
  }
  return out;
}

let previous = null; // { at: ms, counters }

export async function collectNetwork() {
  const [devText, wifiText] = await Promise.all([readText('/proc/net/dev'), readText('/proc/net/wireless')]);
  const counters = devText ? parseNetDev(devText) : {};
  const wifi = wifiText ? parseWireless(wifiText) : {};
  const now = Date.now();
  const addrs = os.networkInterfaces();

  const interfaces = Object.entries(counters).map(([iface, c]) => {
    const prev = previous?.counters[iface];
    const dt = previous ? (now - previous.at) / 1000 : 0;
    const rate = (curr, old) => (prev && dt > 0 && curr >= old ? round((curr - old) / dt, 0) : null);
    return {
      iface,
      ipv4: (addrs[iface] || []).filter((a) => a.family === 'IPv4').map((a) => a.address),
      rxBytesTotal: c.rxBytes,
      txBytesTotal: c.txBytes,
      rxBytesPerSec: rate(c.rxBytes, prev?.rxBytes),
      txBytesPerSec: rate(c.txBytes, prev?.txBytes),
      errors: c.rxErrors + c.txErrors,
      ...(wifi[iface] || {}),
    };
  });

  previous = { at: now, counters };
  return interfaces;
}
