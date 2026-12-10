import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BigButton, colors, radius } from '@/components/ui';
import { roomText, splitRoom, withRoom } from '@/config/places';
import { MAX_PLACE_NAME, isValidPlaceName, type Place } from '@/lib/places';
import { font } from '@/config/typography';

type Props = {
  places: Place[];
  current: string | null;
  onSelect: (id: string) => void;
  onAdd: (name: string) => Promise<void>;
  /**
   * Vis romvalg (01–20) for postene. Av i «Hvor er du?» i toppen: rom endrer seg hele tiden
   * på post, så rommet velges heller når man ber om hjelp eller i Min plan (Rikard 10. des).
   */
  rooms?: boolean;
  /**
   * Bare disse stedene vises først; resten ligger under «Flere steder» (Rikard 10. des:
   * lista i «Be om hjelp» ble for lang). Uten denne vises alle.
   */
  shortIds?: string[];
};

export function PlaceButtons({ places, current, onSelect, onAdd, rooms = true, shortIds }: Props) {
  const [adding, setAdding] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickRoom, setPickRoom] = useState(false);
  const { base: currentBase, room: currentRoom } = splitRoom(current ?? '');
  const currentPlace = places.find((p) => p.id === currentBase);
  const roomCount = rooms ? (currentPlace?.rom ?? 0) : 0;
  // Romvalg vises rett etter at man har valgt en post, og når man trykker «Endre rom».
  const showRooms = roomCount > 0 && (currentRoom === null || pickRoom);

  const hidden = shortIds && !showAll ? places.filter((p) => !shortIds.includes(p.id)) : [];
  const shown = hidden.length > 0 ? places.filter((p) => shortIds!.includes(p.id)) : places;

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
        {shown.map((p) => {
          const selected = currentBase === p.id;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              aria-selected={selected}
              onPress={() => {
                setPickRoom(false);
                onSelect(p.id);
              }}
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
        {hidden.length > 0 && (
          <Pressable
            accessibilityRole="button"
            aria-expanded={false}
            accessibilityLabel={`Flere steder (${hidden.length})`}
            onPress={() => setShowAll(true)}
            style={({ pressed }) => [styles.chip, styles.moreChip, pressed && styles.pressed]}>
            <Text style={[styles.text, styles.addText]}>Flere steder ▾</Text>
          </Pressable>
        )}
        {!adding && hidden.length === 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={({ pressed }) => [styles.chip, styles.addChip, pressed && styles.pressed]}>
            <Text style={[styles.text, styles.addText]}>+ Nytt sted</Text>
          </Pressable>
        )}
      </View>

      {roomCount > 0 && !showRooms && currentRoom !== null && (
        <View style={styles.roomLine}>
          <Text style={styles.roomNow}>
            {currentPlace?.navn} · {roomText(currentRoom)}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPickRoom(true)}
            style={({ pressed }) => [styles.roomChange, pressed && styles.pressed]}>
            <Text style={styles.addText}>Endre rom</Text>
          </Pressable>
        </View>
      )}

      {showRooms && (
        <View style={styles.roomBox}>
          <Text style={styles.hint}>Rom på {currentPlace?.navn} (frivillig)</Text>
          <View style={styles.roomGrid}>
            {Array.from({ length: roomCount }, (_, i) => i + 1).map((n) => {
              const selected = currentRoom === n;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  accessibilityLabel={`Rom ${n}`}
                  aria-selected={selected}
                  onPress={() => {
                    setPickRoom(false);
                    onSelect(withRoom(currentBase, n));
                  }}
                  style={({ pressed }) => [
                    styles.room,
                    selected && styles.selected,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.roomText, selected && styles.selectedText]}>
                    {String(n).padStart(2, '0')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {currentRoom !== null && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setPickRoom(false);
                onSelect(currentBase);
              }}
              style={({ pressed }) => [styles.roomChange, pressed && styles.pressed]}>
              <Text style={styles.addText}>Uten rom</Text>
            </Pressable>
          )}
        </View>
      )}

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

/**
 * Én rad med romknapper som kan rulles sidelengs: «Uten rom · 01 · 02 …». Brukes i Send-trinnet
 * ved «Be om hjelp», så rommet velges med ett trykk akkurat når hjelperen trenger det.
 */
export function RoomRow({
  places,
  current,
  onSelect,
  label,
}: {
  places: Place[];
  current: string;
  onSelect: (id: string) => void;
  /** Liten overskrift over raden (valgfri). */
  label?: string;
}) {
  const { base, room } = splitRoom(current);
  const count = places.find((p) => p.id === base)?.rom ?? 0;
  if (count === 0) return null;
  const choices: (number | null)[] = [null, ...Array.from({ length: count }, (_, i) => i + 1)];
  const row = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.roomRow}
      accessibilityLabel="Velg rom">
      {choices.map((n) => {
        const selected = room === n;
        return (
          <Pressable
            key={n ?? 'ingen'}
            accessibilityRole="button"
            accessibilityLabel={n === null ? 'Uten rom' : `Rom ${n}`}
            aria-selected={selected}
            onPress={() => onSelect(withRoom(base, n))}
            style={({ pressed }) => [
              styles.room,
              styles.roomFixed,
              n === null && styles.roomNone,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}>
            <Text
              style={[n === null ? styles.text : styles.roomText, selected && styles.selectedText]}>
              {n === null ? 'Uten rom' : String(n).padStart(2, '0')}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
  if (!label) return row;
  return (
    <View style={styles.roomBox}>
      <Text style={styles.hint}>{label}</Text>
      {row}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Samme knapp som «Til hvem?» i «Be om hjelp»: hvit med tydelig kant (Rikard 10. des).
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  text: { ...font.body, fontWeight: '700', color: colors.text },
  selectedText: { color: '#FFFFFF' },
  addChip: { borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.card },
  addText: { color: colors.link },
  moreChip: { backgroundColor: colors.card, borderColor: colors.primary },
  addBox: { gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.input },
  warning: {
    ...font.body,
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
    ...font.body,
    backgroundColor: colors.card,
    color: colors.text,
  },
  hint: { ...font.small, color: colors.muted },
  roomBox: { gap: 8 },
  roomGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  room: {
    width: '18%',
    flexGrow: 1,
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.input,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomText: { ...font.heading, color: colors.text },
  roomRow: { gap: 6, paddingVertical: 2 },
  roomFixed: { width: 52, flexGrow: 0 },
  roomNone: { width: 'auto', paddingHorizontal: 14 },
  roomLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roomNow: { ...font.body, fontWeight: '600', color: colors.text },
  roomChange: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  error: { ...font.body, color: colors.danger },
});
