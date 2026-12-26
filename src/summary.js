const pct = (v) => (v === null || v === undefined ? '-' : `${v}%`);

/** One-line human summary of a sample, for logs. */
export function summarize(s) {
  const parts = [];
  if (s.cpu && !s.cpu.error) parts.push(`cpu ${pct(s.cpu.usagePercent)} load ${s.cpu.load1}${s.cpu.maxTempC ? ` ${s.cpu.maxTempC}°C` : ''}`);
  if (s.memory && !s.memory.error) parts.push(`mem ${pct(s.memory.usedPercent)}`);
  if (Array.isArray(s.disk)) {
    const worst = s.disk.reduce((a, d) => (d.usedPercent > (a?.usedPercent ?? -1) ? d : a), null);
    if (worst) parts.push(`disk ${worst.mountpoint} ${pct(worst.usedPercent)}`);
  }
  const bat = s.battery?.batteries?.[0];
  if (bat) parts.push(`bat ${pct(bat.capacityPercent)} ${bat.status}${s.battery.acOnline === false ? ' (on battery!)' : ''}`);
  if (s.ssh && !s.ssh.error) parts.push(`ssh ${s.ssh.sessionCount}`);
  if (s.docker?.available) parts.push(`docker ${s.docker.running}/${s.docker.total}`);
  const errors = Object.entries(s).filter(([, v]) => v && v.error).map(([k]) => k);
  if (errors.length) parts.push(`errors: ${errors.join(',')}`);
  return parts.join(' | ');
}
