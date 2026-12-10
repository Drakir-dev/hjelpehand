// Bare for admin (gjennomgang 10. des): nye som venter på å bli godtatt. «Godta» slipper dem
// inn; «Avvis» fjerner dem og sperrer brukeren, så de ikke kan prøve igjen fra samme telefon.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, colors, radius } from '@/components/ui';
import { approveMember, blockMember, type Member } from '@/lib/members';
import { ago } from '@/lib/time';
import { font } from '@/config/typography';

type Props = { team: string; waiting: Member[]; now: Date };

export function WaitingMembers({ team, waiting, now }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (waiting.length === 0) return null;

  async function run(uid: string, action: () => Promise<void>) {
    setBusy(uid);
    setError(null);
    try {
      await action();
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        Vil bli med i teamet
      </Text>
      <Text style={styles.hint}>Godta bare kolleger du kjenner igjen.</Text>
      {waiting.map((m) => (
        <View key={m.uid} style={styles.row}>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {m.displayName}
            </Text>
            <Text style={styles.detail}>Ba om å bli med {ago(m.joinedAt, now)}</Text>
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Godta ${m.displayName}`}
              disabled={busy !== null}
              onPress={() => run(m.uid, () => approveMember(team, m.uid))}
              style={({ pressed }) => [styles.yes, pressed && styles.pressed]}>
              <Text style={styles.yesText}>Godta</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Avvis ${m.displayName}`}
              disabled={busy !== null}
              onPress={() => run(m.uid, () => blockMember(team, m.uid, m.displayName))}
              style={({ pressed }) => [styles.no, pressed && styles.pressed]}>
              <Text style={styles.noText}>Avvis</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {error && <Text style={styles.error}>{error}</Text>}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderColor: colors.primary, gap: 10 },
  title: { ...font.heading, color: colors.text },
  hint: { ...font.small, color: colors.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  body: { flex: 1, minWidth: 140 },
  name: { ...font.heading, color: colors.text },
  detail: { ...font.small, color: colors.muted },
  actions: { flexDirection: 'row', gap: 8 },
  yes: {
    minHeight: 48,
    minWidth: 88,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesText: { ...font.body, fontWeight: '700', color: colors.onPrimary },
  no: {
    minHeight: 48,
    minWidth: 80,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noText: { ...font.body, fontWeight: '700', color: colors.danger },
  pressed: { opacity: 0.8 },
  error: { ...font.small, color: colors.danger },
});
