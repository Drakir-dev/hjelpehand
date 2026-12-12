// «Ledige nå» (skisse F, Rikard 10. des): runde bilder av kollegene som er ledige, med sted under
// navnet. Trykk på en person åpner kortet med Spør og Ring (Rikard 10. des). Ruller sidelengs.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar, colors } from '@/components/ui';
import type { Member } from '@/lib/members';
import { personHex } from '@/lib/personColor';
import { placeNameFrom, type Place } from '@/lib/places';
import { font } from '@/config/typography';

type Props = {
  free: Member[];
  places: Place[];
  /** Trykk på en person åpner kortet (status, plan, Spør, Ring). */
  onOpen: (m: Member) => void;
};

export function FreeNow({ free, places, onOpen }: Props) {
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
                    <Avatar
                      uid={m.uid}
                      name={m.displayName}
                      color={personHex(m.uid, m.color)}
                      size={46}
                      ring={colors.green}
                    />
                  </View>
                  <Text style={styles.name} numberOfLines={1}>
                    {m.displayName}
                  </Text>
                  <Text style={styles.where} numberOfLines={1}>
                    {where}
                  </Text>
                </>
              );
              return (
                <Pressable
                  key={m.uid}
                  accessibilityRole="button"
                  accessibilityLabel={`${m.displayName}, ledig i ${where}. Åpne.`}
                  onPress={() => onOpen(m)}
                  style={({ pressed }) => [styles.person, pressed && { opacity: 0.7 }]}>
                  {body}
                </Pressable>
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
  avatar: { marginBottom: 2 },
  name: { ...font.small, fontWeight: '700', color: colors.text, maxWidth: 76 },
  where: { ...font.label, fontWeight: '500', color: colors.text3, maxWidth: 76 },
  empty: { ...font.body, color: colors.muted },
});
