import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius } from '@/components/ui';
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
              { backgroundColor: selected ? info.color : info.tint, borderColor: info.color },
              selected && styles.selected,
              pressed && styles.pressed,
            ]}>
            {selected ? (
              <Text style={[styles.check, { color: info.textOn }]}>✓</Text>
            ) : (
              <View style={[styles.dot, { backgroundColor: info.color }]} />
            )}
            <Text style={[styles.text, { color: selected ? info.textOn : '#0F172A' }]}>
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
    borderRadius: radius.md,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  selected: { borderWidth: 0 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  dot: { width: 12, height: 12, borderRadius: 6 },
  check: { fontSize: 18, fontWeight: '900' },
  text: { fontSize: 18, fontWeight: '700' },
});
