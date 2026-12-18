// Teamchat (valgt 8. des, variant A): én felles tråd for teamet, også utenom arbeidstid.
// Hurtigknapper for Syk (i dag/i morgen), Fravær, Bytter vakt og Kommer sent (få trykk, ingen skriving),
// ukelinje «Borte denne uka» øverst, søk i gamle meldinger, og sletting (egen, eller alle for admin).
// Ny side 10. des (Rikard, skisse design/chat-side): egen side i samme stil som Min plan og Meny,
// med bunnmenyen i stedet for tilbake-pil, bare Søk i toppen. Varselvalget for chatten ligger under
// Meny › Varsler. 11. des (Rikard): kalenderen er flyttet til Plan › Team, så chatten er bare
// meldinger; kortet «N borte i dag» øverst åpner Plan › Team.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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

import { ChatImage, ImageViewer } from '@/components/ChatImage';
import { AddForm } from '@/components/TeamCalendar';
import { Icon, type IconName } from '@/components/icons';
import { Avatar, BigButton, Card, colors, radius, shadow } from '@/components/ui';
import { eventOn, eventTime, initials, longDay } from '@/lib/calendar';
import { addEventAndAnnounce, useTeamEvents } from '@/lib/calendarStore';
import {
  ABSENCE_TYPES,
  LATE_TIMES,
  MAX_ABSENCE_NOTE,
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
  type Absence,
  type ChatMsg,
  type TimelineItem,
  REACTIONS,
  seenCount,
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
  editChat,
  loadMonth,
  markChatSeenBy,
  removeAbsence,
  reactToAbsence,
  reactToMsg,
  sendChat,
  sendChatNow,
  setOrdnet,
  useAbsences,
  useChatMonths,
  useChatSeenBy,
  voteInPoll,
} from '@/lib/chatStore';
import { CHAT_IMG_DAYS } from '@/lib/chatImage';
import {
  cleanExpiredChatImages,
  deleteChatImage,
  saveChatImage,
  type ChatImageData,
} from '@/lib/chatImageStore';
import { chatImageAvailable, pickChatImage, type PickedImage } from '@/lib/pickChatImage';
import { osloClock, osloMinutes, workDayFor, type Status } from '@/lib/workDay';
import { useKeyboardOpen } from '@/lib/keyboard';
import {
  insertMention,
  mentionLabels,
  mentionMatches,
  mentionQuery,
  mentionsIn,
  splitMentions,
} from '@/lib/mentions';
import { clock, HUSK_MINUTES } from '@/lib/plan';
import { addPlanItem } from '@/lib/planStore';
import { remindChoices, remindTitle, type RemindChoice } from '@/lib/remindMe';
import { personHex } from '@/lib/personColor';
import { privacyProblem } from '@/lib/privacy';
import { cleanOpts, MAX_OPT, MAX_OPTS, pollProblem, pollRows, votedText } from '@/lib/poll';
import { font, textScale } from '@/config/typography';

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
  /** Egen farge per uid (valgt under Meny), så rundingen er lik i chatten og på Hjem. */
  personColors?: Record<string, string>;
  onSetStatus: (s: Status) => Promise<void>;
  /** Åpner teamkalenderen (Plan › Team), fra kortet «N borte i dag». */
  onOpenCalendar: () => void;
  /** Bunnmenyen. Skjules mens man skriver, så tastaturet får plass. */
  bottomNav: ReactNode;
  /** Plassen bunnmenyen tar nederst. */
  navSpace: number;
};

type PendingMsg = {
  state: 'sending' | 'slow' | 'failed';
  text: string;
  at: Date;
  re?: string;
  /** Bilde (id i `chatImages`), så «Prøv igjen» sender det samme bildet. */
  img?: string;
};

/** Så lenge venter vi på serveren før vi sier «Venter på nett». */
const OFFLINE_MS = 4000;

type Mode = null | 'syk' | 'fravaer' | 'bytte' | 'sent' | 'avstemning' | 'event';

// Fire like knapper (Rikard 10. des: «rotete og ujevnt»): hvite, farget strek-ikon, mørk tekst.
// «Arrangement» er flyttet til Kalender-fanen.
const QUICK: {
  mode: Exclude<Mode, null | 'event' | 'avstemning'>;
  label: string;
  icon: IconName;
  fg: string;
}[] = [
  // Samme farger som prikkene i kalenderen (Rikard 11. des).
  { mode: 'syk', label: 'Syk', icon: 'sick', fg: colors.burgundy },
  { mode: 'fravaer', label: 'Fravær', icon: 'calendar', fg: colors.purple },
  { mode: 'bytte', label: 'Bytte', icon: 'swap', fg: colors.urgent },
  { mode: 'sent', label: 'Sent', icon: 'clock', fg: colors.urgent },
];

