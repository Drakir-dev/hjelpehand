// Det blå toppfeltet (design F, valgt 8. des): hilsen, antall ledige, sted-knapp og
// statusstripen Ledig / Opptatt / Pause / Borte (ett trykk).
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronDown } from '@/components/icons';
import { colors, radius } from '@/components/ui';
import { STATUS_INFO, STATUS_ORDER } from '@/config/statuses';
import type { ShownStatus, Status } from '@/lib/workDay';
import { font } from '@/config/typography';

/** Kort tekst i stripen, så alle fire får plass på smale telefoner. */
const SHORT: Record<Status, string> = {
  ledig: 'Ledig',
  opptatt: 'Opptatt',
  pause: 'Pause',
  ikke_pa_jobb: 'Borte',
};

type Props = {
  name: string;
  teamName: string;
  placeText: string;
  placeOpen: boolean;
  shown: ShownStatus;
  freeCount: number;
  onPlace: () => void;
  onFree: () => void;
  onStatus: (s: Status) => void;
  /** Vises under stripen (f.eks. «Er du fortsatt Ledig?»). */
  children?: ReactNode;
};

export function TopBar({
  name,
  teamName,
  placeText,
  placeOpen,
  shown,
  freeCount,
  onPlace,
  onFree,
  onStatus,
  children,
}: Props) {
  return (
    <View style={styles.bar}>
      {/* Bygget i rader, så ingenting kuttes på smal skjerm med stor skrift (UX-gjennomgang 8. des).
          Min plan, Chat og Meny ligger i bunnmenyen (Rikard 9. des, idé fra Samønsk). */}
      <View style={styles.row}>
        <View style={styles.left}>
          <Text style={styles.team} numberOfLines={1}>
            {teamName}
          </Text>
          <Text style={styles.hello} numberOfLines={1} accessibilityRole="header">
            Hei, {name}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${freeCount} kolleger ledige nå. Trykk for å se dem.`}
          onPress={onFree}
          style={({ pressed }) => [styles.free, pressed && styles.pressed]}>
          {/* Én tekst med tallet inni, så tall og ord står på samme linje (Rikard 10. des:
              «0» sto høyere enn «ledige» når de var to egne tekster). */}
          <Text style={styles.freeLabel} numberOfLines={1}>
            <Text style={styles.freeNumber}>{freeCount}</Text> ledige
          </Text>
        </Pressable>
      </View>
      <View style={styles.row2}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sted: ${placeText}. Trykk for å bytte sted.`}
          aria-expanded={placeOpen}
          onPress={onPlace}
          style={({ pressed }) => [
            styles.place,
            placeOpen && styles.placeOpen,
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.placeText, placeOpen && styles.placeTextOpen]} numberOfLines={1}>
            {placeText}
          </Text>
          <ChevronDown color={placeOpen ? colors.brand : '#FFFFFF'} />
        </Pressable>
      </View>

      <View style={styles.stripe} accessibilityRole="radiogroup">
        {STATUS_ORDER.map((s) => {
          const selected = shown === s;
          const info = STATUS_INFO[s];
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityLabel={info.label}
              aria-checked={selected}
              onPress={() => onStatus(s)}
              style={({ pressed }) => [
                styles.seg,
                selected && { backgroundColor: info.color },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.segText, selected && { color: info.textOn }]} numberOfLines={1}>
                {SHORT[s]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.brand,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 14,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  row2: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  left: { flex: 1, minWidth: 0, gap: 4 },
  team: { color: '#BAE6FD', ...font.body, fontWeight: '600' },
  hello: { color: '#FFFFFF', ...font.title },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    flexShrink: 1,
    maxWidth: '100%',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  placeOpen: { backgroundColor: colors.onBrand },
  placeText: { color: '#FFFFFF', ...font.body, fontWeight: '700', flexShrink: 1 },
  placeTextOpen: { color: colors.brand },
  free: {
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.onBrand,
  },
  freeNumber: { color: colors.brand, ...font.title },
  freeLabel: { color: colors.brand, ...font.body, fontWeight: '700' },
  stripe: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.md,
    // Mørkere enn toppen, så hvit tekst på ikke-valgte får god kontrast (WCAG AA).
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  seg: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  segText: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
