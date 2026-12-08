// Midlertidig side etter at man er med i teamet. Byttes ut med hovedskjermen i steg 5.
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BigButton, colors } from '@/components/ui';
import { leaveTeam, type Membership } from '@/lib/team';

type Props = { uid: string; membership: Membership; onLeft: () => void };

export function JoinedScreen({ uid, membership, onLeft }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLeave() {
    setBusy(true);
    setError(null);
    try {
      await leaveTeam(uid, membership.teamCode);
      onLeft();
    } catch {
      setError('Kunne ikke forlate teamet. Sjekk at du er på nett.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Hjelpe(h)ånd</Text>
      <Text style={styles.lead}>
        Du er med i <Text style={styles.bold}>{membership.teamName}</Text>
        {membership.displayName ? ` som ${membership.displayName}` : ''}.
      </Text>
      <Text style={styles.small}>Hovedskjermen kommer i et senere steg.</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <BigButton
        title="Forlat teamet (test)"
        variant="secondary"
        onPress={handleLeave}
        busy={busy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 16,
    backgroundColor: colors.background,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  title: { fontSize: 36, fontWeight: '700', color: colors.text, textAlign: 'center' },
  lead: { fontSize: 20, color: colors.text, textAlign: 'center' },
  bold: { fontWeight: '700' },
  small: { fontSize: 16, color: colors.muted, textAlign: 'center' },
  error: { fontSize: 16, color: colors.danger, textAlign: 'center' },
});
