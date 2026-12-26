# ubuntu-pulse

A small, dependency-free Node.js agent that samples host health on an Ubuntu
server (laptop) every N seconds, stores the samples as JSON lines, and serves
them over a small read-only HTTP API.

## What it collects

| Section   | Data |
|-----------|------|
| `system`  | hostname, distro, kernel, uptime, pending reboot (+ packages), failed systemd units |
| `cpu`     | usage % and iowait % (delta between samples), load 1/5/15, process counts, temperatures |
| `memory`  | RAM used/available, swap usage |
| `disk`    | every real mounted filesystem: size, used, available, used %, inode used % |
| `battery` | AC adapter online, charge %, status, health % (full vs design), power draw, time remaining, cycles |
| `network` | per interface: IPv4, rx/tx totals and bytes/sec, errors, WiFi link quality and signal (dBm) |
| `ssh`     | active remote logins (user, tty, since, source), established TCP connections on the SSH port by peer |
| `docker`  | containers total/running/restarting/unhealthy and each container's state |

Each collector runs on its own: if one fails, the sample has
`{ "error": "..." }` in its place and the others still report.

Data comes from `/proc`, `/sys`, `who`, `ss`, `systemctl` and `docker`. The
agent runs as a normal user, without root. Docker data needs one extra step;
see [Docker access](#docker-access).

## Requirements

- Node.js >= 20
- pm2 (`npm i -g pm2`)

## Run with pm2

```bash
git clone git@github.com:pawelangelow/ubuntu-pulse.git ~/ubuntu-pulse
cd ~/ubuntu-pulse
npm run once                        # print one sample and exit, to check that collectors work
pm2 start ecosystem.config.cjs
pm2 save                            # remember the process list
pm2 startup                         # once per machine: start pm2 on boot (follow the printed command)
```

Useful commands:

```bash
pm2 logs ubuntu-pulse               # one summary line per sample
pm2 delete ubuntu-pulse && pm2 start ecosystem.config.cjs && pm2 save   # apply .env changes
```

Why pm2 and not Docker: the agent needs to see the host's battery, logins,
mounts and systemd. In a container that takes many bind mounts and privileges
for no real gain.

## Configuration

`ecosystem.config.cjs` holds the defaults. To change settings on a machine, put
overrides in a `.env` file next to it. The file is gitignored, so `git pull`
never conflicts with it. Start from the example:

```bash
cp .env.example .env     # then uncomment and edit the lines you need
pm2 delete ubuntu-pulse && pm2 start ecosystem.config.cjs && pm2 save
```

`pm2 restart --update-env` takes variables from your shell, not from the
config file, so use delete + start after editing `.env`.

Available settings:

| Variable           | Default     | Meaning |
|--------------------|-------------|---------|
| `INTERVAL_SECONDS` | `60`        | Seconds between samples |
| `DATA_DIR`         | `./data`    | Where daily `samples-YYYY-MM-DD.jsonl` files are written (UTC dates) |
| `RETENTION_DAYS`   | `30`        | Days of files to keep; older files are deleted |
| `HOST`             | `0.0.0.0`   | HTTP bind address. Without pm2 the default is `127.0.0.1` (this machine only) |
| `PORT`             | `9123`      | HTTP port |
| `SSH_PORT`         | `22`        | Port counted for SSH TCP connections |
| `DOCKER_SUDO`      | `0`         | `1` = run `docker ps` through `sudo -n` (see [Docker access](#docker-access)) |

At the default 60 s interval, one sample is roughly 2–4 KB, so about 5 MB per day.

## Docker access

Listing containers requires access to the Docker daemon. There are two options:

**A. A narrow sudo rule (recommended).** This lets the agent's user run only
the read-only command the collector needs, without a password:

```bash
command -v docker        # usually /usr/bin/docker; use the real path below
echo "$USER ALL=(root) NOPASSWD: /usr/bin/docker ps -a --format json" > /tmp/ubuntu-pulse.sudoers
# Validate before installing: a broken file in /etc/sudoers.d can lock you out of sudo.
sudo visudo -cf /tmp/ubuntu-pulse.sudoers \
  && sudo install -m 440 -o root -g root /tmp/ubuntu-pulse.sudoers /etc/sudoers.d/ubuntu-pulse
rm /tmp/ubuntu-pulse.sudoers
sudo -k; sudo -n docker ps -a --format json   # must print JSON without asking for a password
```

Then add `DOCKER_SUDO=1` to `.env` and run
`pm2 delete ubuntu-pulse && pm2 start ecosystem.config.cjs && pm2 save`.

**B. The `docker` group.** Run `sudo usermod -aG docker $USER`, log out and
back in, then run `pm2 kill && pm2 start ecosystem.config.cjs` so pm2 picks up
the new group. This is simpler, but the `docker` group is root-equivalent:
anything running as that user can take over the machine.

If neither is set up, the Docker card says so and the other collectors work
as usual.

## HTTP API

The API has no authentication. Without configuration it binds to `127.0.0.1`,
but `ecosystem.config.cjs` sets `HOST=0.0.0.0` so you can open it from other
devices on your LAN or Tailscale network (`http://<server-ip>:9123/`).
**Do not port-forward it to the internet.** It exposes usernames, SSH source
IPs, container names and similar details, with no login and no HTTPS.

- `GET /`: a status page for phone or desktop browsers. It refreshes every 30 s, follows the system light/dark mode, and shows alerts (on battery, disk nearly full, failed services, reboot required, unhealthy containers)
- `GET /health`: `{ ok, lastSampleAt }`
- `GET /api/latest?fields=cpu,battery`: the latest sample, optionally only the listed sections
- `GET /api/history?hours=24&fields=memory`: samples from the last N hours (max 744)

```bash
curl -s localhost:9123/api/latest | jq '.battery'
```

## Development

```bash
npm test          # parser and storage unit tests (they also run on macOS)
npm start         # run in the foreground
```

On non-Linux machines most collectors return empty or fallback values. The
parsers are pure functions with tests based on real `/proc`, `/sys` and
command output.
