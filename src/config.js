import path from 'node:path';

function int(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`Invalid value for ${name}: "${raw}" (expected a positive integer)`);
  }
  return n;
}

export const config = {
  intervalSeconds: int('INTERVAL_SECONDS', 60),
  dataDir: path.resolve(process.env.DATA_DIR || './data'),
  retentionDays: int('RETENTION_DAYS', 30),
  host: process.env.HOST || '127.0.0.1',
  port: int('PORT', 9123),
};
