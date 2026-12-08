// Hovedskjermen: hjelp, min status, mitt sted og kollegaer på jobb.
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlertBanner } from '@/components/AlertBanner';
import { ColleagueList } from '@/components/ColleagueList';
import { HelpSection } from '@/components/HelpSection';
import { PlaceButtons } from '@/components/PlaceButtons';
import { SettingsPanel } from '@/components/SettingsPanel';
import { StatusButtons } from '@/components/StatusButtons';
import { colors } from '@/components/ui';
import {
  resetForNewDay,
  setMyPlace,
  setMyStatus,
  useMyMember,
  useTodaysMembers,
} from '@/lib/members';
import { addPlace, useTeamPlaces } from '@/lib/places';
import { useTodaysRequests, type HelpRequest } from '@/lib/requests';
import { helpKindName } from '@/config/helpKinds';
import { placeNameFrom } from '@/lib/places';
import { useHelpAlerts } from '@/lib/useHelpAlerts';
import type { Membership } from '@/lib/team';
import { useNow } from '@/lib/useNow';
import { needsDailyReset, shownStatus, workDayFor, type Status } from '@/lib/workDay';

type Props = { uid: string; membership: Membership; onLeft: () => void };

export function HomeScreen({ uid, membership, onLeft }: Props) {
  const team = membership.teamCode;
  const now = useNow();
  const today = workDayFor(now);
  const me = useMyMember(team, uid);
  const members = useTodaysMembers(team, today);
  const places = useTeamPlaces(team);
  const requests = useTodaysRequests(team, today);
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const iAmFree = !!me && shownStatus(me, now) === 'ledig';
  const describeRequest = (r: HelpRequest) =>
    `${helpKindName(r.kind, r.count, r.helpersNeeded)} · ${placeNameFrom(places, r.place)}`;
  const alerts = useHelpAlerts(requests, uid, iAmFree, describeRequest);
  const [error, setError] = useState<string | null>(null);

  // Medlemsdokumentet er borte (forlatt på en annen enhet): tilbake til Velkommen.
  useEffect(() => {
    if (me === null) onLeft();
  }, [me, onLeft]);

  // Nattlig nullstilling: én skriving per ny arbeidsdag, aldri i løkke.
  const resetDoneFor = useRef<string | null>(null);
  useEffect(() => {
    if (!me || !needsDailyReset(me.workDay, now)) return;
    if (resetDoneFor.current === today) return;
    resetDoneFor.current = today;
    resetForNewDay(team, uid).catch(() => {});
  }, [me, now, today, team, uid]);

  async function write(action: () => Promise<void>) {
    setError(null);
    try {
      await action();
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
    }
  }

  if (!me) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const myShown = shownStatus(me, now);
  const myStatus: Status | null = myShown === 'usikker' ? null : myShown;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {alerts.banner && (
        <AlertBanner
          banner={alerts.banner}
          onPress={() => {
            alerts.dismiss();
            scrollRef.current?.scrollTo({ y: 0, animated: true });
          }}
        />
      )}
      <ScrollView ref={scrollRef} contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>Hjelpe(h)ånd</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {me.displayName} · {membership.teamName}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Innstillinger"
            onPress={() => setShowSettings((v) => !v)}
            style={({ pressed }) => [styles.settingsButton, pressed && { opacity: 0.6 }]}>
            <Text style={styles.settingsIcon}>⚙</Text>
          </Pressable>
        </View>

        {showSettings && (
          <SettingsPanel
            team={team}
            uid={uid}
            currentName={me.displayName}
            currentPhone={me.phone}
            onTestAlert={alerts.test}
            places={places}
            onClose={() => setShowSettings(false)}
            onLeft={onLeft}
          />
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <HelpSection
          team={team}
          uid={uid}
          me={me}
          members={members}
          requests={requests}
          places={places}
          now={now}
        />

        <Text style={styles.section}>Min status</Text>
        {myShown === 'usikker' && (
          <Text style={styles.hint}>Statusen din er over 3 timer gammel. Trykk for å bekrefte.</Text>
        )}
        <StatusButtons
          current={myStatus}
          onSelect={(s) => write(() => setMyStatus(team, uid, s))}
        />

        <Text style={styles.section}>Hvor er du?</Text>
        <PlaceButtons
          places={places}
          current={me.place}
          onSelect={(p) => write(() => setMyPlace(team, uid, p))}
          onAdd={async (name) => {
            const id = await addPlace(team, uid, name, places);
            await setMyPlace(team, uid, id);
          }}
        />

        <Text style={styles.section}>Kollegaer på jobb</Text>
        <ColleagueList members={members} places={places} myUid={uid} now={now} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  container: {
    padding: 16,
    paddingBottom: 40,
    gap: 12,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1 },
  title: { fontSize: 26, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 16, color: colors.muted },
  settingsButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F0F0',
  },
  settingsIcon: { fontSize: 26, color: colors.text },
  section: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 8 },
  hint: { fontSize: 15, color: colors.muted },
  error: { fontSize: 16, color: colors.danger },
});
