const fs = require('node:fs');
const path = require('node:path');

/**
 * Read KEY=VALUE pairs from an optional, gitignored .env file next to this config.
 * Supports blank lines, # comments, an optional `export ` prefix and quoted values.
 */
function readEnvFile(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return {};
  }
  const env = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[2];
    const quoted = value.match(/^(['"])(.*)\1$/);
    value = quoted ? quoted[2] : value.replace(/\s+#.*$/, '').trim();
    env[m[1]] = value;
  }
  return env;
}

// Defaults. Override them per machine in .env (see .env.example); never edit them on the server.
const defaults = {
  NODE_ENV: 'production',
  INTERVAL_SECONDS: 60,
  DATA_DIR: './data',
  RETENTION_DAYS: 30,
  HOST: '0.0.0.0', // reachable from the LAN / Tailscale; do not port-forward this
  PORT: 9123,
  DOCKER_SUDO: 0, // set DOCKER_SUDO=1 in .env after adding the sudoers rule from the README
};

module.exports = {
  apps: [
    {
      name: 'ubuntu-pulse',
      script: 'src/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      max_memory_restart: '150M',
      time: true,
      env: { ...defaults, ...readEnvFile(path.join(__dirname, '.env')) },
    },
  ],
};
