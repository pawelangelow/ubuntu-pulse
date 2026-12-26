import { collectSystem } from './collectors/system.js';
import { collectCpu } from './collectors/cpu.js';
import { collectMemory } from './collectors/memory.js';
import { collectDisk } from './collectors/disk.js';
import { collectBattery } from './collectors/battery.js';
import { collectNetwork } from './collectors/network.js';
import { collectSsh } from './collectors/ssh.js';
import { collectDocker } from './collectors/docker.js';

/**
 * Each collector is isolated: one failing never prevents the others from reporting.
 */
const collectors = {
  system: collectSystem,
  cpu: collectCpu,
  memory: collectMemory,
  disk: collectDisk,
  battery: collectBattery,
  network: collectNetwork,
  ssh: collectSsh,
  docker: collectDocker,
};

export async function collectAll() {
  const sample = { ts: new Date().toISOString() };
  const entries = Object.entries(collectors);
  const results = await Promise.allSettled(entries.map(([, fn]) => fn()));

  results.forEach((res, i) => {
    const [name] = entries[i];
    sample[name] = res.status === 'fulfilled' ? res.value : { error: String(res.reason?.message || res.reason) };
  });

  return sample;
}
