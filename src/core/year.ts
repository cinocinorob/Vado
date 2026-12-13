/**
 * "Il tuo anno con Vado": i numeri di un anno solare. Funzioni pure.
 *
 * Contano solo i tratti validi (come per la CO₂). Il mezzo preferito è quello
 * con più km senza auto; il mese migliore quello con più km senza auto; la
 * serie più lunga sono i giorni di calendario consecutivi con almeno un tratto
 * senza auto (senza salvaserie, come la medaglia "Sette su sette").
 */
import { TREE_G_PER_DAY, legCo2, totalCo2 } from './co2';
import type { ModeId } from './modes';
import { totalEuros } from './money';
import type { Trip } from './scoring';

export type YearSummary = {
  year: number;
  trips: number;
  points: number;
  carFreeMeters: number;
  co2: number;
  euros: number;
  /** Giorni di lavoro di un albero adulto per assorbire la CO₂ evitata. */
  treeDays: number;
  activeDays: number;
  longestStreak: number;
  /** Km senza auto per ciascuno dei 12 mesi. */
  monthMeters: number[];
  /** 0 = gennaio; null se nessun km senza auto. */
  bestMonth: number | null;
  /** Mezzo con più km senza auto; null se nessuno. */
  favorite: { mode: ModeId; meters: number; share: number } | null;
  /** Il giorno con più punti. */
  bestDay: { day: string; points: number } | null;
  /** Il primo giorno con un tragitto nell'anno. */
  firstDay: string | null;
};

const CAR_FREE: ReadonlySet<ModeId> = new Set<ModeId>(['piedi', 'bici', 'ebike', 'tpl', 'treno']);

function nextDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(y, m - 1, d + 1, 12);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

export function yearSummary(all: readonly Trip[], year: number): YearSummary {
  const trips = all.filter((t) => t.day.startsWith(`${year}-`));
  const monthMeters = Array.from({ length: 12 }, () => 0);
  const byMode = new Map<ModeId, number>();
  const byDayPoints = new Map<string, number>();
  const carFreeDays = new Set<string>();

  for (const t of trips) {
    monthMeters[Number(t.day.slice(5, 7)) - 1] += t.carFreeMeters;
    byDayPoints.set(t.day, (byDayPoints.get(t.day) ?? 0) + t.total);
    for (const leg of t.legs) {
      if (!CAR_FREE.has(leg.mode) || legCo2(leg) <= 0) continue;
      byMode.set(leg.mode, (byMode.get(leg.mode) ?? 0) + leg.meters);
      carFreeDays.add(t.day);
    }
  }

  const carFreeMeters = trips.reduce((s, t) => s + t.carFreeMeters, 0);
  const co2 = totalCo2(trips);

  let favorite: YearSummary['favorite'] = null;
  const modeTotal = [...byMode.values()].reduce((a, b) => a + b, 0);
  for (const [mode, meters] of byMode) {
    if (!favorite || meters > favorite.meters) favorite = { mode, meters, share: modeTotal > 0 ? meters / modeTotal : 0 };
  }

  const top = Math.max(...monthMeters);
  const bestMonth = top > 0 ? monthMeters.indexOf(top) : null;

  let bestDay: YearSummary['bestDay'] = null;
  for (const [day, points] of byDayPoints) if (!bestDay || points > bestDay.points || (points === bestDay.points && day < bestDay.day)) bestDay = { day, points };

  const days = [...carFreeDays].sort();
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === nextDay(days[i - 1]) ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const sortedDays = trips.map((t) => t.day).sort();

  return {
    year,
    trips: trips.length,
    points: trips.reduce((s, t) => s + t.total, 0),
    carFreeMeters,
    co2,
    euros: totalEuros(trips),
    treeDays: co2 / TREE_G_PER_DAY,
    activeDays: carFreeDays.size,
    longestStreak: longest,
    monthMeters,
    bestMonth,
    favorite,
    bestDay,
    firstDay: sortedDays[0] ?? null,
  };
}

/** Quando mostrare l'invito in Oggi: dal 1° dicembre al 31 gennaio (a gennaio si guarda l'anno appena finito). */
export function yearRecapFor(now: number): number | null {
  const d = new Date(now);
  if (d.getMonth() === 11) return d.getFullYear();
  if (d.getMonth() === 0) return d.getFullYear() - 1;
  return null;
}
