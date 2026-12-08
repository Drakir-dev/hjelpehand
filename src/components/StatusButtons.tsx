import { Pressable, StyleSheet, Text, View } from 'react-native';

import { STATUS_INFO, STATUS_ORDER } from '@/config/statuses';
import type { Status } from '@/lib/workDay';

type Props = { current: Status | null; onSelect: (s: Status) => void };

/** Fire store knapper. Den valgte er fylt med farge og har hake. */
export function StatusButtons({ current, onSelect }: Props) {
  return (
    <View style={styles.grid}>
      {STATUS_ORDER.map((s) => {
        const info = STATUS_INFO[s];
        const selected = current === s;
        return (
          <Pressable
            key={s}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(s)}
            style={({ pressed }) => [
              styles.button,
              { borderColor: info.color },
              selected && { backgroundColor: info.color },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.text, { color: selected ? info.textOn : '#1A1A1A' }]}>
              {selected ? '✓ ' : ''}
              {info.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  button: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 64,
    borderWidth: 3,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
  },
  pressed: { opacity: 0.7 },
  text: { fontSize: 20, fontWeight: '700' },
});
