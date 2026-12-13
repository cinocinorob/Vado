/** Colori e nomi delle famiglie di mezzi nei grafici. */
import type { Family } from '../core/history';
import { C } from './theme';

export const FAMILY_COLOR: Record<Family, string> = {
  piedi: C.lime,
  bici: C.mint,
  mezzi: C.coral,
  auto: C.outline,
  bonus: C.strong,
};

export const FAMILY_LABEL: Record<Family, string> = {
  piedi: 'A piedi',
  bici: 'Bici',
  mezzi: 'Mezzi e treno',
  auto: 'Auto',
  bonus: 'Bonus',
};
