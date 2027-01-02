// «Min plan» (valgt 8. des), egen side fra bunnmenyen (10. des), nå fanen Plan › Meg (11. des). Legg inn møter, poliklinikk,
// fleks og huskelapper med få trykk (bare en kort, frivillig tittel som fritekst). Påminnelsene vises på hovedskjermen (PlanPrompt).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Dropdown } from '@/components/Dropdown';
import { PlaceButtons, RoomRow } from '@/components/PlaceButtons';
import { ChevronDown, Icon } from '@/components/icons';
import { BigButton, SectionLabel, colors, radius } from '@/components/ui';
import { WeekStrip } from '@/components/WeekStrip';
import { CheckRow } from '@/components/CheckRow';
import { AddForm } from '@/components/TeamCalendar';
import { addEventAndAnnounce, removeEvent, updateEventAndAnnounce } from '@/lib/calendarStore';
import { addAbsence, removeAbsence, updateAbsence } from '@/lib/chatStore';
import {
  entryDoneFor,
  entryParts,
  entryTone,
  initials,
  mondayOf,
  type DayEntry,
  type EntryTone,
} from '@/lib/calendar';
import { absenceInText, absenceWhen, plannedAbsences, type Absence } from '@/lib/chat';
import {
  HUSK_MINUTES,
  MAX_PLAN_TITLE,
  REMIND_BEFORE,
  REMIND_CHOICES,
  PLAN_DURATIONS,
  PLAN_STARTS,
  PLAN_TYPES,
  WEEKDAY_NAMES,
  addDays,
  clock,
  dateText,
  defaultStart,
  durationText,
  hasPlace,
  expiredItems,
  isCancelledOn,
  isDoneFor,
  occursOn,
  repeatText,
  itemName,
  weekdayOf,
  type PlanItem,
  type PlanType,
  type Repeat,
} from '@/lib/plan';
import { CLINICS, toMinutes, type Clinic } from '@/config/clinics';
import { addPlanItem, cancelPlanDay, removePlanItem, updatePlanItem } from '@/lib/planStore';
import {
  cancelFor,
  replacesMeeting,
  sameAsMeetingCopies,
  type Meeting,
  type MeetingCancel,
} from '@/lib/meetings';
import { cancelMeeting, uncancelMeeting } from '@/lib/meetingStore';
import { placeNameFrom, type Place } from '@/lib/places';
import { splitRoom, withRoom } from '@/config/places';
import { RANGE_DAYS_AHEAD } from '@/lib/dateRange';
import { privacyProblem } from '@/lib/privacy';
import { osloMinutes } from '@/lib/workDay';
import { font } from '@/config/typography';
import { splitPlaces, useRecentPlaces } from '@/lib/recentPlaces';

type Props = {
  team: string;
  uid: string;
  /** Mine avtaler (alle dager), med teamets faste møter lagt inn (`withMeetings`). */
  items: PlanItem[];
  /** Teamets faste møter (Rikard 11. des). */
  meetings?: Meeting[];
  /** «Jeg deltar ikke» på et fast teammøte. */
  onSkipMeeting?: (meetingId: string, skip: boolean) => Promise<void>;
  /** Teammøter som er avlyst én dag (Rikard 31. des). */
  cancels?: MeetingCancel[];
  places: Place[];
  /** Dagens arbeidsdag (YYYY-MM-DD). */
  today: string;
  myPlace: string;
  onAddPlace: (name: string) => Promise<string>;
  /** Fanene «Team | Mine» under tittelen (Plan, Rikard 11. des). */
  tabs?: ReactNode;
  /**
   * Fanen Team (Rikard 11. des; het først Begge): teamets dag flettes inn i min tidslinje, merket «Team».
   * Trykk på en teamlinje åpner Plan › Team.
   */
  teamDay?: (day: string) => DayEntry[];
  /** Alt fravær i teamet, til «Planlagt fravær» (Rikard 31. des). */
  absences?: Absence[];
  /** Mitt navn, for det jeg legger inn for teamet. */
  myName?: string;
  /** Admin kan endre og slette alt teamet har lagt inn. */
  isAdmin?: boolean;
  /** Åpner teamkalenderen. Brukes ikke når fanene vises (Team er da én fane unna). */
  onOpenCalendar?: () => void;
  /** Kort tekst om teamet denne uka, f.eks. «Julelunsj i dag · 2 borte». */
  calendarSub?: string;
  /** Klokka nå (oppdateres jevnlig), for å skjule ferdige avtaler. */
  now: Date;
};

type Draft = {
  type: PlanType | null;
  place: string;
  /** «Hva er det?» (frivillig, maks 40 tegn). */
  title: string;
  /** Start, minutter etter midnatt. */
  start: number;
  /** Påminnelse så mange minutter før (REMIND_CHOICES). */
  remind: number;
  minutes: number;
  repeat: Repeat;
  /** Dagen avtalen gjelder (engangs) eller ukedagen hentes fra (hver uke). */
  date: string;
  /** Hvilket steg skjemaet står på: 1 Hva slags, 2 Når, 3 Hvor/navn. */
  step: 1 | 2 | 3;
  /** «Gjentas?» og «Påminnelse» er åpnet. */
  more: boolean;
  /** Avtalen som endres (Rikard 11. des), ellers ny. */
  editId?: string;
  /** Poliklinikk fra arbeidsplanen beholdes når den endres. */
  clinic?: string;
  /** «Endre for meg» på et fast teammøte: lagres som ny egen avtale med møtets id. */
  fromMeeting?: boolean;
};

