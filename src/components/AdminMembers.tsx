import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { isInactive } from '@/lib/inactive';
import type { Member } from '@/lib/members';
import { removeMember } from '@/lib/team';
import { ago } from '@/lib/time';

type Props = { team: string; myUid: string; members: Member[]; now: Date };

/**
 * Bare for admin (uid i `admins` i team-dokumentet): fjern gamle eller falske kolleger.
 * Viser alle, også de som er skjult fordi de ikke har brukt appen på 14 dager.
 */
export function AdminMembers({ team, myUid, members, now }: Props) {
  const [confirmUid, setConfirmUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = members
    .filter((m) => m.uid !== myUid)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'nb'));

  async function remove(uid: string) {
    setBusy(true);
    setError(null);
    try {
      await removeMember(team, uid);
      setConfirmUid(null);
    } catch {
      setError('Kunne ikke fjerne. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.label}>Fjern kolleger (admin)</Text>
      <Text style={styles.hint}>
        For gamle brukere eller noen som ikke hører til. De kan bli med igjen med lenken.
      </Text>
      {others.length === 0 && <Text style={styles.hint}>Ingen andre i teamet.</Text>}
      {others.map((m) => (
        <View key={m.uid} style={styles.row}>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {m.displayName}
            </Text>
            <Text style={styles.detail}>
              Sist aktiv {ago(m.updatedAt, now)}
              {isInactive(m.updatedAt, now) ? ' · skjult' : ''}
            </Text>
          </View>
          {confirmUid === m.uid ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ja, fjern ${m.displayName}`}
                disabled={busy}
                onPress={() => remove(m.uid)}
                style={({ pressed }) => [styles.yes, pressed && { opacity: 0.8 }]}>
                <Text style={styles.yesText}>Ja, fjern</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmUid(null)}
                style={styles.button}>
                <Text style={styles.noText}>Avbryt</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Fjern ${m.displayName}`}
              onPress={() => setConfirmUid(m.uid)}
              style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
              <Text style={styles.removeText}>Fjern</Text>
            </Pressable>
          )}
        </View>
      ))}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { fontSize: 16, fontWeight: '600', color: colors.text },
  hint: { fontSize: 15, color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.input,
    borderRadius: radius.sm,
    paddingLeft: 14,
    minHeight: 56,
  },
  body: { flex: 1, paddingVertical: 6 },
  name: { fontSize: 17, color: colors.text, fontWeight: '600' },
  detail: { fontSize: 14, color: colors.muted },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 6 },
  button: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 16, fontWeight: '700', color: colors.danger },
  yes: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  noText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  error: { fontSize: 16, color: colors.danger },
});
