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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertBanner } from '@/components/AlertBanner';
import { ChevronDown } from '@/components/icons';
import { ColleagueList } from '@/components/ColleagueList';
import { FreeNow } from '@/components/FreeNow';
import { ColleagueCard } from '@/components/ColleagueCard';
import { colleagueSummary } from '@/lib/colleagueSummary';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { HelpSection } from '@/components/HelpSection';
import { WaitingMembers } from '@/components/WaitingMembers';
import { OldMeCard } from '@/components/OldMeCard';
import { PlaceButtons } from '@/components/PlaceButtons';
import { PlanPanel } from '@/components/PlanPanel';
import { PlanTabs, type PlanTab } from '@/components/PlanTeam';
import { PlanPrompt } from '@/components/PlanPrompt';
import { NewsBand } from '@/components/NewsBand';
import { SinceLastCard } from '@/components/SinceLastCard';
import { useTeamInfo } from '@/lib/teamInfoStore';
import { DailyTasks } from '@/components/DailyTasks';
import { PushControl } from '@/components/PushControl';
import { SettingsPanel } from '@/components/SettingsPanel';
import { BottomNav, NAV_GAP, NAV_HEIGHT, type NavTab } from '@/components/BottomNav';
import { TopBar } from '@/components/TopBar';
import { BigButton, Card, SectionLabel, colors, radius, shadow } from '@/components/ui';
import { ChatScreen } from '@/components/ChatScreen';
import { dayEntries, expiredEvents, withTeamMeetings } from '@/lib/calendar';
import { newsItems } from '@/lib/newsBand';
import { markDipsChecked, useDipsCheck } from '@/lib/dipsStore';
import { removeEvent, useTeamEvents } from '@/lib/calendarStore';
import { monthOf, timeline, unreadCount } from '@/lib/chat';
import { sinceLast } from '@/lib/sinceLast';
import { useSinceLast } from '@/lib/useSinceLast';
import { useAbsences, useChatMonths, useChatSeen } from '@/lib/chatStore';
import {
  resetForNewDay,
  setMyCanHelp,
  clearMyCanHelp,
  setMyCanTake,
  setMyPlace,
  setMyStatus,
  useMyMember,
  useAllMembers,
  type Member,
} from '@/lib/members';
import { addPlace, useTeamPlaces } from '@/lib/places';
import { cleanupOldRequests, useTodaysRequests, type HelpRequest } from '@/lib/requests';
import { helpKindName } from '@/config/helpKinds';
import { canTakeNow, shownCount } from '@/lib/requestTypes';
import { badgeLive } from '@/lib/offers';
import { STATUS_INFO } from '@/config/statuses';
import { START_PLACE } from '@/config/places';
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
import { expiredCancels, withCancels, withMeetings } from '@/lib/meetings';
import {
  removeCancel,
  skipMeeting,
  unskipMeeting,
  useMeetingCancels,
  useMeetingSkips,
  useTeamMeetings,
} from '@/lib/meetingStore';
import { needsDailyReset, onDutyToday, osloMinutes, shownStatus, workDayFor } from '@/lib/workDay';
import { setErrorReporter } from '@/lib/errorReporter';
import { tapFeedback } from '@/lib/haptics';
import { fixedColors } from '@/config/theme';
import { font } from '@/config/typography';

type Props = { uid: string; membership: Membership; onLeft: () => void };

