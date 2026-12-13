/**
 * Calendario dei giorni senza auto, una colonna per settimana: più è scuro il
 * quadratino, più km senza auto quel giorno. Ispirato al calendario dei
 * contributi di GitHub.
 */
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { activeDaysIn, calendar, type CalendarDay } from '../core/history';
import type { Trip } from '../core/scoring';
import { C, F, R } from './theme';

const LEVEL_COLOR = [C.tonal, C.limeSoft, C.lime, C.teal, C.strong] as const;
const ROWS = ['L', '', 'M', '', 'V', '', 'D'];
const WEEKS = 15;
const LABEL_W = 12;
const GAP = 3;
const CELL = 16;

export function CarFreeCalendar({ trips, now }: { trips: Trip[]; now: number }) {
  const [width, setWidth] = useState(0);
  const grid = calendar(trips, now, WEEKS);
  const active = activeDaysIn(grid);
  const monthMarks = grid.map((week, i) => {
    const first = new Date(`${week[0].day}T12:00:00`);
    const prev = i > 0 ? new Date(`${grid[i - 1][0].day}T12:00:00`) : null;
    return !prev || prev.getMonth() !== first.getMonth() ? MONTHS[first.getMonth()] : '';
  });
  // Un nome di mese troppo vicino al successivo (la prima colonna a fine mese) si toglie, per non sovrapporli.
  for (let i = 0; i < monthMarks.length; i++) {
    if (monthMarks[i] && (monthMarks[i + 1] || monthMarks[i + 2])) monthMarks[i] = '';
  }

  return (
    <View style={styles.card} accessible accessibilityLabel={`Giorni senza auto nelle ultime ${WEEKS} settimane: ${active}`}>
      <View style={styles.head}>
        <Text style={styles.value}>{active}</Text>
        <Text style={styles.caption}>{active === 1 ? 'giorno senza auto' : 'giorni senza auto'} nelle ultime {WEEKS} settimane</Text>
      </View>
      {/* Nomi dei mesi sopra la colonna in cui cominciano, in una riga a parte per non stringerli nelle colonne. */}
      <View style={styles.months} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0
          ? monthMarks.map((m, i) =>
              m ? (
                <Text key={i} style={[styles.month, { left: LABEL_W + GAP + i * ((width - LABEL_W - GAP) / WEEKS) }]}>
                  {m}
                </Text>
              ) : null,
            )
          : null}
      </View>
      <View style={styles.grid}>
        <View style={[styles.col, { width: LABEL_W }]}>
          {ROWS.map((r, i) => (
            <Text key={i} style={styles.rowLabel}>
              {r}
            </Text>
          ))}
        </View>
        {grid.map((week, i) => (
          <View key={week[0].day} style={[styles.col, { flex: 1 }]}>
            {week.map((d) => (
              <Cell key={d.day} day={d} />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.scale}>
        <Text style={styles.scaleText}>0 km</Text>
        {LEVEL_COLOR.map((c, i) => (
          <View key={i} style={[styles.swatch, { backgroundColor: c }]} />
        ))}
        <Text style={styles.scaleText}>10+ km</Text>
      </View>
    </View>
  );
}

function Cell({ day }: { day: CalendarDay }) {
  return <View style={[styles.cell, { backgroundColor: day.future ? 'transparent' : LEVEL_COLOR[day.level] }]} />;
}

const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.card, padding: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  value: { fontFamily: F.displayBold, fontSize: 30, color: C.text },
  caption: { flex: 1, fontFamily: F.medium, fontSize: 13.5, color: C.dim },
  months: { height: 14, marginBottom: -6 },
  grid: { flexDirection: 'row', gap: GAP },
  col: { gap: GAP },
  month: { position: 'absolute', top: 0, fontFamily: F.medium, fontSize: 10.5, color: C.dim },
  rowLabel: { height: CELL, fontFamily: F.medium, fontSize: 10, lineHeight: CELL, color: C.dim },
  cell: { height: CELL, borderRadius: 5 },
  scale: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  scaleText: { fontFamily: F.medium, fontSize: 11, color: C.dim },
});
