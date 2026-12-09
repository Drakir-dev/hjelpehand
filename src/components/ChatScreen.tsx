// Teamchat (valgt 8. des, variant A): én felles tråd for teamet, også utenom arbeidstid.
// Hurtigknapper for Syk (i dag/i morgen), Fravær, Bytter vakt og Kommer sent (få trykk, ingen skriving),
// ukelinje «Borte denne uka» øverst, søk i gamle meldinger, og sletting (egen, eller alle for admin).
// 📅 åpner teamkalenderen (TeamCalendar), og «📌 Arrangement» legger inn felles arrangementer.
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddForm, TeamCalendar } from '@/components/TeamCalendar';
import { ChevronLeft } from '@/components/icons';
import { Avatar, BigButton, Card, colors, radius, shadow } from '@/components/ui';
import { eventOn, eventTime } from '@/lib/calendar';
import { addEventAndAnnounce, useTeamEvents } from '@/lib/calendarStore';
import {
  ABSENCE_TYPES,
  LATE_TIMES,
  MAX_TEXT,
  absenceName,
  absenceWhen,
  absentOn,
  addDays,
  dayLabel,
  expiredAbsences,
  monthOf,
  nextDays,
  prevMonth,
  search,
  textProblem,
  timeline,
  weekDays,
  type Absence,
  type ChatMsg,
  type TimelineItem,
  REACTIONS,
  findMsg,
  firstUnreadIndex,
  msgPreview,
  nextReaction,
  reactionCounts,
  type ReactionId,
  type Reacts,
} from '@/lib/chat';
import {
  addAbsence,
  deleteChat,
  loadMonth,
  removeAbsence,
  reactToAbsence,
  reactToMsg,
  sendChat,
  sendChatNow,
  setOrdnet,
  useAbsences,
  useChatMonths,
} from '@/lib/chatStore';
import { CHAT_PREFS, type ChatPref } from '@/lib/chatPref';
import { getChatPref, setChatPref } from '@/lib/push';
import { osloClock, osloMinutes, workDayFor, type Status } from '@/lib/workDay';

type Props = {
  team: string;
  uid: string;
  name: string;
  isAdmin: boolean;
  today: string;
  onSeen: () => void;
  /** Når jeg sist så chatten før den ble åpnet nå (for «Nye meldinger»-linja). */
  lastSeen?: number | null;
  /** uid → navn, så reaksjoner kan vise hvem. */
  names?: Record<string, string>;
  onSetStatus: (s: Status) => Promise<void>;
  onClose: () => void;
  /** Åpne rett i kalenderen (fra «I dag»-linja på hovedskjermen). */
  startInCalendar?: boolean;
};

type PendingMsg = { state: 'sending' | 'slow' | 'failed'; text: string; at: Date; re?: string };

/** Så lenge venter vi på serveren før vi sier «Venter på nett». */
const OFFLINE_MS = 4000;

type Mode = null | 'syk' | 'fravaer' | 'bytte' | 'sent' | 'event';

const QUICK: { mode: Exclude<Mode, null>; label: string; bg: string; fg: string }[] = [
  { mode: 'syk', label: '🤒 Syk', bg: colors.redBg, fg: colors.red },
  { mode: 'fravaer', label: '🌴 Fravær', bg: colors.purpleBg, fg: colors.purple },
  { mode: 'bytte', label: '🔁 Bytte', bg: colors.warningBg, fg: colors.amber },
  { mode: 'sent', label: '⏰ Forsinket', bg: colors.primarySoft, fg: colors.primaryDark },
  { mode: 'event', label: '📌 Arrangement', bg: colors.greenTint, fg: colors.green },
];

const PREF_TEXT: Record<ChatPref, { label: string; help: string }> = {
  alltid: { label: 'Alle meldinger', help: 'Hele døgnet.' },
  viktig: {
    label: 'Fravær og bytter (anbefalt)',
    help: 'Syk, fravær, vaktbytte og «kommer sent» hele døgnet. Andre meldinger bare når du er på jobb.',
  },
  jobb: { label: 'Bare når jeg er på jobb', help: 'Ingen varsler når du står som Borte.' },
  aldri: { label: 'Aldri', help: 'Du ser nye meldinger på 💬 når du åpner appen.' },
};

/** Første måned med chat. Eldre måneder finnes ikke. */
const FIRST_MONTH = '2026-12';

