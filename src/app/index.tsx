/** Schermata "Oggi": punti del giorno, obiettivo e tragitti fatti. */
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatCo2, legCo2, tripCo2 } from '../core/co2';
import { candies, candyOpen } from '../core/halloween';
import { isHalloweenSeason } from '../core/look';
import { appName } from '../core/health';
import { getMode } from '../core/modes';
import { missionsOf, streakState } from '../core/game';
import { DAILY_GOAL, dayKey, summarizeDay, type Trip } from '../core/scoring';
import { formatEuros } from '../core/money';
import { yearRecapFor, yearSummary } from '../core/year';
import { connectHealth, refreshHealth, type HealthState } from '../health/sync';
import { openHealthSettings } from '../health/connect';
import { applyReminders } from '../reminders/schedule';
import { newerVersion } from '../update/check';
import type { Latest } from '../core/update';
import { updateWidget } from '../widget/update';
import { social } from '../social';
import { deleteTrip, loadTrips } from '../storage/trips';
import { welcomeSeen } from '../storage/welcome';
import { useActiveTrip } from '../tracking/store';
import { restoreTracking } from '../tracking/tracker';
import { currentLeg } from '../tracking/tripState';
import { dateLabel, integer, km } from '../ui/format';
import { BottomNav, NAV_SPACE } from '../ui/BottomNav';
import { FreezeShield, MissionsCard } from '../ui/Game';
import { Group, SectionTitle, ShapeBadge } from '../ui/expressive';
import { PageTitle } from '../ui/Hero';
import { ChevronIcon, FlameIcon, GearIcon, HeartIcon, PlusIcon } from '../ui/Icons';
import { BonusRow, GhostButton, LegRow, ModeBadge, Panel, Screen, text } from '../ui/parts';
import { Sprout } from '../ui/Sprout';
import { Bats, CandyCard } from '../ui/Halloween';
import { Snow } from '../ui/Natale';
import { C, F, HALLOWEEN_ON, NATALE_ON, R } from '../ui/theme';
import { usePlant } from '../ui/usePlant';
import { WavyRing } from '../ui/Wavy';

