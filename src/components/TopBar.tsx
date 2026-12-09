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
  /** Antall avtaler i dag (vises på 📋). */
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
      {/* Bygget i rader, så ingenting kuttes på smal skjerm med stor skrift (UX-gjennomgang 8. des). */}
      <View style={styles.row}>
        <View style={styles.left}>
          <Text style={styles.team} numberOfLines={1}>
            {teamName}
          </Text>
          <Text style={styles.hello} numberOfLines={1} accessibilityRole="header">
            Hei, {name}
          </Text>
        </View>
        <View style={styles.buttons}>
          <IconButton
            label="Min plan"
            a11y={`Min plan${planCount ? `, ${planCount} i dag` : ''}`}
            open={planOpen}
            onPress={onPlan}
            badge={planCount > 0 ? String(planCount) : undefined}>
            <Text style={styles.planIcon}>📋</Text>
          </IconButton>
          <IconButton
            label="Chat"
            a11y={`Teamchat${chatCount ? `, ${chatCount} nye` : ''}`}
            onPress={onChat}
            badge={chatCount > 0 ? (chatCount > 9 ? '9+' : String(chatCount)) : undefined}
            badgeRed>
            <Text style={styles.planIcon}>💬</Text>
          </IconButton>
          <IconButton
            label="Meny"
            a11y="Meny og innstillinger"
            open={settingsOpen}
            onPress={onSettings}>
            <GearIcon color={settingsOpen ? colors.brand : '#FFFFFF'} />
          </IconButton>
        </View>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${freeCount} kolleger ledige nå. Trykk for å se dem.`}
          onPress={onFree}
          style={({ pressed }) => [styles.free, pressed && styles.pressed]}>
          <Text style={styles.freeNumber}>{freeCount}</Text>
          <Text style={styles.freeLabel}>ledige nå</Text>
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

/** Rund knapp med kort tekst under (UX-gjennomgang 8. des: ikoner alene var uklare). */
function IconButton({
  label,
  a11y,
  open,
  onPress,
  badge,
  badgeRed,
  children,
}: {
  label: string;
  a11y: string;
  open?: boolean;
  onPress: () => void;
  badge?: string;
  badgeRed?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      aria-expanded={open}
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
      <View style={[styles.gear, open && styles.gearOpen]}>
        {children}
        {badge && <Text style={[styles.planCount, badgeRed && styles.chatCount]}>{badge}</Text>}
      </View>
      <Text style={styles.iconLabel} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconBtn: { alignItems: 'center', gap: 2, minWidth: 52 },
  iconLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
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
  team: { color: '#BAE6FD', fontSize: 15, fontWeight: '600' },
  hello: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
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
  gearOpen: { backgroundColor: colors.onBrand },
  buttons: { flexDirection: 'row', gap: 4 },
  planIcon: { fontSize: 22 },
  planCount: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.onBrand,
    color: colors.brand,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
    overflow: 'hidden',
  },
  chatCount: { backgroundColor: '#E11D48', color: '#FFFFFF' },
  free: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.onBrand,
  },
  freeNumber: { color: colors.brand, fontSize: 22, fontWeight: '800' },
  freeLabel: { color: colors.brand, fontSize: 15, fontWeight: '700' },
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
  segText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