export function HomeScreen({ uid, membership, onLeft }: Props) {
  const team = membership.teamCode;
  const now = useNow();
  const today = workDayFor(now);
  const me = useMyMember(team, uid);
  const teamInfo = useTeamInfo(team, !membership.pending);
  const allMembers = useAllMembers(team);
  // Nye som venter på godkjenning vises ikke for teamet, bare som kort for admin.
  const members = allMembers.filter((m) => !m.pending);
  const waiting = membership.isAdmin ? allMembers.filter((m) => m.pending) : [];
  const places = useTeamPlaces(team);
  // Kolleger som ikke har brukt appen på 14 dager skjules (admin ser dem under ⚙).
  const activeMembers = members.filter((m) => m.uid === uid || !isInactive(m.updatedAt, now));
  // «Er du Kari fra før?» og gjenopprettingskoden (Rikard 9. des).
  const { notMe, addNotMe } = useNotMe(team, uid);
  const recoveryCode = useMyRecoveryCode(team, uid);
  const requests = useTodaysRequests(team, today);
  // Gamle forespørsler slettes én gang i døgnet (gjennomgang 10. des): egne, eller alle for admin.
  useEffect(() => {
    cleanupOldRequests(team, uid, !!membership.isAdmin, today).catch(() => {});
  }, [team, uid, membership.isAdmin, today]);
  // «Kan ta X» følger tilbudet, også før eieren åpner appen igjen (Rikard 9. des).
  // Tilbudet utløper etter OFFER_TTL_MIN minutter, eller når personen ikke er Ledig (Rikard 14. des).
  const withOffer = (m: Member) => {
    if (!m.canTake && !m.canHelp) return m;
    if (!badgeLive(shownStatus(m, now) === 'ledig', m.uid, m.updatedAt, requests, now)) {
      return { ...m, canTake: undefined, canHelp: undefined };
    }
    const n = canTakeNow(m.canTake, m.uid, requests);
    return n === m.canTake ? m : { ...m, canTake: n };
  };
  const shownMembers = activeMembers.map(withOffer);
  // Faste teammøter (Rikard 11. des) legges inn i planen til alle i teamet av seg selv.
  const meetings = useTeamMeetings(team);
  const meetingSkips = useMeetingSkips(team);
  const ownPlan = useTeamPlan(team);
  // Avlyste teammøter (Rikard 31. des) gir ingen påminnelse og vises overstreket i planen.
  const meetingCancels = useMeetingCancels(team);
  const plan = withCancels(
    withMeetings(ownPlan, meetings, [uid, ...members.map((m) => m.uid)], meetingSkips),
    meetingCancels,
  );
  const myPlan = plan.filter((i) => i.uid === uid);
  const mySkipped = new Set(meetingSkips.filter((s) => s.uid === uid).map((s) => s.meeting));
  const onSkipMeeting = (id: string, skip: boolean) =>
    skip ? skipMeeting(team, uid, id) : unskipMeeting(team, uid, id);
  const [showPlan, setShowPlan] = useState(false);
  const [showChat, setShowChat] = useState<false | 'chat'>(false);
  /** Fanen i Plan: Begge (standard), Meg (Min plan) eller Team (teamkalenderen). Rikard 11. des. */
  const [planTab, setPlanTab] = useState<PlanTab>('team');
  const events = useTeamEvents(team);
  // Arrangementer som er over, slettes av den som la dem inn (og av admin). Én gang per åpning;
  // flyttet hit fra teamkalender-fanen (fjernet 11. des).
  const eventsCleaned = useRef(false);
  useEffect(() => {
    if (eventsCleaned.current || events.length === 0) return;
    eventsCleaned.current = true;
    for (const e of expiredEvents(events, today))
      if (e.uid === uid || membership.isAdmin) removeEvent(team, e.id).catch(() => {});
  }, [events, today, uid, membership.isAdmin, team]);
  // Avlysninger fra tidligere uker slettes på samme måte.
  const cancelsCleaned = useRef(false);
  useEffect(() => {
    if (cancelsCleaned.current || meetingCancels.length === 0) return;
    cancelsCleaned.current = true;
    for (const c of expiredCancels(meetingCancels, today))
      if (c.uid === uid || membership.isAdmin) removeCancel(team, c.id).catch(() => {});
  }, [meetingCancels, today, uid, membership.isAdmin, team]);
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
  // «Siden sist» (Rikard 12. des): én linje når man kommer tilbake etter minst 30 min.
  const sinceLastSeen = useSinceLast(team, uid);
  const sinceLine =
    sinceLastSeen.since === null
      ? null
      : sinceLast({
          since: sinceLastSeen.since,
          myUid: uid,
          chat: timeline(chatMsgs, absences),
          events,
          members,
        });
  const dismissSince = sinceLastSeen.dismiss;
  useEffect(() => {
    if (showChat) dismissSince();
  }, [showChat, dismissSince]);
  const [showSettings, setShowSettings] = useState(false);
  const [menyKey, setMenyKey] = useState(0);
  const [showPlace, setShowPlace] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const myShownStatus = me ? shownStatus(me, now) : 'ikke_pa_jobb';
  const myOnDuty = me ? onDutyToday(me, now) : false;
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
    myOnDuty,
  );
  const [error, setError] = useState<string | null>(null);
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
  // Satt status i dag, men ikke oppdatert på 3 timer: vises som Borte (Rikard 14. des).
  const stale = myShown === 'ikke_pa_jobb' && onDutyToday(me, now);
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
  const navSpace = NAV_HEIGHT + Math.max(insets.bottom, NAV_GAP);
  // Den faste «Be om hjelp» nederst er fjernet (Rikard 10. des): hjelpetypene står på Hjem.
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
    // Plan åpner alltid på Begge fra bunnmenyen; «borte i dag» o.l. åpner Team.
    if (t === 'plan' && !showPlan) setPlanTab('team');
    // Min plan og Meny er egne sider (10. des); trykk på samme fane igjen blir stående.
    setShowPlan(t === 'plan');
    // Meny er en egen side (10. des). Trykk på Meny igjen går tilbake til Meny-forsiden.
    setShowSettings(t === 'meny');
    if (t === 'meny') setMenyKey((k) => k + 1);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  /** Teamets kalender ligger i Plan › Team (sammen med min plan, 11. des). */
  const openTeamPlan = () => {
    setShowChat(false);
    setShowSettings(false);
    setShowPlan(true);
    setPlanTab('team');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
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
        onOpenCalendar={openTeamPlan}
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
        contentContainerStyle={[styles.scroll, { paddingBottom: navSpace + 32 }]}>
        {showSettings ? (
          <View style={[styles.column, { paddingTop: insets.top + 20 }]}>
            <ConnectionBanner problem={problem} onReload={onLeft} />
            <SettingsPanel
              key={menyKey}
              teamInfo={teamInfo}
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
              meetings={meetings}
              onAddPlace={(name) => addPlace(team, uid, name, places)}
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
              meetings={meetings}
              onSkipMeeting={onSkipMeeting}
              cancels={meetingCancels}
              places={places}
              today={today}
              myPlace={me.place}
              onAddPlace={(name) => addPlace(team, uid, name, places)}
              tabs={<PlanTabs tab={planTab} onTab={setPlanTab} />}
              teamDay={
                planTab === 'team'
                  ? (d) =>
                      withTeamMeetings(
                        d,
                        dayEntries(
                          d,
                          events,
                          absences.filter((a) => a.to >= today),
                          chatMsgs,
                        ),
                        // Møtene jeg deltar på står allerede i planen min; bare de jeg har
                        // valgt bort vises som teamlinje («du deltar ikke»).
                        meetings.filter((m) => mySkipped.has(m.id)),
                        mySkipped,
                      )
                  : undefined
              }
              absences={absences}
              isAdmin={membership.isAdmin}
              myName={me.displayName}
              now={now}
            />
          </View>
        ) : (
          <>
            <View style={styles.top}>
              <TopBar
                name={me.displayName}
                teamName={membership.teamName}
                placeText={placeNameFrom(places, me.place)}
                placeOpen={showPlace}
                shown={myShown}
                onPlace={() => setShowPlace((v) => !v)}
                onStatus={(st) => write(() => setMyStatus(team, uid, st))}
                topInset={insets.top}></TopBar>
              <NewsBand
                items={newsItems(dipsCheck, todayEntries, now)}
                justSaved={
                  dipsCheck?.uid === uid &&
                  dipsCheck.count === 0 &&
                  now.getTime() - dipsCheck.at.getTime() < 60_000
                }
                onOpen={openTeamPlan}
                onDipsNone={() => write(() => markDipsChecked(team, uid, me.displayName, 0))}
              />
            </View>

            <View style={styles.column}>
              <ConnectionBanner problem={problem} onReload={onLeft} />

              {sinceLine && (
                <SinceLastCard
                  line={sinceLine}
                  onClose={sinceLastSeen.dismiss}
                  onOpen={() => {
                    sinceLastSeen.dismiss();
                    if (sinceLine.chat > 0) onNav('chat');
                    else openTeamPlan();
                  }}
                />
              )}

              <WaitingMembers team={team} waiting={waiting} now={now} />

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
                isAdmin={membership.isAdmin}
                offDuty={myShown === 'ikke_pa_jobb'}
                staleLabel={stale ? STATUS_INFO[me.status].label : undefined}
                onStart={() => {
                  // Gammel status (over 3 timer): «Ja» setter samme status og sted igjen.
                  if (stale) return write(() => setMyStatus(team, uid, me.status));
                  // Alle starter dagen på kontoret (13. des): ingen stedsvelger, sted byttes i toppen.
                  write(async () => {
                    await setMyPlace(team, uid, START_PLACE);
                    await setMyStatus(team, uid, 'ledig');
                  });
                }}
                onSetPlace={(p) => setMyPlace(team, uid, p)}
                onAddPlace={(name) => addPlace(team, uid, name, places)}
                onSetStatus={(st) => {
                  tapFeedback();
                  return setMyStatus(team, uid, st);
                }}
                onSetCanTake={(n) => setMyCanTake(team, uid, n)}
                onSetCanHelp={(on) => setMyCanHelp(team, uid, on)}
                onClearCanHelp={() => clearMyCanHelp(team, uid)}
                onAskMember={(memberUid, name) => {
                  setAskTarget({ uid: memberUid, name, offer: true });
                  scrollRef.current?.scrollTo({ y: 0, animated: true });
                }}
              />

              {myShown !== 'ikke_pa_jobb' && (
                <DailyTasks
                  team={team}
                  uid={uid}
                  name={me.displayName}
                  today={today}
                  now={now}
                  members={members}
                  enabled={!membership.pending}
                />
              )}

              <FreeNow
                free={shownMembers.filter((m) => m.uid !== uid && shownStatus(m, now) === 'ledig')}
                places={places}
                onOpen={(m) => setOpenUid(m.uid)}
              />

              {/* «Alle kolleger» er lukket til man åpner den (skisse F, Rikard 10. des). */}
              <View style={styles.allCard}>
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
                  <ChevronDown color={colors.link} size={20} up={showAll} />
                </Pressable>
                {showAll && (
                  <View style={styles.allList}>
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
                  </View>
                )}
              </View>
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
  top: { maxWidth: 560, width: '100%', alignSelf: 'center' },
  column: {
    paddingHorizontal: 16,
    gap: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  flex: { flex: 1 },
  // Overskriften og lista er én boks som vokser når den åpnes (Rikard 2. jan).
  allCard: { borderRadius: 24, backgroundColor: colors.card, overflow: 'hidden' },
  allList: {
    marginHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  allHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  allTitle: { ...font.title, color: colors.heading },
  allCount: { fontWeight: '600', color: colors.text3 },
  allSummary: { ...font.small, color: colors.text3 },
  sumFree: { fontWeight: '700', color: colors.green },
  sumBusy: { fontWeight: '700', color: colors.red },
  error: { ...font.body, color: colors.danger },
});
