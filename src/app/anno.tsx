/**
 * "Il tuo anno con Vado": i numeri dell'anno in schede da sfogliare, come i
 * riepiloghi di fine anno delle app di musica, e un cartoncino da condividere.
 * Tutto calcolato sul telefono dallo storico dei tragitti.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatCo2, treeTime } from '../core/co2';
import { getMode } from '../core/modes';
import { formatEuros, PETROL_PRICE_DATE } from '../core/money';
import type { Trip } from '../core/scoring';
import { yearSummary, type YearSummary } from '../core/year';
import { loadTrips } from '../storage/trips';
import { CountUp } from '../ui/CountUp';
import { ShapeBadge } from '../ui/expressive';
import { dateLabel, km } from '../ui/format';
import { CloseIcon, ModeIcon, ShareIcon } from '../ui/Icons';
import { GhostButton, PrimaryButton, RoundButton, Screen } from '../ui/parts';
import { ShareSheet, type ShareData } from '../ui/ShareCard';
import { Sprout, Tree } from '../ui/Sprout';
import { C, F } from '../ui/theme';
import { usePlant } from '../ui/usePlant';

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const INITIALS = ['G', 'F', 'M', 'A', 'M', 'G', 'L', 'A', 'S', 'O', 'N', 'D'];

export default function Anno() {
  const params = useLocalSearchParams<{ anno?: string }>();
  const [thisYear] = useState(() => new Date().getFullYear());
  const year = Number(params.anno) || thisYear;
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [page, setPage] = useState(0);
  const [sharing, setSharing] = useState<ShareData | null>(null);
  const [now] = useState(() => Date.now());
  const plant = usePlant(trips ?? [], now);

  useEffect(() => {
    loadTrips().then(setTrips).catch(() => setTrips([]));
  }, []);

  if (!trips) return <Screen>{null}</Screen>;
  const y = yearSummary(trips, year);
  const pages = y.trips === 0 ? [<Empty key="vuoto" year={year} />] : storyPages(y);

  function share() {
    setSharing({
      caption: `Il mio ${year} con Vado`,
      big: km(y.carFreeMeters),
      bigLabel: 'senza auto',
      stats: [
        { label: 'CO₂ evitata', value: formatCo2(y.co2) },
        { label: 'di benzina', value: formatEuros(y.euros) },
        { label: 'giorni senza auto', value: String(y.activeDays) },
      ],
      note: y.co2 > 0 ? `Un albero adulto ci mette ${treeTime(y.co2)} ad assorbirla.` : undefined,
      plant: { stage: plant.stage, health: plant.health, species: plant.species },
    });
  }

  const pageW = width;
  const last = page === pages.length - 1;

  return (
    <Screen bleed style={{ paddingBottom: insets.bottom + 12 }}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        <View style={styles.dots} accessibilityLabel={`Scheda ${page + 1} di ${pages.length}`}>
          {pages.map((_, i) => (
            <View key={i} style={[styles.dot, i <= page && styles.dotOn]} />
          ))}
        </View>
        <RoundButton onPress={() => router.back()} label="Chiudi">
          <CloseIcon size={20} />
        </RoundButton>
      </View>

      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / pageW))}
        style={{ flex: 1 }}
      >
        {pages.map((p, i) => (
          <View key={i} style={{ width: pageW, paddingHorizontal: 16 }}>
            {p}
          </View>
        ))}
      </ScrollView>

      <View style={styles.bottom}>
        {y.trips > 0 && last ? (
          <PrimaryButton label="Condividi il tuo anno" icon={<ShareIcon size={18} color={C.onStrong} />} onPress={share} />
        ) : y.trips > 0 ? (
          <Text style={styles.hint}>Scorri per la scheda successiva</Text>
        ) : (
          <GhostButton label="Torna indietro" onPress={() => router.back()} />
        )}
      </View>
      <ShareSheet data={sharing} onClose={() => setSharing(null)} />
    </Screen>
  );
}

function storyPages(y: YearSummary): ReactNode[] {
  const out: ReactNode[] = [
    <Card key="intro" color={C.lime} ink={C.ink}>
      <Text style={[styles.caption, { color: C.onLime }]}>Il tuo {y.year} con Vado</Text>
      {y.carFreeMeters >= 10000 ? (
        <CountUp value={Math.round(y.carFreeMeters / 1000)} style={[styles.huge, { color: C.ink }]} />
      ) : (
        <Text style={[styles.huge, { color: C.ink }]}>{(y.carFreeMeters / 1000).toFixed(1).replace('.', ',')}</Text>
      )}
      <Text style={[styles.unit, { color: C.ink }]}>km senza auto</Text>
      <Text style={[styles.body, { color: C.onLime }]}>
        In {y.trips} {y.trips === 1 ? 'tragitto' : 'tragitti'}, dal {y.firstDay ? dateLabel(dayTs(y.firstDay)).toLowerCase() : ''}. Hai fatto {y.points} punti.
      </Text>
    </Card>,
    <Card key="co2" color={C.mint} ink={C.onMint}>
      <Text style={[styles.caption, { color: C.onMintDim }]}>CO₂ che non hai emesso</Text>
      <Text style={[styles.big, { color: C.onMint }]}>{formatCo2(y.co2)}</Text>
      <View style={styles.forest}>
        {Array.from({ length: Math.max(1, Math.min(12, Math.floor(y.treeDays / 7))) }, (_, i) => (
          <Tree key={i} species={(['pino', 'leccio', 'cipresso', 'ulivo', 'platano'] as const)[i % 5]} size={44} />
        ))}
      </View>
      <Text style={[styles.body, { color: C.onMintDim }]}>
        Un albero adulto ci mette {treeTime(y.co2)} ad assorbirla.
        {y.treeDays >= 14 ? ` Ogni albero qui sopra è una settimana del suo lavoro${y.treeDays >= 13 * 7 ? ' (fino a 12)' : ''}.` : ''}
      </Text>
    </Card>,
    <Card key="euro" color={C.coralSoft} ink={C.onCoral}>
      <Text style={[styles.caption, { color: C.onCoralDim }]}>Benzina che non hai comprato</Text>
      <Text style={[styles.big, { color: C.onCoral }]}>{formatEuros(y.euros)}</Text>
      <Text style={[styles.body, { color: C.onCoralDim }]}>
        Stima: i litri che avrebbe bruciato un&apos;auto media italiana per quei km, al prezzo medio della benzina di {PETROL_PRICE_DATE}. Senza contare usura, parcheggio e biglietti dei mezzi.
      </Text>
    </Card>,
  ];
  if (y.favorite) {
    const mode = getMode(y.favorite.mode);
    out.push(
      <Card key="mezzo" color={C.card} ink={C.text}>
        <Text style={[styles.caption, { color: C.dim }]}>Il tuo mezzo dell&apos;anno</Text>
        <ShapeBadge shape="cookie12" color={C.lime} size={150}>
          <ModeIcon mode={y.favorite.mode} size={64} color={C.ink} />
        </ShapeBadge>
        <Text style={[styles.big, { color: C.text }]}>{mode.label}</Text>
        <Text style={[styles.body, { color: C.dim }]}>
          {km(y.favorite.meters)}, il {Math.round(y.favorite.share * 100)}% dei tuoi km senza auto.
        </Text>
      </Card>,
    );
  }
  if (y.bestMonth !== null) {
    const top = Math.max(...y.monthMeters);
    out.push(
      <Card key="mese" color={C.card} ink={C.text}>
        <Text style={[styles.caption, { color: C.dim }]}>Il tuo mese migliore</Text>
        <Text style={[styles.big, { color: C.text }]}>{MONTHS[y.bestMonth].charAt(0).toUpperCase() + MONTHS[y.bestMonth].slice(1)}</Text>
        <Text style={[styles.body, { color: C.dim }]}>{km(y.monthMeters[y.bestMonth])} senza auto.</Text>
        <View style={styles.months} accessible accessibilityLabel="Km senza auto per mese">
          {y.monthMeters.map((m, i) => (
            <View key={i} style={styles.monthCol}>
              <View style={[styles.monthBar, { height: m > 0 ? Math.max(8, (m / top) * 140) : 4, backgroundColor: i === y.bestMonth ? C.coral : m > 0 ? C.lime : C.tonal }]} />
              <Text style={[styles.monthLabel, i === y.bestMonth && { color: C.text, fontFamily: F.bold }]}>{INITIALS[i]}</Text>
            </View>
          ))}
        </View>
      </Card>,
    );
  }
  out.push(
    <Card key="giorni" color={C.deep} ink={C.onInk} outlined>
      <Text style={[styles.caption, { color: C.onInkDim }]}>Giorni senza auto</Text>
      <CountUp value={y.activeDays} style={[styles.huge, { color: C.lime }]} />
      <Text style={[styles.body, { color: C.onInkDim }]}>
        La serie più lunga: {y.longestStreak} {y.longestStreak === 1 ? 'giorno' : 'giorni di fila'}.
        {y.bestDay ? ` Il giorno migliore, ${dateLabel(dayTs(y.bestDay.day)).toLowerCase()}, con ${y.bestDay.points} punti.` : ''}
      </Text>
      <View style={styles.sprout}>
        <Sprout size={120} stage="piantina" ground={false} crop />
      </View>
    </Card>,
  );
  return out;
}

function Empty({ year }: { year: number }) {
  return (
    <Card color={C.card} ink={C.text}>
      <Text style={[styles.caption, { color: C.dim }]}>Il tuo {year} con Vado</Text>
      <Text style={[styles.big, { color: C.text }]}>Ancora nessun tragitto</Text>
      <Text style={[styles.body, { color: C.dim }]}>Fai il primo con Parti: qui troverai km, CO₂ ed euro risparmiati dell&apos;anno.</Text>
    </Card>
  );
}

function Card({ color, children, outlined = false }: { color: string; ink: string; children: ReactNode; outlined?: boolean }) {
  // Il bordo serve alla scheda scura quando anche il fondo è scuro (tema scuro e di stagione).
  return <View style={[styles.card, { backgroundColor: color }, outlined && { borderWidth: 2, borderColor: C.tonal }]}>{children}</View>;
}

function dayTs(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  dots: { flex: 1, flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: C.tonal },
  dotOn: { backgroundColor: C.text },
  card: { flex: 1, borderRadius: 40, padding: 26, gap: 10, justifyContent: 'center', overflow: 'hidden' },
  caption: { fontFamily: F.semi, fontSize: 16 },
  huge: { fontFamily: F.displayBold, fontSize: 120, lineHeight: 128, letterSpacing: -4 },
  big: { fontFamily: F.displayBold, fontSize: 46, lineHeight: 52, letterSpacing: -1 },
  unit: { fontFamily: F.bold, fontSize: 24, marginTop: -10 },
  body: { fontFamily: F.medium, fontSize: 16, lineHeight: 23 },
  forest: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginVertical: 6 },
  months: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 170, marginTop: 10 },
  monthCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  monthBar: { width: '100%', borderRadius: 8 },
  monthLabel: { fontFamily: F.medium, fontSize: 12, color: C.dim },
  sprout: { position: 'absolute', right: 12, bottom: 8, opacity: 0.9 },
  bottom: { paddingHorizontal: 16, paddingTop: 12, minHeight: 64, justifyContent: 'center' },
  hint: { fontFamily: F.semi, fontSize: 14, color: C.dim, textAlign: 'center' },
});
