import { statfs } from 'node:fs/promises';
import { readText, round } from '../util.js';

const REAL_FS = new Set(['ext2', 'ext3', 'ext4', 'xfs', 'btrfs', 'zfs', 'vfat', 'exfat', 'ntfs', 'ntfs3', 'f2fs', 'apfs']);

const unescapeMount = (s) => s.replace(/\\(\d{3})/g, (_, o) => String.fromCharCode(Number.parseInt(o, 8)));

/** Pick real, block-device-backed mounts from /proc/mounts (one entry per device). */
export function parseMounts(text) {
  const seen = new Set();
  const mounts = [];
  for (const line of text.split('\n')) {
    const [device, mountpoint, fstype] = line.split(/\s+/);
    if (!device || !REAL_FS.has(fstype)) continue;
    if (seen.has(device)) continue; // bind mounts / btrfs subvolumes
    seen.add(device);
    mounts.push({ device, mountpoint: unescapeMount(mountpoint), fstype });
  }
  return mounts;
}

async function usage(mount) {
  const s = await statfs(mount.mountpoint);
  const total = s.blocks * s.bsize;
  const free = s.bavail * s.bsize; // available to unprivileged users, like df
  const used = total - s.bfree * s.bsize;
  return {
    ...mount,
    totalBytes: total,
    usedBytes: used,
    availableBytes: free,
    usedPercent: total ? round((used / (used + free)) * 100) : null,
    inodesUsedPercent: s.files ? round(((s.files - s.ffree) / s.files) * 100) : null,
  };
}

export async function collectDisk() {
  const text = await readText('/proc/mounts');
  const mounts = text ? parseMounts(text) : [{ device: 'root', mountpoint: '/', fstype: 'unknown' }];
  const results = await Promise.allSettled(mounts.map(usage));
  return results.map((r, i) => (r.status === 'fulfilled' ? r.value : { ...mounts[i], error: r.reason.message }));
}
