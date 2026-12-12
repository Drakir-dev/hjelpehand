import { Pressable, StyleSheet, Text, View } from 'react-native';

import { statusRing } from '@/components/ColleagueCard';
import { Icon } from '@/components/icons';
import { Avatar, colors } from '@/components/ui';
import { STATUS_INFO } from '@/config/statuses';
import type { Member } from '@/lib/members';
import { personHex } from '@/lib/personColor';
import { placeNameFrom, type Place } from '@/lib/places';
import { osloClock, shownStatus, workDayFor, type ShownStatus } from '@/lib/workDay';
import { font } from '@/config/typography';

const SORT: Record<ShownStatus, number> = {
  ledig: 0,
  pause: 1,
  opptatt: 2,
  usikker: 3,
  ikke_pa_jobb: 4,
};

/** «post» er beholdt for kompatibilitet («Bare min post» er fjernet, Rikard 9. des). */
export type ColleagueTab = 'alle' | 'ledige' | 'post';

type Props = {
  members: Member[];
  /** Fanene øverst i listen (design F): Alle / Ledige. */
  tab: ColleagueTab;
  onTab: (t: ColleagueTab) => void;
  places: Place[];
  myUid: string;
  now: Date;
  /** «Møte til 10:00» fra Dagens plan, per uid (bare det som pågår nå). */
  planText?: Record<string, string>;
  /** Trykk på en rad åpner kortet med status, plan, Spør og Ring (Rikard 10. des). */
  onOpen: (m: Member) => void;
  /** Fanene Alle/Ledige. Av under «Alle kolleger» (skisse F, Rikard 10. des). */
  showTabs?: boolean;
};

