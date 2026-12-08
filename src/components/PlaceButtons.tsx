import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, colors, radius } from '@/components/ui';
import { MAX_PLACE_NAME, isValidPlaceName, type Place } from '@/lib/places';

type Props = {
  places: Place[];
  current: string | null;
  onSelect: (id: string) => void;
  onAdd: (name: string) => Promise<void>;
};

export function PlaceButtons({ places, current, onSelect, onAdd }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!isValidPlaceName(name)) {
      setError('Bruk 2–20 tegn: bokstaver, tall, mellomrom, punktum eller bindestrek.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onAdd(name);
      setName('');
      setAdding(false);
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {places.map((p) => {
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
        {!adding && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={({ pressed }) => [styles.chip, styles.addChip, pressed && styles.pressed]}>
            <Text style={[styles.text, styles.addText]}>+ Nytt sted</Text>
          </Pressable>
        )}
      </View>

      {adding && (
        <View style={styles.addBox}>
          <Text style={styles.warning}>
            Ikke skriv pasientinformasjon. Bare navn på rom eller sted.
          </Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="f.eks. Basseng"
            maxLength={MAX_PLACE_NAME}
            autoFocus
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            onSubmitEditing={save}
          />
          <Text style={styles.hint}>Alle i teamet ser og kan velge stedet.</Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <BigButton
            title="Legg til og velg"
            onPress={save}
            busy={busy}
            disabled={name.trim().length < 2}
          />
          <BigButton
            title="Avbryt"
            variant="secondary"
            onPress={() => {
              setAdding(false);
              setName('');
              setError(null);
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    justifyContent: 'center',
    backgroundColor: colors.input,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  text: { fontSize: 16, color: colors.text, fontWeight: '600' },
  selectedText: { color: '#FFFFFF' },
  addChip: { borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: '#FFFFFF' },
  addText: { color: colors.primary },
  addBox: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.input },
  warning: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.warningBg,
    padding: 10,
    borderRadius: radius.sm,
  },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    fontSize: 18,
    backgroundColor: '#FFFFFF',
    color: colors.text,
  },
  hint: { fontSize: 14, color: colors.muted },
  error: { fontSize: 15, color: colors.danger },
});