export default function Oggi() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [update, setUpdate] = useState<Latest | null>(null);
  const [health, setHealth] = useState<HealthState | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [healthProblem, setHealthProblem] = useState<string | null>(null);
  const active = useActiveTrip();
  // L'ora si aggiorna a ogni ritorno sulla schermata, non a ogni ridisegno.
  const [now, setNow] = useState(() => Date.now());

  const applyHealth = useCallback((state: HealthState) => {
    setHealth(state);
    if (state.imported.length > 0) {
      const points = state.imported.reduce((sum, t) => sum + t.total, 0);
      const count = state.imported.length;
      setHealthNote(`${count === 1 ? 'Importata 1 attività' : `Importate ${count} attività`}: +${points} punti`);
      loadTrips().then(setTrips);
    }
  }, []);

  async function connect() {
    setConnecting(true);
    setHealthNote(null);
    setHealthProblem(null);
    try {
      const state = await connectHealth(Date.now());
      applyHealth(state);
      if (!state.connected) setHealthProblem('Collegamento non attivato: non è stato concesso nessun permesso.');
    } finally {
      setConnecting(false);
    }
  }

  // Ricarica lo storico ogni volta che si torna su questa schermata.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      setNow(Date.now());
      loadTrips().then((loaded) => {
        if (alive) setTrips(loaded);
      });
      // I punti dei tragitti nuovi vanno al server della classifica, se c'è un
      // profilo: così gli altri li vedono senza che si debba aprire la classifica.
      social.sync(Date.now()).catch(() => undefined);
      // Il promemoria della pianta si sposta in avanti a ogni apertura.
      applyReminders(Date.now()).catch(() => undefined);
      updateWidget(Date.now()).catch(() => undefined);
      // Se Connessione Salute è collegata, si leggono i passi di oggi e le
      // attività nuove. Succede solo qui, ad app aperta.
      refreshHealth(Date.now())
        .then((state) => {
          if (alive) applyHealth(state);
        })
        .catch(() => undefined);
      return () => {
        alive = false;
      };
    }, [applyHealth]),
  );

  // Una volta per apertura si guarda se è uscita una versione più nuova.
  useEffect(() => {
    let alive = true;
    newerVersion()
      .then((latest) => {
        if (alive) setUpdate(latest);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Se l'app era stata chiusa a tragitto aperto, lo si recupera.
  useEffect(() => {
    restoreTracking().catch(() => undefined);
  }, []);

  // Al primo avvio, senza tragitti, si apre la presentazione.
  useEffect(() => {
    Promise.all([welcomeSeen(), loadTrips()])
      .then(([seen, list]) => {
        if (!seen && list.length === 0) router.push('/benvenuto');
      })
      .catch(() => undefined);
  }, []);

  const today = summarizeDay(trips, dayKey(now));
  const serie = streakState(trips, now);
  const days = serie.days;
  const missions = missionsOf(trips, dayKey(now));
  // Da dicembre a gennaio: il riepilogo dell'anno, se nell'anno c'è almeno un tragitto senza auto.
  const recapYear = yearRecapFor(now);
  const recapAll = recapYear ? yearSummary(trips, recapYear) : null;
  const recap = recapAll && recapAll.carFreeMeters > 0 ? recapAll : null;
  const rows = today.trips.flatMap((trip) => [
    ...trip.legs.map((leg, i) => ({
      key: `${trip.id}-${i}`,
      trip,
      leg,
      bonus: 0,
      caption:
        trip.source === 'salute' ? `Registrato da ${appName(trip.sourceApp)}` : trip.source === 'metro' || trip.source === 'bus' ? 'Registrato a posteriori' : undefined,
    })),
    ...(trip.bonus > 0 ? [{ key: `${trip.id}-bonus`, trip, leg: null, bonus: trip.bonus, caption: undefined }] : []),
  ]);
  const healthSteps = health?.connected ? health.todaySteps : null;
  // Sotto la CO₂: i passi se ci sono, altrimenti i km senza auto (uno zero grande non dice niente).
  const stepsShown = healthSteps ?? today.steps;
  const second =
    // Con Connessione Salute collegata i passi del giorno si mostrano sempre: è un dato del telefono, anche se zero.
    healthSteps != null || stepsShown > 0
      ? { label: healthSteps != null ? 'passi oggi' : 'passi nei tragitti', value: integer(stepsShown) }
      : { label: 'km senza auto', value: (today.carFreeMeters / 1000).toFixed(1).replace('.', ',') };
  // I punti oltre l'obiettivo valgono come gli altri (classifica, sfide): l'anello fa un secondo giro.
  const extra = Math.max(0, today.points - DAILY_GOAL);
  const todayCo2 = today.trips.reduce((sum, t) => sum + tripCo2(t), 0);
  const plant = usePlant(trips, now);

  /** Pressione lunga su un tratto: si cancella il tragitto intero, dopo conferma. */
  /** Pressione lunga su un tratto: segnalarlo o cancellarlo. */
  function askAction(trip: Trip) {
    Alert.alert('Questo tragitto', 'Cosa vuoi fare?', [
      { text: 'Annulla', style: 'cancel' },
      ...(trip.source === 'salute' ? [] : [{ text: 'Segnala che è sbagliato', onPress: () => router.push({ pathname: '/segnala', params: { id: trip.id } }) }]),
      { text: 'Cancella', style: 'destructive', onPress: () => askDelete(trip) },
    ]);
  }

  function askDelete(trip: Trip) {
    const what = trip.legs.length > 1 ? `questo tragitto (${trip.legs.length} tratti)` : 'questo tragitto';
    Alert.alert('Cancellare il tragitto?', `Si tolgono ${what} e i suoi ${trip.total} punti, anche dalla classifica. Non si può annullare.`, [
      { text: 'Annulla', style: 'cancel' },
      {
        text: 'Cancella',
        style: 'destructive',
        onPress: async () => {
          await deleteTrip(trip.id);
          setTrips(await loadTrips());
          social.forget([trip.id], Date.now()).catch(() => undefined);
        },
      },
    ]);
  }

  return (
    <Screen bleed>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        <PageTitle
          caption={dateLabel(now)}
          title="Oggi"
          right={
            <View style={styles.headerRight}>
            <Pressable onPress={() => router.push('/impostazioni')} accessibilityRole="button" accessibilityLabel="Impostazioni" hitSlop={6} style={styles.gear}>
              <GearIcon size={22} />
            </Pressable>
            <Pressable onPress={() => router.push('/bosco')} accessibilityRole="button" accessibilityLabel="Il tuo germoglio e il bosco" hitSlop={6}>
              <ShapeBadge shape="cookie12" color={C.mint} size={60}>
                <Sprout size={54} stage={plant.stage} health={plant.health} species={plant.species} ground={false} crop />
              </ShapeBadge>
            </Pressable>
            </View>
          }
        />

        <View style={styles.body}>
          {update ? (
            <Pressable
              onPress={() => Linking.openURL(update.apk).catch(() => undefined)}
              accessibilityRole="button"
              accessibilityLabel="C'è una versione nuova: tocca per scaricarla"
              style={({ pressed }) => [styles.update, pressed && { opacity: 0.9 }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.updateTitle}>C&apos;è una versione nuova</Text>
                <Text style={styles.updateText}>Tocca per scaricarla, poi apri il file per installarla. I tuoi dati restano.</Text>
              </View>
              <ChevronIcon size={16} color={C.ink} />
            </Pressable>
          ) : null}

          <View style={styles.hero}>
            <View style={styles.glow} pointerEvents="none" />
            {HALLOWEEN_ON ? (
              <View style={styles.bats} pointerEvents="none">
                <Bats />
              </View>
            ) : null}
            {NATALE_ON ? (
              <View style={styles.bats} pointerEvents="none">
                <Snow />
              </View>
            ) : null}
            <View
              style={styles.ring}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={
                extra > 0 ? `Obiettivo di oggi superato: ${today.points} punti, ${extra} oltre gli ${DAILY_GOAL}` : `Obiettivo di oggi: ${today.points} di ${DAILY_GOAL} punti`
              }
            >
              <WavyRing size={196} ratio={today.points / DAILY_GOAL} color={C.ink} track="rgba(26, 29, 20, 0.14)" stroke={11} />
              <View style={styles.ringText}>
                <Text style={styles.heroPoints} adjustsFontSizeToFit numberOfLines={1}>
                  {today.points}
                </Text>
                {extra > 0 ? (
                  <View style={styles.extra}>
                    <Text style={styles.extraText}>+{extra} oltre l&apos;obiettivo</Text>
                  </View>
                ) : (
                  <Text style={styles.heroLabel}>di {DAILY_GOAL} punti</Text>
                )}
              </View>
            </View>
            <View style={styles.heroSide}>
              <View
                style={styles.streak}
                accessible
                accessibilityLabel={`${days > 0 ? `Serie di ${days} giorni` : 'Nessuna serie in corso'}, ${serie.freezes} salvaserie`}
              >
                <FlameIcon size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.streakValue}>{days}</Text>
                  <Text style={styles.streakLabel}>{days === 1 ? 'giorno di fila' : 'giorni di fila'}</Text>
                </View>
                <View style={styles.shields}>
                  <FreezeShield on={serie.freezes >= 1} />
                  <FreezeShield on={serie.freezes >= 2} />
                </View>
              </View>
              <Pressable
                onPress={() => router.push('/bosco')}
                accessibilityRole="button"
                accessibilityLabel={`CO₂ evitata oggi ${formatCo2(todayCo2)}, ${second.value} ${second.label}`}
                style={({ pressed }) => [styles.steps, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.stepsLabel}>CO₂ evitata oggi</Text>
                <Text style={styles.stepsValue} adjustsFontSizeToFit numberOfLines={1}>
                  {formatCo2(todayCo2)}
                </Text>
                <View style={styles.stepsLine} />
                <Text style={styles.stepsLabel}>{second.label}</Text>
                <Text style={styles.stepsValueSmall} adjustsFontSizeToFit numberOfLines={1}>
                  {second.value}
                </Text>
              </Pressable>
            </View>
          </View>

          {serie.savedYesterday ? (
            <View style={styles.saved} accessibilityRole="alert">
              <FreezeShield on size={20} />
              <Text style={styles.savedText}>Ieri non ti sei mosso, ma un salvaserie ha tenuto viva la serie. Oggi tocca a te.</Text>
            </View>
          ) : null}

          {active ? (
            <Pressable onPress={() => router.push('/in-corso')} accessibilityRole="button" style={({ pressed }) => [styles.activeBanner, pressed && { opacity: 0.9 }]}>
              <ModeBadge mode={currentLeg(active).mode} />
              <View style={{ flex: 1 }}>
                <Text style={styles.activeTitle}>Tragitto in corso</Text>
                <Text style={styles.activeDetail}>{getMode(currentLeg(active).mode).label}: tocca per riaprirlo</Text>
              </View>
            </Pressable>
          ) : null}

          <SectionTitle title="Tragitti di oggi" />
          {rows.length === 0 ? (
            <View style={styles.empty}>
              <Sprout size={88} stage="seme" />
              <Text style={[text.body, { textAlign: 'center' }]}>
                Ancora nessun tragitto. Tocca Parti in basso, scegli come ti muovi e premi Avvia: punti e CO₂ arrivano a fine percorso.
              </Text>
            </View>
          ) : (
            <Group>
              {rows.map((row) => (
                <Pressable key={row.key} onLongPress={() => askAction(row.trip)} delayLongPress={450} accessibilityHint="Tieni premuto per segnalarlo o cancellarlo">
                  {row.leg ? (
                    <LegRow leg={row.leg} caption={row.caption} co2={legCo2(row.leg) > 0 ? `${formatCo2(legCo2(row.leg))} di CO₂ evitata` : undefined} />
                  ) : (
                    <BonusRow points={row.bonus} />
                  )}
                </Pressable>
              ))}
            </Group>
          )}

          {!active ? (
            <Pressable onPress={() => router.push('/dimenticato')} accessibilityRole="button" style={({ pressed }) => [styles.forgot, pressed && { opacity: 0.85 }]}>
              <View style={styles.forgotIcon}>
                <PlusIcon size={20} color={C.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.forgotTitle}>Viaggio non registrato?</Text>
                <Text style={text.small}>Aggiungi metro, bus o tram fatti oggi senza avviare Vado</Text>
              </View>
              <ChevronIcon size={16} />
            </Pressable>
          ) : null}

          {rows.length > 0 ? <Text style={[text.small, styles.hint]}>Tieni premuto un tragitto per segnalarlo o cancellarlo.</Text> : null}

          {recap ? (
            <Pressable
              onPress={() => router.push({ pathname: '/anno', params: { anno: String(recap.year) } })}
              accessibilityRole="button"
              accessibilityLabel={`Il tuo ${recap.year} con Vado`}
              style={({ pressed }) => [styles.recap, pressed && { transform: [{ scale: 0.98 }] }]}
            >
              <ShapeBadge shape="cookie12" color={C.lime} size={64}>
                <Text style={styles.recapYear}>{String(recap.year).slice(2)}</Text>
              </ShapeBadge>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.recapTitle}>Il tuo {recap.year} con Vado</Text>
                <Text style={styles.recapText}>
                  {km(recap.carFreeMeters)} senza auto, {formatEuros(recap.euros)} di benzina risparmiati. Sfoglia il tuo anno.
                </Text>
              </View>
              <ChevronIcon size={16} color={C.lime} />
            </Pressable>
          ) : null}

          <MissionsCard missions={missions} />

          {isHalloweenSeason(now) ? <CandyCard count={candies(trips, now)} open={candyOpen(now)} onPress={() => router.push('/classifica')} /> : null}

          {health && health.status !== 'non-disponibile' ? (
            <Panel style={styles.health}>
              <View style={styles.healthHead}>
                <View style={[styles.healthIcon, health.connected && { backgroundColor: C.lime }]}>
                  <HeartIcon size={20} color={health.connected ? C.ink : C.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.healthTitle} accessibilityRole="header">
                    Connessione Salute
                  </Text>
                  <Text style={text.small}>
                    {health.status === 'da-aggiornare'
                      ? 'Da aggiornare dal Play Store prima di poterla collegare.'
                      : health.connected
                        ? "Collegata: passi e attività vengono letti quando apri l'app."
                        : 'Non collegata'}
                  </Text>
                </View>
              </View>

              {health.status === 'disponibile' && !health.connected ? (
                <>
                  <Text style={text.body}>
                    Collegala per confermare i tratti a piedi anche a schermo spento e per ricevere punti da camminate, corse e giri
                    in bici registrati da altre app o dall&apos;orologio.
                  </Text>
                  <GhostButton label={connecting ? 'Collego…' : 'Collega'} onPress={connect} />
                </>
              ) : null}

              {healthNote ? (
                <Text style={styles.healthNote} accessibilityRole="alert">
                  {healthNote}
                </Text>
              ) : null}
              {healthProblem ? (
                <Text style={[styles.healthNote, { color: C.alert }]} accessibilityRole="alert">
                  {healthProblem}
                </Text>
              ) : null}

              <View style={styles.healthLinks}>
                {health.connected ? (
                  <Pressable onPress={openHealthSettings} accessibilityRole="button" style={styles.healthLink} hitSlop={6}>
                    <Text style={styles.healthLinkText}>Gestisci i permessi</Text>
                    <ChevronIcon size={14} color={C.text} />
                  </Pressable>
                ) : null}
                <Pressable onPress={() => router.push('/riservatezza')} accessibilityRole="button" style={styles.healthLink} hitSlop={6}>
                  <Text style={styles.healthLinkText}>Come usiamo questi dati</Text>
                  <ChevronIcon size={14} color={C.text} />
                </Pressable>
              </View>
            </Panel>
          ) : null}


        </View>
      </ScrollView>

      <BottomNav current="oggi" tripActive={!!active} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  shields: { gap: 3 },
  update: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.lime, borderRadius: R.card, paddingVertical: 14, paddingHorizontal: 18 },
  updateTitle: { fontFamily: F.bold, fontSize: 16, color: C.ink },
  updateText: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.ink },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.deep, borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14 },
  savedText: { flex: 1, fontFamily: F.semi, fontSize: 13.5, lineHeight: 18, color: '#E6F4FF' },
  forgot: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.card, backgroundColor: C.card, borderWidth: 2, borderColor: C.tonal, borderStyle: 'dashed' },
  forgotIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  forgotTitle: { fontFamily: F.bold, fontSize: 15.5, color: C.text },
  scroll: { paddingBottom: NAV_SPACE },
  recap: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.deep, borderRadius: R.card, padding: 14, paddingRight: 18 },
  recapYear: { fontFamily: F.displayBold, fontSize: 22, color: C.ink },
  recapTitle: { fontFamily: F.displayBold, fontSize: 19, color: C.lime },
  recapText: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 18, color: C.onInkDim },
  body: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  bats: { position: 'absolute', left: 6, top: 4, opacity: 0.85 },
  glow: { position: 'absolute', width: 280, height: 280, borderRadius: 140, left: -80, top: -110, backgroundColor: 'rgba(255, 255, 255, 0.12)' },
  hero: { overflow: 'hidden', backgroundColor: C.hero, borderRadius: R.hero, padding: 12, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ring: { width: 196, height: 196, alignItems: 'center', justifyContent: 'center' },
  ringText: { position: 'absolute', left: 30, right: 30, alignItems: 'center' },
  heroPoints: { fontFamily: F.displayBold, fontSize: 68, lineHeight: 74, letterSpacing: -2, color: C.ink },
  heroLabel: { fontFamily: F.semi, fontSize: 14, color: C.ink, marginTop: -2 },
  heroSide: { flex: 1, gap: 10 },
  extra: { marginTop: 2, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: C.strong, justifyContent: 'center' },
  extraText: { fontFamily: F.bold, fontSize: 12, color: C.onStrong },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.deep,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 8,
    padding: 14,
    gap: 10,
  },
  streakValue: { fontFamily: F.displayBold, fontSize: 30, lineHeight: 34, color: C.lime },
  streakLabel: { fontFamily: F.medium, fontSize: 12, color: '#E9F8C7' },
  steps: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomLeftRadius: 28,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  stepsLabel: { fontFamily: F.semi, fontSize: 12, color: C.onLime },
  stepsValue: { fontFamily: F.displayBold, fontSize: 24, lineHeight: 28, color: C.ink },
  stepsValueSmall: { fontFamily: F.displayBold, fontSize: 18, lineHeight: 22, color: C.ink },
  stepsLine: { height: 1, backgroundColor: 'rgba(26, 29, 20, 0.14)', marginVertical: 4 },
  activeBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.card, backgroundColor: C.coral },
  activeTitle: { fontFamily: F.bold, fontSize: 17, color: C.onCoral },
  activeDetail: { fontFamily: F.medium, fontSize: 13, color: C.onCoral },
  health: { gap: 12, marginTop: 8 },
  healthHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  healthIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: C.tonal, alignItems: 'center', justifyContent: 'center' },
  healthTitle: { fontFamily: F.bold, fontSize: 17, color: C.text },
  healthNote: { fontFamily: F.bold, fontSize: 14, lineHeight: 20, color: C.teal },
  healthLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 8 },
  healthLink: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  healthLinkText: { fontFamily: F.semi, fontSize: 13, color: C.text, textDecorationLine: 'underline' },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 18, paddingHorizontal: 16, backgroundColor: C.card, borderRadius: R.card },
  reset: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 16 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  gear: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.tonal, alignItems: 'center', justifyContent: 'center' },
  hint: { textAlign: 'center', marginTop: -2 },
});
