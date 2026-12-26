import { readdir } from 'node:fs/promises';
import { readText, round } from '../util.js';

const BASE = '/sys/class/power_supply';

const num = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Turn raw sysfs attributes of a Battery supply into a summary.
 * Units in sysfs: energy_* in µWh, charge_* in µAh, power_now in µW,
 * current_now in µA, voltage_now in µV.
 */
export function summarizeBattery(name, a) {
  const voltage = num(a.voltage_now); // µV
  let energyNow = num(a.energy_now);
  let energyFull = num(a.energy_full);
  let energyDesign = num(a.energy_full_design);
  // Some batteries only expose charge_* (µAh): convert to µWh using voltage.
  if (energyNow === null && num(a.charge_now) !== null && voltage) {
    const v = voltage / 1e6;
    energyNow = num(a.charge_now) * v;
    energyFull = num(a.charge_full) !== null ? num(a.charge_full) * v : null;
    energyDesign = num(a.charge_full_design) !== null ? num(a.charge_full_design) * v : null;
  }

  let powerNow = num(a.power_now); // µW
  if (powerNow === null && num(a.current_now) !== null && voltage) {
    powerNow = (num(a.current_now) * voltage) / 1e6;
  }
  if (powerNow !== null) powerNow = Math.abs(powerNow);

  const status = a.status || 'Unknown';
  let minutesRemaining = null;
  if (powerNow && energyNow !== null) {
    if (status === 'Discharging') minutesRemaining = Math.round((energyNow / powerNow) * 60);
    else if (status === 'Charging' && energyFull !== null) {
      minutesRemaining = Math.round(((energyFull - energyNow) / powerNow) * 60);
    }
  }

  return {
    name,
    status,
    capacityPercent: num(a.capacity) ?? (energyNow && energyFull ? round((energyNow / energyFull) * 100) : null),
    healthPercent: energyFull && energyDesign ? round((energyFull / energyDesign) * 100) : null,
    powerWatts: powerNow !== null ? round(powerNow / 1e6, 2) : null,
    energyWh: energyNow !== null ? round(energyNow / 1e6, 2) : null,
    energyFullWh: energyFull !== null ? round(energyFull / 1e6, 2) : null,
    voltageV: voltage !== null ? round(voltage / 1e6, 2) : null,
    cycleCount: num(a.cycle_count) || null,
    minutesRemaining,
  };
}

const BATTERY_ATTRS = [
  'status', 'capacity', 'voltage_now', 'power_now', 'current_now',
  'energy_now', 'energy_full', 'energy_full_design',
  'charge_now', 'charge_full', 'charge_full_design', 'cycle_count',
];

async function readAttrs(dir, names) {
  const values = await Promise.all(names.map((n) => readText(`${dir}/${n}`)));
  return Object.fromEntries(names.map((n, i) => [n, values[i]]));
}

export async function collectBattery() {
  let supplies;
  try {
    supplies = await readdir(BASE);
  } catch {
    return { present: false, acOnline: null, batteries: [] };
  }

  const batteries = [];
  let acOnline = null;
  for (const name of supplies) {
    const dir = `${BASE}/${name}`;
    const type = await readText(`${dir}/type`);
    if (type === 'Mains') {
      const online = await readText(`${dir}/online`);
      if (online !== null) acOnline = acOnline === true || online === '1';
    } else if (type === 'Battery') {
      const scope = await readText(`${dir}/scope`);
      if (scope === 'Device') continue; // wireless mice/keyboards etc.
      batteries.push(summarizeBattery(name, await readAttrs(dir, BATTERY_ATTRS)));
    }
  }

  return { present: batteries.length > 0, acOnline, batteries };
}
