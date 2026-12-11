// Plan › Team (Rikard 11. des): teamkalenderen er flyttet fra chatten hit, ved siden av Min plan
// (Plan › Meg). «Team» er teamet man er med i; kommer det flere sektorer senere, er det sektoren.
// Plan › Begge (Rikard 11. des, standard): mine avtaler og teamets i én ukestripe og én tidslinje.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TeamCalendar } from '@/components/TeamCalendar';
import type { Meeting } from '@/lib/meetings';
import { colors, radius } from '@/components/ui';
import { type TeamEvent } from '@/lib/calendar';
import { monthOf } from '@/lib/chat';
import { useAbsences, useChatMonths } from '@/lib/chatStore';
import { longDate } from '@/components/PlanPanel';
import { font } from '@/config/typography';

export type PlanTab = 'begge' | 'meg' | 'team';

/** Fanene «Begge | Meg | Team» øverst i Plan, i samme stil som fanene som var i chatten. */
export function PlanTabs({ tab, onTab }: { tab: PlanTab; onTab: (t: PlanTab) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {(
        [
          { id: 'begge', label: 'Begge' },
          { id: 'meg', label: 'Meg' },
          { id: 'team', label: 'Team' },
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

type Props = {
  team: string;
  uid: string;
  name: string;
  isAdmin: boolean;
  today: string;
  events: TeamEvent[];
  onTab: (t: PlanTab) => void;
  meetings: Meeting[];
  skipped: ReadonlySet<string>;
  onSkip: (meetingId: string, skip: boolean) => Promise<void>;
};

export function PlanTeam(props: Props) {
  const { team, uid, name, isAdmin, today, events, onTab, meetings, skipped, onSkip } = props;
  const absences = useAbsences(team);
  // Bare denne måneden: «kommer sent» og «bytter vakt» gjelder i dag og de nærmeste dagene.
  const msgs = useChatMonths(team, [monthOf(today)]);
  const current = absences.filter((a) => a.to >= today);
  return (
    <View style={styles.page}>
      <View>
        <Text style={styles.pageTitle} accessibilityRole="header">
          Plan
        </Text>
        <Text style={styles.date}>{longDate(today)}</Text>
      </View>
      <PlanTabs tab="team" onTab={onTab} />
      <View style={styles.cal}>
        <TeamCalendar
          team={team}
          uid={uid}
          name={name}
          isAdmin={isAdmin}
          today={today}
          events={events}
          absences={current}
          msgs={msgs}
          meetings={meetings}
          skipped={skipped}
          onSkip={onSkip}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16 },
  cal: { gap: 12 },
  pageTitle: { ...font.display, color: colors.text },
  date: { ...font.body, color: colors.muted },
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
