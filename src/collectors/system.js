import os from 'node:os';
import { readText } from '../util.js';

export async function collectSystem() {
  const uptimeRaw = await readText('/proc/uptime');
  const uptimeSeconds = uptimeRaw ? Math.floor(Number.parseFloat(uptimeRaw.split(/\s+/)[0])) : Math.floor(os.uptime());

  return {
    hostname: os.hostname(),
    kernel: os.release(),
    uptimeSeconds,
  };
}
