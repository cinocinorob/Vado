/**
 * Barra di navigazione in basso (Material 3 Expressive) con il pulsante per
 * iniziare un tragitto agganciato dentro la barra: così non copre mai le schede
 * della schermata, nemmeno a pagina ferma.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeIcon, PeopleIcon, PersonIcon, PlayIcon } from './Icons';
import { buzz } from './motion';
import { C, F } from './theme';

/** Tre schede: cosa fare oggi, il gioco con gli altri, quello che è tuo. */
export type Section = 'oggi' | 'insieme' | 'io';

const ROUTE = { insieme: '/classifica', io: '/medaglie' } as const;

const BAR = 84;
const FAB = 56;

/** Spazio da lasciare in fondo alle schermate che mostrano la barra. */
export const NAV_SPACE = BAR + 32;

/** `compact` resta per compatibilità: il pulsante sta nella barra e non serve più stringerlo. */
export function BottomNav({ current, tripActive }: { current: Section; tripActive: boolean; compact?: boolean }) {
  const insets = useSafeAreaInsets();

  function go(section: Section) {
    if (section === current) return;
    buzz('tocco');
    // "Oggi" è la base: le altre sezioni le stanno sopra e si chiudono tornando.
    if (section === 'oggi') router.dismissTo('/');
    // Da una sezione all'altra si sostituisce, così "indietro" torna sempre a Oggi.
    else if (current === 'oggi') router.push(ROUTE[section]);
    else router.replace(ROUTE[section]);
  }

  return (
    <View style={[styles.bar, { height: BAR + insets.bottom, paddingBottom: insets.bottom }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        <Tab label="Oggi" active={current === 'oggi'} onPress={() => go('oggi')} icon={(color) => <HomeIcon size={22} color={color} />} />
        <Tab label="Insieme" active={current === 'insieme'} onPress={() => go('insieme')} icon={(color) => <PeopleIcon size={22} color={color} />} />
        <Tab label="Io" active={current === 'io'} onPress={() => go('io')} icon={(color) => <PersonIcon size={22} color={color} />} />
      </View>
      <Pressable
        onPress={() => {
          buzz('tocco');
          router.push(tripActive ? '/in-corso' : '/nuovo');
        }}
        accessibilityRole="button"
        accessibilityLabel={tripActive ? 'Riapri il tragitto in corso' : 'Inizia un tragitto'}
        style={({ pressed }) => [styles.fab, tripActive && styles.fabActive, pressed && styles.pressed]}
      >
        {tripActive ? <View style={styles.live} /> : <PlayIcon size={22} color={C.onCoral} />}
        <Text style={[styles.fabLabel, tripActive && { color: C.lime }]}>{tripActive ? 'In corso' : 'Parti'}</Text>
      </Pressable>
    </View>
  );
}

function Tab({ label, active, onPress, icon }: { label: string; active: boolean; onPress: () => void; icon: (color: string) => React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={label} style={styles.tab}>
      <View style={[styles.indicator, active && styles.indicatorOn]}>{icon(active ? C.ink : C.text)}</View>
      <Text style={[styles.tabLabel, active && styles.tabLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.navBg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 12,
    paddingRight: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    elevation: 8,
    boxShadow: '0px -2px 12px 0px rgba(26, 29, 20, 0.08)',
  },
  tabs: { flex: 1, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  indicator: { width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  indicatorOn: { backgroundColor: C.lime },
  tabLabel: { fontFamily: F.medium, fontSize: 12, color: C.dim },
  tabLabelOn: { fontFamily: F.bold, color: C.text },
  fab: {
    height: FAB,
    paddingLeft: 16,
    paddingRight: 20,
    borderRadius: 20,
    backgroundColor: C.coral,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: -2,
  },
  fabActive: { backgroundColor: C.deep },
  live: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.lime },
  fabLabel: { fontFamily: F.bold, fontSize: 16, color: C.onCoral },
  pressed: { transform: [{ scale: 0.94 }] },
});
