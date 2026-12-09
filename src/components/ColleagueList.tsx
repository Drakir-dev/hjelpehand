import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Avatar, CallButton, colors } from '@/components/ui';
import { splitRoom } from '@/config/places';
import { STATUS_INFO } from '@/config/statuses';
import type { Member } from '@/lib/members';
import { placeNameFrom, type Place } from '@/lib/places';
import { osloClock, shownStatus, workDayFor, type ShownStatus } from '@/lib/workDay';

const SORT: Record<ShownStatus, number> = {
  ledig: 0,
  pause: 1,
  opptatt: 2,
  usikker: 3,
  ikke_pa_jobb: 4,
};

/** «post» er beholdt for kompatibilitet; «Bare min post» er nå en egen bryter (tilbakemelding 8. des). */
export type ColleagueTab = 'alle' | 'ledige' | 'post';

/** Steder som ikke er en post man kan filtrere på. */
const NOT_A_POST = ['annet', 'flere_steder'];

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
  const narrow = useWindowDimensions().width < 380;
  const today = workDayFor(now);
  const myPost = splitRoom(myPlace).base;
  const havePost = !NOT_A_POST.includes(myPost);
  /** «Bare min post»: kan kombineres med Alle og Ledige. */
  const [postOnly, setPostOnly] = useState(false);
  const onPost = postOnly && havePost;
  const all = members
    .filter((m) => m.uid !== myUid)
    .map((m) => ({ m, shown: shownStatus(m, now) }))
    .sort(
      (a, b) =>
        SORT[a.shown] - SORT[b.shown] || a.m.displayName.localeCompare(b.m.displayName, 'nb'),
    );
  const scope = onPost
    ? all.filter((r) => r.shown !== 'ikke_pa_jobb' && splitRoom(r.m.place).base === myPost)
    : all;
  const free = scope.filter((r) => r.shown === 'ledig');
  const rows = tab === 'ledige' ? free : scope;
  const tabs: { id: ColleagueTab; label: string }[] = [
    { id: 'alle', label: `${onPost ? 'På posten' : 'Alle'} (${scope.length})` },
    { id: 'ledige', label: `Ledige (${free.length})` },
  ];
  const postName = havePost ? placeNameFrom(places, myPost) : '';
  /** Usikker og Borte samles nederst i en gruppe som er lukket til man åpner den. */
  const [showInactive, setShowInactive] = useState(false);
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
    return (
      <View key={m.uid} style={[styles.row, i > 0 && styles.divider, !active && styles.away]}>
        <Avatar name={m.displayName} color={info.color} textColor={info.textOn} />
        <View style={styles.body}>
          <View style={styles.nameLine}>
            <Text style={styles.name} numberOfLines={2}>
              {m.displayName}
            </Text>
            {isNew && <Text style={styles.newBadge}>Ny</Text>}
          </View>
          <View style={styles.detailLine}>
            <Text style={[styles.pill, { backgroundColor: info.tint, color: colors.text }]}>
              {info.label}
            </Text>
            {active && <Text style={styles.where}>{placeNameFrom(places, m.place)}</Text>}
            {active && m.canTake && <Text style={styles.canTake}>Kan ta {m.canTake} pas.</Text>}
            {planText[m.uid] && <Text style={styles.planBadge}>📋 {planText[m.uid]}</Text>}
            {!away && (
              <Text style={styles.time} accessibilityLabel={`oppdatert ${osloClock(m.updatedAt)}`}>
                kl. {osloClock(m.updatedAt)}
              </Text>
            )}
          </View>
        </View>
        <View style={[styles.actions, narrow && styles.actionsNarrow]}>
          {!away && onAsk && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Spør ${m.displayName} om hjelp`}
              hitSlop={6}
              onPress={() => onAsk(m)}
              style={({ pressed }) => [styles.ask, pressed && { opacity: 0.8 }]}>
              <Text style={styles.askText}>Spør</Text>
            </Pressable>
          )}
          {m.phone && <CallButton phone={m.phone} label={`Ring ${m.displayName}`} compact />}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.list}>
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
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={onPost}
        disabled={!havePost}
        onPress={() => setPostOnly((v) => !v)}
        style={({ pressed }) => [
          styles.postToggle,
          onPost && styles.postToggleOn,
          pressed && { opacity: 0.8 },
        ]}>
        <Text style={[styles.postToggleText, onPost && styles.postToggleTextOn]}>
          {havePost
            ? `${onPost ? '☑' : '☐'} Bare min post (${postName})`
            : '📍 Velg din post øverst for å se bare den'}
        </Text>
      </Pressable>
      {activeRows.length === 0 && inactive.length === 0 && (
        <Text style={styles.empty}>
          {all.length === 0
            ? 'Ingen andre i teamet ennå. Del invitasjonslenken.'
            : tab === 'ledige'
              ? onPost
                ? 'Ingen er ledige på din post akkurat nå.'
                : 'Ingen er ledige akkurat nå.'
              : 'Ingen andre på jobb på din post nå.'}
        </Text>
      )}
      {activeRows.length === 0 && inactive.length > 0 && (
        <Text style={styles.empty}>Ingen andre er aktive akkurat nå.</Text>
      )}
      {activeRows.map((r, i) => renderRow(r, i))}
      {inactive.length > 0 && (
        <Pressable
          accessibilityRole="button"
          aria-expanded={showInactive}
          onPress={() => setShowInactive((v) => !v)}
          style={({ pressed }) => [styles.groupHead, pressed && { opacity: 0.8 }]}>
          <Text style={styles.groupHeadText}>
            {showInactive ? '▾' : '▸'} Ikke aktive nå ({inactive.length})
          </Text>
          <Text style={styles.groupHint} numberOfLines={2}>
            {showInactive ? 'Skjul' : 'Usikker og Borte'}
          </Text>
        </Pressable>
      )}
      {showInactive && inactive.map((r, i) => renderRow(r, i))}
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
  tabText: { fontSize: 15, fontWeight: '700', color: colors.text3 },
  tabTextOn: { color: colors.link },
  // Stedet står på samme linje som navnet, helt til høyre. Er det ikke plass (stor skrift på
  // telefonen), brytes det under navnet i stedet for å klemme navn og status (tilbakemelding 8. des).
  // Sted og rom på egen linje under navnet, så rommet aldri klippes bort (tilbakemelding 8. des).
  where: { fontSize: 15, fontWeight: '600', color: colors.text2, flexShrink: 1 },
  time: { fontSize: 13, color: colors.muted },
  groupHead: {
    minHeight: 48,
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 4,
  },
  groupHeadText: { fontSize: 16, fontWeight: '700', color: colors.text3 },
  groupHint: { fontSize: 14, color: colors.muted, flexShrink: 1 },
  postToggle: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  postToggleOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  postToggleText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  postToggleTextOn: { color: colors.primaryDark },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    minHeight: 60,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  away: { opacity: 0.55 },
  // Fast høyre kolonne, så radene ikke hopper med stor skrift (UX-gjennomgang 8. des).
  actions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  // Smal telefon: «Spør» over 📞, så navnet får plassen (UX-gjennomgang 8. des).
  actionsNarrow: { flexDirection: 'column', alignItems: 'flex-end' },
  // Smal kantknapp i stedet for fylt (tilbakemelding 8. des: listen ble rotete). hitSlop gir
  // fortsatt en trykkflate på 48 px.
  ask: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askText: { color: colors.link, fontSize: 15, fontWeight: '700' },
  body: { flex: 1, gap: 3, minWidth: 0 },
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
  greyText: { color: colors.faint },
  canTake: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.green,
    backgroundColor: colors.greenTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  planBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  newBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
