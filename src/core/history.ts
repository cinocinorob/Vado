/** Storico per settimane e mesi. Funzioni pure. */
import { tripCo2 } from './co2';
import type { ModeId } from './modes';
import { dayKey, type Trip } from './scoring';
import { monthStart, weekStart } from './social';

/** Famiglie di mezzi per colorare i grafici: poche, così si distinguono a colpo d'occhio. */
export type Family = 'piedi' | 'bici' | 'mezzi' | 'auto' | 'bonus';
export const FAMILIES: readonly Family[] = ['piedi', 'bici', 'mezzi', 'auto', 'bonus'];

export function familyOf(mode: ModeId): Exclude<Family, 'bonus'> {
  if (mode === 'piedi') return 'piedi';
  if (mode === 'bici' || mode === 'ebike') return 'bici';
  if (mode === 'tpl' || mode === 'treno') return 'mezzi';
  return 'auto';
}

export type Period = {
  start: number;
  points: number;
  carFreeMeters: number;
  co2: number;
  trips: number;
  /** I punti divisi per famiglia di mezzo; il bonus casa-lavoro a parte. La somma fa `points`. */
  byFamily: Record<Family, number>;
};

function splitPoints(trips: readonly Trip[]): Record<Family, number> {
  const out: Record<Family, number> = { piedi: 0, bici: 0, mezzi: 0, auto: 0, bonus: 0 };
  for (const t of trips) {
    for (const leg of t.legs) out[familyOf(leg.mode)] += leg.points;
    // Ciò che non viene dai tratti (il bonus) va nella sua fetta, così la somma torna sempre.
    out.bonus += t.total - t.legs.reduce((s, l) => s + l.points, 0);
  }
  return out;
}

function sum(trips: readonly Trip[], start: number, end: number): Period {
  const inside = trips.filter((t) => t.endedAt >= start && t.endedAt < end);
  return {
    start,
    points: inside.reduce((s, t) => s + t.total, 0),
    carFreeMeters: inside.reduce((s, t) => s + t.carFreeMeters, 0),
    co2: inside.reduce((s, t) => s + tripCo2(t), 0),
    trips: inside.length,
    byFamily: splitPoints(inside),
  };
}

function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Le ultime `count` settimane (da lunedì), dalla più vecchia alla corrente. */
export function weeks(trips: readonly Trip[], now: number, count = 8): Period[] {
  const current = weekStart(now);
  return Array.from({ length: count }, (_, i) => {
    const start = addDays(current, -7 * (count - 1 - i));
    return sum(trips, start, addDays(start, 7));
  });
}

/** Gli ultimi `count` mesi, dal più vecchio al corrente. */
export function months(trips: readonly Trip[], now: number, count = 6): Period[] {
  const d = new Date(monthStart(now));
  return Array.from({ length: count }, (_, i) => {
    const start = new Date(d.getFullYear(), d.getMonth() - (count - 1 - i), 1).getTime();
    const end = new Date(d.getFullYear(), d.getMonth() - (count - 1 - i) + 1, 1).getTime();
    return sum(trips, start, end);
  });
}

/** Il giorno con più punti di sempre; null se non ci sono tragitti. */
export function bestDay(trips: readonly Trip[]): { day: string; points: number } | null {
  const byDay = new Map<string, number>();
  for (const t of trips) byDay.set(t.day, (byDay.get(t.day) ?? 0) + t.total);
  let best: { day: string; points: number } | null = null;
  for (const [day, points] of byDay) if (!best || points > best.points || (points === best.points && day > best.day)) best = { day, points };
  return best;
}

export type CalendarDay = { day: string; meters: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

/**
 * Calendario dei giorni senza auto, colonna per settimana (da lunedì), dalla più
 * vecchia alla corrente. Il livello va da 0 (nessun km senza auto) a 4 (10 km o più):
 * soglie fisse e non relative, così un giorno non "peggiora" quando ne arriva uno migliore.
 */
export function calendar(trips: readonly Trip[], now: number, weeksCount = 15): CalendarDay[][] {
  const byDay = new Map<string, number>();
  for (const t of trips) byDay.set(t.day, (byDay.get(t.day) ?? 0) + t.carFreeMeters);
  const today = dayKey(now);
  const first = addDays(weekStart(now), -7 * (weeksCount - 1));
  return Array.from({ length: weeksCount }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = dayKey(addDays(first, w * 7 + d) + 12 * 3600 * 1000);
      const meters = byDay.get(day) ?? 0;
      const level = meters <= 0 ? 0 : meters < 2000 ? 1 : meters < 5000 ? 2 : meters < 10000 ? 3 : 4;
      return { day, meters, level, future: day > today };
    }),
  );
}

/** Giorni senza auto (almeno un metro) nel calendario, esclusi quelli futuri. */
export function activeDaysIn(grid: CalendarDay[][]): number {
  return grid.flat().filter((d) => !d.future && d.meters > 0).length;
}
