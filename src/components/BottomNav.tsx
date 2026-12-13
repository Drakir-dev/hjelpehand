// Bunnmeny i tommelsonen (Rikard 9. des, idé fra Samønsk, skisse B
// https://claude.ai/artifact/2p2CNXrz4vfmC9cP5RD1q2): Hjem · Plan · Chat · Meny.
// Erstatter de runde knappene øverst til høyre, som var vanskelige å nå med én hånd.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { colors, shadow } from '@/components/ui';
import { fixedColors } from '@/config/theme';
import { font } from '@/config/typography';

export type NavTab = 'hjem' | 'plan' | 'chat' | 'meny';

/** Høyden på menyen (uten luft under). Brukes til å gi plass nederst i listen. */
export const NAV_HEIGHT = 68;
export const NAV_GAP = 10;

type Props = {
  active: NavTab;
  planCount: number;
  chatCount: number;
  bottomInset: number;
  onPress: (tab: NavTab) => void;
};

const TABS: { tab: NavTab; label: string; icon: IconName }[] = [
  { tab: 'hjem', label: 'Hjem', icon: 'home' },
  // «Min plan» heter nå «Plan» med fanene Meg | Team (Rikard 11. des).
  { tab: 'plan', label: 'Plan', icon: 'plan' },
  { tab: 'chat', label: 'Chat', icon: 'chat' },
  { tab: 'meny', label: 'Meny', icon: 'menu' },
];

export function BottomNav({ active, planCount, chatCount, bottomInset, onPress }: Props) {
  return (
    <View
      style={[styles.wrap, { paddingBottom: Math.max(bottomInset, NAV_GAP) }]}
      pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        {TABS.map(({ tab, label, icon }) => {
          const on = active === tab;
          const badge =
            tab === 'plan' && planCount > 0
              ? String(planCount)
              : tab === 'chat' && chatCount > 0
                ? chatCount > 9
                  ? '9+'
                  : String(chatCount)
                : null;
          const a11y =
            tab === 'plan' && planCount
              ? `${label}, ${planCount} i dag`
              : tab === 'chat' && chatCount
                ? `Teamchat, ${chatCount} nye`
                : label;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityLabel={a11y}
              aria-selected={on}
              onPress={() => onPress(tab)}
              style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}>
              <View>
                <Icon name={icon} color={on ? colors.navOnText : colors.navText} size={24} />
                {badge && (
                  <Text style={[styles.badge, tab === 'chat' && styles.badgeRed]}>{badge}</Text>
                )}
              </View>
              <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingTop: 6,
    alignItems: 'center',
    // Fast bakgrunn bak pillen, så innhold ikke skimtes i hjørnene under (Rikard 10. des).
    backgroundColor: colors.background,
  },
  bar: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 536,
    height: NAV_HEIGHT,
    borderRadius: 999,
    // Mørk blå pille (Ahus-profilen, skisse F 10. des).
    backgroundColor: colors.nav,
    paddingHorizontal: 6,
    alignItems: 'center',
    ...shadow,
  },
  tab: {
    flex: 1,
    height: NAV_HEIGHT - 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabOn: { backgroundColor: colors.navOn },
  pressed: { opacity: 0.7 },
  label: { ...font.label, color: colors.navText },
  labelOn: { color: colors.navOnText },
  badge: {
    position: 'absolute',
    top: -6,
    right: -12,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: fixedColors.badge,
    color: fixedColors.onBadge,
    ...font.label,
    lineHeight: 18,
  },
  badgeRed: { backgroundColor: fixedColors.badgeRed, color: '#FFFFFF' },
});
