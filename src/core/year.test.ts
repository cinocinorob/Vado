/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CAR_EUR_PER_KM } from './money';
import type { LegResult, Trip } from './scoring';
import { yearRecapFor, yearSummary } from './year';

function leg(mode: LegResult['mode'], meters: number, status: LegResult['status'] = 'verificato'): LegResult {
  return { mode, meters, seconds: 600, steps: null, status, note: '', rawPoints: 0, points: 0 };
}
function trip(day: string, legs: LegResult[], total = 10): Trip {
  const carFree = legs.filter((l) => l.status !== 'anomalo' && !['auto', 'autoel', 'carsharing'].includes(l.mode)).reduce((s, l) => s + l.meters, 0);
  return {
    id: `${day}-${Math.random()}`, day, startedAt: 0, endedAt: 0, commute: false, legs,
    legPoints: total, bonus: 0, total, meters: carFree, carFreeMeters: carFree, capUsed: 0,
  };
}

test('anno: totali, mezzo preferito, mese migliore e serie più lunga', () => {
  const trips = [
    trip('2026-03-01', [leg('piedi', 2000)], 20),
    trip('2026-03-02', [leg('piedi', 1000)], 10),
    trip('2026-03-03', [leg('tpl', 8000)], 32),
    trip('2026-05-10', [leg('bici', 3000)], 24),
    trip('2026-05-10', [leg('auto', 9000)], 0),
    trip('2026-06-01', [leg('piedi', 5000, 'anomalo')], 0),
    trip('2025-12-31', [leg('piedi', 9000)], 60),
  ];
  const y = yearSummary(trips, 2026);
  assert.equal(y.trips, 6);
  assert.equal(y.points, 86);
  assert.equal(y.carFreeMeters, 14000);
  assert.equal(y.activeDays, 4);
  assert.equal(y.longestStreak, 3);
  assert.equal(y.bestMonth, 2);
  assert.equal(y.monthMeters[4], 3000);
  assert.equal(y.favorite?.mode, 'tpl');
  assert.ok(Math.abs((y.favorite?.share ?? 0) - 8 / 14) < 1e-9);
  assert.deepEqual(y.bestDay, { day: '2026-03-03', points: 32 });
  assert.equal(y.firstDay, '2026-03-01');
  assert.ok(Math.abs(y.euros - 14 * CAR_EUR_PER_KM) < 1e-9);
  assert.ok(y.treeDays > 0);
});

test('anno: la serie attraversa la fine del mese; anno vuoto senza preferiti', () => {
  const y = yearSummary([trip('2026-01-31', [leg('piedi', 500)]), trip('2026-02-01', [leg('piedi', 500)])], 2026);
  assert.equal(y.longestStreak, 2);
  const empty = yearSummary([], 2026);
  assert.equal(empty.trips, 0);
  assert.equal(empty.favorite, null);
  assert.equal(empty.bestMonth, null);
  assert.equal(empty.longestStreak, 0);
});

test('anno: invito a dicembre per l\'anno in corso, a gennaio per quello finito', () => {
  assert.equal(yearRecapFor(new Date(2026, 11, 13).getTime()), 2026);
  assert.equal(yearRecapFor(new Date(2027, 0, 20).getTime()), 2026);
  assert.equal(yearRecapFor(new Date(2026, 10, 30).getTime()), null);
});
