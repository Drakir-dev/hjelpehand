import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PLACES } from '@/config/places';

type Props = { current: string | null; onSelect: (id: string) => void };

export function PlaceButtons({ current, onSelect }: Props) {
  return (
    <View style={styles.row}>
      {PLACES.map((p) => {
        const selected = current === p.id;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(p.id)}
            style={({ pressed }) => [
              styles.chip,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.text, selected && styles.selectedText]}>
              {selected ? '✓ ' : ''}
              {p.navn}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#B8B8B8',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  selected: { backgroundColor: '#1A1A1A', borderColor: '#1A1A1A' },
  pressed: { opacity: 0.7 },
  text: { fontSize: 17, color: '#1A1A1A', fontWeight: '600' },
  selectedText: { color: '#FFFFFF' },
});
