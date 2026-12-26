import { run } from '../util.js';

/**
 * Parse `who` output. Remote sessions carry the origin host in parentheses, e.g.
 *   pavel    pts/0        2026-12-26 08:00 (192.168.1.5)
 */
export function parseWho(text) {
  return text
    .split('\n')
    .map((line) => line.match(/^(\S+)\s+(\S+)\s+(\d{4}-\d{2}-\d{2} \d{2}:\d{2})\s*(?:\((.+)\))?/))
    .filter(Boolean)
    .map(([, user, tty, since, from]) => ({ user, tty, since, from: from || null }));
}

/** Count established connections from `ss -Htn state established` output, grouped by peer IP. */
export function parseSs(text) {
  const peers = {};
  for (const line of text.split('\n')) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 4) continue;
    const peer = cols[cols.length - 1].replace(/^\[?(.*?)\]?:\d+$/, '$1').replace(/^::ffff:/, '');
    peers[peer] = (peers[peer] || 0) + 1;
  }
  return peers;
}

export async function collectSsh() {
  const port = process.env.SSH_PORT || '22';
  const [whoOut, ssOut] = await Promise.all([
    run('who'),
    run('ss', ['-Htn', 'state', 'established', `( sport = :${port} )`]),
  ]);

  const logins = whoOut ? parseWho(whoOut) : [];
  // Local/console logins have no origin host or a display like ":0".
  const sessions = logins.filter((l) => l.from && !l.from.startsWith(':'));
  const peers = ssOut ? parseSs(ssOut) : null;

  return {
    sessionCount: sessions.length,
    sessions,
    users: [...new Set(logins.map((l) => l.user))],
    tcpConnections: peers ? Object.values(peers).reduce((a, b) => a + b, 0) : null,
    tcpPeers: peers,
  };
}
