// Hovedskjermen: hjelp, min status, mitt sted og kollegaer på jobb.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type HostInstance,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertBanner } from '@/components/AlertBanner';
import { ColleagueList } from '@/components/ColleagueList';
import { FreeNow } from '@/components/FreeNow';
import { ColleagueCard } from '@/components/ColleagueCard';
import { colleagueSummary } from '@/lib/colleagueSummary';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { HelpSection } from '@/components/HelpSection';
import { OldMeCard } from '@/components/OldMeCard';
import { PlaceButtons } from '@/components/PlaceButtons';
import { PlanPanel } from '@/components/PlanPanel';
import { PlanPrompt } from '@/components/PlanPrompt';
import { NewsBand } from '@/components/NewsBand';
import { PushControl } from '@/components/PushControl';
import { SettingsPanel } from '@/components/SettingsPanel';
import { BottomNav, NAV_GAP, NAV_HEIGHT, type NavTab } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { BigButton, Card, SectionLabel, colors, radius, shadow } from '@/components/ui';
import { ChatScreen } from '@/components/ChatScreen';
import { dayEntries, daySummary } from '@/lib/calendar';
import { newsItems } from '@/lib/newsBand';
import { markDipsChecked, useDipsCheck } from '@/lib/dipsStore';
import { useTeamEvents } from '@/lib/calendarStore';
import { monthOf, timeline, unreadCount } from '@/lib/chat';
import { useAbsences, useChatMonths, useChatSeen } from '@/lib/chatStore';
import {
  resetForNewDay,
  setMyCanHelp,
  setMyCanTake,
  setMyPlace,
  setMyStatus,
  useMyMember,
  useAllMembers,
  type Member,
} from '@/lib/members';
import { addPlace, useTeamPlaces } from '@/lib/places';
import { useTodaysRequests, type HelpRequest } from '@/lib/requests';
import { helpKindName } from '@/config/helpKinds';
import { canTakeNow, shownCount } from '@/lib/requestTypes';
import { STATUS_INFO } from '@/config/statuses';
import { placeNameFrom } from '@/lib/places';
import { clearListenError, useConnectionProblem } from '@/lib/connection';
import { useHelpAlerts } from '@/lib/useHelpAlerts';
import { useHiddenRequests } from '@/lib/hiddenRequests';
import { isInactive } from '@/lib/inactive';
import { possibleOldMe } from '@/lib/duplicates';
import { useNotMe } from '@/lib/duplicatesStore';
import { recoverAccount, useMyRecoveryCode } from '@/lib/recoveryStore';
import type { Membership } from '@/lib/team';
import { useNow } from '@/lib/useNow';
import { activeItem, busyText, isDoneFor, itemsForDay, restOfDayLines } from '@/lib/plan';
import { useTeamPlan } from '@/lib/planStore';
import { needsDailyReset, osloMinutes, shownStatus, workDayFor } from '@/lib/workDay';
import { setErrorReporter } from '@/lib/errorReporter';
import { tapFeedback } from '@/lib/haptics';
import { font } from '@/config/typography';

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
  // «Er du Kari fra før?» og gjenopprettingskoden (Rikard 9. des).
  const { notMe, addNotMe } = useNotMe(team, uid);
  const recoveryCode = useMyRecoveryCode(team, uid);
  const requests = useTodaysRequests(team, today);
  // «Kan ta X» følger tilbudet, også før eieren åpner appen igjen (Rikard 9. des).
  const withOffer = (m: Member) => {
    const n = canTakeNow(m.canTake, m.uid, requests);
    return n === m.canTake ? m : { ...m, canTake: n };
  };
  const shownMembers = activeMembers.map(withOffer);
  const plan = useTeamPlan(team);
  const myPlan = plan.filter((i) => i.uid === uid);
  const [showPlan, setShowPlan] = useState(false);
  const [showChat, setShowChat] = useState<false | 'chat' | 'calendar'>(false);
  const events = useTeamEvents(team);
  // Teamchat: lytter bare på denne måneden (én lesing per ny melding) for tallet på 💬.
  const chatMsgs = useChatMonths(team, [monthOf(today)]);
  const absences = useAbsences(team);
  const dipsCheck = useDipsCheck(team);
  const chatSeen = useChatSeen(team, uid);
  const chatUnread =
    chatSeen.seen === null
      ? 0
      : unreadCount(
          timeline(
            chatMsgs,
            absences.filter((a) => a.to >= today),
          ),
          uid,
          chatSeen.seen,
        );
  const [showSettings, setShowSettings] = useState(false);
  const [menyKey, setMenyKey] = useState(0);
  const [showPlace, setShowPlace] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const myShownStatus = me ? shownStatus(me, now) : 'ikke_pa_jobb';
  // Kortet når man trykker på en kollega (Rikard 10. des).
  const [openUid, setOpenUid] = useState<string | null>(null);
  const [askTarget, setAskTarget] = useState<{
    uid: string;
    name: string;
    offer?: boolean;
  } | null>(null);
  const describeRequest = (r: HelpRequest) =>
    `${helpKindName(r.kind, shownCount(r), r.helpersNeeded)} · ${placeNameFrom(places, r.place)}`;
  const hidden = useHiddenRequests(team, uid, today);
  const alerts = useHelpAlerts(
    requests,
    uid,
    myShownStatus,
    describeRequest,
    hidden.ready ? hidden.hidden : null,
  );
  const [error, setError] = useState<string | null>(null);
  // Fast «Be om hjelp» nederst (valgt 8. des): vises når hjelpetypene er utenfor skjermen.
  const askRef = useRef<HostInstance>(null);
  const scrollYRef = useRef(0);
  // Hvor «Be om hjelp» står på skjermen (y), eller null når den ikke vises.
  const [askWinY, setAskWinY] = useState<number | null>(null);
  const [viewH, setViewH] = useState(0);
  const checkAsk = useCallback(() => {
    const el = askRef.current;
    if (!el) {
      setAskWinY(null);
      return;
    }
    el.measureInWindow((_x: number, y: number, _w: number, h: number) =>
      setAskWinY(h > 0 ? y : null),
    );
  }, []);
  const problem = useConnectionProblem();

  // Gammel feil fra forrige gang (f.eks. etter «Forlat teamet») skal ikke henge igjen.
  useEffect(() => clearListenError(), []);

  // Medlemsdokumentet er borte (forlatt på en annen enhet): tilbake til Velkommen.
  useEffect(() => {
    if (me === null) onLeft();
  }, [me, onLeft]);

  // Automatiske feilrapporter sendes i mitt navn (errorReporter.ts).
  const myName = me?.displayName;
  useEffect(() => {
    if (!myName) return;
    setErrorReporter({ team, uid, name: myName });
    return () => setErrorReporter(null);
  }, [team, uid, myName]);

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
  const oldMe = notMe === null ? null : possibleOldMe(me, members, notMe, now);
  // «Møte til 10:00» ved navnet til kolleger med en avtale som pågår nå.
  const nowMin = osloMinutes(now);
  const planText: Record<string, string> = {};
  for (const m of members) {
    const active = activeItem(
      plan.filter((i) => i.uid === m.uid),
      today,
      nowMin,
    );
    if (active) planText[m.uid] = busyText(active);
  }
  // Båndet «Nytt i dag»: dagens arrangementer og hvem som er borte (teamkalenderen).
  const todayEntries = dayEntries(
    today,
    events,
    absences.filter((a) => a.to >= today),
    [],
  );
  const hasActiveRequest = requests.some((r) => r.fromUid === uid && r.state !== 'closed');
  // Vises når overskriften «Be om hjelp» er under skjermkanten (eller scrollet forbi).
  // Bunnmenyen dekker nederste del av skjermen.
  const navSpace = NAV_HEIGHT + Math.max(insets.bottom, NAV_GAP);
  // Ikke over Min plan eller Meny: der er «Be om hjelp» én trykk unna via Hjem (Rikard 10. des:
  // knappen la seg oppå «+ Legg til aktivitet»).
  const showAskBar =
    !showPlan &&
    !showSettings &&
    askWinY !== null &&
    viewH > 0 &&
    (askWinY + 60 > viewH - navSpace - 80 || askWinY + 120 < 0);
  // «Spør» fra «Ledige nå» og fra kollegalisten.
  const askColleague =
    hasActiveRequest || myShown === 'ikke_pa_jobb'
      ? undefined
      : (m: Member) => {
          setAskTarget({ uid: m.uid, name: m.displayName });
          scrollRef.current?.scrollTo({ y: 0, animated: true });
        };
  const others = shownMembers.filter((m) => m.uid !== uid);
  const summary = colleagueSummary(others.map((m) => shownStatus(m, now)));
  const navActive: NavTab = showChat ? 'chat' : showPlan ? 'plan' : showSettings ? 'meny' : 'hjem';
  const onNav = (t: NavTab) => {
    if (t === 'chat') {
      // Chatten har bunnmenyen selv (Rikard 10. des); trykk på Chat igjen blir stående.
      if (!showChat) setShowChat('chat');
      return;
    }
    setShowChat(false);
    // Min plan og Meny er egne sider (10. des); trykk på samme fane igjen blir stående.
    setShowPlan(t === 'plan');
    // Meny er en egen side (10. des). Trykk på Meny igjen går tilbake til Meny-forsiden.
    setShowSettings(t === 'meny');
    if (t === 'meny') setMenyKey((k) => k + 1);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const bottomNav = (
    <BottomNav
      active={navActive}
      planCount={itemsForDay(myPlan, today).filter((i) => !isDoneFor(i, now)).length}
      chatCount={showChat ? 0 : chatUnread}
      bottomInset={insets.bottom}
      onPress={onNav}
    />
  );

  if (showChat) {
    return (
      <ChatScreen
        team={team}
        uid={uid}
        name={me.displayName}
        isAdmin={membership.isAdmin}
        today={today}
        onSeen={chatSeen.markSeen}
        lastSeen={chatSeen.seen}
        names={Object.fromEntries(members.map((m) => [m.uid, m.displayName]))}
        personColors={Object.fromEntries(members.map((m) => [m.uid, m.color ?? '']))}
        onSetStatus={(st) => {
          tapFeedback();
          return setMyStatus(team, uid, st);
        }}
        startInCalendar={showChat === 'calendar'}
        navSpace={navSpace}
        bottomNav={bottomNav}
      />
    );
  }

  // Påminnelser fra planen (banner, lyd og «Sett meg Opptatt») på både Hjem og Min plan.
  const planPrompt = (
    <PlanPrompt
      team={team}
      uid={uid}
      items={myPlan}
      today={today}
      now={now}
      placeName={(id) => placeNameFrom(places, id)}
      showBanner={alerts.show}
      onStatus={async (st, place) => {
        await write(async () => {
          if (place) await setMyPlace(team, uid, place);
          await setMyStatus(team, uid, st);
        });
      }}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      {alerts.banner && (
        <AlertBanner
          banner={alerts.banner}
          onPress={() => {
            alerts.dismiss();
            scrollRef.current?.scrollTo({ y: 0, animated: true });
          }}
        />
      )}
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: navSpace + (showAskBar ? 96 : 32) },
        ]}
        scrollEventThrottle={100}
        onScroll={(e) => {
          scrollYRef.current = e.nativeEvent.contentOffset.y;
          checkAsk();
        }}
        onContentSizeChange={checkAsk}
        onLayout={(e) => {
          setViewH(e.nativeEvent.layout.height);
          checkAsk();
        }}>
        {showSettings ? (
          <View style={[styles.column, { paddingTop: insets.top + 20 }]}>
            <ConnectionBanner problem={problem} onReload={onLeft} />
            <SettingsPanel
              key={menyKey}
              team={team}
              teamName={membership.teamName}
              uid={uid}
              currentName={me.displayName}
              currentPhone={me.phone}
              currentColor={me.color}
              recoveryCode={recoveryCode}
              onTestAlert={alerts.test}
              places={places}
              isAdmin={membership.isAdmin}
              members={members}
              now={now}
              onLeft={onLeft}
              onPageChange={() => scrollRef.current?.scrollTo({ y: 0, animated: false })}
            />
          </View>
        ) : showPlan ? (
          // Min plan er en egen side med bare planene (Rikard 10. des), som Meny.
          <View style={[styles.column, { paddingTop: insets.top + 20 }]}>
            <ConnectionBanner problem={problem} onReload={onLeft} />
            {planPrompt}
            <PlanPanel
              team={team}
              uid={uid}
              items={myPlan}
              places={places}
              today={today}
              myPlace={me.place}
              onAddPlace={(name) => addPlace(team, uid, name, places)}
              onOpenCalendar={() => setShowChat('calendar')}
              calendarSub={todayEntries.length ? `I dag: ${daySummary(todayEntries)}` : undefined}
              now={now}
            />
          </View>
        ) : (
          <>
            <View style={styles.top}>
              <View style={{ paddingTop: insets.top, backgroundColor: colors.brand }} />
              <TopBar
                name={me.displayName}
                teamName={membership.teamName}
                placeText={placeNameFrom(places, me.place)}
                placeOpen={showPlace}
                shown={myShown}
                onPlace={() => setShowPlace((v) => !v)}
                onStatus={(st) => write(() => setMyStatus(team, uid, st))}>
                {myShown === 'usikker' && (
                  <View style={styles.staleRow}>
                    <Text style={styles.stale}>
                      Er du fortsatt {STATUS_INFO[me.status].label}? Ellers trykk riktig over.
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => write(() => setMyStatus(team, uid, me.status))}
                      style={({ pressed }) => [styles.staleYes, pressed && { opacity: 0.8 }]}>
                      <Text style={styles.staleYesText}>Ja</Text>
                    </Pressable>
                  </View>
                )}
              </TopBar>
              <NewsBand
                items={newsItems(dipsCheck, todayEntries, now)}
                justSaved={
                  dipsCheck?.uid === uid &&
                  dipsCheck.count === 0 &&
                  now.getTime() - dipsCheck.at.getTime() < 60_000
                }
                onOpen={() => setShowChat('calendar')}
                onDipsNone={() => write(() => markDipsChecked(team, uid, me.displayName, 0))}
              />
            </View>

            <View style={styles.column}>
              <ConnectionBanner problem={problem} onReload={onLeft} />

              {oldMe && (
                <OldMeCard
                  old={oldMe}
                  now={now}
                  onRecover={(code) => recoverAccount(team, code, uid)}
                  onNo={() => addNotMe(oldMe.uid)}
                />
              )}

              {showPlace && (
                <Card>
                  <SectionLabel>Hvor er du?</SectionLabel>
                  <PlaceButtons
                    places={places}
                    current={me.place}
                    rooms={false}
                    onSelect={(p) => write(() => setMyPlace(team, uid, p))}
                    onAdd={async (name) => {
                      const id = await addPlace(team, uid, name, places);
                      await setMyPlace(team, uid, id);
                    }}
                  />
                  <BigButton
                    title="Ferdig"
                    variant="secondary"
                    onPress={() => setShowPlace(false)}
                  />
                </Card>
              )}

              {planPrompt}

              <PushControl team={team} uid={uid} variant="prompt" />

              {error && <Text style={styles.error}>{error}</Text>}

              <HelpSection
                askRef={askRef}
                team={team}
                uid={uid}
                me={me}
                members={members.map(withOffer)}
                requests={requests}
                places={places}
                now={now}
                askTarget={askTarget}
                onClearTarget={() => setAskTarget(null)}
                hidden={hidden.hidden}
                onHide={(id) => {
                  hidden.hide(id);
                  alerts.dismiss();
                }}
                onShowHidden={hidden.showAll}
                offDuty={myShown === 'ikke_pa_jobb'}
                onStart={() => {
                  // Første gang (eller sted «Annet»): spør hvor man er med en gang.
                  if (me.place === 'annet') setShowPlace(true);
                  write(() => setMyStatus(team, uid, 'ledig'));
                }}
                onSetPlace={(p) => setMyPlace(team, uid, p)}
                onAddPlace={(name) => addPlace(team, uid, name, places)}
                onSetStatus={(st) => {
                  tapFeedback();
                  return setMyStatus(team, uid, st);
                }}
                onSetCanTake={(n) => setMyCanTake(team, uid, n)}
                onSetCanHelp={(on) => setMyCanHelp(team, uid, on)}
                onAskMember={(memberUid, name) => {
                  setAskTarget({ uid: memberUid, name, offer: true });
                  scrollRef.current?.scrollTo({ y: 0, animated: true });
                }}
              />

              <FreeNow
                free={shownMembers.filter((m) => m.uid !== uid && shownStatus(m, now) === 'ledig')}
                places={places}
                onOpen={(m) => setOpenUid(m.uid)}
              />

              {/* «Alle kolleger» er lukket til man åpner den (skisse F, Rikard 10. des). */}
              <Pressable
                accessibilityRole="button"
                aria-expanded={showAll}
                onPress={() => setShowAll((v) => !v)}
                style={({ pressed }) => [styles.allHead, pressed && { opacity: 0.85 }]}>
                <View style={styles.flex}>
                  <Text style={styles.allTitle} accessibilityRole="header">
                    Alle kolleger <Text style={styles.allCount}>({others.length})</Text>
                  </Text>
                  {summary.length > 0 && (
                    <Text style={styles.allSummary}>
                      {summary.map((p, i) => (
                        <Text key={p.status}>
                          {i > 0 && ' · '}
                          <Text
                            style={
                              p.status === 'ledig'
                                ? styles.sumFree
                                : p.status === 'opptatt'
                                  ? styles.sumBusy
                                  : undefined
                            }>
                            {p.text}
                          </Text>
                        </Text>
                      ))}
                    </Text>
                  )}
                </View>
                <View style={styles.chevron}>
                  <Text style={styles.chevronText}>{showAll ? '▴' : '▾'}</Text>
                </View>
              </Pressable>
              {showAll && (
                <Card style={styles.listCard}>
                  <ColleagueList
                    members={shownMembers}
                    tab="alle"
                    onTab={() => {}}
                    showTabs={false}
                    places={places}
                    myUid={uid}
                    now={now}
                    planText={planText}
                    onOpen={(m) => setOpenUid(m.uid)}
                  />
                </Card>
              )}
            </View>
          </>
        )}
      </ScrollView>
      <ColleagueCard
        member={openUid ? (members.find((m) => m.uid === openUid) ?? null) : null}
        places={places}
        now={now}
        planLines={
          openUid
            ? restOfDayLines(
                plan.filter((i) => i.uid === openUid),
                today,
                nowMin,
              )
            : []
        }
        onAsk={askColleague}
        askHint={
          myShown === 'ikke_pa_jobb'
            ? 'Start vakten din for å kunne spørre om hjelp.'
            : 'Du har allerede en forespørsel ute.'
        }
        onClose={() => setOpenUid(null)}
      />
      {showAskBar && askWinY !== null && (
        <View style={[styles.askBar, { bottom: navSpace + 8 }]} pointerEvents="box-none">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Be om hjelp. Går til hjelpetypene."
            onPress={() =>
              scrollRef.current?.scrollTo({
                y: Math.max(0, scrollYRef.current + askWinY - 16),
                animated: true,
              })
            }
            style={({ pressed }) => [styles.askBarButton, pressed && { opacity: 0.85 }]}>
            <Text style={styles.askBarText}>Be om hjelp</Text>
          </Pressable>
        </View>
      )}
      {bottomNav}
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
  scroll: { gap: 16 },
  askBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  askBarButton: {
    width: '100%',
    maxWidth: 528,
    minHeight: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    ...shadow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askBarText: { color: '#FFFFFF', ...font.heading },
  top: { maxWidth: 560, width: '100%', alignSelf: 'center' },
  column: {
    paddingHorizontal: 16,
    gap: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  staleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stale: { flex: 1, color: '#FEF3C7', ...font.body, fontWeight: '700' },
  staleYes: {
    minWidth: 72,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: colors.onBrand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staleYesText: { color: colors.brand, ...font.heading },
  listCard: { gap: 8 },
  flex: { flex: 1 },
  allHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingVertical: 10,
    paddingLeft: 20,
    paddingRight: 16,
    borderRadius: 24,
    backgroundColor: colors.card,
  },
  allTitle: { ...font.title, color: colors.heading },
  allCount: { fontWeight: '600', color: colors.text3 },
  allSummary: { ...font.small, color: colors.text3 },
  sumFree: { fontWeight: '700', color: colors.green },
  sumBusy: { fontWeight: '700', color: colors.red },
  chevron: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronText: { ...font.heading, color: colors.primaryDark },
  error: { ...font.body, color: colors.danger },
});
