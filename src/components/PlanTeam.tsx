// Glideren øverst i Plan (Rikard 11. des): «Team | Mine». Team (standard) viser mine avtaler og
// teamets i én ukestripe og én tidslinje; Mine viser bare min plan. Den egne teamkalender-fanen er
// fjernet (Rikard: «Team har lite innhold»): arrangementer og fravær vises, endres og slettes i
// Team-visningen. «Team» er teamet man er med i; kommer det flere sektorer senere, er det sektoren.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { font } from '@/config/typography';

export type PlanTab = 'team' | 'mine';

export function PlanTabs({ tab, onTab }: { tab: PlanTab; onTab: (t: PlanTab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {(
        [
          { id: 'team', label: 'Team' },
          { id: 'mine', label: 'Mine' },
        ] as const
      ).map((t) => {
        const on = tab === t.id;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            aria-selected={on}
            onPress={() => onTab(t.id)}
            style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}>
            <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.band,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabOn: { backgroundColor: colors.navOn },
  tabText: { ...font.small, fontWeight: '700', color: colors.muted },
  tabTextOn: { color: colors.navOnText },
  pressed: { opacity: 0.7 },
});
