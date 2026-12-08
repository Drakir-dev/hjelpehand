import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, colors } from '@/components/ui';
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
              style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}>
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
          <Text style={styles.warning}>Ikke skriv pasientinformasjon. Bare navn på rom eller sted.</Text>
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
          <BigButton title="Legg til og velg" onPress={save} busy={busy} disabled={name.trim().length < 2} />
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
  wrap: { gap: 10 },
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
  addChip: { borderStyle: 'dashed', borderColor: colors.primary },
  addText: { color: colors.primary },
  addBox: { gap: 10, padding: 12, borderRadius: 12, backgroundColor: '#F5F5F5' },
  warning: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 18,
    backgroundColor: '#FFFFFF',
    color: colors.text,
  },
  hint: { fontSize: 14, color: colors.muted },
  error: { fontSize: 15, color: colors.danger },
});
