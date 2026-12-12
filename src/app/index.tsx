import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { HomeScreen } from '@/components/HomeScreen';
import { TeamPhotos } from '@/components/PhotoContext';
import { PendingScreen } from '@/components/PendingScreen';
import { colors } from '@/components/ui';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { isSwitchingAccount, loadMembership, normalizeTeamCode, type Membership } from '@/lib/team';
import { useAnonymousUser } from '@/lib/useAnonymousUser';
import { font } from '@/config/typography';

// Koden fra invitasjonslenken huskes her mens appen er åpen, fordi siden lastes på nytt
// når vi fjerner koden fra adressefeltet.
let pendingInvite: string | null = null;

type Phase = { kind: 'laster' } | { kind: 'velkommen' } | { kind: 'med'; membership: Membership };

export default function StartScreen() {
  const auth = useAnonymousUser();
  const router = useRouter();
  // Invitasjonslenke: .../?team=kode
  const params = useLocalSearchParams<{ team?: string }>();
  const [phase, setPhase] = useState<Phase>({ kind: 'laster' });
  const [inviteCode] = useState(() => {
    if (typeof params.team === 'string' && params.team) {
      pendingInvite = normalizeTeamCode(params.team);
    }
    return pendingInvite;
  });

  // Fjern koden fra adressefeltet først når man er med i teamet. Før det må den bli stående,
  // så «Legg til på Hjem-skjerm» på iPhone tar med koden til hjemskjerm-appen.
  const joined = phase.kind === 'med';
  useEffect(() => {
    if (joined && params.team) router.replace('/');
  }, [joined, params.team, router]);

  const uid = auth.status === 'innlogget' ? auth.user.uid : null;

  const refresh = useCallback(async () => {
    if (!uid) return;
    setPhase({ kind: 'laster' });
    const membership = await loadMembership(uid);
    // Bytter til gammel bruker med kode: vent på ny innlogging (refresh kjøres da på nytt).
    if (!membership && isSwitchingAccount()) return;
    if (membership) pendingInvite = null;
    setPhase(membership ? { kind: 'med', membership } : { kind: 'velkommen' });
  }, [uid]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (auth.status === 'feil') {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Kunne ikke koble til. {auth.message}</Text>
      </View>
    );
  }

  if (!uid || phase.kind === 'laster') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (phase.kind === 'velkommen') {
    return <WelcomeScreen uid={uid} inviteCode={inviteCode} onJoined={refresh} />;
  }

  if (phase.membership.pending) {
    return <PendingScreen uid={uid} membership={phase.membership} onChanged={refresh} />;
  }

  return (
    <TeamPhotos team={phase.membership.teamCode} enabled={!phase.membership.pending}>
      <HomeScreen uid={uid} membership={phase.membership} onLeft={refresh} />
    </TeamPhotos>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  error: { ...font.heading, color: colors.danger, textAlign: 'center' },
});
