/**
 * Anelli che si allargano e svaniscono, come un'onda radar: segnalano "sto
 * cercando" e "sei qui". Fermi se il telefono chiede meno animazioni.
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { prefersReducedMotion } from './motion';

export function Pulse({ size, color, rings = 2, period = 2200, style }: { size: number; color: string; rings?: number; period?: number; style?: StyleProp<ViewStyle> }) {
  const [values] = useState(() => Array.from({ length: rings }, () => new Animated.Value(0)));

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay((period / rings) * i),
          Animated.timing(v, { toValue: 1, duration: period, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [values, period, rings]);

  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      {values.map((v, i) => (
        <Animated.View
          key={i}
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: size / 2,
              backgroundColor: color,
              opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }],
            },
          ]}
        />
      ))}
    </View>
  );
}
