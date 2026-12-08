import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar, CallButton, colors } from '@/components/ui';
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

type Props = {
  members: Member[];
  places: Place[];
  myUid: string;
  now: Date;
  /** «Spør»: be en ledig kollega direkte om hjelp. Mangler når jeg allerede har en forespørsel. */
  onAsk?: (m: Member) => void;
};

/** Alle i teamet. De som er på jobb først (Ledig øverst), Ikke på jobb nederst og nedtonet. */
export function ColleagueList({ members, places, myUid, now, onAsk }: Props) {
  const today = workDayFor(now);
  const rows = members
    .filter((m) => m.uid !== myUid)
    .map((m) => ({ m, shown: shownStatus(m, now) }))
    .sort(
      (a, b) =>
        SORT[a.shown] - SORT[b.shown] || a.m.displayName.localeCompare(b.m.displayName, 'nb'),
    );

  if (rows.length === 0) {
    return <Text style={styles.empty}>Ingen andre i teamet ennå. Del invitasjonslenken.</Text>;
  }

  return (
    <View style={styles.list}>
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
                  {isNew && <Text style={styles.newBadge}>Ny i dag</Text>}
                  {!away && (
                    <Text style={styles.detail} numberOfLines={1}>
                      {placeNameFrom(places, m.place)} · {ago(m.updatedAt, now)}
                    </Text>
                  )}
                </View>
              )}
            </View>
            <View style={styles.actions}>
              {shown === 'ledig' && onAsk && (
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
  list: {},
  empty: { fontSize: 16, color: colors.muted, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, minHeight: 64 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  away: { opacity: 0.55 },
  actions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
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
  body: { flex: 1, gap: 4 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  detail: { fontSize: 14, color: colors.muted, flexShrink: 1 },
  greyText: { color: '#94A3B8' },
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
