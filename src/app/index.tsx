import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { JoinedScreen } from '@/components/JoinedScreen';
import { colors } from '@/components/ui';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { loadMembership, normalizeTeamCode, type Membership } from '@/lib/team';
import { useAnonymousUser } from '@/lib/useAnonymousUser';

// Koden fra invitasjonslenken huskes her mens appen er åpen, fordi siden lastes på nytt
// når vi fjerner koden fra adressefeltet.
let pendingInvite: string | null = null;

type Phase = { kind: 'laster' } | { kind: 'velkommen' } | { kind: 'med'; membership: Membership };

export default function StartScreen() {
  const auth = useAnonymousUser();
  const router = useRouter();
  // Invitasjonslenke: .../?team=kode
  const params = useLocalSearchParams<{ team?: string }>();
  const [inviteCode] = useState(() => {
    if (typeof params.team === 'string' && params.team) {
      pendingInvite = normalizeTeamCode(params.team);
    }
    return pendingInvite;
  });
  const [phase, setPhase] = useState<Phase>({ kind: 'laster' });

  // Fjern koden fra adressefeltet, så den ikke blir liggende synlig.
  useEffect(() => {
    if (params.team) router.replace('/');
  }, [params.team, router]);

  const uid = auth.status === 'innlogget' ? auth.user.uid : null;

  const refresh = useCallback(async () => {
    if (!uid) return;
    setPhase({ kind: 'laster' });
    const membership = await loadMembership(uid);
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

  return <JoinedScreen uid={uid} membership={phase.membership} onLeft={refresh} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  error: { fontSize: 18, color: colors.danger, textAlign: 'center' },
});
