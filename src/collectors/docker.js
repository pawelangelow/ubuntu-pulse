import { run } from '../util.js';

/** Parse `docker ps -a --format '{{json .}}'` output (one JSON object per line). */
export function parseDockerPs(text) {
  return text
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l))
    .map((c) => ({
      name: c.Names,
      image: c.Image,
      state: c.State, // running | exited | restarting | paused | created | dead
      status: c.Status, // e.g. "Up 3 hours (healthy)"
      health: /\((healthy|unhealthy|health: starting)\)/.exec(c.Status)?.[1] ?? null,
    }));
}

export async function collectDocker() {
  const out = await run('docker', ['ps', '-a', '--format', '{{json .}}']);
  if (out === null) return { available: false };

  const containers = parseDockerPs(out);
  const count = (pred) => containers.filter(pred).length;
  return {
    available: true,
    total: containers.length,
    running: count((c) => c.state === 'running'),
    restarting: count((c) => c.state === 'restarting'),
    unhealthy: count((c) => c.health === 'unhealthy'),
    containers,
  };
}
