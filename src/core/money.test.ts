/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CAR_EUR_PER_KM, CAR_L_PER_100KM, eurosFromCo2, formatEuros, legEuros, totalEuros } from './money';
import type { LegResult, Trip } from './scoring';

function leg(mode: LegResult['mode'], meters: number, status: LegResult['status'] = 'verificato'): LegResult {
  return { mode, meters, seconds: 600, steps: null, status, note: '', rawPoints: 0, points: 0 };
}

test('euro: l\'auto media consuma circa 7,2 l/100 km e costa circa 14 centesimi al km', () => {
  assert.ok(CAR_L_PER_100KM > 7 && CAR_L_PER_100KM < 7.5, String(CAR_L_PER_100KM));
  assert.ok(CAR_EUR_PER_KM > 0.13 && CAR_EUR_PER_KM < 0.15, String(CAR_EUR_PER_KM));
});

test('euro: contano solo i tratti che evitano CO₂', () => {
  assert.ok(Math.abs(legEuros(leg('piedi', 1000)) - CAR_EUR_PER_KM) < 1e-9);
  assert.equal(legEuros(leg('auto', 5000)), 0);
  assert.equal(legEuros(leg('carsharing', 5000)), 0);
  assert.equal(legEuros(leg('bici', 5000, 'anomalo')), 0);
  assert.equal(eurosFromCo2(-5), 0);
  const trips = [{ legs: [leg('piedi', 1000), leg('tpl', 9000)] }] as Pick<Trip, 'legs'>[];
  assert.ok(Math.abs(totalEuros(trips) - 10 * CAR_EUR_PER_KM) < 1e-9);
});

test('euro: formato italiano, mai zero per un valore positivo', () => {
  assert.equal(formatEuros(0), '0 €');
  assert.equal(formatEuros(0.001), '0,01 €');
  assert.equal(formatEuros(0.14), '0,14 €');
  assert.equal(formatEuros(3.5), '3,50 €');
  assert.equal(formatEuros(128.4), '128 €');
});
