import { appendFile, mkdir, readdir, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';

const FILE_RE = /^samples-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const dayOf = (date) => date.toISOString().slice(0, 10);
const fileFor = (dir, day) => path.join(dir, `samples-${day}.jsonl`);

export class Storage {
  constructor({ dataDir, retentionDays }) {
    this.dir = dataDir;
    this.retentionDays = retentionDays;
    this.latest = null;
  }

  async init() {
    await mkdir(this.dir, { recursive: true });
    await this.prune();
  }

  async append(sample) {
    this.latest = sample;
    await appendFile(fileFor(this.dir, dayOf(new Date(sample.ts))), `${JSON.stringify(sample)}\n`);
  }

  /** Delete daily files older than the retention window. */
  async prune(now = new Date()) {
    const cutoff = dayOf(new Date(now.getTime() - this.retentionDays * DAY_MS));
    const removed = [];
    for (const name of await readdir(this.dir)) {
      const m = FILE_RE.exec(name);
      if (m && m[1] < cutoff) {
        await unlink(path.join(this.dir, name));
        removed.push(name);
      }
    }
    return removed;
  }

  /** Return samples with ts in [from, to], oldest first. */
  async range(from, to = new Date()) {
    const days = [];
    for (let t = Date.parse(dayOf(from)); t <= to.getTime(); t += DAY_MS) days.push(dayOf(new Date(t)));

    const out = [];
    for (const day of days) {
      let text;
      try {
        text = await readFile(fileFor(this.dir, day), 'utf8');
      } catch {
        continue;
      }
      for (const line of text.split('\n')) {
        if (!line) continue;
        try {
          const s = JSON.parse(line);
          const ts = Date.parse(s.ts);
          if (ts >= from.getTime() && ts <= to.getTime()) out.push(s);
        } catch {
          // skip a partially written line
        }
      }
    }
    return out;
  }
}
