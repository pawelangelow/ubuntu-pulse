import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeBattery } from '../src/collectors/battery.js';

test('energy-based battery while discharging', () => {
  const b = summarizeBattery('BAT0', {
    status: 'Discharging', capacity: '50', voltage_now: '12000000',
    power_now: '10000000', energy_now: '25000000', energy_full: '50000000',
    energy_full_design: '60000000', cycle_count: '123',
  });
  assert.equal(b.capacityPercent, 50);
  assert.equal(b.healthPercent, 83.3);
  assert.equal(b.powerWatts, 10);
  assert.equal(b.minutesRemaining, 150);
  assert.equal(b.cycleCount, 123);
});

test('charge-based battery while charging', () => {
  const b = summarizeBattery('BAT1', {
    status: 'Charging', capacity: '80', voltage_now: '10000000',
    current_now: '1000000', charge_now: '4000000', charge_full: '5000000',
    charge_full_design: '5000000', cycle_count: '0',
  });
  assert.equal(b.powerWatts, 10);
  assert.equal(b.energyWh, 40);
  assert.equal(b.healthPercent, 100);
  assert.equal(b.minutesRemaining, 60);
  assert.equal(b.cycleCount, null);
});