/** Fast farge per person (ikke status), så det er lett å se hvem som skriver. */
const PERSON_COLORS = ['#0369A1', '#15803D', '#B45309', '#7C3AED', '#BE185D', '#0F766E', '#4338CA'];
function personColor(uid: string) {
  let h = 0;
  for (const c of uid) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PERSON_COLORS[h % PERSON_COLORS.length];
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}>
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function ChatScreen({
  team,
  uid,
  name,
  isAdmin,
  today,
  onSeen,
  lastSeen,
  names = {},
  onSetStatus,
  onClose,
  startInCalendar,
}: Props) {
  const insets = useSafeAreaInsets();
  const month = monthOf(today);
  const live = useChatMonths(team, month > FIRST_MONTH ? [prevMonth(month), month] : [month]);
  const absences = useAbsences(team);
  const [older, setOlder] = useState<ChatMsg[]>([]);
  const [oldestLoaded, setOldestLoaded] = useState(month > FIRST_MONTH ? prevMonth(month) : month);
  const current = absences.filter((a) => a.to >= today);
  const items = timeline(live, current);
  const allMsgs = older.length ? [...older, ...live] : live;
  const [text, setText] = useState('');
  const [mode, setMode] = useState<Mode>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** null = åpen når noen er borte (Rikard 9. des), ellers det man selv har valgt. */
  const [weekChoice, setWeekChoice] = useState<boolean | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [searching, setSearching] = useState(false);
  const [calOpen, setCalOpen] = useState(!!startInCalendar);
  const events = useTeamEvents(team);
  const [query, setQuery] = useState('');
  const [loadingOld, setLoadingOld] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  // undefined = henter, null = varsler er av på denne telefonen.
  const [pref, setPref] = useState<ChatPref | null | undefined>(undefined);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const me = { team, uid, name };
  /** «Sist sett» slik det var da chatten ble åpnet (endres ikke mens den er åpen). */
  const [seenAtOpen] = useState(() => lastSeen ?? null);
  /** Meldinger jeg har sendt som serveren ikke har tatt imot ennå, eller som feilet. */
  const [pending, setPending] = useState<Record<string, PendingMsg>>({});
  /** Meldingen jeg svarer på (vises som stripe over feltet). */
  const [replyTo, setReplyTo] = useState<ChatMsg | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  /** Er listen scrollet helt ned? Da følger den med nye meldinger. */
  const atBottom = useRef(true);
  const didFirstScroll = useRef(false);
  const unreadY = useRef<number | null>(null);
  const [newBelow, setNewBelow] = useState(false);

  // Sett som lest når chatten er åpen.
  useEffect(() => {
    onSeen();
  }, [items.length, onSeen]);

  // Fravær som er over, slettes av eieren (og av admin for hele teamet). Bare noen få, aldri i løkke.
  const cleaned = useRef(false);
  useEffect(() => {
    if (cleaned.current || absences.length === 0) return;
    cleaned.current = true;
    for (const a of expiredAbsences(absences, today)) {
      if (a.uid === uid || isAdmin) removeAbsence(team, a.id).catch(() => {});
    }
  }, [absences, today, uid, isAdmin, team]);

  useEffect(() => {
    if (!info) return;
    const t = setTimeout(() => setInfo(null), 6000);
    return () => clearTimeout(t);
  }, [info]);

  async function run(action: () => Promise<void>, done?: string) {
    setError(null);
    setInfo(null);
    setBusy(true);
    // Uten dekning blir skrivingen liggende til nettet er tilbake. Da venter vi ikke på den,
    // men sier fra at den sendes av seg selv.
    let slow = false;
    const timer = setTimeout(() => {
      slow = true;
      setBusy(false);
      setMode(null);
      setInfo('Ingen dekning nå. Sendes av seg selv når du har nett igjen. Ikke lukk appen.');
    }, OFFLINE_MS);
    try {
      await action();
      if (!slow) {
        setMode(null);
        if (done) setInfo(done);
      }
    } catch {
      setInfo(null);
      setError('Kunne ikke sende. Sjekk at du er på nett og prøv igjen.');
    } finally {
      clearTimeout(timer);
      setBusy(false);
    }
  }

  /** Sender en tekstmelding og viser «Sender…» / «Ikke sendt» ved den. */
  function postText(t: string, re?: string) {
    const { id, done } = sendChatNow(me, { text: t, re });
    atBottom.current = true;
    setPending((p) => ({ ...p, [id]: { state: 'sending', text: t, at: new Date(), re } }));
    const timer = setTimeout(
      () =>
        setPending((p) =>
          p[id]?.state === 'sending' ? { ...p, [id]: { ...p[id], state: 'slow' } } : p,
        ),
      OFFLINE_MS,
    );
    done
      .then(() =>
        setPending((p) => {
          const { [id]: _gone, ...rest } = p;
          return rest;
        }),
      )
      .catch(() => setPending((p) => ({ ...p, [id]: { ...p[id], state: 'failed' } })))
      .finally(() => clearTimeout(timer));
  }

  function retry(id: string) {
    const p = pending[id];
    if (!p) return;
    setPending((all) => {
      const { [id]: _gone, ...rest } = all;
      return rest;
    });
    postText(p.text, p.re);
  }

  function markOrdnet(m: ChatMsg, done: boolean) {
    setSelected(null);
    setOrdnet(team, m, done).catch(() => setError('Kunne ikke lagre. Prøv igjen.'));
  }

  function startReply(m: ChatMsg) {
    setSelected(null);
    setMode(null);
    setReplyTo(m);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function dropFailed(id: string) {
    setPending((all) => {
      const { [id]: _gone, ...rest } = all;
      return rest;
    });
  }

  function react(i: TimelineItem, r: ReactionId) {
    const current = (i.type === 'msg' ? i.msg.reacts : i.abs.reacts)?.[uid];
    const next = nextReaction(current, r);
    setSelected(null);
    const write =
      i.type === 'msg'
        ? reactToMsg(team, uid, i.msg, next)
        : reactToAbsence(team, uid, i.abs, next);
    write.catch(() => setError('Kunne ikke lagre reaksjonen. Prøv igjen.'));
  }

  function sendText() {
    const problem = textProblem(text);
    if (problem) {
      setInfo(null);
      setError(problem);
      return;
    }
    setError(null);
    setText('');
    postText(text.trim(), replyTo?.id);
    setReplyTo(null);
  }

  async function loadOlder() {
    const m = prevMonth(oldestLoaded);
    if (m < FIRST_MONTH) return;
    setLoadingOld(true);
    try {
      const msgs = await loadMonth(team, m);
      setOlder((prev) => [...msgs, ...prev]);
      setOldestLoaded(m);
    } catch {
      setError('Kunne ikke hente eldre meldinger.');
    } finally {
      setLoadingOld(false);
    }
  }

  function toggleBell() {
    setBellOpen((open) => {
      if (!open) {
        setPref(undefined);
        getChatPref(team, uid)
          .then(setPref)
          .catch(() => setPref(null));
      }
      return !open;
    });
  }

  async function choosePref(p: ChatPref) {
    const before = pref;
    setPref(p);
    try {
      await setChatPref(team, uid, p);
    } catch {
      setPref(before);
      setError('Kunne ikke lagre valget. Sjekk at du er på nett.');
    }
  }

  const canDelete = (owner: string) => owner === uid || isAdmin;

  async function remove(item: TimelineItem) {
    setConfirmDelete(false);
    setSelected(null);
    try {
      if (item.type === 'msg') await deleteChat(team, item.msg);
      else await removeAbsence(team, item.abs.id);
    } catch {
      setError('Kunne ikke slette. Prøv igjen.');
    }
  }

  const itemId = (i: TimelineItem) => (i.type === 'msg' ? `m-${i.msg.id}` : `a-${i.abs.id}`);
  const itemUid = (i: TimelineItem) => (i.type === 'msg' ? i.msg.uid : i.abs.uid);

  function renderItem(i: TimelineItem, inSearch = false) {
    const id = itemId(i);
    const owner = itemUid(i);
    const mine = owner === uid;
    const isSel = selected === id && !inSearch;
    const time = osloClock(i.at);
    let body: React.ReactNode;
    let bubbleStyle = mine ? styles.bubbleMe : styles.bubble;
    let textStyle = mine ? styles.textMe : styles.text;

    if (i.type === 'abs') {
      const a: Absence = i.abs;
      bubbleStyle = [
        styles.event,
        { borderLeftColor: a.kind === 'syk' ? '#DC2626' : '#7C3AED' },
      ] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>
            {a.kind === 'syk' ? '🤒' : '🌴'} {a.name}: {absenceName(a)}
          </Text>
          <Text style={styles.eventSub}>{absenceWhen(a, today)}</Text>
        </>
      );
    } else if (i.msg.kind === 'bytte') {
      const m = i.msg;
      bubbleStyle = [styles.event, { borderLeftColor: '#D97706' }] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>
            🔁 {m.name} {m.ordnet ? 'har byttet vakt' : 'vil bytte vakt'}
          </Text>
          <Text style={styles.eventSub}>{m.day ? dayLabel(m.day, today) : ''}</Text>
          {m.text ? <Text style={styles.text}>{m.text}</Text> : null}
          {m.ordnet && <Text style={styles.ordnet}>✅ Ordnet</Text>}
          {!m.ordnet && !inSearch && canDelete(m.uid) && m.index !== undefined && (
            <Pressable
              accessibilityRole="button"
              onPress={() => markOrdnet(m, true)}
              style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
              <Text style={styles.smallText}>✅ Ordnet</Text>
            </Pressable>
          )}
          {!m.ordnet && !mine && !inSearch && m.day && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                run(() =>
                  sendChat(me, {
                    text: `🙋 Jeg kan ta vakta di ${dayLabel(m.day!)}, ${m.name}`,
                    re: m.id,
                  }),
                )
              }
              style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
              <Text style={styles.smallText}>Jeg kan</Text>
            </Pressable>
          )}
        </>
      );
    } else if (i.msg.kind === 'sent') {
      const m = i.msg;
      bubbleStyle = [styles.event, { borderLeftColor: colors.primary }] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>⏰ {m.name} kommer sent</Text>
          <Text style={styles.eventSub}>
            {m.day ? dayLabel(m.day, today) : ''}, ca. {m.sub}
          </Text>
        </>
      );
    } else {
      body = (
        <>
          {!mine && <Text style={styles.name}>{i.msg.name}</Text>}
          {i.msg.re &&
            (() => {
              const orig = findMsg(allMsgs, i.msg.re);
              return (
                <View style={[styles.quote, mine && styles.quoteMe]}>
                  <Text style={[styles.quoteName, mine && styles.quoteTextMe]} numberOfLines={1}>
                    ↩️ {orig ? orig.name : 'Svar'}
                  </Text>
                  <Text style={[styles.quoteText, mine && styles.quoteTextMe]} numberOfLines={1}>
                    {orig ? msgPreview(orig, today) : 'en eldre melding'}
                  </Text>
                </View>
              );
            })()}
          <Text style={textStyle}>{i.msg.text}</Text>
        </>
      );
    }

    const who = i.type === 'msg' ? i.msg.name : i.abs.name;
    const deletable = !inSearch && canDelete(owner);
    const reacts: Reacts | undefined = i.type === 'msg' ? i.msg.reacts : i.abs.reacts;
    const counts = reactionCounts(reacts, uid, names);
    const status = i.type === 'msg' ? pending[i.msg.id]?.state : undefined;
    const Wrapper = inSearch ? View : Pressable;
    return (
      <View key={id} style={[styles.row, mine && styles.rowMe]}>
        {!mine && <Avatar name={who} color={personColor(owner)} />}
        <View style={[styles.col, mine && styles.colMe]}>
          <Wrapper
            {...(!inSearch
              ? {
                  accessibilityRole: 'button' as const,
                  accessibilityHint: deletable
                    ? 'Trykk for å reagere eller slette'
                    : 'Trykk for å reagere',
                  'aria-expanded': isSel,
                  onPress: () => {
                    setConfirmDelete(false);
                    setSelected(isSel ? null : id);
                  },
                }
              : {})}
            style={[bubbleStyle, styles.bubbleBase]}>
            {inSearch && (
              <Text style={styles.searchMeta}>
                {dayLabel(workDayFor(i.at), today)} · {time} · {who}
              </Text>
            )}
            {body}
            {!inSearch && (
              <Text style={[styles.time, mine && i.type === 'msg' && !i.msg.kind && styles.timeMe]}>
                {status === 'sending'
                  ? `${time} · Sender…`
                  : status === 'slow'
                    ? `${time} · Venter på nett…`
                    : time}
              </Text>
            )}
          </Wrapper>
          {counts.length > 0 && (
            <View style={styles.reacts}>
              {counts.map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.emoji} ${c.count}: ${c.who.join(', ')}`}
                  aria-pressed={c.mine}
                  disabled={inSearch}
                  onPress={() => react(i, c.id)}
                  style={({ pressed }) => [
                    styles.reactChip,
                    c.mine && styles.reactChipMine,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.reactChipText}>
                    {c.emoji} {c.count}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          {isSel && (
            <View style={styles.picker}>
              <View style={styles.pickerRow}>
                {REACTIONS.map((r) => (
                  <Pressable
                    key={r.id}
                    accessibilityRole="button"
                    accessibilityLabel={r.navn}
                    aria-pressed={reacts?.[uid] === r.id}
                    onPress={() => react(i, r.id)}
                    style={({ pressed }) => [
                      styles.pickBtn,
                      reacts?.[uid] === r.id && styles.reactChipMine,
                      pressed && styles.pressed,
                    ]}>
                    <Text style={styles.pickEmoji}>{r.emoji}</Text>
                  </Pressable>
                ))}
              </View>
              {counts.map((c) => (
                <Text key={c.id} style={styles.pickWho}>
                  {c.emoji} {c.who.join(', ')}
                </Text>
              ))}
              {i.type === 'msg' && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => startReply(i.msg)}
                  style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
                  <Text style={styles.smallText}>↩️ Svar</Text>
                </Pressable>
              )}
              {i.type === 'msg' && i.msg.ordnet && canDelete(i.msg.uid) && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => markOrdnet(i.msg, false)}
                  style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
                  <Text style={styles.smallText}>Ikke ordnet likevel</Text>
                </Pressable>
              )}
              {deletable && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => (confirmDelete ? remove(i) : setConfirmDelete(true))}
                  style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
                  <Text style={styles.deleteText}>{confirmDelete ? 'Ja, slett' : 'Slett'}</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
    );
  }

  /** En melding som ikke ble sendt: vises nederst med «Prøv igjen». */
  function renderFailed(id: string, p: PendingMsg) {
    return (
      <View key={`f-${id}`} style={[styles.row, styles.rowMe]}>
        <View style={[styles.col, styles.colMe]}>
          <View style={[styles.bubbleBase, styles.failed]}>
            <Text style={styles.text}>{p.text}</Text>
            <Text style={styles.failedText}>Ikke sendt</Text>
          </View>
          <View style={styles.reacts}>
            <Pressable
              accessibilityRole="button"
              onPress={() => retry(id)}
              style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
              <Text style={styles.smallText}>Prøv igjen</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => dropFailed(id)}
              style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
              <Text style={styles.smallText}>Fjern</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // Dagsoverskrifter i tidslinjen.
  const rows: React.ReactNode[] = [];
  let lastDay = '';
  const unreadAt = seenAtOpen === null ? -1 : firstUnreadIndex(items, uid, seenAtOpen);
  for (const [n, i] of items.entries()) {
    const d = workDayFor(i.at);
    if (d !== lastDay) {
      rows.push(
        <Text key={`d-${d}`} style={styles.day}>
          {dayLabel(d, today)}
        </Text>,
      );
      lastDay = d;
    }
    if (n === unreadAt) {
      rows.push(
        <View
          key="nye"
          style={styles.unread}
          onLayout={(e) => {
            unreadY.current = e.nativeEvent.layout.y;
          }}>
          <View style={styles.unreadLine} />
          <Text style={styles.unreadText}>Nye meldinger</Text>
          <View style={styles.unreadLine} />
        </View>,
      );
    }
    rows.push(renderItem(i));
  }
  for (const [id, p] of Object.entries(pending)) {
    if (p.state === 'failed') rows.push(renderFailed(id, p));
  }

  const week = weekDays(today);
  const awayToday = absentOn(current, today);
  /** Antall personer med fravær en av dagene denne uka. */
  const awayWeek = new Set(week.flatMap((d) => absentOn(current, d).map((a) => a.uid))).size;
  const weekOpen = weekChoice ?? awayWeek > 0;
  const eventsToday = events
    .filter((e) => eventOn(e, today))
    .sort((a, b) => (a.start ?? -1) - (b.start ?? -1));

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tilbake"
            onPress={onClose}
            style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <ChevronLeft color="#FFFFFF" size={30} />
          </Pressable>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {calOpen ? 'Kalender' : 'Teamchat'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Teamkalender"
            aria-expanded={calOpen}
            onPress={() => {
              setSearching(false);
              setMode(null);
              setCalOpen((v) => !v);
            }}
            style={({ pressed }) => [styles.headCol, pressed && styles.pressed]}>
            <View style={[styles.headBtn, calOpen && styles.headBtnOn]}>
              <Text style={styles.headBtnText}>📅</Text>
            </View>
            <Text style={styles.headLabel}>Kalender</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Søk i chatten"
            aria-expanded={searching}
            onPress={() => {
              setCalOpen(false);
              setSearching((v) => !v);
            }}
            style={({ pressed }) => [styles.headCol, pressed && styles.pressed]}>
            <View style={[styles.headBtn, searching && styles.headBtnOn]}>
              <Text style={styles.headBtnText}>🔍</Text>
            </View>
            <Text style={styles.headLabel}>Søk</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Varsler fra chatten"
            aria-expanded={bellOpen}
            onPress={toggleBell}
            style={({ pressed }) => [styles.headCol, pressed && styles.pressed]}>
            <View style={[styles.headBtn, bellOpen && styles.headBtnOn]}>
              <Text style={styles.headBtnText}>🔔</Text>
            </View>
            <Text style={styles.headLabel}>Varsler</Text>
          </Pressable>
        </View>
      </View>

      {bellOpen ? (
        <Card style={styles.bell}>
          <Text style={styles.bellTitle}>Varsel på låst skjerm fra chatten</Text>
          {pref === undefined ? (
            <Text style={styles.muted}>Henter …</Text>
          ) : pref === null ? (
            <Text style={styles.muted}>
              Varsler er ikke slått på for denne telefonen. Slå dem på under ⚙ Innstillinger («Få
              varsel selv om telefonen er låst»), og kom tilbake hit.
            </Text>
          ) : (
            <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
              {CHAT_PREFS.map((p) => (
                <Pressable
                  key={p}
                  accessibilityRole="radio"
                  aria-checked={pref === p}
                  onPress={() => choosePref(p)}
                  style={({ pressed }) => [
                    styles.prefRow,
                    pref === p && styles.prefRowOn,
                    pressed && styles.pressed,
                  ]}>
                  <Text style={styles.prefLabel}>
                    {pref === p ? '● ' : '○ '}
                    {PREF_TEXT[p].label}
                  </Text>
                  <Text style={styles.prefHelp}>{PREF_TEXT[p].help}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <BigButton title="Lukk" variant="secondary" onPress={() => setBellOpen(false)} />
        </Card>
      ) : null}

      {mode === 'event' ? (
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <Card style={styles.form}>
            <AddForm
              day={today}
              today={today}
              mode="event"
              chooseDay
              onCancel={() => setMode(null)}
              onEvent={async (e) => {
                await addEventAndAnnounce(me, e);
                setMode(null);
                setInfo('Lagt inn i kalenderen (📅 øverst).');
              }}
            />
          </Card>
        </ScrollView>
      ) : calOpen ? (
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <TeamCalendar
            team={team}
            uid={uid}
            name={name}
            isAdmin={isAdmin}
            today={today}
            events={events}
            absences={current}
            msgs={live}
          />
        </ScrollView>
      ) : searching ? (
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Søk etter ord eller navn"
            placeholderTextColor={colors.muted}
            autoFocus
            style={styles.input}
            accessibilityLabel="Søk"
          />
          {query.trim() === '' ? (
            <Text style={styles.muted}>For eksempel «kurs», «Ola» eller «nøkkel».</Text>
          ) : (
            (() => {
              const hits = search(timeline([...older, ...live], current), query);
              return hits.length ? (
                hits.map((h) => renderItem(h, true))
              ) : (
                <Text style={styles.muted}>Ingen treff.</Text>
              );
            })()
          )}
          {prevMonth(oldestLoaded) >= FIRST_MONTH ? (
            <BigButton
              title="Søk lenger tilbake"
              variant="secondary"
              busy={loadingOld}
              onPress={loadOlder}
            />
          ) : (
            <Text style={styles.muted}>Søket går gjennom alle meldingene.</Text>
          )}
        </ScrollView>
      ) : (
        <>
          {(awayWeek > 0 || eventsToday.length > 0) && (
            <View style={styles.weekWrap}>
              <Pressable
                accessibilityRole="button"
                aria-expanded={weekOpen}
                onPress={() => setWeekChoice(!weekOpen)}
                style={styles.weekHead}>
                <Text style={styles.weekTitle}>
                  {awayWeek > 0
                    ? `Fravær denne uka · ${awayWeek} borte`
                    : 'Fravær denne uka · ingen borte'}
                </Text>
                <Text style={styles.weekToggle}>{weekOpen ? 'Skjul' : 'Vis'}</Text>
              </Pressable>
              {weekOpen && (
                <>
                  <View style={styles.week}>
                    {week.map((d) => {
                      const away = absentOn(current, d);
                      return (
                        <View key={d} style={[styles.weekDay, d === today && styles.weekToday]}>
                          <Text style={styles.weekLabel}>
                            {dayLabel(d).split(' ').slice(0, 2).join(' ')}
                          </Text>
                          <View style={styles.weekDots}>
                            {away.map((a) => (
                              <View
                                key={a.id}
                                style={[styles.dot, { backgroundColor: personColor(a.uid) }]}
                                accessibilityLabel={`${a.name}: ${absenceName(a)}`}>
                                <Text style={styles.dotText}>
                                  {a.name.trim()[0]?.toUpperCase()}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <Text style={styles.weekToday2}>
                    {awayToday.length
                      ? `I dag: ${awayToday.map((a) => `${a.name} (${absenceName(a).toLowerCase()})`).join(', ')}`
                      : 'Ingen har meldt fravær i dag.'}
                  </Text>
                  {eventsToday.length > 0 && (
                    <Text style={styles.weekToday2}>
                      📌 I dag:{' '}
                      {eventsToday
                        .map((e) => `${e.title} (${eventTime(e).toLowerCase()})`)
                        .join(', ')}
                    </Text>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setCalOpen(true)}
                    style={({ pressed }) => [styles.calLink, pressed && styles.pressed]}>
                    <Text style={styles.calLinkText}>📅 Åpne kalenderen</Text>
                  </Pressable>
                </>
              )}
            </View>
          )}

          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.list}
            scrollEventThrottle={100}
            onScroll={(e) => {
              const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
              atBottom.current =
                contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
              if (atBottom.current) setNewBelow(false);
            }}
            onContentSizeChange={() => {
              if (!didFirstScroll.current) {
                // Første gang: start ved «Nye meldinger» hvis det er mange nye, ellers nederst.
                if (items.length === 0) return;
                didFirstScroll.current = true;
                if (unreadY.current !== null) {
                  const y = Math.max(0, unreadY.current - 60);
                  atBottom.current = false;
                  scrollRef.current?.scrollTo({ y, animated: false });
                  return;
                }
                scrollRef.current?.scrollToEnd({ animated: false });
                return;
              }
              if (atBottom.current) scrollRef.current?.scrollToEnd({ animated: false });
              else setNewBelow(true);
            }}>
            {rows.length ? (
              rows
            ) : (
              <Text style={styles.muted}>
                Ingen meldinger ennå. Skriv noe til teamet, eller bruk knappene under.
              </Text>
            )}
          </ScrollView>
          {newBelow && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                atBottom.current = true;
                setNewBelow(false);
                scrollRef.current?.scrollToEnd({ animated: true });
              }}
              style={({ pressed }) => [styles.jump, pressed && styles.pressed]}>
              <Text style={styles.jumpText}>⬇ Nye meldinger</Text>
            </Pressable>
          )}

          <View style={[styles.composer, { paddingBottom: insets.bottom + 10 }]}>
            {info && <Text style={styles.info}>{info}</Text>}
            {error && <Text style={styles.error}>{error}</Text>}
            {mode === null ? (
              <>
                <View style={styles.quick}>
                  {QUICK.map((q) => (
                    <Pressable
                      key={q.mode}
                      accessibilityRole="button"
                      onPress={() => {
                        setError(null);
                        setMode(q.mode);
                      }}
                      style={({ pressed }) => [
                        styles.quickBtn,
                        { backgroundColor: q.bg },
                        pressed && styles.pressed,
                      ]}>
                      <Text style={styles.quickIcon}>{q.label.split(' ')[0]}</Text>
                      <Text style={[styles.quickText, { color: q.fg }]} numberOfLines={1}>
                        {q.label.split(' ').slice(1).join(' ')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {replyTo && (
                  <View style={styles.replyBar}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.quoteName} numberOfLines={1}>
                        ↩️ Svar til {replyTo.uid === uid ? 'deg selv' : replyTo.name}
                      </Text>
                      <Text style={styles.quoteText} numberOfLines={1}>
                        {msgPreview(replyTo, today)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ikke svar likevel"
                      onPress={() => setReplyTo(null)}
                      style={({ pressed }) => [styles.replyClose, pressed && styles.pressed]}>
                      <Text style={styles.replyCloseText}>✕</Text>
                    </Pressable>
                  </View>
                )}
                <View style={styles.inputRow}>
                  <TextInput
                    ref={inputRef}
                    value={text}
                    onChangeText={(t) => {
                      setText(t);
                      if (error) setError(null);
                    }}
                    placeholder="Skriv en kort melding"
                    placeholderTextColor={colors.muted}
                    maxLength={MAX_TEXT}
                    style={[styles.input, { flex: 1, minWidth: 0 }]}
                    accessibilityLabel="Melding til teamet"
                    onSubmitEditing={sendText}
                    returnKeyType="send"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Send"
                    disabled={busy}
                    onPress={sendText}
                    style={({ pressed }) => [styles.send, pressed && styles.pressed]}>
                    <Text style={styles.sendText}>➤</Text>
                  </Pressable>
                </View>
                <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
              </>
            ) : (
              <QuickForm
                mode={mode}
                today={today}
                busy={busy}
                onCancel={() => setMode(null)}
                onSyk={(day, setBorte) =>
                  run(async () => {
                    await addAbsence(me, { kind: 'syk', from: day, to: day });
                    if (setBorte && day === today)
                      await onSetStatus('ikke_pa_jobb').catch(() => {});
                  }, 'Sendt. Husk å si fra til leder som vanlig.')
                }
                onFravaer={(sub, from, to) =>
                  run(
                    () => addAbsence(me, { kind: 'fravaer', sub, from, to }),
                    'Sendt. Fraværet vises i ukelinja og slettes når det er over.',
                  )
                }
                onBytte={(day) => run(() => sendChat(me, { kind: 'bytte', day }))}
                onSent={(day, time) => run(() => sendChat(me, { kind: 'sent', day, sub: time }))}
              />
            )}
          </View>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

function QuickForm({
  mode,
  today,
  busy,
  onCancel,
  onSyk,
  onFravaer,
  onBytte,
  onSent,
}: {
  mode: Exclude<Mode, null | 'event'>;
  today: string;
  busy: boolean;
  onCancel: () => void;
  onSyk: (day: string, setBorte: boolean) => void;
  onFravaer: (sub: string, from: string, to: string) => void;
  onBytte: (day: string) => void;
  onSent: (day: string, time: string) => void;
}) {
  const [setBorte, setSetBorte] = useState(true);
  // Syk: i dag eller i morgen. Etter kl. 14 er «I morgen» valgt på forhånd.
  const [sykDay, setSykDay] = useState(
    osloMinutes(new Date()) >= 14 * 60 ? addDays(today, 1) : today,
  );
  const [sub, setSub] = useState<string>('ferie');
  const [from, setFrom] = useState(addDays(today, 1));
  const [to, setTo] = useState(addDays(today, 1));
  const [day, setDay] = useState(mode === 'sent' ? addDays(today, 1) : addDays(today, 1));
  const [time, setTime] = useState('09:00');
  const short = (d: string) =>
    dayLabel(d, today).replace(/\. (jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)$/, '.');

  let content: React.ReactNode = null;
  let action = '';
  let onSend = () => {};
  if (mode === 'syk') {
    const isToday = sykDay === today;
    action = isToday ? 'Send «Syk i dag»' : 'Send «Syk i morgen»';
    onSend = () => onSyk(sykDay, setBorte);
    content = (
      <>
        <Text style={styles.formTitle}>🤒 Syk</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip label="I dag" selected={isToday} onPress={() => setSykDay(today)} />
          <Chip label="I morgen" selected={!isToday} onPress={() => setSykDay(addDays(today, 1))} />
        </View>
        <Text style={styles.muted}>
          Teamet får beskjed med en gang. Du trenger ikke skrive noe mer.
        </Text>
        {isToday ? (
          <Pressable
            accessibilityRole="checkbox"
            aria-checked={setBorte}
            onPress={() => setSetBorte((v) => !v)}
            style={styles.check}>
            <View style={[styles.box, setBorte && styles.boxOn]}>
              {setBorte && <Text style={styles.boxTick}>✓</Text>}
            </View>
            <Text style={styles.checkText}>Sett meg Borte i dag</Text>
          </Pressable>
        ) : null}
      </>
    );
  } else if (mode === 'fravaer') {
    action = 'Send fravær';
    onSend = () => onFravaer(sub, from, to < from ? from : to);
    content = (
      <>
        <Text style={styles.formTitle}>🌴 Fravær</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {ABSENCE_TYPES.map((t) => (
            <Chip key={t.id} label={t.navn} selected={sub === t.id} onPress={() => setSub(t.id)} />
          ))}
        </View>
        <Text style={styles.formLabel}>Fra</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {nextDays(today, 21).map((d) => (
            <Chip
              key={d}
              label={short(d)}
              selected={from === d}
              onPress={() => {
                setFrom(d);
                if (to < d) setTo(d);
              }}
            />
          ))}
        </ScrollView>
        <Text style={styles.formLabel}>Til og med</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {nextDays(from, 21).map((d) => (
            <Chip
              key={d}
              label={d === from ? 'Samme dag' : short(d)}
              selected={to === d}
              onPress={() => setTo(d)}
            />
          ))}
        </ScrollView>
      </>
    );
  } else if (mode === 'bytte') {
    action = 'Spør teamet';
    onSend = () => onBytte(day);
    content = (
      <>
        <Text style={styles.formTitle}>🔁 Bytter vakt</Text>
        <Text style={styles.formLabel}>Hvilken dag vil du bytte bort?</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {nextDays(addDays(today, 1), 28).map((d) => (
            <Chip key={d} label={short(d)} selected={day === d} onPress={() => setDay(d)} />
          ))}
        </ScrollView>
        <Text style={styles.muted}>Kolleger kan svare «Jeg kan».</Text>
      </>
    );
  } else {
    action = 'Send';
    onSend = () => onSent(day, time);
    content = (
      <>
        <Text style={styles.formTitle}>⏰ Forsinket</Text>
        <View style={styles.chips}>
          {[today, addDays(today, 1)].map((d) => (
            <Chip
              key={d}
              label={dayLabel(d, today)}
              selected={day === d}
              onPress={() => setDay(d)}
            />
          ))}
        </View>
        <Text style={styles.formLabel}>Kommer ca.</Text>
        <View style={styles.chips}>
          {LATE_TIMES.map((t) => (
            <Chip key={t} label={t} selected={time === t} onPress={() => setTime(t)} />
          ))}
        </View>
      </>
    );
  }

  return (
    <Card style={styles.form}>
      {content}
      <BigButton title={action} busy={busy} onPress={onSend} />
      <BigButton title="Avbryt" variant="secondary" onPress={onCancel} />
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.brand,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  headBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  headBtnOn: { backgroundColor: colors.onBrand },
  headCol: { alignItems: 'center', gap: 2, minWidth: 52 },
  // Tilbake (Rikard 9. des: den runde knappen med tynn pil så rar ut): tydelig pil rett før tittelen,
  // som i WhatsApp. Stor trykkflate.
  back: {
    width: 44,
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginLeft: -4,
  },
  headLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  bell: {
    marginTop: 10,
    marginHorizontal: 16,
    gap: 10,
    maxWidth: 528,
    width: '100%',
    alignSelf: 'center',
  },
  bellTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  prefRow: {
    minHeight: 48,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    gap: 2,
  },
  prefRowOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  prefLabel: { fontSize: 16, fontWeight: '800', color: colors.text },
  prefHelp: { fontSize: 14, color: colors.muted },
  headBtnText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  title: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  weekWrap: {
    marginTop: 10,
    marginHorizontal: 16,
    padding: 12,
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    maxWidth: 528,
    width: '100%',
    alignSelf: 'center',
    ...shadow,
  },
  weekHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 32,
  },
  weekTitle: { fontSize: 15, fontWeight: '800', color: colors.primaryDark },
  weekToggle: { fontSize: 14, fontWeight: '700', color: colors.link },
  week: { flexDirection: 'row', gap: 4 },
  weekDay: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.neutralBg,
    gap: 4,
  },
  weekToday: { borderWidth: 2, borderColor: colors.primary },
  weekLabel: { fontSize: 12, fontWeight: '700', color: colors.muted },
  weekDots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 2,
    minHeight: 22,
  },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  dotText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  weekToday2: { fontSize: 14, color: colors.text },
  list: { padding: 16, gap: 10, maxWidth: 560, width: '100%', alignSelf: 'center' },
  day: { textAlign: 'center', fontSize: 13, fontWeight: '700', color: colors.muted, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowMe: { justifyContent: 'flex-end' },
  bubbleBase: { maxWidth: '100%', paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  col: { maxWidth: '80%', alignItems: 'flex-start', gap: 4, flexShrink: 1 },
  colMe: { alignItems: 'flex-end' },
  reacts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  reactChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  reactChipMine: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  reactChipText: { fontSize: 15, fontWeight: '700', color: colors.text },
  picker: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 8,
    gap: 6,
    ...shadow,
  },
  pickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  pickBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickEmoji: { fontSize: 26 },
  pickWho: { fontSize: 14, color: colors.muted },
  ordnet: { fontSize: 15, fontWeight: '800', color: colors.green },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    backgroundColor: colors.neutralBg,
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 8,
    marginBottom: 2,
  },
  quoteMe: { borderLeftColor: '#FFFFFF', backgroundColor: 'rgba(255,255,255,0.18)' },
  quoteName: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  quoteText: { fontSize: 14, color: colors.muted },
  quoteTextMe: { color: '#FFFFFF' },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    backgroundColor: colors.neutralBg,
    borderRadius: 8,
    paddingLeft: 10,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  replyClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  replyCloseText: { fontSize: 18, fontWeight: '800', color: colors.muted },
  failed: {
    backgroundColor: colors.redBg,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  failedText: { fontSize: 13, fontWeight: '800', color: colors.danger, alignSelf: 'flex-end' },
  unread: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  unreadLine: { flex: 1, height: 2, backgroundColor: colors.danger, opacity: 0.6 },
  unreadText: { fontSize: 13, fontWeight: '800', color: colors.danger },
  jump: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 200,
    backgroundColor: colors.primary,
    borderRadius: 22,
    minHeight: 44,
    paddingHorizontal: 18,
    justifyContent: 'center',
    ...shadow,
  },
  jumpText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  bubble: { backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4, ...shadow },
  bubbleMe: { backgroundColor: colors.primary, borderRadius: 18, borderBottomRightRadius: 4 },
  event: { backgroundColor: colors.card, borderRadius: 14, borderLeftWidth: 5, ...shadow },
  eventTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  eventSub: { fontSize: 15, color: colors.text2 },
  name: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  text: { fontSize: 17, color: colors.text },
  textMe: { fontSize: 17, color: '#FFFFFF' },
  time: { fontSize: 12, color: colors.muted, alignSelf: 'flex-end' },
  timeMe: { color: '#BAE6FD' },
  searchMeta: { fontSize: 13, color: colors.muted },
  small: {
    alignSelf: 'flex-start',
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
  },
  smallText: { fontSize: 15, fontWeight: '800', color: colors.primaryDark },
  delete: {
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.redBg,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  deleteText: { fontSize: 15, fontWeight: '800', color: colors.danger },
  composer: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  quick: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  // Ikon over teksten, så alle fem får plass på én rad på vanlige telefoner (Rikard 9. des).
  quickBtn: {
    flexGrow: 1,
    minHeight: 56,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIcon: { fontSize: 20 },
  quickText: { fontSize: 13, fontWeight: '800' },
  inputRow: { flexDirection: 'row', gap: 8, maxWidth: 560, width: '100%', alignSelf: 'center' },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.text,
    backgroundColor: colors.input,
  },
  send: {
    width: 56,
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  warn: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  info: { fontSize: 15, fontWeight: '700', color: colors.green },
  error: { fontSize: 15, fontWeight: '700', color: colors.danger },
  muted: { fontSize: 15, color: colors.muted },
  form: { gap: 10, maxWidth: 560, width: '100%', alignSelf: 'center', padding: 12 },
  formTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
  formLabel: { fontSize: 14, fontWeight: '800', color: colors.primaryDark },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipRow: { gap: 8, paddingRight: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  chipTextOn: { color: colors.primaryDark },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  box: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  boxTick: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  checkText: { fontSize: 17, fontWeight: '700', color: colors.text },
  calLink: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  calLinkText: { fontSize: 15, fontWeight: '800', color: colors.link },
  pressed: { opacity: 0.8 },
});
