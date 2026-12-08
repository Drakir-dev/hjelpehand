// Det blå toppfeltet (design F, valgt 8. des): hilsen, sted-knapp, ⚙, antall ledige og
// statusstripen Ledig / Opptatt / Pause / Borte (ett trykk).
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChevronDown, GearIcon } from '@/components/icons';
import { colors, radius } from '@/components/ui';
import { STATUS_INFO, STATUS_ORDER } from '@/config/statuses';
import type { ShownStatus, Status } from '@/lib/workDay';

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
  settingsOpen: boolean;
  planOpen: boolean;
  /** Antall avtaler i dag (vises på 📅). */
  planCount: number;
  /** Nye meldinger i teamchatten (vises på 💬). */
  chatCount: number;
  onChat: () => void;
  onPlace: () => void;
  onSettings: () => void;
  onPlan: () => void;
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
  settingsOpen,
  planOpen,
  planCount,
  chatCount,
  onChat,
  onPlace,
  onSettings,
  onPlan,
  onFree,
  onStatus,
  children,
}: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <View style={styles.left}>
          <Text style={styles.team} numberOfLines={1}>
            {teamName}
          </Text>
          <Text style={styles.hello} numberOfLines={1} accessibilityRole="header">
            Hei, {name}
          </Text>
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
        <View style={styles.right}>
          <View style={styles.buttons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Min plan${planCount ? `, ${planCount} i dag` : ''}`}
              aria-expanded={planOpen}
              onPress={onPlan}
              style={({ pressed }) => [
                styles.gear,
                planOpen && styles.gearOpen,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.planIcon}>📅</Text>
              {planCount > 0 && <Text style={styles.planCount}>{planCount}</Text>}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Teamchat${chatCount ? `, ${chatCount} nye` : ''}`}
              onPress={onChat}
              style={({ pressed }) => [styles.gear, pressed && styles.pressed]}>
              <Text style={styles.planIcon}>💬</Text>
              {chatCount > 0 && (
                <Text style={[styles.planCount, styles.chatCount]}>
                  {chatCount > 9 ? '9+' : chatCount}
                </Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Innstillinger"
              aria-expanded={settingsOpen}
              onPress={onSettings}
              style={({ pressed }) => [
                styles.gear,
                settingsOpen && styles.gearOpen,
                pressed && styles.pressed,
              ]}>
              <GearIcon color={settingsOpen ? colors.brand : '#FFFFFF'} />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${freeCount} kolleger ledige nå. Trykk for å se dem.`}
            onPress={onFree}
            style={({ pressed }) => [styles.free, pressed && styles.pressed]}>
            <Text style={styles.freeNumber}>{freeCount}</Text>
            <Text style={styles.freeLabel}>ledige nå</Text>
          </Pressable>
        </View>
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
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  left: { flex: 1, minWidth: 0, gap: 4 },
  right: { alignItems: 'flex-end', gap: 8 },
  team: { color: '#BAE6FD', fontSize: 15, fontWeight: '600' },
  hello: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  place: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  placeOpen: { backgroundColor: '#FFFFFF' },
  placeText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', flexShrink: 1 },
  placeTextOpen: { color: colors.brand },
  gear: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  gearOpen: { backgroundColor: '#FFFFFF' },
  buttons: { flexDirection: 'row', gap: 8 },
  planIcon: { fontSize: 22 },
  planCount: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    color: colors.brand,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
    overflow: 'hidden',
  },
  chatCount: { backgroundColor: '#E11D48', color: '#FFFFFF' },
  free: {
    minWidth: 76,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
  },
  freeNumber: { color: colors.brand, fontSize: 26, fontWeight: '800', lineHeight: 28 },
  freeLabel: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  stripe: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  seg: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  segText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