/** Alle i teamet. De som er på jobb først (Ledig øverst), Ikke på jobb nederst og nedtonet. */
export function ColleagueList({
  members,
  tab,
  onTab,
  places,
  myUid,
  now,
  planText = {},
  onOpen,
  showTabs = true,
}: Props) {
  const today = workDayFor(now);
  const all = members
    .filter((m) => m.uid !== myUid)
    .map((m) => ({ m, shown: shownStatus(m, now) }))
    .sort(
      (a, b) =>
        SORT[a.shown] - SORT[b.shown] || a.m.displayName.localeCompare(b.m.displayName, 'nb'),
    );
  const scope = all;
  const free = scope.filter((r) => r.shown === 'ledig');
  const rows = tab === 'ledige' ? free : scope;
  const tabs: { id: ColleagueTab; label: string }[] = [
    { id: 'alle', label: `Alle (${scope.length})` },
    { id: 'ledige', label: `Ledige (${free.length})` },
  ];
  /** Usikker og Borte samles nederst under egen overskrift. */
  const isActive = (r: { shown: ShownStatus }) =>
    r.shown !== 'usikker' && r.shown !== 'ikke_pa_jobb';
  const inactive = tab === 'ledige' ? [] : rows.filter((r) => !isActive(r));
  const activeRows = tab === 'ledige' ? rows : rows.filter(isActive);

  /** Får «Ny i dag» bare når de fleste i teamet er gamle, ellers er merket bare støy. */
  const newCount = members.filter((m) => workDayFor(m.joinedAt) === today).length;
  const showNew = newCount * 2 < members.length;

  function renderRow({ m, shown }: { m: Member; shown: ShownStatus }, i: number) {
    const info = STATUS_INFO[shown];
    const uncertain = shown === 'usikker';
    const away = shown === 'ikke_pa_jobb';
    const active = !uncertain && !away;
    const isNew = showNew && workDayFor(m.joinedAt) === today;
    const where = placeNameFrom(places, m.place);
    // Skjermleseren får status og sted med en gang, siden ringen bare er farge.
    const label = [
      m.displayName,
      info.label,
      active ? where : null,
      uncertain ? `sist kl. ${osloClock(m.updatedAt)}` : null,
      planText[m.uid] ?? null,
    ]
      .filter(Boolean)
      .join(', ');
    return (
      <Pressable
        key={m.uid}
        accessibilityRole="button"
        accessibilityLabel={`${label}. Åpne.`}
        onPress={() => onOpen(m)}
        style={({ pressed }) => [styles.row, i > 0 && styles.divider, pressed && { opacity: 0.7 }]}>
        <View style={!active && styles.away}>
          <Avatar
            uid={m.uid}
            name={m.displayName}
            color={personHex(m.uid, m.color)}
            {...statusRing(shown)}
          />
        </View>
        <View style={[styles.body, !active && styles.away]}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={2}>
              {m.displayName}
            </Text>
            {isNew && <Text style={styles.newBadge}>Ny</Text>}
          </View>
          {active && (
            <View style={styles.detailLine}>
              <Text style={[styles.pill, { backgroundColor: info.tint, color: colors.text }]}>
                {info.label}
              </Text>
              <Text style={styles.where}>{where}</Text>
              {m.canTake && <Text style={styles.canTake}>Kan ta {m.canTake} pas.</Text>}
              {!m.canTake && m.canHelp && shown === 'ledig' && (
                <Text style={styles.canTake}>Kan hjelpe</Text>
              )}
              {planText[m.uid] && <Text style={styles.planBadge}>{planText[m.uid]}</Text>}
            </View>
          )}
          {/* Ukjent: bare tidspunktet, ingen egen merkelapp (ringen er stiplet). */}
          {uncertain && <Text style={styles.time}>Ukjent · sist kl. {osloClock(m.updatedAt)}</Text>}
        </View>
        <Icon name="chevronRight" color={colors.faint} size={20} />
      </Pressable>
    );
  }

  return (
    <View style={styles.list}>
      {showTabs && (
        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => {
            const on = (tab === 'post' ? 'alle' : tab) === t.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="tab"
                aria-selected={on}
                onPress={() => onTab(t.id)}
                style={({ pressed }) => [
                  styles.tab,
                  on && styles.tabOn,
                  pressed && { opacity: 0.8 },
                ]}>
                <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {activeRows.length === 0 && inactive.length === 0 && (
        <Text style={styles.empty}>
          {all.length === 0
            ? 'Ingen andre i teamet ennå. Del invitasjonslenken.'
            : tab === 'ledige'
              ? 'Ingen er ledige akkurat nå.'
              : 'Ingen andre på jobb nå.'}
        </Text>
      )}
      {activeRows.map((r, i) => renderRow(r, i))}
      {/* Ett nivå (Rikard 10. des): «Alle kolleger» er allerede et nedtrekk, så Usikker og Borte
          vises med en gang under en enkel overskrift, ikke i en egen lukket gruppe. */}
      {inactive.length > 0 && (
        <Text
          style={[styles.groupHead, activeRows.length === 0 && styles.groupHeadFirst]}
          accessibilityRole="header">
          Ikke aktive nå ({inactive.length})
        </Text>
      )}
      {inactive.map((r, i) => renderRow(r, i))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  empty: { ...font.body, color: colors.muted, paddingVertical: 8 },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    backgroundColor: colors.neutralBg,
    marginBottom: 4,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabOn: { backgroundColor: colors.card, boxShadow: '0 1px 4px rgba(15,23,42,0.12)' },
  tabText: { ...font.body, fontWeight: '700', color: colors.text3 },
  tabTextOn: { color: colors.link },
  // Stedet står på samme linje som navnet, helt til høyre. Er det ikke plass (stor skrift på
  // telefonen), brytes det under navnet i stedet for å klemme navn og status (tilbakemelding 8. des).
  // Sted og rom på egen linje under navnet, så rommet aldri klippes bort (tilbakemelding 8. des).
  where: { ...font.body, fontWeight: '600', color: colors.text2, flexShrink: 1 },
  time: { ...font.small, color: colors.muted },
  groupHead: {
    ...font.small,
    fontWeight: '700',
    color: colors.text3,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    paddingBottom: 2,
    marginTop: 4,
  },
  groupHeadFirst: { borderTopWidth: 0, paddingTop: 0, marginTop: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    minHeight: 56,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  away: { opacity: 0.55 },
  body: { flex: 1, gap: 3, minWidth: 0 },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: 8,
    flexWrap: 'wrap',
  },
  name: { ...font.heading, color: colors.text, flexShrink: 1 },
  detailLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: {
    ...font.small,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  detail: { ...font.body, color: colors.muted, flexShrink: 1 },
  greyText: { color: colors.faint },
  canTake: {
    ...font.small,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.greenTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  planBadge: {
    ...font.small,
    fontWeight: '700',
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  newBadge: {
    ...font.label,
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