/** Første måned med chat. Eldre måneder finnes ikke. */
const FIRST_MONTH = '2026-12';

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
  personColors = {},
  onSetStatus,
  onOpenCalendar,
  bottomNav,
  navSpace,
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
  /** Ukelinja er lukket til man åpner den (10. des: Kalender-fanen viser alt, så meldingene får plassen). */
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** «Minn meg på» er åpnet for denne meldingen (id), og viser tidsvalgene. */
  const [remindFor, setRemindFor] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const events = useTeamEvents(team);
  const [query, setQuery] = useState('');
  const [loadingOld, setLoadingOld] = useState(false);
  /** Skriver i et felt mens tastaturet er oppe: da skjules bunnmenyen, så feltet får plass. */
  const [focused, setTyping] = useState(false);
  const keyboard = useKeyboardOpen();
  const typing = focused && keyboard;
  /** Høyden på skrivefeltet nederst (så «Nye meldinger» havner rett over det). */
  const [composerH, setComposerH] = useState(200);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const me = { team, uid, name };
  /** «Sist sett» slik det var da chatten ble åpnet (endres ikke mens den er åpen). */
  const [seenAtOpen] = useState(() => lastSeen ?? null);
  /** Meldinger jeg har sendt som serveren ikke har tatt imot ennå, eller som feilet. */
  const [pending, setPending] = useState<Record<string, PendingMsg>>({});
  /** Meldingen jeg svarer på (vises som stripe over feltet). */
  const [replyTo, setReplyTo] = useState<ChatMsg | null>(null);
  /** Egen melding som endres (Rikard 11. des): teksten står i skrivefeltet. */
  const [editing, setEditing] = useState<ChatMsg | null>(null);
  const inputRef = useRef<TextInputInstance>(null);
  /** Er listen scrollet helt ned? Da følger den med nye meldinger. */
  const atBottom = useRef(true);
  const didFirstScroll = useRef(false);
  const unreadY = useRef<number | null>(null);
  const [newBelow, setNewBelow] = useState(false);
  /** Bilde som er valgt, men ikke sendt (Rikard 18. des). */
  const [draftImg, setDraftImg] = useState<PickedImage | null>(null);
  /** Har krysset av for at bildet ikke viser pasienter eller pasientinfo. */
  const [imgOk, setImgOk] = useState(false);
  /** Bildet som vises i hele skjermen. */
  const [viewImg, setViewImg] = useState<ChatImageData | null>(null);

  // Bilder eldre enn 7 dager slettes når chatten åpnes (bare de utløpte hentes, vanligvis ingen).
  useEffect(() => {
    cleanExpiredChatImages(team).catch(() => {});
  }, [team]);

  // Sett som lest når chatten er åpen.
  useEffect(() => {
    onSeen();
  }, [items.length, onSeen]);

  // «Sett av N» (Rikard 10. des): si fra til teamet at jeg har sett chatten. Én skriving når
  // chatten åpnes, og igjen bare når en nyere melding kommer mens den er åpen og synlig.
  const seenBy = useChatSeenBy(team);
  const lastSeenWrite = useRef(0);
  const newest = items.length ? items[items.length - 1].at.getTime() : 0;
  useEffect(() => {
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    if (!visible) return;
    if (lastSeenWrite.current && newest <= lastSeenWrite.current) return;
    lastSeenWrite.current = Date.now();
    markChatSeenBy(team, uid).catch(() => {});
  }, [newest, team, uid]);
  const memberUids = Object.keys(names);
  // @navn (Rikard 12. des): fornavnet til hver kollega, hele navnet når to heter det samme.
  // Alle (også meg) for å vise @navn i fet skrift; forslagene viser bare de andre.
  const labels = useMemo(() => mentionLabels(names, ''), [names]);
  const mq = mentionQuery(text);
  const suggestions =
    mq !== null && !editing
      ? mentionMatches(
          labels.filter((l) => l.uid !== uid),
          mq,
        )
      : [];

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

  /** Kommentaren til Syk/Fravær: stopp fødselsnummer o.l. før sending. */
  function noteOk(note: string) {
    const p = note.trim() ? privacyProblem(note) : null;
    if (p) setError(p);
    return !p;
  }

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
  function postText(t: string, re?: string, img?: string) {
    const { id, done } = sendChatNow(me, {
      text: t || undefined,
      re,
      img,
      to: t ? mentionsIn(t, labels).filter((u) => u !== uid) : undefined,
    });
    atBottom.current = true;
    setPending((p) => ({ ...p, [id]: { state: 'sending', text: t, at: new Date(), re, img } }));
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
    postText(p.text, p.re, p.img);
  }

  /** «Minn meg på dette» (Rikard 12. des): huskelapp i Min plan med påminnelse når tiden kommer. */
  function remindMe(m: ChatMsg, c: RemindChoice) {
    setSelected(null);
    setRemindFor(null);
    const when = c.date === today ? `kl. ${clock(c.start)}` : c.label.toLowerCase();
    run(
      () =>
        addPlanItem(team, uid, {
          type: 'husk',
          start: c.start,
          minutes: HUSK_MINUTES,
          repeat: 'once',
          date: c.date,
          title: remindTitle(m, uid, today),
          remind: 0,
        }),
      `Lagt i Min plan. Du blir minnet på ${when}.`,
    );
  }

  function markOrdnet(m: ChatMsg, done: boolean) {
    setSelected(null);
    setOrdnet(team, m, done).catch(() => setError('Kunne ikke lagre. Prøv igjen.'));
  }

  function startEdit(m: ChatMsg) {
    setSelected(null);
    setConfirmDelete(false);
    setMode(null);
    setReplyTo(null);
    setEditing(m);
    setText(m.text ?? '');
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function stopEdit() {
    setEditing(null);
    setText('');
  }

  function startReply(m: ChatMsg) {
    setSelected(null);
    setMode(null);
    if (editing) stopEdit();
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

  /** Stem på et svar. Trykk på mitt eget valg igjen = angre stemmen. */
  function vote(m: ChatMsg, choice: number) {
    const next = m.votes?.[uid] === choice ? null : choice;
    voteInPoll(team, uid, m, next).catch(() => setError('Kunne ikke lagre stemmen. Prøv igjen.'));
  }

  /** Velg et bilde (kamera eller bildebibliotek). Det sendes først når man har krysset av. */
  async function chooseImage() {
    setError(null);
    try {
      const picked = await pickChatImage();
      if (!picked) return;
      setDraftImg(picked);
      setImgOk(false);
    } catch {
      setError('Kunne ikke lese bildet. Prøv et annet bilde.');
    }
  }

  function dropImage() {
    setDraftImg(null);
    setImgOk(false);
  }

  /** Sender bildet, med teksten i feltet som frivillig bildetekst. */
  function sendImage(picked: PickedImage) {
    if (!imgOk) {
      setInfo(null);
      setError('Kryss av for at bildet ikke viser pasienter eller pasientinformasjon.');
      return;
    }
    const caption = text.trim();
    const problem = caption ? textProblem(caption) : null;
    if (problem) {
      setInfo(null);
      setError(problem);
      return;
    }
    setError(null);
    // Bildet lagres først, så meldingen; Firestore sender dem i samme rekkefølge.
    const { id } = saveChatImage(team, uid, picked);
    dropImage();
    setText('');
    postText(caption, replyTo?.id, id);
    setReplyTo(null);
  }

  function sendText() {
    if (draftImg && !editing) {
      sendImage(draftImg);
      return;
    }
    const problem = textProblem(text);
    if (problem) {
      setInfo(null);
      setError(problem);
      return;
    }
    setError(null);
    if (editing) {
      const m = editing;
      stopEdit();
      if (text.trim() === (m.text ?? '').trim()) return;
      editChat(team, m, text).catch(() => {
        setError('Kunne ikke lagre endringen. Sjekk at du er på nett og prøv igjen.');
        setEditing(m);
        setText(text);
      });
      return;
    }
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

  const canDelete = (owner: string) => owner === uid || isAdmin;

  async function remove(item: TimelineItem) {
    setConfirmDelete(false);
    setSelected(null);
    try {
      if (item.type === 'msg') {
        await deleteChat(team, item.msg);
        // Bildet slettes sammen med meldingen.
        if (item.msg.img) deleteChatImage(team, item.msg.img).catch(() => {});
      } else await removeAbsence(team, item.abs.id);
    } catch {
      setError('Kunne ikke slette. Prøv igjen.');
    }
  }

  /** «Sett av 3» under egne meldinger (bare antall, aldri hvem). */
  const seenText = (mine: boolean, i: TimelineItem) => {
    if (!mine) return '';
    const n = seenCount(i.at, uid, seenBy, memberUids);
    return n > 0 ? `Sett av ${n}` : '';
  };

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
        { borderLeftColor: a.kind === 'syk' ? colors.burgundy : colors.purple },
      ] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>
            {a.name} – {absenceName(a).toLowerCase()}
          </Text>
          <Text style={styles.eventSub}>{absenceWhen(a, today)}</Text>
          {a.note ? <Text style={styles.text}>{a.note}</Text> : null}
        </>
      );
    } else if (i.msg.kind === 'bytte') {
      const m = i.msg;
      bubbleStyle = [styles.event, { borderLeftColor: colors.urgent }] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>
            {m.name} {m.ordnet ? 'har byttet vakt' : 'vil bytte vakt'}
          </Text>
          <Text style={styles.eventSub}>{m.day ? dayLabel(m.day, today) : ''}</Text>
          {m.text ? <Text style={styles.text}>{m.text}</Text> : null}
          {m.ordnet && <Text style={styles.ordnet}>Ordnet</Text>}
          {!m.ordnet && !inSearch && canDelete(m.uid) && m.index !== undefined && (
            <Pressable
              accessibilityRole="button"
              onPress={() => markOrdnet(m, true)}
              style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
              <Text style={styles.smallText}>Ordnet</Text>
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
    } else if (i.msg.kind === 'avstemning') {
      const m = i.msg;
      const { rows, total } = pollRows(m.opts ?? [], m.votes, uid);
      bubbleStyle = [styles.event, { borderLeftColor: colors.primary }] as never;
      textStyle = styles.text;
      const first = (u: string) =>
        u === uid ? 'deg' : (names[u] ?? '').split(/\s+/)[0] || 'en som har sluttet';
      body = (
        <>
          <Text style={styles.eventSub}>{m.uid === uid ? 'Du spør' : `${m.name} spør`}</Text>
          <Text style={styles.eventTitle}>{m.text}</Text>
          <View style={styles.pollList}>
            {rows.map((r, n) => (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={`${r.label}: ${r.uids.length} stemmer`}
                aria-pressed={r.mine}
                disabled={inSearch}
                onPress={() => vote(m, n)}
                style={({ pressed }) => [
                  styles.pollOpt,
                  r.mine && styles.pollOptMine,
                  pressed && styles.pressed,
                ]}>
                <View style={[styles.pollFill, { width: `${Math.round(r.share * 100)}%` }]} />
                <View style={styles.pollTop}>
                  {r.mine && <Icon name="check" color={colors.link} size={18} />}
                  <Text style={[styles.pollLabel, r.mine && styles.pollLabelMine]}>{r.label}</Text>
                  <Text style={styles.pollCount}>{r.uids.length}</Text>
                </View>
                {r.uids.length > 0 && (
                  <Text style={styles.pollWho} numberOfLines={2}>
                    {r.uids.map(first).join(', ')}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
          <Text style={styles.eventSub}>
            {votedText(total)}
            {m.votes?.[uid] !== undefined ? ' · trykk på svaret ditt for å angre' : ''}
          </Text>
        </>
      );
    } else if (i.msg.kind === 'sent') {
      const m = i.msg;
      bubbleStyle = [styles.event, { borderLeftColor: colors.urgent }] as never;
      textStyle = styles.text;
      body = (
        <>
          <Text style={styles.eventTitle}>{m.name} kommer sent</Text>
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
                    {orig ? orig.name : 'Svar'}
                  </Text>
                  <Text style={[styles.quoteText, mine && styles.quoteTextMe]} numberOfLines={1}>
                    {orig ? msgPreview(orig, today) : 'en eldre melding'}
                  </Text>
                </View>
              );
            })()}
          {i.msg.img && (
            <ChatImage
              team={team}
              id={i.msg.img}
              mine={mine}
              disabled={inSearch}
              onOpen={setViewImg}
            />
          )}
          {(i.msg.text || !i.msg.img) && (
            <Text style={textStyle}>
              {splitMentions(i.msg.text ?? '', labels).map((part, n) =>
                part.uid ? (
                  <Text key={n} style={[styles.mention, part.uid === uid && styles.mentionMe]}>
                    {part.text}
                  </Text>
                ) : (
                  part.text
                ),
              )}
            </Text>
          )}
        </>
      );
    }

    const who = i.type === 'msg' ? i.msg.name : i.abs.name;
    // Fravær, syk, bytte og forsinket: rolige rader med fargestrek, uten runding (Rikard 11. des).
    const sys = i.type === 'abs' || !!i.msg.kind;
    const deletable = !inSearch && canDelete(owner);
    const reacts: Reacts | undefined = i.type === 'msg' ? i.msg.reacts : i.abs.reacts;
    const counts = reactionCounts(reacts, uid, names);
    const status = i.type === 'msg' ? pending[i.msg.id]?.state : undefined;
    const Wrapper = inSearch ? View : Pressable;
    const myReact = reacts?.[uid];
    const whoLine = counts.map((c) => `${c.emoji} ${c.who.join(', ')}`).join('   ');
    const bar = isSel && (
      <View style={[styles.barWrap, mine ? styles.barWrapMe : styles.barWrapOther]}>
        <View style={styles.bar} accessibilityRole="toolbar">
          {REACTIONS.map((r) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              accessibilityLabel={r.navn}
              aria-pressed={myReact === r.id}
              onPress={() => react(i, r.id)}
              style={({ pressed }) => [
                styles.barBtn,
                myReact === r.id && styles.barBtnOn,
                pressed && styles.pressed,
              ]}>
              <Text style={styles.barEmoji}>{r.emoji}</Text>
            </Pressable>
          ))}
          {(i.type === 'msg' || deletable) && <View style={styles.barDivider} />}
          {i.type === 'msg' && !confirmDelete && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Svar"
              onPress={() => startReply(i.msg)}
              style={({ pressed }) => [styles.barBtn, pressed && styles.pressed]}>
              <Icon name="reply" color={colors.link} size={22} />
            </Pressable>
          )}
          {deletable && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={confirmDelete ? 'Ja, slett' : 'Slett'}
              onPress={() => (confirmDelete ? remove(i) : setConfirmDelete(true))}
              style={({ pressed }) => [
                confirmDelete ? styles.barConfirm : styles.barBtn,
                pressed && styles.pressed,
              ]}>
              <Icon name="trash" color={colors.danger} size={confirmDelete ? 18 : 22} />
              {confirmDelete && <Text style={styles.barConfirmText}>Ja, slett</Text>}
            </Pressable>
          )}
        </View>
        {whoLine !== '' && <Text style={styles.barWho}>{whoLine}</Text>}
        {/* Endre egen melding (Rikard 11. des). Under linja, så den får plass på smale skjermer. */}
        {i.type === 'msg' && mine && !i.msg.kind && !!i.msg.text && !confirmDelete && !status && (
          <Pressable
            accessibilityRole="button"
            onPress={() => startEdit(i.msg)}
            style={({ pressed }) => [styles.barLink, styles.barLinkRow, pressed && styles.pressed]}>
            <Icon name="edit" color={colors.link} size={18} />
            <Text style={styles.barLinkText}>Endre meldingen</Text>
          </Pressable>
        )}
        {i.type === 'msg' &&
          !confirmDelete &&
          !status &&
          (remindFor === id ? (
            <View style={styles.remindRow} accessibilityLabel="Minn meg på">
              {remindChoices().map((c) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  onPress={() => remindMe(i.msg, c)}
                  style={({ pressed }) => [styles.remindChip, pressed && styles.pressed]}>
                  <Text style={styles.remindChipText}>{c.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              aria-expanded={false}
              onPress={() => setRemindFor(id)}
              style={({ pressed }) => [
                styles.barLink,
                styles.barLinkRow,
                pressed && styles.pressed,
              ]}>
              <Icon name="bell" color={colors.link} size={18} />
              <Text style={styles.barLinkText}>Minn meg på</Text>
            </Pressable>
          ))}
        {i.type === 'msg' && i.msg.ordnet && canDelete(i.msg.uid) && (
          <Pressable
            accessibilityRole="button"
            onPress={() => markOrdnet(i.msg, false)}
            style={({ pressed }) => [styles.barLink, pressed && styles.pressed]}>
            <Text style={styles.barLinkText}>Ikke ordnet likevel</Text>
          </Pressable>
        )}
      </View>
    );
    return (
      // Trykk ved siden av en melding lukker menyen som er åpen.
      <Pressable
        key={id}
        accessible={false}
        onPress={() => {
          if (selected !== null) setSelected(null);
        }}
        style={styles.cursorAuto}>
        <View style={[styles.row, mine && !sys && styles.rowMe]}>
          {sys ? (
            <View style={styles.avatarSpace} />
          ) : (
            !mine && (
              <Avatar
                uid={owner}
                name={who}
                color={personHex(owner, personColors[owner])}
                size={32}
              />
            )
          )}
          <View style={[styles.col, mine && !sys && styles.colMe, sys && styles.colSys]}>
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
                      setRemindFor(null);
                      setSelected(isSel ? null : id);
                    },
                  }
                : {})}
              style={[
                bubbleStyle,
                styles.bubbleBase,
                isSel && (mine && i.type === 'msg' && !i.msg.kind ? styles.selMe : styles.sel),
              ]}>
              {inSearch && (
                <Text style={styles.searchMeta}>
                  {dayLabel(workDayFor(i.at), today)} · {time} · {who}
                </Text>
              )}
              {body}
              {!inSearch && (
                <Text
                  style={[styles.time, mine && i.type === 'msg' && !i.msg.kind && styles.timeMe]}>
                  {status === 'sending'
                    ? `${time} · Sender…`
                    : status === 'slow'
                      ? `${time} · Venter på nett…`
                      : [time, i.type === 'msg' && i.msg.edited ? 'endret' : '', seenText(mine, i)]
                          .filter(Boolean)
                          .join(' · ')}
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
          </View>
        </View>
        {bar}
      </Pressable>
    );
  }

  /** En melding som ikke ble sendt: vises nederst med «Prøv igjen». */
  function renderFailed(id: string, p: PendingMsg) {
    return (
      <View key={`f-${id}`} style={[styles.row, styles.rowMe]}>
        <View style={[styles.col, styles.colMe]}>
          <View style={[styles.bubbleBase, styles.failed]}>
            <Text style={styles.text}>{p.img ? `📷 ${p.text || 'Bilde'}` : p.text}</Text>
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
          {d === today ? `I dag · ${longDay(d).toLowerCase()}` : longDay(d)}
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

  const awayToday = absentOn(current, today);
  /** Antall personer med fravær en av dagene denne uka. */
  const eventsToday = events
    .filter((e) => eventOn(e, today))
    .sort((a, b) => (a.start ?? -1) - (b.start ?? -1));

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <View style={styles.headerRow}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            Teamchat
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={searching ? 'Lukk søket' : 'Søk i chatten'}
            aria-expanded={searching}
            onPress={() => {
              setMode(null);
              setSearching((v) => !v);
            }}
            style={({ pressed }) => [styles.headBtn, pressed && styles.pressed]}>
            <View style={[styles.headCircle, searching && styles.headCircleOn]}>
              <Icon name="search" color={searching ? colors.onPrimary : colors.link} size={20} />
            </View>
          </Pressable>
        </View>
      </View>

      {mode === 'event' ? (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: navSpace + 16 }]}
          keyboardShouldPersistTaps="handled">
          <Card style={styles.form}>
            <AddForm
              day={today}
              today={today}
              mode="event"
              chooseDay
              onCancel={() => setMode(null)}
              onEvent={async (e, announce) => {
                await addEventAndAnnounce(me, e, announce);
                setMode(null);
                setInfo(
                  announce
                    ? 'Lagt inn. Teamet får beskjed i chatten.'
                    : 'Lagt inn i kalenderen, uten melding i chatten.',
                );
              }}
            />
          </Card>
        </ScrollView>
      ) : searching ? (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: navSpace + 16 }]}
          keyboardShouldPersistTaps="handled">
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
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
          {(awayToday.length > 0 || eventsToday.length > 0) && (
            <View style={styles.weekOuter}>
              {/* Samme kort som i kalenderen (skisse A, Rikard 11. des). Trykk åpner kalenderen. */}
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Åpner teamkalenderen i Plan"
                onPress={onOpenCalendar}
                style={({ pressed }) => [styles.weekWrap, pressed && styles.pressed]}>
                {awayToday.length > 0 && (
                  <View style={styles.awayAvatars}>
                    {awayToday.slice(0, 3).map((a, n) => {
                      const sick = a.kind === 'syk';
                      return (
                        <View
                          key={a.id}
                          style={[
                            styles.awayAvatar,
                            n > 0 && { marginLeft: -8 },
                            { backgroundColor: sick ? colors.burgundyBg : colors.purpleBg },
                          ]}>
                          <Text
                            style={[
                              styles.awayAvatarText,
                              { color: sick ? colors.burgundy : colors.purple },
                            ]}>
                            {initials(a.name)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.weekTitle} numberOfLines={1}>
                    {awayToday.length > 0
                      ? `${awayToday.length} borte i dag`
                      : eventsToday.length === 1
                        ? 'I dag'
                        : `${eventsToday.length} arrangementer i dag`}
                  </Text>
                  <Text style={styles.weekSub} numberOfLines={1}>
                    {awayToday.length > 0
                      ? awayToday
                          .map((a) => `${a.name} ${absenceName(a).toLowerCase()}`)
                          .join(' · ')
                      : eventsToday
                          .map(
                            (e) =>
                              `${e.title} ${e.start === undefined ? 'hele dagen' : eventTime(e).slice(0, 5)}`,
                          )
                          .join(' · ')}
                  </Text>
                  {awayToday.length > 0 && eventsToday.length > 0 && (
                    <Text style={styles.weekSub} numberOfLines={1}>
                      {eventsToday
                        .map(
                          (e) =>
                            `${e.title} ${e.start === undefined ? 'hele dagen' : eventTime(e).slice(0, 5)}`,
                        )
                        .join(' · ')}
                    </Text>
                  )}
                </View>
                <Text style={styles.weekArrow}>›</Text>
              </Pressable>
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
              style={({ pressed }) => [
                styles.jump,
                { bottom: composerH + 12 },
                pressed && styles.pressed,
              ]}>
              <Icon name="arrowDown" color={colors.onPrimary} size={18} />
              <Text style={styles.jumpText}>Nye meldinger</Text>
            </Pressable>
          )}

          <View
            onLayout={(e) => setComposerH(e.nativeEvent.layout.height)}
            style={[
              styles.composer,
              { paddingBottom: typing ? insets.bottom + 10 : navSpace + 8 },
            ]}>
            {info && <Text style={styles.info}>{info}</Text>}
            {error && <Text style={styles.error}>{error}</Text>}
            {mode === null ? (
              <>
                {/* Skjult mens man skriver, så feltet får plass (gjennomgang 10. des, V9). */}
                {text.length === 0 && !draftImg && (
                  <View style={[styles.quick, textScale > 1 && styles.quickWrap]}>
                    {QUICK.map((q) => (
                      <Pressable
                        key={q.mode}
                        accessibilityRole="button"
                        onPress={() => {
                          setError(null);
                          setMode(q.mode);
                        }}
                        style={({ pressed }) => [styles.quickBtn, pressed && styles.pressed]}>
                        <View style={[styles.quickDot, { backgroundColor: q.fg }]} />
                        <Text style={styles.quickText} numberOfLines={1}>
                          {q.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {editing && (
                  <View style={styles.replyBar}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.quoteName} numberOfLines={1}>
                        Endrer meldingen din
                      </Text>
                      <Text style={styles.quoteText} numberOfLines={1}>
                        {editing.text}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Ikke endre likevel"
                      onPress={stopEdit}
                      style={({ pressed }) => [styles.replyClose, pressed && styles.pressed]}>
                      <Text style={styles.replyCloseText}>✕</Text>
                    </Pressable>
                  </View>
                )}
                {replyTo && (
                  <View style={styles.replyBar}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.quoteName} numberOfLines={1}>
                        Svar til {replyTo.uid === uid ? 'deg selv' : replyTo.name}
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
                {suggestions.length > 0 && (
                  <View style={styles.mentionRow} accessibilityLabel="Velg hvem meldingen er til">
                    {suggestions.map((l) => (
                      <Pressable
                        key={l.uid}
                        accessibilityRole="button"
                        onPress={() => {
                          setText(insertMention(text, l.label));
                          inputRef.current?.focus();
                        }}
                        style={({ pressed }) => [styles.mentionChip, pressed && styles.pressed]}>
                        <Text style={styles.mentionChipText}>@{l.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {draftImg && !editing && (
                  <View style={styles.imgDraft}>
                    <View style={styles.imgDraftTop}>
                      <ChatImage
                        team={team}
                        id=""
                        mine={false}
                        preview={draftImg}
                        onOpen={setViewImg}
                      />
                      <View style={styles.imgDraftSide}>
                        <Text style={styles.imgDraftTitle}>Bilde til teamet</Text>
                        <Text style={styles.quoteText}>
                          Slettes av seg selv etter {CHAT_IMG_DAYS} dager. Skriv gjerne en kort
                          tekst under.
                        </Text>
                        <Pressable
                          accessibilityRole="button"
                          onPress={dropImage}
                          style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
                          <Text style={styles.smallText}>Ikke send bildet</Text>
                        </Pressable>
                      </View>
                    </View>
                    <Pressable
                      accessibilityRole="checkbox"
                      aria-checked={imgOk}
                      onPress={() => {
                        setImgOk(!imgOk);
                        setError(null);
                      }}
                      style={({ pressed }) => [styles.imgCheck, pressed && styles.pressed]}>
                      <View style={[styles.checkBox, imgOk && styles.checkBoxOn]}>
                        {imgOk && (
                          <Icon name="check" color={colors.onPrimary} size={18} strokeWidth={3} />
                        )}
                      </View>
                      <Text style={styles.imgCheckText}>
                        Ingen pasienter, pasientskjermer eller lister med navn i bildet
                      </Text>
                    </Pressable>
                  </View>
                )}
                <View style={styles.inputRow}>
                  {/* Bilde (Rikard 18. des): bare i nettversjonen, som teamet bruker. */}
                  {text.length === 0 && !editing && !draftImg && chatImageAvailable && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Send et bilde"
                      onPress={chooseImage}
                      style={({ pressed }) => [styles.pollBtn, pressed && styles.pressed]}>
                      <Icon name="image" color={colors.link} size={22} />
                    </Pressable>
                  )}
                  {/* Avstemning (Rikard 12. des): egen rund knapp, så hurtigknappene får plass. */}
                  {text.length === 0 && !editing && !draftImg && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Lag en avstemning"
                      onPress={() => {
                        setError(null);
                        setMode('avstemning');
                      }}
                      style={({ pressed }) => [styles.pollBtn, pressed && styles.pressed]}>
                      <Icon name="poll" color={colors.link} size={22} />
                    </Pressable>
                  )}
                  <TextInput
                    ref={inputRef}
                    value={text}
                    onChangeText={(t) => {
                      setText(t);
                      if (error) setError(null);
                    }}
                    onFocus={() => {
                      setTyping(true);
                      setSelected(null);
                    }}
                    onBlur={() => setTyping(false)}
                    placeholder={
                      draftImg && !editing ? 'Tekst til bildet (frivillig)' : 'Skriv en melding'
                    }
                    placeholderTextColor={colors.muted}
                    maxLength={MAX_TEXT}
                    style={[styles.input, { flex: 1, minWidth: 0 }]}
                    accessibilityLabel="Melding til teamet"
                    onSubmitEditing={sendText}
                    returnKeyType="send"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      editing ? 'Lagre endring' : draftImg ? 'Send bildet' : 'Send'
                    }
                    disabled={busy}
                    onPress={sendText}
                    style={({ pressed }) => [styles.send, pressed && styles.pressed]}>
                    <Icon name={editing ? 'check' : 'send'} color={colors.onPrimary} size={22} />
                  </Pressable>
                </View>
                <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
              </>
            ) : mode === 'avstemning' ? (
              <PollForm
                busy={busy}
                onCancel={() => setMode(null)}
                onFocus={() => setTyping(true)}
                onBlur={() => setTyping(false)}
                onSend={(question, opts) =>
                  run(() => sendChat(me, { kind: 'avstemning', text: question.trim(), opts }))
                }
              />
            ) : (
              <QuickForm
                mode={mode}
                today={today}
                busy={busy}
                onCancel={() => setMode(null)}
                onSyk={(day, setBorte, note) =>
                  noteOk(note) &&
                  run(async () => {
                    await addAbsence(me, { kind: 'syk', from: day, to: day, note });
                    if (setBorte && day === today)
                      await onSetStatus('ikke_pa_jobb').catch(() => {});
                  }, 'Sendt. Husk å si fra til leder som vanlig.')
                }
                onFravaer={(sub, from, to, note) =>
                  noteOk(note) &&
                  run(
                    () => addAbsence(me, { kind: 'fravaer', sub, from, to, note }),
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
      {!typing && bottomNav}
      <ImageViewer img={viewImg} onClose={() => setViewImg(null)} />
    </KeyboardAvoidingView>
  );
}

/** Ny avstemning: spørsmål og 2–4 svar (Rikard 12. des). */
function PollForm({
  busy,
  onCancel,
  onSend,
  onFocus,
  onBlur,
}: {
  busy: boolean;
  onCancel: () => void;
  onSend: (question: string, opts: string[]) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const [question, setQuestion] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const [problem, setProblem] = useState<string | null>(null);
  const field = { onFocus, onBlur, placeholderTextColor: colors.muted };
  return (
    <Card style={styles.form}>
      <Text style={styles.formTitle}>Avstemning</Text>
      <TextInput
        {...field}
        value={question}
        onChangeText={(t) => {
          setQuestion(t);
          setProblem(null);
        }}
        placeholder="Spørsmål, f.eks. Pizza på fredag?"
        maxLength={MAX_TEXT}
        style={styles.pollInput}
        accessibilityLabel="Spørsmål"
      />
      <Text style={styles.formLabel}>Svar</Text>
      {opts.map((o, n) => (
        <TextInput
          key={n}
          {...field}
          value={o}
          onChangeText={(t) => {
            setOpts(opts.map((x, k) => (k === n ? t : x)));
            setProblem(null);
          }}
          placeholder={n === 0 ? 'F.eks. Ja' : n === 1 ? 'F.eks. Nei' : `Svar ${n + 1}`}
          maxLength={MAX_OPT}
          style={styles.pollInput}
          accessibilityLabel={`Svar ${n + 1}`}
        />
      ))}
      {opts.length < MAX_OPTS && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpts([...opts, ''])}
          style={({ pressed }) => [styles.small, pressed && styles.pressed]}>
          <Text style={styles.smallText}>+ Ett svar til</Text>
        </Pressable>
      )}
      <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
      {problem && <Text style={styles.error}>{problem}</Text>}
      <BigButton
        title="Send avstemning"
        busy={busy}
        onPress={() => {
          const p = pollProblem(question, opts);
          if (p) setProblem(p);
          else onSend(question, cleanOpts(opts));
        }}
      />
      <BigButton title="Avbryt" variant="secondary" onPress={onCancel} />
    </Card>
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
  mode: Exclude<Mode, null | 'event' | 'avstemning'>;
  today: string;
  busy: boolean;
  onCancel: () => void;
  onSyk: (day: string, setBorte: boolean, note: string) => void;
  onFravaer: (sub: string, from: string, to: string, note: string) => void;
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
  /** Frivillig kommentar til Syk og Fravær (Rikard 13. des), så man slipper en egen melding. */
  const [note, setNote] = useState('');
  const short = (d: string) =>
    dayLabel(d, today).replace(/\. (jan|feb|mar|apr|mai|jun|jul|aug|sep|okt|nov|des)$/, '.');

  let content: React.ReactNode = null;
  let action = '';
  let onSend = () => {};
  const noteField = (
    <>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Kommentar (frivillig), f.eks. Tilbake på mandag"
        placeholderTextColor={colors.muted}
        maxLength={MAX_ABSENCE_NOTE}
        style={styles.input}
        accessibilityLabel="Kommentar"
      />
      <Text style={styles.warn}>Ikke skriv pasientinformasjon</Text>
    </>
  );
  if (mode === 'syk') {
    const isToday = sykDay === today;
    action = isToday ? 'Send «Syk i dag»' : 'Send «Syk i morgen»';
    onSend = () => onSyk(sykDay, setBorte, note);
    content = (
      <>
        <Text style={styles.formTitle}>Syk</Text>
        <View style={styles.chips} accessibilityRole="radiogroup">
          <Chip label="I dag" selected={isToday} onPress={() => setSykDay(today)} />
          <Chip label="I morgen" selected={!isToday} onPress={() => setSykDay(addDays(today, 1))} />
        </View>
        <Text style={styles.muted}>Teamet får beskjed med en gang. Kommentaren er frivillig.</Text>
        {noteField}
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
    onSend = () => onFravaer(sub, from, to < from ? from : to, note);
    content = (
      <>
        <Text style={styles.formTitle}>Fravær</Text>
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
        {noteField}
      </>
    );
  } else if (mode === 'bytte') {
    action = 'Spør teamet';
    onSend = () => onBytte(day);
    content = (
      <>
        <Text style={styles.formTitle}>Bytte vakt</Text>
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
        <Text style={styles.formTitle}>Forsinket</Text>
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
  // Toppen som Min plan og Meny (Rikard 10. des): sand, stor tittel, ett rundt Søk-ikon, faner under.
  header: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    gap: 12,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  // Rikard 10. des: «teksten er veldig stor» → meldinger i vanlig tekst, tittel som Min plan og Meny.
  title: { ...font.display, color: colors.text, flex: 1, minWidth: 0 },
  headBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headCircleOn: { backgroundColor: colors.primary },
  weekOuter: {
    marginTop: 8,
    paddingHorizontal: 16,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  weekWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  weekTitle: { ...font.body, fontWeight: '700', color: colors.text },
  weekSub: { ...font.small, color: colors.muted },
  weekArrow: { fontSize: 24, fontWeight: '800', color: colors.link },
  awayAvatars: { flexDirection: 'row' },
  awayAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  awayAvatarText: { ...font.label, fontWeight: '800' },
  list: { padding: 16, gap: 10, maxWidth: 560, width: '100%', alignSelf: 'center' },
  day: { textAlign: 'center', ...font.small, fontWeight: '700', color: colors.muted, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowMe: { justifyContent: 'flex-end' },
  bubbleBase: { maxWidth: '100%', paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
  col: { maxWidth: '80%', alignItems: 'flex-start', gap: 4, flexShrink: 1 },
  colSys: { maxWidth: '100%', flex: 1, alignItems: 'stretch' },
  avatarSpace: { width: 32 },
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
  reactChipText: { ...font.small, fontWeight: '700', color: colors.text },
  cursorAuto: { cursor: 'auto' } as never,
  sel: { backgroundColor: colors.primarySoft },
  selMe: { opacity: 0.8 },
  barWrap: { marginTop: 6, gap: 4, maxWidth: '100%' },
  barWrapOther: { alignSelf: 'flex-start', marginLeft: 40 },
  barWrapMe: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 26,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  barBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBtnOn: { backgroundColor: colors.primarySoft },
  // Unntak fra skriftnivåene: emoji-størrelse, ikke tekst.
  barEmoji: { fontSize: 22, lineHeight: 28 },
  barDivider: { width: 1, height: 24, backgroundColor: colors.border, marginHorizontal: 4 },
  barConfirm: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.redBg,
  },
  barConfirmText: { ...font.small, fontWeight: '700', color: colors.danger },
  barWho: { ...font.small, color: colors.muted, paddingHorizontal: 8 },
  barLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  barLinkText: { ...font.small, fontWeight: '700', color: colors.link },
  barLinkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  remindRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 6 },
  remindChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.card,
  },
  remindChipText: { ...font.small, fontWeight: '700', color: colors.link },
  ordnet: { ...font.body, fontWeight: '700', color: colors.green },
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
  quoteName: { ...font.small, fontWeight: '700', color: colors.primaryDark },
  quoteText: { ...font.small, color: colors.muted },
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
  replyCloseText: { ...font.heading, color: colors.muted },
  failed: {
    backgroundColor: colors.redBg,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  failedText: { ...font.small, fontWeight: '700', color: colors.danger, alignSelf: 'flex-end' },
  unread: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  unreadLine: { flex: 1, height: 2, backgroundColor: colors.danger, opacity: 0.6 },
  unreadText: { ...font.small, fontWeight: '700', color: colors.danger },
  jump: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 22,
    minHeight: 44,
    paddingHorizontal: 18,
    justifyContent: 'center',
    ...shadow,
  },
  jumpText: { color: colors.onPrimary, ...font.body, fontWeight: '700' },
  bubble: { backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4, ...shadow },
  bubbleMe: { backgroundColor: colors.primary, borderRadius: 18, borderBottomRightRadius: 4 },
  event: { backgroundColor: colors.card, borderRadius: 16, borderLeftWidth: 5 },
  eventTitle: { ...font.body, fontWeight: '700', color: colors.text },
  eventSub: { ...font.small, color: colors.text2 },
  name: { ...font.small, fontWeight: '700', color: colors.heading },
  text: { ...font.body, color: colors.text },
  textMe: { ...font.body, color: colors.onPrimary },
  time: { ...font.label, color: colors.muted, alignSelf: 'flex-end' },
  timeMe: { color: colors.onPrimary, opacity: 0.85 },
  searchMeta: { ...font.small, color: colors.muted },
  small: {
    alignSelf: 'flex-start',
    marginTop: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    justifyContent: 'center',
  },
  smallText: { ...font.small, fontWeight: '700', color: colors.primaryDark },
  composer: {
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  quick: {
    flexDirection: 'row',
    gap: 6,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  // Fire like brede knapper med ikon over teksten (Rikard 10. des).
  quickBtn: {
    flex: 1,
    flexBasis: textScale > 1 ? '45%' : 0,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 6,
    flexDirection: 'row',
    gap: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDot: { width: 8, height: 8, borderRadius: 4 },
  // Stor tekst: to og to, så «Forsinket» ikke deles i to.
  quickWrap: { flexWrap: 'wrap' },
  quickText: { ...font.small, fontWeight: '600', color: colors.heading, textAlign: 'center' },
  inputRow: { flexDirection: 'row', gap: 8, maxWidth: 560, width: '100%', alignSelf: 'center' },
  mention: { fontWeight: '700' },
  mentionMe: { textDecorationLine: 'underline' },
  mentionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    marginBottom: 8,
  },
  mentionChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.card,
  },
  mentionChipText: { ...font.small, fontWeight: '700', color: colors.link },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: 16,
    ...font.body,
    color: colors.text,
    backgroundColor: colors.input,
  },
  send: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warn: {
    ...font.label,
    fontWeight: '700',
    color: colors.danger,
    paddingLeft: 14,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  info: { ...font.body, fontWeight: '700', color: colors.green },
  error: { ...font.body, fontWeight: '700', color: colors.danger },
  muted: { ...font.body, color: colors.muted },
  form: { gap: 10, maxWidth: 560, width: '100%', alignSelf: 'center', padding: 12 },
  formTitle: { ...font.title, color: colors.text },
  pollInput: {
    minHeight: 48,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    ...font.body,
    color: colors.text,
    backgroundColor: colors.input,
  },
  pollList: { gap: 6, marginTop: 6, marginBottom: 2 },
  imgDraft: {
    gap: 8,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: colors.neutralBg,
  },
  imgDraftTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  imgDraftSide: { flex: 1, minWidth: 0, gap: 4 },
  imgDraftTitle: { ...font.body, fontWeight: '700', color: colors.text },
  imgCheck: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  checkBox: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  imgCheckText: { ...font.small, fontWeight: '700', color: colors.text, flex: 1 },
  pollBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollOpt: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  pollOptMine: { borderColor: colors.primary },
  pollFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.primarySoft,
  },
  pollTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pollLabel: { ...font.body, color: colors.text, flex: 1, minWidth: 0 },
  pollLabelMine: { fontWeight: '700' },
  pollCount: { ...font.body, fontWeight: '700', color: colors.heading },
  pollWho: { ...font.small, color: colors.muted },
  formLabel: { ...font.small, fontWeight: '700', color: colors.primaryDark },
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
  chipText: { ...font.body, fontWeight: '700', color: colors.text },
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
  boxTick: { color: '#FFFFFF', ...font.heading },
  checkText: { ...font.heading, color: colors.text },
  pressed: { opacity: 0.8 },
});
