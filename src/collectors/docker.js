import { run } from '../util.js';

/** Parse `docker ps -a --format json` output (one JSON object per line). */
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

// Must match the sudoers rule documented in the README exactly.
// `--format json` (Docker 23+) instead of '{{json .}}': no spaces or braces, so a sudoers rule matches it reliably.
const PS_ARGS = ['ps', '-a', '--format', 'json'];

/**
 * Without DOCKER_SUDO, docker is called directly (the user must be in the docker group).
 * With DOCKER_SUDO=1, it goes through `sudo -n` (never prompts), which needs a
 * NOPASSWD sudoers rule for exactly this command.
 */
export function dockerCommand(env = process.env) {
  const useSudo = ['1', 'true', 'yes'].includes(String(env.DOCKER_SUDO || '').toLowerCase());
  return useSudo ? ['sudo', ['-n', 'docker', ...PS_ARGS]] : ['docker', PS_ARGS];
}

export async function collectDocker() {
  const [cmd, args] = dockerCommand();
  const out = await run(cmd, args);
  if (out === null) {
    return {
      available: false,
      hint: cmd === 'sudo'
        ? 'sudo -n docker failed: check the sudoers rule (see README)'
        : 'docker not accessible: add the user to the docker group or set DOCKER_SUDO=1 (see README)',
    };
  }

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
