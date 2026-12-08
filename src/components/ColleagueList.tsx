import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, CallButton, colors } from '@/components/ui';
import { splitRoom } from '@/config/places';
import { STATUS_INFO } from '@/config/statuses';
import type { Member } from '@/lib/members';
import { placeNameFrom, type Place } from '@/lib/places';
import { ago } from '@/lib/time';
import { osloClock, shownStatus, workDayFor, type ShownStatus } from '@/lib/workDay';

const SORT: Record<ShownStatus, number> = {
  ledig: 0,
  pause: 1,
  opptatt: 2,
  usikker: 3,
  ikke_pa_jobb: 4,
};

export type ColleagueTab = 'alle' | 'ledige' | 'post';

type Props = {
  members: Member[];
  /** Fanene øverst i listen (design F): Alle / Ledige / Min post. */
  tab: ColleagueTab;
  onTab: (t: ColleagueTab) => void;
  /** Mitt sted, for «Min post» (samme post, uansett rom). */
  myPlace: string;
  places: Place[];
  myUid: string;
  now: Date;
  /** «Møte til 10:00» fra Dagens plan, per uid (bare det som pågår nå). */
  planText?: Record<string, string>;
  /** «Spør»: be en ledig kollega direkte om hjelp. Mangler når jeg allerede har en forespørsel. */
  onAsk?: (m: Member) => void;
};

/** Alle i teamet. De som er på jobb først (Ledig øverst), Ikke på jobb nederst og nedtonet. */
export function ColleagueList({
  members,
  tab,
  onTab,
  myPlace,
  places,
  myUid,
  now,
  planText = {},
  onAsk,
}: Props) {
  const today = workDayFor(now);
  const myPost = splitRoom(myPlace).base;
  const all = members
    .filter((m) => m.uid !== myUid)
    .map((m) => ({ m, shown: shownStatus(m, now) }))
    .sort(
      (a, b) =>
        SORT[a.shown] - SORT[b.shown] || a.m.displayName.localeCompare(b.m.displayName, 'nb'),
    );
  const free = all.filter((r) => r.shown === 'ledig');
  const post = all.filter(
    (r) => r.shown !== 'ikke_pa_jobb' && splitRoom(r.m.place).base === myPost,
  );
  const rows = tab === 'ledige' ? free : tab === 'post' ? post : all;
  const tabs: { id: ColleagueTab; label: string }[] = [
    { id: 'alle', label: `Alle (${all.length})` },
    { id: 'ledige', label: `Ledige (${free.length})` },
    { id: 'post', label: 'Min post' },
  ];

  return (
    <View style={styles.list}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map((t) => {
          const on = tab === t.id;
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
      {rows.length === 0 && (
        <Text style={styles.empty}>
          {all.length === 0
            ? 'Ingen andre i teamet ennå. Del invitasjonslenken.'
            : tab === 'ledige'
              ? 'Ingen er ledige akkurat nå.'
              : 'Ingen andre på jobb på din post nå.'}
        </Text>
      )}
      {rows.map(({ m, shown }, i) => {
        const info = STATUS_INFO[shown];
        const uncertain = shown === 'usikker';
        const away = shown === 'ikke_pa_jobb';
        const isNew = workDayFor(m.joinedAt) === today;
        return (
          <View key={m.uid} style={[styles.row, i > 0 && styles.divider, away && styles.away]}>
            <Avatar name={m.displayName} color={info.color} />
            <View style={styles.body}>
              <View style={styles.nameLine}>
                <Text style={[styles.name, uncertain && styles.greyText]} numberOfLines={1}>
                  {m.displayName}
                </Text>
                {!away && !uncertain && (
                  <Text style={styles.where} numberOfLines={2}>
                    {placeNameFrom(places, m.place)}
                  </Text>
                )}
              </View>
              {uncertain ? (
                <Text style={[styles.detail, styles.greyText]}>
                  Usikker (sist oppdatert kl. {osloClock(m.updatedAt)})
                </Text>
              ) : (
                <View style={styles.detailLine}>
                  <Text style={[styles.pill, { backgroundColor: info.tint, color: '#0F172A' }]}>
                    {info.label}
                  </Text>
                  {!away && m.canTake && (
                    <Text style={styles.canTake}>Kan ta {m.canTake} pas.</Text>
                  )}
                  {planText[m.uid] && <Text style={styles.planBadge}>📅 {planText[m.uid]}</Text>}
                  {isNew && <Text style={styles.newBadge}>Ny i dag</Text>}
                  {!away && <Text style={styles.detail}>{ago(m.updatedAt, now)}</Text>}
                </View>
              )}
            </View>
            <View style={styles.actions}>
              {!away && onAsk && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Spør ${m.displayName} om hjelp`}
                  onPress={() => onAsk(m)}
                  style={({ pressed }) => [styles.ask, pressed && { opacity: 0.8 }]}>
                  <Text style={styles.askText}>Spør</Text>
                </Pressable>
              )}
              {m.phone && <CallButton phone={m.phone} label={`Ring ${m.displayName}`} compact />}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 4 },
  empty: { fontSize: 16, color: colors.muted, paddingVertical: 8 },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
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
  tabOn: { backgroundColor: '#FFFFFF', boxShadow: '0 1px 4px rgba(15,23,42,0.12)' },
  tabText: { fontSize: 15, fontWeight: '700', color: '#475569' },
  tabTextOn: { color: colors.primary },
  // Stedet står på samme linje som navnet, helt til høyre. Er det ikke plass (stor skrift på
  // telefonen), brytes det under navnet i stedet for å klemme navn og status (tilbakemelding 8. des).
  where: {
    fontSize: 15,
    fontWeight: '600',
    color: '#334155',
    flexShrink: 1,
    marginLeft: 'auto',
    textAlign: 'right',
  },
  // Brytes «Spør» ned på egen linje når det er trangt (stor skrift), så navn og status får plass.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    minHeight: 64,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  away: { opacity: 0.55 },
  actions: { flexDirection: 'row', gap: 6, alignItems: 'center', marginLeft: 'auto' },
  ask: {
    minHeight: 48,
    minWidth: 64,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.help,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  body: { flex: 1, gap: 4, minWidth: 120 },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    columnGap: 8,
    flexWrap: 'wrap',
  },
  name: { fontSize: 17, fontWeight: '700', color: colors.text, flexShrink: 1 },
  detailLine: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pill: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  detail: { fontSize: 15, color: colors.muted, flexShrink: 1 },
  greyText: { color: '#94A3B8' },
  canTake: {
    fontSize: 13,
    fontWeight: '800',
    color: '#166534',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  planBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#075985',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  newBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#075985',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
