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

Data comes from `/proc`, `/sys`, `who`, `ss`, `systemctl` and `docker`. No root
is needed, but the user that runs the agent should be in the `docker` group
to get container data.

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
pm2 restart ubuntu-pulse --update-env
```

Why pm2 and not Docker: the agent needs to see the host's battery, logins,
mounts and systemd. In a container that takes many bind mounts and privileges
for no real gain.

## Configuration

Set these as environment variables (see `ecosystem.config.cjs`):

| Variable           | Default     | Meaning |
|--------------------|-------------|---------|
| `INTERVAL_SECONDS` | `60`        | Seconds between samples |
| `DATA_DIR`         | `./data`    | Where daily `samples-YYYY-MM-DD.jsonl` files are written (UTC dates) |
| `RETENTION_DAYS`   | `30`        | Days of files to keep; older files are deleted |
| `HOST`             | `127.0.0.1` | HTTP bind address (use `0.0.0.0` to reach it from the LAN) |
| `PORT`             | `9123`      | HTTP port |
| `SSH_PORT`         | `22`        | Port counted for SSH TCP connections |

At the default 60 s interval, one sample is roughly 2–4 KB, so about 5 MB per day.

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
