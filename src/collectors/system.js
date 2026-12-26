import os from 'node:os';
import { access } from 'node:fs/promises';
import { readText, run } from '../util.js';

const exists = (p) => access(p).then(() => true, () => false);

/** Parse `systemctl list-units --failed --plain --no-legend` into unit names. */
export function parseFailedUnits(text) {
  return text
    .split('\n')
    .map((l) => l.trim().replace(/^●\s*/, '').split(/\s+/)[0])
    .filter(Boolean);
}

export async function collectSystem() {
  const [uptimeRaw, osRelease, rebootRequired, rebootPkgs, failedOut] = await Promise.all([
    readText('/proc/uptime'),
    readText('/etc/os-release'),
    exists('/var/run/reboot-required'),
    readText('/var/run/reboot-required.pkgs'),
    run('systemctl', ['list-units', '--failed', '--plain', '--no-legend']),
  ]);

  const uptimeSeconds = uptimeRaw ? Math.floor(Number.parseFloat(uptimeRaw.split(/\s+/)[0])) : Math.floor(os.uptime());
  const distro = osRelease?.match(/^PRETTY_NAME="?([^"\n]+)"?/m)?.[1] ?? null;

  return {
    hostname: os.hostname(),
    distro,
    kernel: os.release(),
    uptimeSeconds,
    rebootRequired,
    rebootRequiredBy: rebootPkgs ? [...new Set(rebootPkgs.split('\n').filter(Boolean))] : [],
    failedUnits: failedOut === null ? null : parseFailedUnits(failedOut),
  };
}
