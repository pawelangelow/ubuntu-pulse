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
      env: {
        NODE_ENV: 'production',
        INTERVAL_SECONDS: 60,
        DATA_DIR: './data',
        RETENTION_DAYS: 30,
        HOST: '0.0.0.0', // reachable from the LAN / Tailscale; do not port-forward this
        PORT: 9123,
        DOCKER_SUDO: 0, // set to 1 after adding the sudoers rule from the README
      },
    },
  ],
};
