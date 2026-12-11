// «Venter på godkjenning» (gjennomgang 10. des): nye i et team med admin ser ingenting av
// teamet før admin har godtatt dem. Skjermen lytter bare på eget medlemsdokument, og går
// videre av seg selv når admin trykker «Godta» (eller tilbake til start ved «Avvis»).
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { RecoverForm } from '@/components/RecoverForm';
import { BigButton, Card, colors } from '@/components/ui';
import { useMyPending } from '@/lib/members';
import { notifyNewMember } from '@/lib/push';
import { recoverAccount } from '@/lib/recoveryStore';
import { leaveTeam, type Membership } from '@/lib/team';
import { font } from '@/config/typography';

type Props = { uid: string; membership: Membership; onChanged: () => void };

export function PendingScreen({ uid, membership, onChanged }: Props) {
  const team = membership.teamCode;
  const pending = useMyPending(team, uid);
  const [busy, setBusy] = useState(false);
  const [showRecover, setShowRecover] = useState(false);

  // Si fra til admin (varsel på låst skjerm) én gang per økt.
  useEffect(() => {
    notifyNewMember(team);
  }, [team]);

  // Godtatt (false) eller avvist (null): last inn på nytt.
  useEffect(() => {
    if (pending === false || pending === null) onChanged();
  }, [pending, onChanged]);

  async function cancel() {
    setBusy(true);
    try {
      await leaveTeam(uid, team);
    } finally {
      onChanged();
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          Venter på godkjenning
        </Text>
        <Text style={styles.text}>
          Hei, {membership.displayName || 'du'}! Admin i {membership.teamName} må godta deg før du
          ser kollegene. Du får beskjed her så snart det er gjort, og kan lukke appen så lenge.
        </Text>
        <View style={styles.wait} accessibilityLiveRegion="polite">
          <Text style={styles.waitText}>Venter …</Text>
        </View>
      </Card>

      <Card style={styles.card}>
        {showRecover ? (
          <>
            <Text style={styles.small}>
              Har du vært med før? Skriv gjenopprettingskoden din (står under Meny i den gamle
              appen, eller spør admin).
            </Text>
            <RecoverForm onRecover={(code) => recoverAccount(team, code, uid)} />
          </>
        ) : (
          <BigButton
            title="Jeg har vært med før"
            variant="secondary"
            onPress={() => setShowRecover(true)}
          />
        )}
        <BigButton title="Avbryt" variant="secondary" busy={busy} onPress={cancel} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: { gap: 12 },
  title: { ...font.title, color: colors.text },
  text: { ...font.body, color: colors.text, lineHeight: 23 },
  small: { ...font.body, color: colors.muted, lineHeight: 22 },
  wait: { paddingVertical: 8 },
  waitText: { ...font.heading, color: colors.primary },
});
