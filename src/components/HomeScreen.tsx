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
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { HelpSection } from '@/components/HelpSection';
import { PlaceButtons } from '@/components/PlaceButtons';
import { PushControl } from '@/components/PushControl';
import { SettingsPanel } from '@/components/SettingsPanel';
import { StatusButtons } from '@/components/StatusButtons';
import { Card, SectionLabel, colors, radius, shadow } from '@/components/ui';
import { resetForNewDay, setMyPlace, setMyStatus, useMyMember, useAllMembers } from '@/lib/members';
import { addPlace, useTeamPlaces } from '@/lib/places';
import { useTodaysRequests, type HelpRequest } from '@/lib/requests';
import { helpKindName } from '@/config/helpKinds';
import { placeNameFrom } from '@/lib/places';
import { clearListenError, useConnectionProblem } from '@/lib/connection';
import { useHelpAlerts } from '@/lib/useHelpAlerts';
import { isInactive } from '@/lib/inactive';
import type { Membership } from '@/lib/team';
import { useNow } from '@/lib/useNow';
import { needsDailyReset, shownStatus, workDayFor, type Status } from '@/lib/workDay';

type Props = { uid: string; membership: Membership; onLeft: () => void };

export function HomeScreen({ uid, membership, onLeft }: Props) {
  const team = membership.teamCode;
  const now = useNow();
  const today = workDayFor(now);
  const me = useMyMember(team, uid);
  const members = useAllMembers(team);
  const places = useTeamPlaces(team);
  // Kolleger som ikke har brukt appen på 14 dager skjules (admin ser dem under ⚙).
  const activeMembers = members.filter((m) => m.uid === uid || !isInactive(m.updatedAt, now));
  const requests = useTodaysRequests(team, today);
  const [showSettings, setShowSettings] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const myShownStatus = me ? shownStatus(me, now) : 'ikke_pa_jobb';
  const [askTarget, setAskTarget] = useState<{ uid: string; name: string } | null>(null);
  const describeRequest = (r: HelpRequest) =>
    `${helpKindName(r.kind, r.count, r.helpersNeeded)} · ${placeNameFrom(places, r.place)}`;
  const alerts = useHelpAlerts(requests, uid, myShownStatus, describeRequest);
  const [error, setError] = useState<string | null>(null);
  const problem = useConnectionProblem();

  // Gammel feil fra forrige gang (f.eks. etter «Forlat teamet») skal ikke henge igjen.
  useEffect(() => clearListenError(), []);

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
        {problem && problem !== 'uten_nett' ? (
          <ConnectionBanner problem={problem} onReload={onLeft} />
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const myShown = shownStatus(me, now);
  const myStatus: Status | null = myShown === 'usikker' ? null : myShown;

  const onDuty = members.filter(
    (m) => m.uid !== uid && shownStatus(m, now) !== 'ikke_pa_jobb',
  ).length;
  const freeNow = members.filter((m) => m.uid !== uid && shownStatus(m, now) === 'ledig').length;
  const hasActiveRequest = requests.some((r) => r.fromUid === uid && r.state !== 'closed');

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
          <View style={styles.logo}>
            <Text style={styles.logoText}>H</Text>
            <View style={styles.logoDot} />
          </View>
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
            style={({ pressed }) => [
              styles.settingsButton,
              showSettings && styles.settingsActive,
              pressed && { opacity: 0.6 },
            ]}>
            <Text style={styles.settingsIcon}>⚙</Text>
          </Pressable>
        </View>

        <View style={styles.summary}>
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{freeNow}</Text>
            <Text style={styles.summaryLabel}>kolleger ledige</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryItem}>
            <Text style={styles.summaryNumber}>{onDuty}</Text>
            <Text style={styles.summaryLabel}>kolleger på jobb</Text>
          </View>
        </View>

        <ConnectionBanner problem={problem} onReload={onLeft} />

        <PushControl team={team} uid={uid} variant="prompt" />

        {showSettings && (
          <SettingsPanel
            team={team}
            uid={uid}
            currentName={me.displayName}
            currentPhone={me.phone}
            onTestAlert={alerts.test}
            places={places}
            isAdmin={membership.isAdmin}
            members={members}
            now={now}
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
          askTarget={askTarget}
          onClearTarget={() => setAskTarget(null)}
        />

        <Card>
          <SectionLabel>Min status</SectionLabel>
          {myShown === 'usikker' && (
            <Text style={styles.hint}>
              Statusen din er over 3 timer gammel. Trykk for å bekrefte.
            </Text>
          )}
          <StatusButtons
            current={myStatus}
            onSelect={(s) => write(() => setMyStatus(team, uid, s))}
          />
        </Card>

        <Card>
          <SectionLabel>Hvor er du?</SectionLabel>
          <PlaceButtons
            places={places}
            current={me.place}
            onSelect={(p) => write(() => setMyPlace(team, uid, p))}
            onAdd={async (name) => {
              const id = await addPlace(team, uid, name, places);
              await setMyPlace(team, uid, id);
            }}
          />
        </Card>

        <Card style={styles.listCard}>
          <SectionLabel>{`Kollegaer (${activeMembers.filter((m) => m.uid !== uid).length})`}</SectionLabel>
          <ColleagueList
            members={activeMembers}
            places={places}
            myUid={uid}
            now={now}
            onAsk={
              hasActiveRequest
                ? undefined
                : (m) => {
                    setAskTarget({ uid: m.uid, name: m.displayName });
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  }
            }
          />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  container: {
    padding: 16,
    paddingBottom: 48,
    gap: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  logoDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#FACC15',
  },
  headerText: { flex: 1 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 15, color: colors.muted },
  settingsButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    ...shadow,
  },
  settingsActive: { backgroundColor: colors.primarySoft },
  settingsIcon: { fontSize: 24, color: colors.text },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  summaryItem: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  summaryNumber: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  summaryLabel: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  summaryDivider: {
    width: 1,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.25)',
    marginHorizontal: 12,
  },
  listCard: { gap: 4 },
  hint: { fontSize: 15, color: colors.muted },
  error: { fontSize: 16, color: colors.danger },
});
