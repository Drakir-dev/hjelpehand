// «Ledige nå» (skisse F, Rikard 10. des): runde bilder av kollegene som er ledige, med sted under
// navnet. Trykk på en person = «Spør» (be henne direkte om hjelp). Ruller sidelengs når de er mange.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/components/ui';
import type { Member } from '@/lib/members';
import { placeNameFrom, type Place } from '@/lib/places';
import { font } from '@/config/typography';

type Props = {
  free: Member[];
  places: Place[];
  /** Mangler når jeg ikke kan spørre (egen forespørsel åpen, eller Borte). */
  onAsk?: (m: Member) => void;
};

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

export function FreeNow({ free, places, onAsk }: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.heading} accessibilityRole="header">
        Ledige nå <Text style={styles.count}>· {free.length}</Text>
      </Text>
      <View style={styles.card}>
        {free.length === 0 ? (
          <Text style={styles.empty}>Ingen er ledige akkurat nå.</Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}>
            {free.map((m) => {
              const where = placeNameFrom(places, m.place);
              const body = (
                <>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(m.displayName)}</Text>
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {m.displayName}
                  </Text>
                  <Text style={styles.where} numberOfLines={1}>
                    {where}
                  </Text>
                </>
              );
              return onAsk ? (
                <Pressable
                  key={m.uid}
                  accessibilityRole="button"
                  accessibilityLabel={`Spør ${m.displayName}, ledig i ${where}`}
                  onPress={() => onAsk(m)}
                  style={({ pressed }) => [styles.person, pressed && { opacity: 0.7 }]}>
                  {body}
                </Pressable>
              ) : (
                <View
                  key={m.uid}
                  style={styles.person}
                  accessibilityLabel={`${m.displayName}, ledig i ${where}`}>
                  {body}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  heading: { ...font.title, color: colors.heading },
  count: { ...font.body, fontWeight: '700', color: colors.text3 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  row: { gap: 10 },
  person: { width: 76, alignItems: 'center', gap: 2 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: colors.green,
    backgroundColor: colors.greenTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  avatarText: { ...font.heading, fontWeight: '800', color: colors.green },
  name: { ...font.small, fontWeight: '700', color: colors.text, maxWidth: 76 },
  where: { ...font.label, fontWeight: '500', color: colors.text3, maxWidth: 76 },
  empty: { ...font.body, color: colors.muted },
});
