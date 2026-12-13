/** Un numero intero che sale contando fino al valore, invece di comparire già fatto. */
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { useEased } from './motion';

export function CountUp({ value, prefix = '', duration = 900, style }: { value: number; prefix?: string; duration?: number; style?: StyleProp<TextStyle> }) {
  const shown = Math.round(useEased(value, duration));
  return (
    <Text style={style} accessibilityLabel={`${prefix}${value}`}>
      {prefix}
      {shown}
    </Text>
  );
}
