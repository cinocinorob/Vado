/**
 * Euro di carburante risparmiati. Funzioni pure.
 *
 * Si parte dalla stessa CO₂ evitata (metodo ISPRA, 167,1 g/km) e la si
 * riporta a litri di benzina: bruciare un litro di benzina produce circa
 * 2,31 kg di CO₂ (fattore di combustione standard). Ne vengono circa 7,2 litri
 * ogni 100 km, coerenti con i consumi reali del parco italiano, che è vecchio.
 *
 * Il prezzo è quello medio della benzina self service rilevato dal Ministero
 * delle imprese e del made in Italy (Osservatorio prezzi carburanti) il 9-10
 * dicembre 2026: 1,89 €/l. Va aggiornato a mano quando cambia molto.
 *
 * Limiti dichiarati anche nell'app: è solo il carburante (niente usura,
 * parcheggio, assicurazione, che farebbero salire molto il conto); non si
 * sottrae il costo del biglietto dei mezzi; per chi ha un'auto diesel, a gas o
 * più efficiente il risparmio vero è diverso.
 */
import { CAR_G_PER_KM, legCo2 } from './co2';
import type { LegResult, Trip } from './scoring';

/** Grammi di CO₂ per litro di benzina bruciato. */
export const PETROL_G_PER_L = 2310;
/** Prezzo medio della benzina self, €/l (MIMIT, 9-10 dicembre 2026). */
export const PETROL_EUR_PER_L = 1.89;
/** Data del prezzo, da mostrare con la stima. */
export const PETROL_PRICE_DATE = 'dicembre 2026';

/** Litri ogni 100 km dell'auto media, ricavati dalla CO₂. */
export const CAR_L_PER_100KM = (CAR_G_PER_KM / PETROL_G_PER_L) * 100;
/** Euro di carburante per km di auto media. */
export const CAR_EUR_PER_KM = (CAR_G_PER_KM / PETROL_G_PER_L) * PETROL_EUR_PER_L;

/** Euro risparmiati per una quantità di CO₂ evitata. */
export function eurosFromCo2(grams: number): number {
  if (grams <= 0) return 0;
  return (grams / PETROL_G_PER_L) * PETROL_EUR_PER_L;
}

export function legEuros(leg: Pick<LegResult, 'mode' | 'meters' | 'status'>): number {
  return eurosFromCo2(legCo2(leg));
}

export function tripEuros(trip: Pick<Trip, 'legs'>): number {
  return trip.legs.reduce((sum, leg) => sum + legEuros(leg), 0);
}

export function totalEuros(trips: Pick<Trip, 'legs'>[]): number {
  return trips.reduce((sum, trip) => sum + tripEuros(trip), 0);
}

/** "0,14 €", "3,50 €", "128 €". Mai "0,00 €" per un valore positivo. */
export function formatEuros(euros: number): string {
  if (euros <= 0) return '0 €';
  if (euros < 0.01) return '0,01 €';
  if (euros < 100) return `${euros.toFixed(2).replace('.', ',')} €`;
  return `${Math.round(euros).toLocaleString('it-IT')} €`;
}
