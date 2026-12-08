import { StyleSheet, Text, View } from 'react-native';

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

function ago(from: Date, now: Date): string {
  const min = Math.max(0, Math.floor((now.getTime() - from.getTime()) / 60_000));
  if (min < 1) return 'akkurat nå';
  if (min < 60) return `for ${min} min siden`;
  return `for ${Math.floor(min / 60)} t siden`;
}

type Props = { members: Member[]; places: Place[]; myUid: string; now: Date };

export function ColleagueList({ members, places, myUid, now }: Props) {
  const today = workDayFor(now);
  const rows = members
    .filter((m) => m.uid !== myUid)
    .map((m) => ({ m, shown: shownStatus(m, now) }))
    .filter((r) => r.shown !== 'ikke_pa_jobb')
    .sort((a, b) => SORT[a.shown] - SORT[b.shown] || a.m.displayName.localeCompare(b.m.displayName, 'nb'));

  if (rows.length === 0) {
    return <Text style={styles.empty}>Ingen kollegaer på jobb ennå.</Text>;
  }

  return (
    <View style={styles.list}>
      {rows.map(({ m, shown }) => {
        const info = STATUS_INFO[shown];
        const uncertain = shown === 'usikker';
        const isNew = workDayFor(m.joinedAt) === today;
        return (
          <View key={m.uid} style={[styles.row, uncertain && styles.rowUncertain]}>
            <View style={[styles.dot, { backgroundColor: info.color }]} />
            <View style={styles.body}>
              <View style={styles.nameLine}>
                <Text style={[styles.name, uncertain && styles.greyText]} numberOfLines={1}>
                  {m.displayName}
                </Text>
                {isNew && <Text style={styles.newBadge}>Ny i dag</Text>}
              </View>
              <Text style={[styles.detail, uncertain && styles.greyText]}>
                {uncertain
                  ? `Usikker (sist oppdatert kl. ${osloClock(m.updatedAt)})`
                  : `${info.label} · ${placeNameFrom(places, m.place)} · ${ago(m.updatedAt, now)}`}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  empty: { fontSize: 17, color: '#555555', paddingVertical: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    minHeight: 60,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
  },
  rowUncertain: { backgroundColor: '#EEEEEE' },
  dot: { width: 18, height: 18, borderRadius: 9 },
  body: { flex: 1, gap: 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 18, fontWeight: '700', color: '#1A1A1A', flexShrink: 1 },
  detail: { fontSize: 15, color: '#333333' },
  greyText: { color: '#757575' },
  newBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0B4F8A',
    backgroundColor: '#DCEBFA',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
