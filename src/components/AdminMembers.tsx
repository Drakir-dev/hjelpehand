import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '@/components/ui';
import { hasTwin } from '@/lib/duplicates';
import { isInactive } from '@/lib/inactive';
import { formatRecoveryCode } from '@/lib/recovery';
import { colleagueRecoveryCode } from '@/lib/recoveryStore';
import { blockMember, unblockMember, useBlocked, type Member } from '@/lib/members';
import { removeMember } from '@/lib/team';
import { ago } from '@/lib/time';
import { font } from '@/config/typography';

type Props = { team: string; myUid: string; members: Member[]; now: Date };

/**
 * Bare for admin (uid i `admins` i team-dokumentet): fjern gamle eller falske kolleger.
 * Viser alle, også de som er skjult fordi de ikke har brukt appen på 14 dager.
 */
export function AdminMembers({ team, myUid, members, now }: Props) {
  const [confirmUid, setConfirmUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Reserve når en kollega har mistet koden sin: admin kan se den (Rikard 9. des).
  const [codes, setCodes] = useState<Record<string, string>>({});
  const blocked = useBlocked(team, true);

  async function showCode(uid: string) {
    setError(null);
    try {
      const code = await colleagueRecoveryCode(team, uid);
      setCodes((c) => ({ ...c, [uid]: code ? formatRecoveryCode(code) : 'Ingen kode ennå' }));
    } catch {
      setError('Kunne ikke hente koden. Sjekk at du er på nett.');
    }
  }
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

  async function block(uid: string, name: string) {
    setBusy(true);
    setError(null);
    try {
      await blockMember(team, uid, name);
      setConfirmUid(null);
    } catch {
      setError('Kunne ikke sperre. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.box}>
      <Text style={styles.hint}>
        For gamle brukere eller noen som ikke hører til. Vil de bli med igjen, må du godta dem på
        nytt. «Sperr» stopper dem helt. «Kode» viser gjenopprettingskoden, hvis en kollega har
        mistet sin.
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
              {hasTwin(m, members) ? ' · samme navn som en annen' : ''}
            </Text>
            {codes[m.uid] && (
              <Text style={styles.code} selectable>
                Kode: {codes[m.uid]}
              </Text>
            )}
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
                accessibilityLabel={`Fjern og sperr ${m.displayName}`}
                disabled={busy}
                onPress={() => block(m.uid, m.displayName)}
                style={({ pressed }) => [styles.yes, pressed && { opacity: 0.8 }]}>
                <Text style={styles.yesText}>Sperr</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmUid(null)}
                style={styles.button}>
                <Text style={styles.noText}>Avbryt</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              {!codes[m.uid] && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Vis koden til ${m.displayName}`}
                  onPress={() => showCode(m.uid)}
                  style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
                  <Text style={styles.codeText}>Kode</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Fjern ${m.displayName}`}
                onPress={() => setConfirmUid(m.uid)}
                style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
                <Text style={styles.removeText}>Fjern</Text>
              </Pressable>
            </View>
          )}
        </View>
      ))}
      {blocked.length > 0 && <Text style={styles.label}>Sperret</Text>}
      {blocked.map((b) => (
        <View key={b.uid} style={styles.row}>
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={1}>
              {b.name || 'Uten navn'}
            </Text>
            <Text style={styles.detail}>Kan ikke bli med fra samme telefon</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Opphev sperren for ${b.name}`}
            onPress={() => unblockMember(team, b.uid).catch(() => setError('Kunne ikke oppheve.'))}
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.6 }]}>
            <Text style={styles.codeText}>Opphev</Text>
          </Pressable>
        </View>
      ))}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { ...font.body, fontWeight: '600', color: colors.text },
  hint: { ...font.body, color: colors.muted },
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
  name: { ...font.heading, fontWeight: '600', color: colors.text },
  detail: { ...font.small, color: colors.muted },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 6 },
  button: { minHeight: 48, minWidth: 72, alignItems: 'center', justifyContent: 'center' },
  codeText: { ...font.body, fontWeight: '700', color: colors.link },
  code: { ...font.heading, fontWeight: '800', letterSpacing: 2, color: colors.text },
  removeText: { ...font.body, fontWeight: '700', color: colors.danger },
  yes: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  yesText: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
  noText: { ...font.body, fontWeight: '600', color: colors.muted },
  error: { ...font.body, color: colors.danger },
});