/** Legg til verdien som finnes fra før, hvis den ikke er blant valgene (f.eks. 08:45). */
function withCurrent<T extends string | number>(list: T[], current: T): T[] {
  if (list.includes(current)) return list;
  return [...list, current].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Hvor langt frem man kan legge inn en engangsavtale. */
const DAYS_AHEAD = 14;

/** Eksempler i «Hva er det?» per type. */
const TITLE_EXAMPLES: Record<PlanType, string> = {
  mote: 'Avdelingsmøte',
  poliklinikk: 'Skulderpoliklinikk',
  fleks: 'Fleks',
  husk: 'Bestille utstyr',
  annet: 'Kurs, Veiledning',
};

export function PlanPanel({
  team,
  uid,
  items,
  meetings = [],
  onSkipMeeting,
  cancels = [],
  places,
  today,
  myPlace,
  onAddPlace,
  onOpenCalendar,
  calendarSub,
  tabs,
  teamDay,
  absences = [],
  myName,
  isAdmin,
  now,
}: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  /**
   * «+ Legg til» i fanen Team (Rikard 11. des): spør først om det er for meg eller for teamet,
   * så personlige avtaler ikke havner hos alle ved en feil.
   */
  const [addFor, setAddFor] = useState<null | 'velg' | 'event'>(null);
  /** Fraværsskjemaet, der det ble åpnet: ved den valgte dagen eller i kortet «Planlagt fravær». */
  const [awayForm, setAwayForm] = useState<null | 'dag' | 'kort'>(null);
  const [plannedOpen, setPlannedOpen] = useState(false);
  const [teamInfo, setTeamInfo] = useState<string | null>(null);
  /** Teamlinja som er åpnet (viser hvem som la den inn, Endre og Slett), og den som endres. */
  const [teamPicked, setTeamPicked] = useState<string | null>(null);
  const [teamEditing, setTeamEditing] = useState<string | null>(null);
  const [awayOpen, setAwayOpen] = useState(false);
  const who = { team, uid, name: myName ?? '' };
  useEffect(() => {
    if (!teamInfo) return;
    const t = setTimeout(() => setTeamInfo(null), 6000);
    return () => clearTimeout(t);
  }, [teamInfo]);
  const [recentPlaces, rememberPlace] = useRecentPlaces(team, uid);
  /** Faste møter og poliklinikker er åpnet i første steg av «+ Legg til» (Rikard 13. des). */
  const [fixedOpen, setFixedOpen] = useState(false);
  /** Forklaringen vises bare når planen er tom, ellers bak ⓘ (Rikard 9. des). */
  const [showHelp, setShowHelp] = useState(false);
  /** Avtalen som er trykket på (viser «Fjern»). */
  const [picked, setPicked] = useState<string | null>(null);
  /** «Avlys denne gangen» er trykket og venter på «Ja» (gjelder hele teamet, så vi spør først). */
  const [askCancel, setAskCancel] = useState(false);
  /** «Si fra i chatten» når et teammøte avlyses (Rikard 31. des: valgfritt, på som standard). */
  const [announceCancel, setAnnounceCancel] = useState(true);
  /** Uka og dagen som vises i ukestripa (skisse A, Rikard 11. des). */
  const thisMonday = mondayOf(today);
  const [monday, setMonday] = useState(thisMonday);
  const [pickedDay, setPickedDay] = useState(today);
  /** Poliklinikk fra arbeidsplanen som er åpnet for å velge dager. */
  const [clinicPick, setClinicPick] = useState<{
    clinic: Clinic;
    days: number[];
    room?: string;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  /** Navn på nytt sted, skrevet inne i skjemaet. */
  const [error, setError] = useState<string | null>(null);

  // Rydd bort gamle «Bare i dag»-avtaler når planen åpnes (noen få slettinger, aldri i løkke).
  useEffect(() => {
    for (const old of expiredItems(items, today)) removePlanItem(team, old.id).catch(() => {});
    // Bare når panelet åpnes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gamle egne kopier av teammøtene (lagt inn før 11. des) som er helt like møtet, slettes: møtet
  // kommer nå av seg selv og følger med når admin endrer det. Én gang, når møtene er lest.
  const meetingsCleaned = useRef(false);
  useEffect(() => {
    if (meetingsCleaned.current || meetings.length === 0) return;
    meetingsCleaned.current = true;
    const mine = items.filter((i) => i.uid === uid);
    for (const old of sameAsMeetingCopies(mine, meetings))
      removePlanItem(team, old.id).catch(() => {});
  }, [meetings, items, uid, team]);

  // Mine: avtaler kan legges inn de neste 14 dagene, så stripa går ikke lenger frem enn det.
  // Team: et år frem, så ferie som er lagt inn tidlig kan sees i kalenderen (Rikard 31. des).
  const lastMonday = mondayOf(addDays(today, teamDay ? RANGE_DAYS_AHEAD : 13));
  const week = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n));
  const day = week.includes(pickedDay) ? pickedDay : monday === thisMonday ? today : monday;
  const itemsOn = (d: string) =>
    items.filter((i) => occursOn(i, d) || isCancelledOn(i, d)).sort((a, b) => a.start - b.start);
  const allDay = itemsOn(day);
  // Ferdige avtaler skjules 30 min etter slutt (Rikard 10. des); bare visning, ingenting slettes.
  const shown = day === today ? allDay.filter((i) => !isDoneFor(i, now)) : allDay;
  const canAdd = day >= today && day <= addDays(today, 13);
  const teamOn = (d: string) => teamDay?.(d) ?? [];
  const dotsFor = (d: string) => [
    ...new Set([
      ...itemsOn(d)
        .filter((i) => occursOn(i, d))
        .map((i) => TAG_COLORS[i.type].fg),
      // Teamets prikker (ikke faste møter, de kommer hver uke).
      ...teamOn(d)
        .filter((e) => e.type !== 'fixed')
        .map((e) => TEAM_TONE[entryTone(e)]),
    ]),
  ];
  // Team: fravær samles i én linje øverst, resten flettes inn etter klokkeslett.
  const teamToday = teamOn(day);
  const teamAway = teamToday.filter((e) => e.type === 'away');
  // Gjennomførte arrangementer og teammøter skjules også 30 min etter slutt (Rikard 12. des).
  const teamTimed = teamToday.filter(
    (e) => e.type !== 'away' && !(day === today && entryDoneFor(e, now)),
  );
  const teamStart = (e: DayEntry) =>
    e.type === 'event' ? (e.event.start ?? -1) : e.type === 'fixed' ? e.sort : -1;
  const merged: (
    { kind: 'me'; at: number; item: PlanItem } | { kind: 'team'; at: number; entry: DayEntry }
  )[] = [
    ...shown.map((item) => ({ kind: 'me' as const, at: item.start, item })),
    ...teamTimed.map((entry) => ({ kind: 'team' as const, at: teamStart(entry), entry })),
  ].sort((a, b) => a.at - b.at);

  function goWeek(m: string) {
    setMonday(m);
    setPickedDay(m === thisMonday ? today : m);
    setPicked(null);
  }

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      return true;
    } catch {
      setError('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** Endre og Slett for det jeg (eller admin) har lagt inn for teamet. */
  function teamActions(e: DayEntry) {
    const owner = e.type === 'event' ? e.event.uid : e.type === 'away' ? e.abs.uid : '';
    if (!(e.type === 'event' || e.type === 'away') || !(owner === uid || isAdmin)) return null;
    return (
      <>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Endre ${entryParts(e).title}`}
          onPress={() => {
            setError(null);
            setTeamEditing(e.key);
          }}
          style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
          <Text style={styles.editText}>Endre</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Slett ${entryParts(e).title}`}
          onPress={async () => {
            const ok = await run(e.key, () =>
              e.type === 'event' ? removeEvent(team, e.event.id) : removeAbsence(team, e.abs.id),
            );
            if (ok) setTeamPicked(null);
          }}
          style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
          <Text style={styles.removeText}>{busy === e.key ? '…' : 'Slett'}</Text>
        </Pressable>
      </>
    );
  }

  /** Skjemaet for å endre et arrangement eller fravær (samme som da det ble laget). */
  function teamEditForm(e: DayEntry) {
    if (e.type !== 'event' && e.type !== 'away') return null;
    return (
      <View key={e.key} style={[styles.item, styles.formPad]}>
        <AddForm
          day={e.type === 'event' ? e.event.day : e.abs.from}
          today={today}
          mode={e.type}
          edit={
            e.type === 'event' ? { type: 'event', event: e.event } : { type: 'away', abs: e.abs }
          }
          onCancel={() => setTeamEditing(null)}
          onEvent={async (v) => {
            if (e.type !== 'event') return;
            await updateEventAndAnnounce(who, e.event, v);
            setTeamEditing(null);
            setTeamPicked(null);
            setTeamInfo('Endret.');
          }}
          onAway={async (sub, range, _note, inChat) => {
            if (e.type !== 'away') return;
            await updateAbsence(team, e.abs.id, {
              kind: sub === 'syk' ? 'syk' : 'fravaer',
              sub: sub === 'syk' ? undefined : sub,
              ...range,
              quiet: !inChat,
            });
            setTeamEditing(null);
            setTeamPicked(null);
            setTeamInfo('Endret.');
          }}
        />
      </View>
    );
  }

  /**
   * Én linje fra teamet i fanen Team: teamets farge og et lite «Team»-merke. Trykk viser hvem som
   * la den inn, og Endre/Slett for eier og admin (Team-kalenderen er slått sammen hit, 11. des).
   */
  function teamRow(e: DayEntry, when?: string) {
    if (teamEditing === e.key) return teamEditForm(e);
    const p = entryParts(e);
    const allDay = p.time === 'Hele dagen' || p.time === '';
    const dim = e.type === 'fixed';
    const sub = when ?? (dim ? p.sub.split(' · ')[0] : p.sub);
    const open = teamPicked === e.key;
    const off =
      e.type === 'fixed' && cancels.some((c) => c.meeting === e.meeting.id && c.day === day);
    return (
      <View key={e.key} style={[styles.item, open && styles.itemOpen]}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          accessibilityLabel={`Team: ${p.title}. ${sub}.${off ? ' Avlyst.' : ''}`}
          onPress={() => setTeamPicked(open ? null : e.key)}
          style={({ pressed }) => [styles.itemRow, pressed && styles.pressed]}>
          {when === undefined && (
            <View style={styles.timeCol}>
              <Text style={[styles.timeStart, dim && styles.dimText]}>
                {allDay ? 'Hele' : p.time}
              </Text>
              {allDay && <Text style={styles.timeEnd}>dagen</Text>}
            </View>
          )}
          <View style={[styles.stripe, { backgroundColor: TEAM_TONE[entryTone(e)] }]} />
          <View style={styles.flex}>
            <Text style={[styles.itemName, dim && styles.dimText, off && styles.struck]}>
              {p.title}
            </Text>
            <View style={styles.subRow}>
              {off && <Text style={styles.offTag}>Avlyst</Text>}
              {when === undefined && <Text style={styles.teamTag}>Team</Text>}
              {/* Faste møter: bare tiden, så linja ikke kuttes på smal skjerm. */}
              {sub !== '' && (
                <Text style={[styles.itemSub, styles.flex]} numberOfLines={1}>
                  {sub}
                </Text>
              )}
            </View>
          </View>
        </Pressable>
        {open && (
          <View style={[styles.itemActions, styles.wrap]}>
            <Text style={[styles.itemSub, styles.flex]}>
              {e.type === 'event'
                ? `Lagt inn av ${e.event.name}`
                : e.type === 'away'
                  ? `Lagt inn av ${e.abs.name}`
                  : e.type === 'fixed'
                    ? 'Fast teammøte. Du deltar ikke.'
                    : 'Fra teamchatten'}
            </Text>
            {e.type === 'fixed' && onSkipMeeting && (
              <Pressable
                accessibilityRole="button"
                onPress={async () => {
                  if (await run(e.key, () => onSkipMeeting(e.meeting.id, false)))
                    setTeamPicked(null);
                }}
                style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                <Text style={styles.editText}>{busy === e.key ? '…' : 'Delta likevel'}</Text>
              </Pressable>
            )}
            {teamActions(e)}
          </View>
        )}
      </View>
    );
  }

  /** Teammøtet bak avtalen (også når det er min egen versjon). */
  const meetingOf = (i: PlanItem) => meetings.find((m) => m.id === (i.meeting ?? i.clinic));

  /** Avlyst dag (Rikard 31. des): hvem det gjelder, og angre. */
  function cancelledActions(i: PlanItem) {
    const c = cancelFor(i, day, cancels);
    const m = meetingOf(i);
    const canUndo = day >= today && (!c || !!m);
    return (
      <>
        <Text style={[styles.itemSub, styles.meetingHint]}>
          {c
            ? `Avlyst for hele teamet av ${c.name}. Andre uker er møtet som vanlig.`
            : `Avlyst bare denne dagen. ${repeatText(i)} ellers som vanlig.`}
        </Text>
        {canUndo && (
          <View style={styles.itemActions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy === i.id}
              onPress={() =>
                run(i.id, () =>
                  c && m ? uncancelMeeting(who, m, c) : cancelPlanDay(team, i, day, false, today),
                )
              }
              style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
              <Text style={styles.editText}>
                {busy === i.id ? '…' : c ? 'Møtet går likevel' : 'Angre avlysning'}
              </Text>
            </Pressable>
          </View>
        )}
      </>
    );
  }

  /** Skjemaet for eget fravær (Rikard 31. des: skal kunne legges inn fra Plan). */
  function newAwayForm(startDay: string) {
    return (
      <View style={styles.formPad}>
        <AddForm
          day={startDay}
          today={today}
          mode="away"
          plain
          onCancel={() => setAwayForm(null)}
          onEvent={async () => {}}
          onAway={async (sub, range, note, inChat) => {
            await addAbsence(who, { kind: 'fravaer', sub, ...range, note, quiet: !inChat });
            setAwayForm(null);
            setPlannedOpen(true);
            setTeamInfo(
              inChat
                ? 'Fraværet er lagt inn. Teamet får beskjed i chatten.'
                : 'Fraværet er lagt inn, uten melding i chatten.',
            );
          }}
        />
      </View>
    );
  }

  /** Team viser alles planlagte fravær, Mine bare mitt. */
  const planned = plannedAbsences(absences, today).filter((a) => teamDay || a.uid === uid);

  /** Én avtale: farget kant for typen, klokkeslett til venstre. Trykk viser «Fjern» (9. des). */
  function row(i: PlanItem) {
    if (draft?.editId === i.id) return <View key={i.id}>{form(draft)}</View>;
    const open = picked === i.id;
    const place = i.place ? placeNameFrom(places, i.place) : null;
    const off = isCancelledOn(i, day);
    return (
      <View key={i.id} style={[styles.item, open && styles.itemOpen]}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          accessibilityLabel={`${clock(i.start)} til ${clock(i.start + i.minutes)} ${itemName(i)}${place ? `, ${place}` : ''}.${off ? ' Avlyst.' : ''} Trykk for valg.`}
          onPress={() => {
            setAskCancel(false);
            setPicked(open ? null : i.id);
          }}
          style={({ pressed }) => [styles.itemRow, pressed && styles.pressed]}>
          <View style={styles.timeCol}>
            <Text style={[styles.timeStart, off && styles.struck]}>{clock(i.start)}</Text>
            {i.type !== 'husk' && <Text style={styles.timeEnd}>{clock(i.start + i.minutes)}</Text>}
          </View>
          <View
            style={[
              styles.stripe,
              { backgroundColor: off ? colors.borderStrong : TAG_COLORS[i.type].fg },
            ]}
          />
          <View style={styles.flex}>
            <Text style={[styles.itemName, off && styles.struck]}>{itemName(i)}</Text>
            {i.type === 'husk' ? (
              <View style={styles.subRow}>
                <Icon name="note" color={colors.muted} size={14} />
                <Text style={styles.itemSub}>Huskelapp</Text>
              </View>
            ) : (
              (place || i.meeting || off) && (
                <View style={styles.subRow}>
                  {off && <Text style={styles.offTag}>Avlyst</Text>}
                  {/* Faste teammøter (Rikard 11. des) merkes «Team», som i fanen Team. */}
                  {i.meeting && <Text style={styles.teamTag}>Team</Text>}
                  {place && <Icon name="pin" color={colors.muted} size={14} />}
                  {place && <Text style={styles.itemSub}>{place}</Text>}
                </View>
              )
            )}
          </View>
        </Pressable>
        {open && off && cancelledActions(i)}
        {open && !off && i.meeting && !askCancel && (
          <Text style={[styles.itemSub, styles.meetingHint]}>
            Fast teammøte {repeatText(i).toLowerCase()}. «Avlys denne gangen» gjelder hele teamet,
            de andre valgene bare deg. Angre «Jeg deltar ikke» i fanen Team.
          </Text>
        )}
        {open && !off && i.meeting && askCancel && meetingOf(i) && (
          <>
            <Text style={[styles.itemName, styles.meetingHint]}>
              Avlyse {itemName(i)} {longDate(day).toLowerCase()} for hele teamet?
            </Text>
            <Text style={[styles.itemSub, styles.meetingHint]}>
              Møtet blir overstreket i Plan hos alle, og ingen får påminnelse. Andre uker er det som
              vanlig.
            </Text>
            <View style={styles.meetingHint}>
              <CheckRow
                label="Si fra i chatten"
                checked={announceCancel}
                onChange={setAnnounceCancel}
                help={
                  announceCancel
                    ? 'Teamet får en melding og varsel.'
                    : 'Vises bare i Plan. Ingen melding eller varsel.'
                }
              />
            </View>
            <View style={[styles.itemActions, styles.wrap]}>
              <Pressable
                accessibilityRole="button"
                disabled={busy === i.id}
                onPress={async () => {
                  if (await run(i.id, () => cancelMeeting(who, meetingOf(i)!, day, announceCancel)))
                    setAskCancel(false);
                }}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
                <Text style={styles.removeText}>{busy === i.id ? '…' : 'Ja, avlys for alle'}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAskCancel(false)}
                style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                <Text style={styles.editText}>Nei</Text>
              </Pressable>
            </View>
          </>
        )}
        {open && !off && i.meeting && !askCancel && (
          <View style={[styles.itemActions, styles.wrap]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Endre tid eller sted på ${itemName(i)} bare for meg`}
              onPress={() => {
                setError(null);
                setPicked(null);
                setDraft({ ...editDraft(i), fromMeeting: true, clinic: i.meeting });
              }}
              style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
              <Text style={styles.editText}>Endre for meg</Text>
            </Pressable>
            {onSkipMeeting && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Jeg deltar ikke på ${itemName(i)}`}
                disabled={busy === i.id}
                onPress={async () => {
                  if (await run(i.id, () => onSkipMeeting(i.meeting!, true))) setPicked(null);
                }}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
                <Text style={styles.removeText}>{busy === i.id ? '…' : 'Jeg deltar ikke'}</Text>
              </Pressable>
            )}
            {day >= today && meetingOf(i) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Avlys ${itemName(i)} denne gangen, for hele teamet`}
                onPress={() => {
                  setAnnounceCancel(true);
                  setAskCancel(true);
                }}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
                <Text style={styles.removeText}>Avlys denne gangen</Text>
              </Pressable>
            )}
          </View>
        )}
        {open && !off && !i.meeting && replacesMeeting(i, meetings) && (
          <Text style={[styles.itemSub, styles.meetingHint]}>
            Din egen tid for teammøtet. «Teamets tid» tar deg tilbake til møtet slik admin har lagt
            det inn.
          </Text>
        )}
        {open && !off && !i.meeting && (
          <Text style={[styles.itemSub, styles.meetingHint]}>
            {i.repeat === 'once'
              ? `Bare ${dateText(i.date ?? today, today).toLowerCase()}`
              : repeatText(i)}
          </Text>
        )}
        {open && !off && !i.meeting && (
          <View style={[styles.itemActions, styles.wrap]}>
            {/* Én dag av en fast avtale (Rikard 31. des), f.eks. poliklinikken neste mandag. */}
            {i.repeat !== 'once' && day >= today && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Avlys ${itemName(i)} bare ${longDate(day).toLowerCase()}`}
                disabled={busy === i.id}
                onPress={() => run(i.id, () => cancelPlanDay(team, i, day, true, today))}
                style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                <Text style={styles.editText}>{busy === i.id ? '…' : 'Avlys denne dagen'}</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Endre ${itemName(i)} ${clock(i.start)}`}
              onPress={() => {
                setError(null);
                setPicked(null);
                setDraft(editDraft(i));
              }}
              style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
              <Text style={styles.editText}>Endre</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Fjern ${itemName(i)} ${clock(i.start)}`}
              disabled={busy === i.id}
              onPress={async () => {
                if (await run(i.id, () => removePlanItem(team, i.id))) setPicked(null);
              }}
              style={({ pressed }) => [styles.removeBtn, pressed && styles.pressed]}>
              <Text style={styles.removeText}>
                {busy === i.id
                  ? '…'
                  : replacesMeeting(i, meetings)
                    ? 'Teamets tid'
                    : i.repeat === 'once'
                      ? 'Fjern'
                      : 'Fjern alle'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  /** Dager (1–5) jeg allerede har denne poliklinikken i planen. */
  const clinicDays = (c: Clinic) =>
    items.filter((i) => i.clinic === c.id && i.repeat === 'weekly').map((i) => i.weekday ?? 0);
  const SHORT_DAYS = ['man', 'tir', 'ons', 'tor', 'fre', 'lør', 'søn'];

  function clinicRow(c: Clinic) {
    const have = clinicDays(c);
    const open = clinicPick?.clinic.id === c.id;
    const missing = c.days.filter((d) => !have.includes(d));
    const all = missing.length === 0;
    return (
      <View key={c.id} style={[styles.clinic, open && styles.clinicOpen]}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          disabled={all}
          onPress={() => setClinicPick(open ? null : { clinic: c, days: missing })}
          style={({ pressed }) => [styles.clinicHead, pressed && styles.pressed]}>
          <View style={styles.flex}>
            <Text style={styles.itemTime}>{c.navn}</Text>
            <Text style={styles.itemSub}>
              {c.days.map((d) => SHORT_DAYS[d - 1]).join(', ')} · {c.start}–{c.end} ·{' '}
              {placeNameFrom(places, c.place)}
            </Text>
          </View>
          <Text style={[styles.clinicAction, all && styles.clinicDone]}>
            {all ? '✓ Lagt inn' : open ? 'Lukk' : '+ Legg til'}
          </Text>
        </Pressable>
        {open && clinicPick && (
          <View style={styles.form}>
            {c.days.length > 1 && (
              <>
                <Text style={styles.step}>Hvilke dager har du den?</Text>
                <View style={styles.chips}>
                  {missing.map((d) => {
                    const on = clinicPick.days.includes(d);
                    return (
                      <Pressable
                        key={d}
                        accessibilityRole="checkbox"
                        aria-checked={on}
                        onPress={() =>
                          setClinicPick({
                            clinic: c,
                            days: on
                              ? clinicPick.days.filter((x) => x !== d)
                              : [...clinicPick.days, d],
                          })
                        }
                        style={({ pressed }) => [
                          styles.chip,
                          on && styles.chipOn,
                          pressed && styles.pressed,
                        ]}>
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>
                          {WEEKDAY_NAMES[d - 1]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            {roomChoice(clinicPick.room ?? c.place, (room) =>
              setClinicPick({ ...clinicPick, room }),
            )}
            <BigButton
              title={
                clinicPick.days.length === 0
                  ? 'Velg minst én dag'
                  : `Legg inn ${c.navn} hver ${clinicPick.days
                      .slice()
                      .sort()
                      .map((d) => WEEKDAY_NAMES[d - 1])
                      .join(', ')
                      .replace(/, ([^,]*)$/, ' og $1')}`
              }
              disabled={clinicPick.days.length === 0}
              busy={busy === `klinikk-${c.id}`}
              onPress={async () => {
                const days = clinicPick.days;
                const start = toMinutes(c.start);
                const ok = await run(`klinikk-${c.id}`, () =>
                  Promise.all(
                    days.map((weekday) =>
                      addPlanItem(team, uid, {
                        type: c.type,
                        place: clinicPick.room ?? c.place,
                        start,
                        minutes: toMinutes(c.end) - start,
                        repeat: 'weekly',
                        weekday,
                        clinic: c.id,
                      }),
                    ),
                  ),
                );
                if (ok) {
                  setClinicPick(null);
                  setFixedOpen(false);
                  setDraft(null);
                }
              }}
            />
          </View>
        )}
      </View>
    );
  }

  /**
   * «Rom (frivillig)» for postene, så en fast avtale kan sette meg i riktig rom når den starter.
   * Rommet velges her og ikke i «Hvor er du?» i toppen (Rikard 10. des). value = hele sted-id-en.
   */
  function roomChoice(value: string, onChange: (id: string) => void) {
    // Romknapper på én rad som i «Be om hjelp» (Rikard 10. des: nedtrekket var knotete).
    return <RoomRow places={places} current={value} onSelect={onChange} label="Rom (frivillig)" />;
  }

  function chips<T extends string | number>(
    values: { id: T; label: string }[],
    chosen: T | null,
    onPick: (v: T) => void,
  ) {
    return (
      <View style={styles.chips}>
        {values.map((v) => {
          const on = v.id === chosen;
          return (
            <Pressable
              key={String(v.id)}
              accessibilityRole="button"
              aria-selected={on}
              onPress={() => onPick(v.id)}
              style={({ pressed }) => [
                styles.chip,
                on && styles.chipOn,
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{v.label}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  /**
   * Skjemaet i tre steg (Rikard 10. des: «veldig mye info på en gang»): 1 Hva slags → 2 Når →
   * 3 Hvor (og frivillig navn). Trykk på typen går rett videre. Valgene fra forrige steg står
   * øverst og kan trykkes for å endres.
   */
  function form(d: Draft) {
    const set = (p: Partial<Draft>) => setDraft({ ...d, ...p });
    const titleProblem = privacyProblem(d.title);
    const ready = d.type !== null && !titleProblem;
    const husk = d.type === 'husk';
    const timeText = husk
      ? `${dateText(d.date, today)} kl. ${clock(d.start)}`
      : `${dateText(d.date, today)} ${clock(d.start)}–${clock(d.start + d.minutes)}`;
    const repeatLabel =
      d.repeat === 'once'
        ? 'Én gang'
        : d.repeat === 'weekly'
          ? `Hver ${WEEKDAY_NAMES[weekdayOf(d.date) - 1]}`
          : 'Hver hverdag';
    const remindLabel =
      d.remind === 0 ? 'påminnelse når det starter' : `påminnelse ${durationText(d.remind)} før`;
    async function save() {
      if (!ready || !d.type) return;
      const item = {
        type: d.type!,
        title: d.title,
        place: hasPlace(d.type!) && d.place ? d.place : undefined,
        remind: d.remind,
        start: d.start,
        minutes: d.type === 'husk' ? HUSK_MINUTES : d.minutes,
        repeat: d.repeat,
        date: d.repeat === 'once' ? d.date : undefined,
        weekday: d.repeat === 'weekly' ? weekdayOf(d.date) : undefined,
        clinic: d.clinic,
      };
      const ok = await run('lagre', () =>
        d.editId && !d.fromMeeting
          ? updatePlanItem(team, d.editId, item)
          : addPlanItem(team, uid, item),
      );
      if (ok) {
        if (d.place) rememberPlace(d.place);
        setDraft(null);
      }
    }
    function done(step: 1 | 2, label: string, value: string) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value}. Trykk for å endre.`}
          onPress={() => set({ step })}
          style={({ pressed }) => [styles.doneRow, pressed && styles.pressed]}>
          <Text style={styles.small}>{label}</Text>
          <Text style={[styles.rowLabel, styles.flex]} numberOfLines={1}>
            {value}
          </Text>
          <Text style={styles.linkText}>Endre</Text>
        </Pressable>
      );
    }
    function back(step: 1 | 2) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => set({ step })}
          style={({ pressed }) => [styles.link, styles.center, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>‹ Tilbake</Text>
        </Pressable>
      );
    }
    const typeName = PLAN_TYPES.find((t) => t.id === d.type)?.navn ?? '';
    return (
      <View style={styles.form}>
        <View style={styles.stepHead}>
          <Text style={[styles.step, styles.flex]}>
            {d.fromMeeting ? 'Endre for meg' : d.editId ? 'Endre avtale' : 'Ny avtale'}
          </Text>
          <Text style={styles.small}>Steg {d.step} av 3</Text>
        </View>

        {d.step === 1 && (
          <>
            <Text style={styles.step}>Hva slags?</Text>
            {chips(
              PLAN_TYPES.map((t) => ({ id: t.id, label: t.navn })),
              d.type,
              (type) => set({ type, step: 2 }),
            )}
            {/* Faste møter og poliklinikker hver uke (Rikard 13. des: én «+ Legg til» i stedet
                for et eget kort nederst). Bare for nye avtaler. */}
            {!d.editId && !d.fromMeeting && CLINICS.length > 0 && (
              <View style={styles.fixedBox}>
                <Pressable
                  accessibilityRole="button"
                  aria-expanded={fixedOpen}
                  onPress={() => {
                    setFixedOpen((v) => !v);
                    setClinicPick(null);
                  }}
                  style={({ pressed }) => [styles.doneRow, pressed && styles.pressed]}>
                  <View style={styles.flex}>
                    <Text style={styles.rowLabel}>Fast hver uke</Text>
                    <Text style={styles.itemSub}>Poliklinikker og møter med ett trykk</Text>
                  </View>
                  <ChevronDown color={colors.link} size={20} up={fixedOpen} />
                </Pressable>
                {fixedOpen && (
                  <>
                    {CLINICS.some((c) => c.type !== 'mote') && (
                      <SectionLabel>Poliklinikker</SectionLabel>
                    )}
                    {CLINICS.filter((c) => c.type !== 'mote').map(clinicRow)}
                    {CLINICS.some((c) => c.type === 'mote') && (
                      <SectionLabel>Faste møter</SectionLabel>
                    )}
                    {CLINICS.filter((c) => c.type === 'mote').map(clinicRow)}
                  </>
                )}
              </View>
            )}
          </>
        )}

        {d.step >= 2 && done(1, 'Hva', typeName)}
        {d.step === 3 && done(2, 'Når', timeText)}

        {d.step === 2 && (
          <>
            <Text style={styles.step}>Når?</Text>
            <View style={styles.whenRow}>
              <View style={styles.whenCell}>
                <Text style={styles.small}>Dag</Text>
                <Dropdown
                  label="Dag"
                  value={d.date}
                  options={withCurrent(
                    Array.from({ length: DAYS_AHEAD }, (_, n) => addDays(today, n)),
                    d.date,
                  ).map((day) => ({ value: day, label: dateText(day, today) }))}
                  onChange={(date) => set({ date })}
                />
              </View>
              <View style={styles.whenCell}>
                <Text style={styles.small}>Fra kl.</Text>
                <Dropdown
                  label="Fra klokka"
                  value={d.start}
                  options={withCurrent(PLAN_STARTS, d.start).map((m) => ({
                    value: m,
                    label: clock(m),
                  }))}
                  onChange={(start) => set({ start })}
                />
              </View>
              {!husk && (
                <View style={styles.whenCell}>
                  <Text style={styles.small}>Varighet</Text>
                  <Dropdown
                    label="Varighet"
                    value={d.minutes}
                    options={withCurrent(PLAN_DURATIONS, d.minutes).map((m) => ({
                      value: m,
                      label: durationText(m),
                    }))}
                    onChange={(minutes) => set({ minutes })}
                  />
                </View>
              )}
            </View>

            {/* Gjentakelse og påminnelse har gode standardvalg, så de ligger bak ett trykk. */}
            {!d.more ? (
              <Pressable
                accessibilityRole="button"
                aria-expanded={false}
                onPress={() => set({ more: true })}
                style={({ pressed }) => [styles.doneRow, pressed && styles.pressed]}>
                <Text style={[styles.itemSub, styles.flex]}>
                  {repeatLabel} · {remindLabel}
                </Text>
                <Text style={styles.linkText}>Endre ▾</Text>
              </Pressable>
            ) : (
              <View style={styles.whenRow}>
                <View style={[styles.whenCell, styles.wide]}>
                  <Text style={styles.small}>Gjentas?</Text>
                  <Dropdown<Repeat>
                    label="Gjentas"
                    value={d.repeat}
                    options={[
                      { value: 'once', label: 'Én gang' },
                      { value: 'weekly', label: `Hver ${WEEKDAY_NAMES[weekdayOf(d.date) - 1]}` },
                      { value: 'weekdays', label: 'Hver hverdag' },
                    ]}
                    onChange={(repeat) => set({ repeat })}
                  />
                </View>
                <View style={[styles.whenCell, styles.wide]}>
                  <Text style={styles.small}>Påminnelse</Text>
                  <Dropdown
                    label="Påminnelse"
                    value={d.remind}
                    options={REMIND_CHOICES.map((m) => ({
                      value: m,
                      label: m === 0 ? 'Når det starter' : `${durationText(m)} før`,
                    }))}
                    onChange={(remind) => set({ remind })}
                  />
                </View>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              onPress={() => set({ step: 3 })}
              style={({ pressed }) => [styles.save, pressed && { opacity: 0.85 }]}>
              <Text style={styles.saveText}>
                {husk ? 'Neste: Hva skal du huske? ›' : 'Neste: Hvor? ›'}
              </Text>
            </Pressable>
            {back(1)}
          </>
        )}

        {d.step === 3 && (
          <>
            {d.type !== null && hasPlace(d.type) && (
              <>
                <View style={styles.stepHead}>
                  <Text style={[styles.step, styles.flex]}>Hvor?</Text>
                  {d.place !== '' && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => set({ place: '' })}
                      style={({ pressed }) => [styles.link, pressed && { opacity: 0.6 }]}>
                      <Text style={styles.linkText}>Ingen sted</Text>
                    </Pressable>
                  )}
                </View>
                <PlaceButtons
                  places={places}
                  current={d.place || null}
                  rooms={false}
                  shortIds={splitPlaces(places, d.place || null, recentPlaces).first.map(
                    (p) => p.id,
                  )}
                  onSelect={(id) => set({ place: splitRoom(d.place).base === id ? d.place : id })}
                  onAdd={async (name) => {
                    const id = await onAddPlace(name);
                    setDraft((cur) => (cur ? { ...cur, place: id } : cur));
                  }}
                />
                {roomChoice(d.place, (place) => set({ place }))}
              </>
            )}

            <Text style={styles.step}>
              {husk ? 'Hva skal du huske?' : 'Navn på avtalen'}{' '}
              <Text style={styles.optional}>(frivillig)</Text>
            </Text>
            <TextInput
              style={styles.input}
              value={d.title}
              onChangeText={(title) => set({ title })}
              placeholder={d.type ? `f.eks. ${TITLE_EXAMPLES[d.type]}` : 'f.eks. Kurs'}
              placeholderTextColor={colors.muted}
              maxLength={MAX_PLAN_TITLE}
              autoCorrect={false}
              accessibilityLabel={
                husk ? 'Hva skal du huske? Frivillig' : 'Navn på avtalen. Frivillig'
              }
            />
            <Text style={titleProblem ? styles.error : styles.warn}>
              {titleProblem ??
                (husk
                  ? 'Ikke skriv pasientinformasjon.'
                  : 'Ikke skriv pasientinformasjon. Kollegene ser teksten.')}
            </Text>

            <Pressable
              accessibilityRole="button"
              disabled={!ready || busy === 'lagre'}
              onPress={save}
              style={({ pressed }) => [
                styles.save,
                (!ready || busy === 'lagre') && styles.disabled,
                pressed && { opacity: 0.85 },
              ]}>
              <Text style={styles.saveText}>
                {busy === 'lagre'
                  ? 'Lagrer …'
                  : d.editId && !d.fromMeeting
                    ? 'Lagre endring'
                    : husk
                      ? `Lagre huskelapp kl. ${clock(d.start)}`
                      : `Lagre ${clock(d.start)}–${clock(d.start + d.minutes)}`}
              </Text>
            </Pressable>
            {back(2)}
          </>
        )}

        {d.fromMeeting && (
          <Text style={styles.itemSub}>
            Gjelder bare deg. «Én gang» endrer bare den dagen; resten av ukene står teammøtet som
            før.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setDraft(null);
            setFixedOpen(false);
            setClinicPick(null);
          }}
          style={({ pressed }) => [styles.link, styles.center, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>Avbryt</Text>
        </Pressable>
      </View>
    );
  }

  /**
   * Skjema for å endre en avtale (Rikard 11. des): samme skjema som ny, ferdig utfylt, på siste
   * steg, der «Hva» og «Når» kan trykkes for å endres.
   */
  function editDraft(i: PlanItem): Draft {
    // «Hver tirsdag»: neste tirsdag fra i dag, så ukedagen i skjemaet blir riktig.
    const date =
      i.repeat === 'once'
        ? (i.date ?? today)
        : i.repeat === 'weekly'
          ? addDays(today, ((i.weekday ?? 1) - weekdayOf(today) + 7) % 7)
          : today;
    return {
      type: i.type,
      place: i.place ?? '',
      title: i.title ?? '',
      remind: i.remind ?? REMIND_BEFORE,
      start: i.start,
      minutes: i.minutes,
      repeat: i.repeat,
      date,
      step: 3,
      more: true,
      editId: i.id,
      clinic: i.clinic,
    };
  }

  /** Nytt skjema: stedet der jeg står nå, ellers «Ingen sted». */
  function newDraft(): Draft {
    const base = splitRoom(myPlace).base;
    return {
      type: null,
      place: base !== 'annet' && places.some((p) => p.id === base) ? myPlace : '',
      title: '',
      remind: REMIND_BEFORE,
      start: defaultStart(osloMinutes(new Date())),
      minutes: 60,
      repeat: 'once',
      date: canAdd ? day : today,
      step: 1,
      more: false,
    };
  }

  /** Valget «For meg / For teamet» gjelder bare i fanen Team. */
  const addMode = teamDay ? addFor : null;

  // Egen side (Rikard 10. des): bare planene, i samme stil som Meny. Ingen «Lukk»; bunnmenyen
  // tar deg tilbake til Hjem.
  return (
    <View style={styles.page}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.pageTitle} accessibilityRole="header">
            {tabs ? 'Plan' : 'Min plan'}
          </Text>
          <Text style={styles.date}>{longDate(today)}</Text>
        </View>
        {items.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Om påminnelser"
            aria-expanded={showHelp}
            onPress={() => setShowHelp((v) => !v)}
            style={({ pressed }) => [styles.infoBtn, pressed && styles.pressed]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
              <Icon name="info" color={colors.link} size={20} />
            </View>
          </Pressable>
        )}
      </View>
      {tabs}
      {(items.length === 0 || showHelp) && (
        <Text style={styles.help}>
          Du får påminnelse 10 min før og når det starter, også på låst skjerm hvis du har slått på
          varsler. Appen foreslår riktig status. Kollegene ser f.eks. «Møte til 10:00» ved navnet
          ditt.
        </Text>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      <WeekStrip
        monday={monday}
        thisMonday={thisMonday}
        lastMonday={lastMonday}
        today={today}
        selected={day}
        dotsFor={dotsFor}
        onPick={(d) => {
          setPickedDay(d);
          setPicked(null);
        }}
        onWeek={goWeek}
      />

      <View style={styles.dayHead}>
        <Text style={styles.dayHeadText} accessibilityRole="header">
          {longDate(day)}
          {day === today ? ' · I dag' : ''}
        </Text>
        {canAdd && !draft && !addMode && !awayForm && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Legg til ${longDate(day)}`}
            onPress={() => {
              setTeamInfo(null);
              if (teamDay) setAddFor('velg');
              else setDraft(newDraft());
            }}
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.addText}>+ Legg til</Text>
          </Pressable>
        )}
      </View>

      {teamAway.length > 0 && (
        <Pressable
          accessibilityRole="button"
          aria-expanded={awayOpen}
          onPress={() => setAwayOpen((v) => !v)}
          style={({ pressed }) => [styles.card, styles.awayCard, pressed && styles.pressed]}>
          <View style={styles.awayAvatars}>
            {teamAway.slice(0, 3).map((e, n) => {
              if (e.type !== 'away') return null;
              const sick = e.abs.kind === 'syk';
              return (
                <View
                  key={e.key}
                  style={[
                    styles.awayAvatar,
                    n > 0 && { marginLeft: -8 },
                    { backgroundColor: sick ? colors.burgundyBg : colors.purpleBg },
                  ]}>
                  <Text
                    style={[
                      styles.awayInitials,
                      { color: sick ? colors.burgundy : colors.purple },
                    ]}>
                    {initials(e.abs.name)}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={styles.flex}>
            <Text style={styles.rowLabel}>
              {teamAway.length} borte{' '}
              {day === today ? 'i dag' : longDate(day).split(' ')[0].toLowerCase()}
            </Text>
            <Text style={styles.itemSub} numberOfLines={2}>
              {teamAway
                .map((e) => (e.type === 'away' ? `${e.abs.name} ${absenceInText(e.abs)}` : ''))
                .join(' · ')}
            </Text>
          </View>
          <ChevronDown color={colors.link} size={20} up={awayOpen} />
        </Pressable>
      )}
      {teamAway.length > 0 && awayOpen && (
        <View style={[styles.card, styles.dayCard]}>
          <View style={styles.dayList}>{teamAway.map((e) => teamRow(e))}</View>
        </View>
      )}

      <View style={[styles.card, styles.dayCard]}>
        {addMode === 'velg' && (
          <View style={styles.choose}>
            <Text style={styles.rowLabel} accessibilityRole="header">
              Hvem er det for?
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setAddFor(null);
                setDraft(newDraft());
              }}
              style={({ pressed }) => [styles.forBtn, pressed && styles.pressed]}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
                <Icon name="plan" color={colors.link} size={20} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowLabel}>For meg</Text>
                <Text style={styles.itemSub}>
                  Møte, poliklinikk eller huskelapp i din plan. Gir deg påminnelse.
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setAddFor('event')}
              style={({ pressed }) => [styles.forBtn, pressed && styles.pressed]}>
              <View style={[styles.iconCircle, { backgroundColor: colors.greenTint }]}>
                <Icon name="people" color={colors.green} size={20} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowLabel}>For teamet</Text>
                <Text style={styles.itemSub}>
                  Arrangement som alle i teamet ser, f.eks. fagdag eller felles lunsj.
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setAddFor(null);
                setAwayForm('dag');
              }}
              style={({ pressed }) => [styles.forBtn, pressed && styles.pressed]}>
              <View style={[styles.iconCircle, { backgroundColor: colors.purpleBg }]}>
                <Icon name="away" color={colors.purple} size={20} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowLabel}>Jeg er borte</Text>
                <Text style={styles.itemSub}>
                  Ferie, F1, F2, kurs og annet fravær. Teamet ser det i Plan.
                </Text>
              </View>
            </Pressable>
            <BigButton title="Avbryt" variant="secondary" onPress={() => setAddFor(null)} />
          </View>
        )}
        {awayForm === 'dag' && newAwayForm(day)}
        {addMode === 'event' && (
          <View style={styles.formPad}>
            <Text style={styles.teamNote}>For teamet: alle ser dette.</Text>
            <AddForm
              day={day}
              today={today}
              mode={addMode}
              onCancel={() => setAddFor(null)}
              onEvent={async (e, announce) => {
                await addEventAndAnnounce(who, e, announce);
                setAddFor(null);
                setTeamInfo(
                  announce
                    ? 'Lagt inn for teamet. De får beskjed i chatten.'
                    : 'Lagt inn for teamet, uten melding i chatten.',
                );
              }}
            />
          </View>
        )}
        {teamInfo && <Text style={[styles.teamNote, styles.formPad]}>{teamInfo}</Text>}
        {shown.length === 0 &&
          teamTimed.length === 0 &&
          !addMode &&
          awayForm !== 'dag' &&
          !(draft && !draft.editId) && (
            <Text style={[styles.empty, styles.emptyPad]}>
              {allDay.length > 0
                ? 'Ingen flere avtaler i dag.'
                : day === today
                  ? 'Ingenting i planen i dag.'
                  : 'Ingenting i planen denne dagen.'}
            </Text>
          )}
        {merged.length > 0 && (
          <View style={styles.dayList}>
            {merged.map((m) => (m.kind === 'me' ? row(m.item) : teamRow(m.entry)))}
          </View>
        )}
        {draft && !draft.editId && <View style={styles.formPad}>{form(draft)}</View>}
      </View>

      {/* Fravær lagt inn lenge før (ferie, F1, F2): her kan det sees, endres og slettes. */}
      <View style={[styles.card, styles.dayCard]}>
        <View style={styles.plannedHead}>
          <Pressable
            accessibilityRole="button"
            aria-expanded={planned.length > 0 ? plannedOpen : undefined}
            disabled={planned.length === 0}
            onPress={() => setPlannedOpen((v) => !v)}
            style={({ pressed }) => [styles.plannedToggle, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Text style={styles.rowLabel}>Planlagt fravær</Text>
              <Text style={styles.itemSub} numberOfLines={1}>
                {planned.length === 0
                  ? 'Ferie, F1, F2, kurs …'
                  : planned.length === 1
                    ? `${planned[0].name} ${absenceInText(planned[0])} · ${absenceWhen(planned[0], today)}`
                    : `${planned.length} lagt inn`}
              </Text>
            </View>
            {planned.length > 0 && <ChevronDown color={colors.link} size={20} up={plannedOpen} />}
          </Pressable>
          {!awayForm && !draft && !addMode && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Legg inn fravær"
              onPress={() => {
                setTeamInfo(null);
                setAwayForm('kort');
              }}
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
              <Text style={styles.addText}>+ Fravær</Text>
            </Pressable>
          )}
        </View>
        {awayForm === 'kort' && newAwayForm(today)}
        {plannedOpen && planned.length > 0 && (
          <View>
            {planned.map((abs) =>
              teamRow({ type: 'away', key: `p-${abs.id}`, sort: 0, abs }, absenceWhen(abs, today)),
            )}
          </View>
        )}
      </View>

      {onOpenCalendar && (
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Teamkalender. ${calendarSub ?? ''}`}
            onPress={onOpenCalendar}
            style={({ pressed }) => [styles.rowHead, pressed && styles.pressed]}>
            <View style={[styles.iconCircle, { backgroundColor: colors.greenTint }]}>
              <Icon name="calendar" color={colors.green} size={20} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowLabel}>Teamkalender</Text>
              <Text style={styles.itemSub}>{calendarSub ?? 'Fravær og felles arrangementer'}</Text>
            </View>
            <Icon name="chevronRight" color={colors.link} size={20} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const MONTHS = [
  'januar',
  'februar',
  'mars',
  'april',
  'mai',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'desember',
];

/** «Torsdag 10. desember». */
export function longDate(day: string): string {
  const name = WEEKDAY_NAMES[weekdayOf(day) - 1];
  const [, m, d] = day.split('-');
  return `${name[0].toUpperCase()}${name.slice(1)} ${Number(d)}. ${MONTHS[Number(m) - 1]}`;
}

const TAG_COLORS: Record<PlanType, { bg: string; fg: string }> = {
  mote: { bg: colors.purpleBg, fg: colors.purple },
  poliklinikk: { bg: colors.primarySoft, fg: colors.primaryDark },
  fleks: { bg: colors.neutralBg, fg: colors.text3 },
  husk: { bg: colors.greenSoft, fg: colors.green },
  annet: { bg: colors.warningBg, fg: colors.amber },
};

const styles = StyleSheet.create({
  page: { gap: 16 },
  card: {
    borderRadius: radius.lg,
    padding: 16,
    gap: 12,
    backgroundColor: colors.card,
  },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  pageTitle: { ...font.display, color: colors.text },
  date: { ...font.body, color: colors.muted },
  infoBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  rowLabel: { ...font.body, fontWeight: '700', color: colors.text },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  help: { ...font.body, color: colors.muted },
  error: { ...font.body, color: colors.danger },
  empty: { ...font.body, color: colors.muted },
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.body, fontWeight: '700', color: colors.link },
  clinic: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  clinicOpen: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  clinicHead: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  clinicAction: { ...font.body, fontWeight: '700', color: colors.link },
  clinicDone: { color: colors.green },
  item: { borderTopWidth: 1, borderTopColor: colors.border },
  itemOpen: { backgroundColor: colors.input },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  stripe: { alignSelf: 'stretch', width: 5, borderRadius: 3 },
  timeCol: { minWidth: 50 },
  dayHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    marginBottom: -6,
  },
  dayHeadText: { flex: 1, ...font.body, fontWeight: '700', color: colors.muted },
  addBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { ...font.body, fontWeight: '700', color: colors.link },
  dayCard: { paddingVertical: 4, gap: 0 },
  fixedBox: { gap: 8, marginTop: 4 },
  dayList: { marginTop: -1, overflow: 'hidden' },
  emptyPad: { paddingVertical: 12 },
  formPad: { paddingVertical: 12 },
  choose: { paddingVertical: 12, gap: 10 },
  timeStart: { ...font.heading, color: colors.text },
  timeEnd: { ...font.small, color: colors.muted },
  itemName: { ...font.heading, color: colors.text },
  itemTime: { ...font.heading, color: colors.text },
  itemSub: { ...font.small, color: colors.muted },
  dimText: { color: colors.muted },
  struck: { color: colors.muted, textDecorationLine: 'line-through' },
  offTag: { ...font.label, fontWeight: '700', color: colors.danger, marginRight: 4 },
  forBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  teamNote: { ...font.small, fontWeight: '700', color: colors.green },
  teamTag: {
    ...font.label,
    color: colors.green,
    backgroundColor: colors.greenTint,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    overflow: 'hidden',
  },
  plannedHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  plannedToggle: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  awayCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  awayAvatars: { flexDirection: 'row' },
  awayAvatar: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  awayInitials: { ...font.label, fontWeight: '700' },
  meetingHint: { paddingHorizontal: 12, paddingBottom: 10 },
  wrap: { flexWrap: 'wrap' },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  editBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editText: { ...font.body, fontWeight: '700', color: colors.link },
  removeBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.danger,
    justifyContent: 'center',
  },
  removeText: { ...font.body, fontWeight: '700', color: colors.danger },
  form: { gap: 10 },
  optional: { ...font.small, fontWeight: '600', color: colors.muted },
  input: {
    minHeight: 52,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.input,
    color: colors.text,
    ...font.body,
    paddingHorizontal: 12,
  },
  warn: { ...font.small, color: colors.muted, marginTop: -4 },
  whenRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  whenCell: { flexGrow: 1, flexBasis: 90, minWidth: 90, gap: 4 },
  wide: { flexBasis: 150, minWidth: 150 },
  small: { ...font.small, fontWeight: '700', color: colors.muted },
  step: { ...font.body, fontWeight: '700', color: colors.text },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    backgroundColor: colors.input,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    minWidth: 52,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...font.heading, color: colors.text },
  chipTextOn: { color: '#FFFFFF' },
  pressed: { opacity: 0.75 },
  save: {
    minHeight: 60,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  saveText: { color: '#FFFFFF', ...font.heading, textAlign: 'center' },
  disabled: { opacity: 0.45 },
});

/** Teamets farger i fanen Team (samme som i teamkalenderen). */
const TEAM_TONE: Record<EntryTone, string> = {
  event: colors.green,
  away: colors.purple,
  sick: colors.burgundy,
  late: colors.urgent,
  fixed: colors.muted,
};
