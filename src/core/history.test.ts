/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { activeDaysIn, bestDay, calendar, months, weeks } from './history';
import { dayKey, type Trip } from './scoring';

function trip(end: number, points: number): Trip {
  return {
    id: String(end), day: dayKey(end), startedAt: end - 600000, endedAt: end, commute: false,
    legs: [{ mode: 'piedi', meters: 1000, seconds: 600, steps: null, status: 'verificato', note: '', rawPoints: points, points }],
    legPoints: points, bonus: 0, total: points, meters: 1000, carFreeMeters: 1000, capUsed: 0,
  };
}
const at = (m: number, d: number) => new Date(2026, m, d, 12).getTime();

test('storico: settimane da lunedì e mesi, dal più vecchio al corrente', () => {
  const now = at(9, 17); // sabato 17 ottobre
  const trips = [trip(at(9, 12), 10), trip(at(9, 17), 20), trip(at(9, 11), 5), trip(at(8, 20), 7)];
  const w = weeks(trips, now, 3);
  assert.equal(w.length, 3);
  assert.equal(new Date(w[2].start).getDate(), 12);
  assert.equal(w[2].points, 30);
  assert.equal(w[1].points, 5);
  assert.equal(w[2].trips, 2);
  const m = months(trips, now, 2);
  assert.deepEqual(m.map((p) => p.points), [7, 35]);
  assert.deepEqual(bestDay(trips), { day: dayKey(at(9, 17)), points: 20 });
  assert.equal(bestDay([]), null);
});

test('storico: i punti divisi per mezzo, con il bonus a parte, sommano al totale', () => {
  const t = trip(at(9, 12), 10);
  t.legs.push({ mode: 'tpl', meters: 3000, seconds: 600, steps: null, status: 'verificato', note: '', rawPoints: 12, points: 12 });
  t.bonus = 10;
  t.total = 32;
  const [w] = weeks([t], at(9, 13), 1);
  assert.deepEqual(w.byFamily, { piedi: 10, bici: 0, mezzi: 12, auto: 0, bonus: 10 });
  assert.equal(Object.values(w.byFamily).reduce((a, b) => a + b, 0), w.points);
});

test('calendario: colonne da lunedì, livelli fissi, giorni futuri segnati', () => {
  const now = at(9, 14); // mercoledì 14 ottobre
  const big = trip(at(9, 12), 10);
  big.carFreeMeters = 12000;
  const grid = calendar([trip(at(9, 13), 5), big], now, 2);
  assert.equal(grid.length, 2);
  assert.equal(grid[1][0].day, dayKey(at(9, 12)));
  assert.equal(grid[1][0].level, 4);
  assert.equal(grid[1][1].level, 1);
  assert.equal(grid[1][2].future, false);
  assert.equal(grid[1][3].future, true);
  assert.equal(activeDaysIn(grid), 2);
});
