// Expo Go (bare for Rikard): ingen <select>, så valgene vises som knapper.
// Nettversjonen (Dropdown.web.tsx) bruker telefonens egen nedtrekksliste.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { DropdownProps } from './Dropdown.types';
import { colors, radius } from './ui';
import { font } from '@/config/typography';

export function Dropdown<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: DropdownProps<T>) {
  return (
    <View style={styles.row} accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            aria-selected={on}
            onPress={() => onChange(o.value)}
            style={[styles.chip, on && styles.chipOn]}>
            <Text style={[styles.text, on && styles.textOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: 44,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  text: { ...font.body, fontWeight: '700', color: colors.text },
  textOn: { color: '#FFFFFF' },
});
