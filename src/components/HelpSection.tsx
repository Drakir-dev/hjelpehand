// «Be om hjelp», min forespørsel, og «Trenger hjelp nå» med «Jeg kommer».
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type HostInstance } from 'react-native';

import { ChevronDown, HelpIcon, Icon } from '@/components/icons';
import { PlaceButtons, RoomRow } from '@/components/PlaceButtons';
import { Replies } from '@/components/Replies';
import { Avatar, BigButton, CallButton, colors, radius, shadow } from '@/components/ui';
import { personHex } from '@/lib/personColor';
import {
  HELPER_COUNTS,
  HELP_KINDS,
  MAX_NOTE_LENGTH,
  ASK_NOTE_KINDS,
  NOT_BUSY_KINDS,
  PATIENT_COUNTS,
  helpKindName,
  leftText,
  patients,
  type HelpKind,
} from '@/config/helpKinds';
import type { Status } from '@/lib/workDay';
import { markBusy, markDone, pruneBusy, useHelpMemory } from '@/lib/helpMemory';
import type { Member } from '@/lib/members';
import { DIPS_PLACE, NO_PLACE, splitRoom } from '@/config/places';
import { placeNameFrom, type Place } from '@/lib/places';
import {
  acceptRequest,
  closeRequest,
  withdrawRequest,
  helpersText,
  replyToRequest,
  sendRequest,
  splitRequests,
  type HelpRequest,
  deleteReply,
  editReply,
  deleteRequest,
} from '@/lib/requests';
import { canTakeNow, shownCount, takersText, tookAt } from '@/lib/requestTypes';
import { markDipsChecked } from '@/lib/dipsStore';
import { notifyPush } from '@/lib/push';
import { privacyProblem } from '@/lib/privacy';
import { quoted } from '@/lib/quote';
import { ago } from '@/lib/time';
import { osloClock, shownStatus } from '@/lib/workDay';
import { badgeLive, badgeSince, isOffer, OFFER_TTL_MIN, offerLive } from '@/lib/offers';
import { tapFeedback } from '@/lib/haptics';
import { fixedColors } from '@/config/theme';
import { font } from '@/config/typography';
import { splitPlaces, useRecentPlaces } from '@/lib/recentPlaces';

const HELP_BLUE = colors.help;

/** Hurtigvalg under «Jeg kommer»: kommer + kort svar i ett trykk (valgt 8. des). */
const QUICK_COME = ['Kommer om 5 min', 'Kommer om 10 min'];

/** Så lenge «Angre» vises etter Ta / Jeg kommer (Rikard 9. des). */
const UNDO_MS = 10_000;

/** Så mange «Trenger hjelp nå»-kort vises før «+N forespørsler til» (UX-gjennomgang 8. des). */
const MAX_OPEN_SHOWN = 2;

/** Valgt hjelpetype som venter på «Send – sted» (stedet bekreftes før sending, valgt 8. des). */
type Confirm = {
  kind: HelpKind;
  count?: number;
  helpers?: number;
  note: string;
  /** Stedet forespørselen gjelder. Starter som mitt sted. */
  place: string;
  /** «Hvor?» er åpnet (Rikard 9. des: stedet er et valg, ikke en del av Send-knappen). */
  placeOpen?: boolean;
  /** «Til hvem?» → «Én person»: valgt kollega, og om lista er åpen. */
  to?: { uid: string; name: string };
  pickPerson?: boolean;
};

type Props = {
  team: string;
  uid: string;
  me: Member;
  members: Member[];
  requests: HelpRequest[];
  places: Place[];
  now: Date;
  /** Kollega valgt med «Spør» i kollegalisten (direkte forespørsel). */
  /** offer: hun tilbød hjelp selv («Ja, trenger hjelp»), så «Jeg kan ta pasienter for deg» passer ikke. */
  askTarget: { uid: string; name: string; offer?: boolean } | null;
  onClearTarget: () => void;
  /** Ikke på jobb: vis «Start vakt» i stedet for hjelpeknappene. */
  offDuty: boolean;
  /**
   * Status jeg satte i dag, men ikke har oppdatert på 3 timer (vises som Borte for kollegene).
   * Da spør kortet «Er du fortsatt på jobb?», og «Ja» setter samme status igjen.
   */
  staleLabel?: string;
  onStart: () => void;
  /** Bytter mitt sted (når forespørselen sendes fra et annet sted). */
  onSetPlace: (place: string) => Promise<void>;
  /** «+ Nytt sted»: lager stedet og gir id-en tilbake. */
  onAddPlace: (name: string) => Promise<string>;
  /** «Jeg kommer» setter meg Opptatt, «Ferdig» setter meg Ledig. */
  onSetStatus: (status: Status) => Promise<void>;
  /** «Jeg kan ta pasienter»: merke ved navnet mitt (null fjerner). */
  onSetCanTake: (count: number | null) => Promise<void>;
  /** «Kan hjelpe» av/på (Rikard 9. des). */
  onSetCanHelp: (on: boolean) => Promise<void>;
  /** Tilbudet mitt er utløpt: fjern merket ved navnet (Rikard 14. des). */
  onClearCanHelp: () => Promise<void>;
  /** «Ja, trenger hjelp» på et generelt tilbud: spør den kollegaen direkte. */
  onAskMember: (uid: string, name: string) => void;
  /** Peker på «Be om hjelp», så den faste knappen nederst vet om den synes (valgt 8. des). */
  askRef?: RefObject<HostInstance | null>;
  /** Forespørsler jeg har skjult med «Kan ikke nå». */
  hidden: string[];
  onHide: (id: string) => void;
  onShowHidden: () => void;
  /** Admin kan slette andres forespørsler og svar (gjennomgang 10. des). */
  isAdmin?: boolean;
};

export function HelpSection({
  team,
  uid,
  me,
  members,
  requests,
  places,
  now,
  askTarget,
  onClearTarget,
  offDuty,
  staleLabel,
  onStart,
  onSetPlace,
  onAddPlace,
  onSetStatus,
  onSetCanTake,
  onSetCanHelp,
  onClearCanHelp,
  onAskMember,
  askRef,
  hidden,
  onHide,
  onShowHidden,
  isAdmin = false,
}: Props) {
  const { mine, open: openAll, helping: helpingAll, helped } = splitRequests(requests, uid);
  // «Kan ikke nå» (Rikard 9. des): skjult bare for meg, på denne enheten.
  // Tilbud om hjelp gjelder bare mens tilbyderen er Ledig, og i OFFER_TTL_MIN minutter (Rikard 14. des).
  const freeNow = (fromUid: string) => {
    const m = members.find((x) => x.uid === fromUid);
    return !m || shownStatus(m, now) === 'ledig';
  };
  const open = openAll.filter(
    (r) => !hidden.includes(r.id) && (!isOffer(r) || offerLive(r, freeNow(r.fromUid), now)),
  );
  const hiddenCount = openAll.filter((r) => hidden.includes(r.id)).length;
  const [memory, updateMemory] = useHelpMemory(team, uid);
  const [recentPlaces, rememberPlace] = useRecentPlaces(team, uid);
  // Hjelpekort jeg har trykket «Ferdig» på, vises ikke mer.
  const helping = helpingAll.filter((r) => !memory.done.includes(r.id));
  // Avsluttet av den som spurte mens «Jeg kommer» fortsatt holder meg Opptatt: spør «Ferdig?».
  const finished =
    me.status === 'opptatt'
      ? helped.filter((r) => r.state === 'closed' && memory.busy[r.id] !== undefined)
      : [];
  const iAmBusy = shownStatus(me, now) === 'opptatt';
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notifyAll, setNotifyAll] = useState(false);
  // «🙋 Jeg kan hjelpe» (Rikard 9. des): ett skjema med frivillig antall pasienter og kort tekst.
  const [offerForm, setOfferForm] = useState<{ count?: number; note: string } | null>(null);
  const [showAllOpen, setShowAllOpen] = useState(false);
  // Borte: andres forespørsler er samlet i én linje til man trykker «Vis» (UX-gjennomgang 8. des).
  const [showWhileOff, setShowWhileOff] = useState(false);
  // «Angre» i 10 sekunder etter Ta / Jeg kommer (Rikard 9. des).
  const [undo, setUndo] = useState<{
    id: string;
    text: string;
    until: number;
    prevStatus?: Status;
  } | null>(null);
  const [tick, setTick] = useState(Date.now());
  useEffect(() => {
    if (!undo) return;
    const t = setInterval(() => {
      const n = Date.now();
      setTick(n);
      if (n >= undo.until) setUndo(null);
    }, 500);
    return () => clearInterval(t);
  }, [undo]);

  // Har jeg selv byttet status etter «Jeg kommer», skal appen ikke spørre «Ferdig?».
  useEffect(() => {
    updateMemory((m) => pruneBusy(m, me.status, me.updatedAt));
  }, [me.status, me.updatedAt, updateMemory]);

  // Tar noen pasientene i tilbudet mitt, følger merket «Kan ta X» ved navnet med (Rikard 9. des).
  // Ett skriv per endring. Gjelder også gamle tilbud uten antall og tilbud til én bestemt.
  const myCanTakeNow = canTakeNow(me.canTake, uid, requests);
  function closeMyOffers() {
    return Promise.all(myOffers.map((r) => closeRequest(team, r.id)));
  }
  // Tilbudet mitt utløper (Rikard 14. des): etter OFFER_TTL_MIN minutter, eller når jeg ikke lenger
  // er Ledig. Da avsluttes tilbudene og merket fjernes, ett skriv hver (ikke i løkke: etterpå er
  // det ingenting igjen å rydde).
  const myFree = shownStatus(me, now) === 'ledig';
  const myOffers = requests.filter((r) => r.fromUid === uid && isOffer(r) && r.state !== 'closed');
  const hasMyOffer = myOffers.length > 0;
  // Det nyeste tilbudet mitt vises i ett eget kort, sammen med merket ved navnet (Rikard 31. des).
  const myOffer = [...myOffers].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).pop();
  const myAsk = splitRequests(
    requests.filter((r) => !isOffer(r)),
    uid,
  ).mine;
  /** Tilbyr jeg hjelp nå? Et tilbud der alt er tatt teller ikke, så jeg kan tilby på nytt. */
  const offering = !!me.canTake || !!me.canHelp || myOffer?.state === 'open';
  const myOfferStale =
    (!!me.canTake || !!me.canHelp || hasMyOffer) &&
    !badgeLive(myFree, uid, me.updatedAt, requests, now);
  useEffect(() => {
    if (!myOfferStale) return;
    closeMyOffers().catch(() => {});
    if (me.canTake || me.canHelp) onClearCanHelp().catch(() => {});
    // Bare overgangen til «utløpt» skal styre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myOfferStale]);

  useEffect(() => {
    if (!me.canTake || myCanTakeNow === me.canTake) return;
    onSetCanTake(myCanTakeNow ?? null).catch(() => {});
    // onSetCanTake byttes ved hver visning; bare tallene skal styre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myCanTakeNow, me.canTake]);

  // «Spør» i kollegalisten: velg type på nytt, rettet mot den kollegaen.
  useEffect(() => {
    if (askTarget) {
      setNotice(null);
      setConfirm(null);
    }
  }, [askTarget]);

  function closePicker() {
    setConfirm(null);
    setNotifyAll(false);
    onClearTarget();
  }

  const placeName = (id: string) => placeNameFrom(places, id);
  const phoneOf = (memberUid: string) => members.find((m) => m.uid === memberUid)?.phone;

  /** Ansiktet (eller forbokstavene) til en kollega, så man ser hvem det er (Rikard 12. des). */
  const face = (memberUid: string, name: string, size = 36) => (
    <Avatar
      key={memberUid}
      uid={memberUid}
      name={name}
      size={size}
      color={personHex(memberUid, members.find((m) => m.uid === memberUid)?.color)}
    />
  );

  /** Rad med ansiktene til de som kommer / tar. */
  const helperFaces = (r: HelpRequest) =>
    r.helperUids.length > 0 && (
      <View
        style={styles.faces}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {r.helperUids.map((u, i) => face(u, r.helperNames[i] ?? '?'))}
      </View>
    );
  const anyoneFree = members.some((m) => m.uid !== uid && shownStatus(m, now) === 'ledig');
  const kindText = (r: HelpRequest) => helpKindName(r.kind, shownCount(r), r.helpersNeeded);
  /** Kan bare noen av pasientene tas (Rikard 9. des)? Gamle forespørsler har ikke `left`. */
  const partial = (r: HelpRequest) => typeof r.left === 'number';

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setNotice(null);
    try {
      await action();
    } catch {
      setNotice('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
    } finally {
      setBusy(null);
    }
  }

  function send(c: Confirm) {
    run('send', async () => {
      // Stedet bekreftes ved sending: står jeg på en annen post, oppdateres mitt sted også.
      // Rommet følger bare forespørselen; statusen min viser posten (Rikard 10. des).
      // (Ikke ved pasienter: der gjelder stedet pasientene, ikke meg.)
      const base = splitRoom(c.place).base;
      if (c.place !== NO_PLACE && c.kind !== 'dips') rememberPlace(base);
      if (
        c.kind !== 'pasienter' &&
        c.kind !== 'kapasitet' &&
        c.kind !== 'dips' &&
        c.place !== NO_PLACE &&
        base !== splitRoom(me.place).base
      ) {
        await onSetPlace(base);
      }
      tapFeedback();
      const ref = await sendRequest(team, uid, me.displayName, c.place, {
        kind: c.kind,
        count: c.count,
        helpersNeeded: c.helpers,
        note: ASK_NOTE_KINDS.includes(c.kind) ? c.note : undefined,
        to: c.to ?? askTarget ?? undefined,
        notifyAll: c.to || askTarget ? false : notifyAll,
      });
      notifyPush(team, ref.id, 'ny');
      // «Nye i DIPS» teller også som «Sist sjekket DIPS» (Rikard 9. des).
      if (c.kind === 'dips' && c.count) {
        markDipsChecked(team, uid, me.displayName, c.count).catch(() => {});
      }
      closePicker();
    });
  }

  function pickKind(kind: HelpKind) {
    setNotice(null);
    // «Noen må ta pasienter»: pasientene kan ligge hvor som helst, så stedet er valgfritt.
    // Nye i DIPS: stedet er alltid DIPS (Rikard 9. des), så ingen stedsvalg.
    setConfirm({
      kind,
      note: '',
      place: kind === 'dips' ? DIPS_PLACE : kind === 'pasienter' ? NO_PLACE : me.place,
      // Står jeg på «Annet» (f.eks. ny i appen), er «Hvor?» åpen, så hjelperen vet hvor hun skal
      // gå (gjennomgang 10. des, V8). «Annet» kan fortsatt velges.
      placeOpen: kind !== 'dips' && kind !== 'pasienter' && splitRoom(me.place).base === 'annet',
      // Tungt løft: 1 hjelper er forhåndsvalgt, så det er to trykk som de andre (Rikard 10. des).
      ...(kind === 'tung' ? { helpers: 1 } : {}),
    });
    // Ingen ledige: foreslå «Varsle alle på jobb» med en gang (valgt 8. des). Nye i DIPS går
    // alltid til alle på jobb som standard: det handler om hvem som har kapasitet (Rikard 9. des).
    setNotifyAll(!askTarget && (!anyoneFree || kind === 'dips'));
  }

  function accept(r: HelpRequest, text?: string, take?: number) {
    run(r.id, async () => {
      const ok = await acceptRequest(team, r.id, uid, me.displayName, text, take);
      if (!ok) {
        setNotice(
          partial(r)
            ? `Noen andre rakk å ta først. Se kortet fra ${r.fromName} på nytt.`
            : r.kind === 'kapasitet'
              ? `Noen har allerede tatt imot tilbudet fra ${r.fromName}.`
              : `Nok hjelpere kommer allerede til ${r.fromName}.`,
        );
        return;
      }
      tapFeedback();
      notifyPush(team, r.id, 'kommer');
      const n = take ?? (partial(r) ? r.left : undefined);
      const undoText =
        r.kind === 'kapasitet'
          ? `${r.fromName} tar ${n ? patients(n) : 'pasientene dine'} for deg`
          : r.kind === 'dips'
            ? `Du tar ${n ? patients(n) : 'pasientene'} fra DIPS`
            : r.kind === 'pasienter' && n
              ? `Du tar ${patients(n)} for ${r.fromName}`
              : `Du kommer til ${r.fromName}`;
      const until = Date.now() + UNDO_MS;
      // Å ta imot et tilbud, eller ta en ny fra DIPS (vurderes senere), gjør meg ikke opptatt.
      if (NOT_BUSY_KINDS.includes(r.kind)) {
        setUndo({ id: r.id, text: undoText, until });
        return;
      }
      // «Jeg kommer» setter meg Opptatt (valgt 8. des), så ingen andre spør meg imens.
      const prevStatus = me.status !== 'opptatt' ? me.status : undefined;
      setUndo({ id: r.id, text: undoText, until, prevStatus });
      if (prevStatus) await onSetStatus('opptatt');
      updateMemory((m) => markBusy(m, r.id, Date.now()));
    });
  }

  /**
   * «Angre» (de første 10 sekundene) eller «Jeg kan likevel ikke» (senere): tar meg ut, og det
   * jeg tok legges tilbake på kortet. Satte «Jeg kommer» meg Opptatt, går jeg tilbake.
   */
  function withdraw(r: { id: string; kind: string; fromName: string }, backTo?: Status) {
    run(`angre-${r.id}`, async () => {
      setUndo(null);
      const ok = await withdrawRequest(team, r.id, uid);
      if (!ok) {
        setNotice(`Kunne ikke angre: ${r.fromName} har avsluttet forespørselen.`);
        return;
      }
      updateMemory((m) => markDone(m, [r.id]));
      if (backTo && me.status === 'opptatt') await onSetStatus(backTo);
    });
  }

  /** «💬 Svar»: kort fritekst under forespørselen. Gir true når det er lagret. */
  async function sendReply(r: HelpRequest, text: string) {
    setBusy(`svar-${r.id}`);
    setNotice(null);
    try {
      const ok = await replyToRequest(team, r.id, uid, me.displayName, text);
      if (!ok) {
        setNotice(`Kunne ikke svare: ${r.fromName} har avsluttet forespørselen.`);
        return false;
      }
      notifyPush(team, r.id, 'svar');
      return true;
    } catch {
      setNotice('Kunne ikke lagre. Sjekk at du er på nett og prøv igjen.');
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** Svarlisten og «💬 Svar» (evt. med hurtigvalg) under et kort. */
  function replies(
    r: HelpRequest,
    quick?: { label: string; onPress: () => void }[],
    leading?: ReactNode,
  ) {
    return (
      <Replies
        leading={leading}
        replies={r.replies}
        myUid={uid}
        busy={busy === `svar-${r.id}` || busy === r.id}
        onSend={(text) => sendReply(r, text)}
        quick={quick}
        isAdmin={isAdmin}
        onDelete={(reply) => {
          deleteReply(team, r.id, reply).catch(() => {});
        }}
        onEdit={(reply, text) =>
          editReply(team, r.id, reply, text).then(
            () => true,
            () => false,
          )
        }
      />
    );
  }

  /** «Ferdig – sett meg Ledig»: skjul kortet og bli Ledig. */
  function finish(ids: string[], setFree: boolean) {
    run(`ferdig-${ids.join()}`, async () => {
      if (setFree) await onSetStatus('ledig');
      updateMemory((m) => markDone(m, ids));
    });
  }

  /** «Ring»-knapper til de som kommer (de som har lagt inn nummer). */
  function helperCalls(r: HelpRequest, skipUid?: string) {
    const withPhone = r.helperUids
      .map((id, i) => ({ id, name: r.helperNames[i], phone: phoneOf(id) }))
      .filter((h) => h.id !== skipUid && h.phone);
    if (withPhone.length === 0) return null;
    return (
      <View style={styles.calls}>
        {withPhone.map((h) => (
          <CallButton key={h.id} phone={h.phone!} label={`Ring ${h.name}`} />
        ))}
      </View>
    );
  }

  /** Tilbud om å ta pasienter: «1 pasient fra Rikard, 1 pasient fra Kari». */
  function fromWhom(r: HelpRequest) {
    return r.helperNames
      .map((name, i) => {
        const n = tookAt(r, i);
        return n ? `${patients(n)} fra ${name}` : name;
      })
      .join(', ');
  }

  /** Hvem som har tatt hva på min forespørsel. */
  function takenLine(r: HelpRequest) {
    if (r.kind === 'kapasitet') {
      if (!partial(r)) return `✓ ${r.helperNames.join(', ')} tar imot`;
      // Tilbudet mitt: de andre gir meg pasienter.
      return `✓ Du tar ${fromWhom(r)}`;
    }
    if (partial(r)) return `✓ ${takersText(r)}`;
    return `✓ ${helpersText(r.helperNames)}`;
  }

  function myRequest(r: HelpRequest) {
    const done = r.state === 'accepted';
    const missing = r.helpersNeeded - r.helperUids.length;
    return (
      <View style={[styles.card, done ? styles.cardDone : styles.cardWaiting]}>
        {helperFaces(r)}
        <Text style={styles.bigLine}>
          {r.helperNames.length > 0
            ? takenLine(r)
            : r.kind === 'dips'
              ? 'Du har meldt fra om nye i DIPS'
              : 'Du ber om hjelp'}
        </Text>
        <Text style={styles.detail}>
          {helpKindName(r.kind, r.count, r.helpersNeeded)} · {placeName(r.place)} ·{' '}
          {ago(r.createdAt, now)}
        </Text>
        {r.note && <Text style={styles.note}>{quoted(r.note)}</Text>}
        {r.toName && <Text style={styles.tag}>Spurt direkte: {r.toName}</Text>}
        {r.notifyAll && <Text style={styles.tag}>Varslet alle på jobb</Text>}
        {!done && (
          <Text style={styles.detail}>
            {r.helperNames.length > 0
              ? partial(r)
                ? `${leftText(r.kind, r.left)} …`
                : `Venter på ${missing} til …`
              : r.toName
                ? `Venter på svar fra ${r.toName} …`
                : anyoneFree || r.notifyAll
                  ? 'Venter på svar …'
                  : 'Ingen er ledig akkurat nå, men alle på jobb ser forespørselen.'}
          </Text>
        )}
        {helperCalls(r)}
        {replies(r)}
        <BigButton
          title="Avslutt"
          variant="secondary"
          busy={busy === 'close'}
          onPress={() => run('close', () => closeRequest(team, r.id))}
        />
      </View>
    );
  }

  /** Kolleger på jobb som har sagt «Kan ta X pasienter». */
  const canTakers = members.filter(
    (m) => m.uid !== uid && m.canTake && shownStatus(m, now) !== 'ikke_pa_jobb',
  );

  function sendCapacity(count = me.canTake, note?: string) {
    if (!count && !me.canHelp && note === undefined) return;
    return sendRequest(
      team,
      uid,
      me.displayName,
      me.place,
      count
        ? { kind: 'kapasitet', count, note, notifyAll: true }
        : { kind: 'kanhjelpe', note, notifyAll: true },
    ).then((ref) => notifyPush(team, ref.id, 'ny'));
  }

  /** Lagre «Kan ta X» / «Kan hjelpe» ved navnet, og eventuelt varsle alle på jobb. */
  function saveOffer(form: { count?: number; note: string }, notify: boolean) {
    const note = form.note.trim() || undefined;
    setOfferForm(null);
    run('kapasitet', async () => {
      // Nytt tilbud: gamle avsluttes, så de ikke trekker merket ned igjen.
      closeMyOffers().catch(() => {});
      // Å tilby hjelp betyr at jeg er Ledig (tilbudet gjelder bare da; Rikard 14. des).
      if (!myFree) await onSetStatus('ledig');
      if (form.count) await onSetCanTake(form.count);
      else await onSetCanHelp(true);
      if (notify) await sendCapacity(form.count ?? 0, note);
    });
  }

  /**
   * «🙋 Jeg kan hjelpe» (Rikard 9. des: «Hjelpe med noe» lot deg ikke velge eller skrive noe).
   * Ett skjema: frivillig antall pasienter og frivillig kort tekst, så «Varsle alle på jobb»
   * eller bare merket ved navnet.
   */
  function offerFormCard(f: { count?: number; note: string }) {
    const problem = privacyProblem(f.note);
    return (
      <View style={[styles.card, styles.cardChoose]}>
        <View style={styles.nameRow}>
          <Icon name="hand" color={colors.green} />
          <Text style={[styles.bigLine, styles.flex]}>Jeg kan hjelpe</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setOfferForm(null)}
            style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
            <Text style={styles.linkText}>Avbryt</Text>
          </Pressable>
        </View>
        {numberRow(
          'Kan du ta pasienter? Velg antall (frivillig). Bare antall, aldri hvem.',
          PATIENT_COUNTS,
          f.count,
          (n) => setOfferForm({ ...f, count: f.count === n ? undefined : n }),
          (n) => (n === 1 ? 'Kan ta 1 pasient' : `Kan ta ${n} pasienter`),
        )}
        <TextInput
          style={styles.input}
          value={f.note}
          onChangeText={(t) => setOfferForm({ ...f, note: t })}
          placeholder="Hva kan du hjelpe med? (frivillig)"
          placeholderTextColor={colors.muted}
          maxLength={MAX_NOTE_LENGTH}
        />
        <Text style={[styles.offerHint, problem && styles.offerHintProblem]} aria-live="polite">
          {problem ?? 'F.eks. «Har tid til forflytning til 11». Ikke skriv pasientinformasjon.'}
        </Text>
        <BigButton
          title="Varsle alle på jobb"
          disabled={!!problem}
          busy={busy === 'kapasitet'}
          onPress={() => saveOffer(f, true)}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!!problem}
          onPress={() => saveOffer(f, false)}
          style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
          <Text style={styles.linkText}>Vis uten å varsle</Text>
        </Pressable>
        <Text style={styles.offerHint}>
          Da står «{f.count ? `Kan ta ${f.count} pas.` : 'Kan hjelpe'}» ved navnet ditt i
          kollegalisten, men ingen får varsel.
          {f.note.trim() ? ' Teksten din blir bare med når du varsler.' : ''}
        </Text>
      </View>
    );
  }

  /** Knappen «Jeg kan hjelpe» i «Tilby hjelp». */
  function offerButton() {
    // Samme hvite ramme som «Be om hjelp»-flisene, så Hjem ser helhetlig ut (Rikard 11. des).
    return (
      <View style={styles.tileCard}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOfferForm({ note: '' })}
          style={({ pressed }) => [styles.offerButton, pressed && styles.kindPressed]}>
          <View style={styles.offerIcon}>
            <Icon name="hand" color={colors.greenSolid} size={20} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.offerText}>Jeg kan hjelpe</Text>
            <Text style={styles.offerSub}>Vis kollegene at du har tid</Text>
          </View>
          <Text style={styles.offerArrow}>›</Text>
        </Pressable>
      </View>
    );
  }

  /**
   * Ett kompakt kort for tilbudet mitt (Rikard 31. des: «litt repeterende info»). Før sto
   * tilbudet og merket ved navnet i hvert sitt kort, med hver sin avslutt-knapp.
   */
  function myOfferCard() {
    const r = myOffer;
    const count = r ? shownCount(r) : me.canTake;
    const taken = !!r && r.helperNames.length > 0;
    const done = r?.state === 'accepted';
    const until = osloClock(
      new Date(badgeSince(uid, me.updatedAt, requests).getTime() + OFFER_TTL_MIN * 60_000),
    );
    const seenBy = r?.toName
      ? `Spurt direkte: ${r.toName}`
      : r
        ? 'Varslet alle på jobb'
        : 'Vises ved navnet ditt';
    return (
      <View style={[styles.card, styles.cardOffer]}>
        {r && helperFaces(r)}
        <Text style={styles.bigLine}>
          {r && taken
            ? takenLine(r)
            : count
              ? `Du tilbyr å ta ${patients(count)}`
              : 'Du tilbyr hjelp'}
        </Text>
        {r?.note && <Text style={styles.note}>{quoted(r.note)}</Text>}
        {!done && (
          <Text style={styles.detail}>
            {r && taken ? leftText(r.kind, r.left) : seenBy} · til kl. {until}
          </Text>
        )}
        {r && helperCalls(r)}
        {/* «Svar» bare når det er noen å svare. */}
        {r && (taken || r.replies.length > 0) && replies(r)}
        {!mine && (
          <BigButton
            title="Varsle alle på jobb"
            busy={busy === 'kapasitet'}
            onPress={() => run('kapasitet', async () => sendCapacity())}
          />
        )}
        <View style={styles.nameRow}>
          {!taken && !r?.toUid && (
            <View style={styles.flex}>
              <BigButton
                title="Endre"
                variant="secondary"
                onPress={() => setOfferForm({ count, note: r?.note ?? '' })}
              />
            </View>
          )}
          <View style={styles.flex}>
            <BigButton
              title="Avslutt"
              variant="secondary"
              busy={busy === 'slutt-tilbud'}
              onPress={() => run('slutt-tilbud', endOffer)}
            />
          </View>
        </View>
      </View>
    );
  }

  /** «Avslutt»: tilbudet forsvinner for kollegene, og merket ved navnet fjernes samtidig. */
  async function endOffer() {
    await Promise.all([closeMyOffers(), me.canTake || me.canHelp ? onClearCanHelp() : null]);
  }

  function confirmCard(c: Confirm) {
    const needsCount =
      (c.kind === 'pasienter' || c.kind === 'kapasitet' || c.kind === 'dips') && !c.count;
    const offer = c.kind === 'kapasitet';
    const needsHelpers = c.kind === 'tung' && !c.helpers;
    const noteProblem = ASK_NOTE_KINDS.includes(c.kind) ? privacyProblem(c.note) : null;
    const ready = !needsCount && !needsHelpers && !noteProblem;
    const placeText = placeName(c.place);
    return (
      <View style={[styles.card, styles.cardChoose]}>
        <View style={styles.nameRow}>
          <Text style={[styles.bigLine, styles.flex]}>
            {offer ? `Tilby ${askTarget?.name ?? 'teamet'} å ta pasienter` : helpKindName(c.kind)}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={closePicker}
            style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
            <Text style={styles.linkText}>Avbryt</Text>
          </Pressable>
        </View>

        {(c.kind === 'pasienter' || c.kind === 'dips') && canTakers.length > 0 && (
          <Text style={styles.canTakeHint}>
            Har plass nå: {canTakers.map((m) => `${m.displayName} (${m.canTake})`).join(', ')}
          </Text>
        )}
        {c.kind === 'pasienter' &&
          numberRow(
            'Hvor mange pasienter? Bare antall, aldri hvem.',
            PATIENT_COUNTS,
            c.count,
            (n) => setConfirm({ ...c, count: n }),
            (n) => `${n} pasienter`,
          )}
        {c.kind === 'dips' &&
          numberRow(
            'Hvor mange nye pasienter ligger i DIPS til vurdering? Bare antall, aldri hvem.',
            PATIENT_COUNTS,
            c.count,
            (n) => setConfirm({ ...c, count: n }),
            (n) => (n === 1 ? '1 ny pasient' : `${n} nye pasienter`),
          )}
        {offer &&
          numberRow(
            `Hvor mange av pasientene til ${askTarget?.name ?? 'andre'} kan du ta? Bare antall, aldri hvem.`,
            PATIENT_COUNTS,
            c.count,
            (n) => setConfirm({ ...c, count: n }),
            (n) => (n === 1 ? 'Kan ta 1 pasient' : `Kan ta ${n} pasienter`),
          )}
        {c.kind === 'tung' &&
          numberRow(
            'Hvor mange hjelpere?',
            HELPER_COUNTS,
            c.helpers,
            (n) => setConfirm({ ...c, helpers: n }),
            (n) => (n === 1 ? '1 hjelper' : `${n} hjelpere`),
          )}
        {ASK_NOTE_KINDS.includes(c.kind) && (
          <>
            <Text style={styles.warning} aria-live="polite">
              {noteProblem ?? 'Ikke skriv pasientinformasjon.'}
            </Text>
            <TextInput
              style={styles.input}
              value={c.note}
              onChangeText={(t) => setConfirm({ ...c, note: t })}
              placeholder={
                c.kind === 'sporsmal' ? 'Kort spørsmål (frivillig)' : 'Kort tekst (frivillig)'
              }
              maxLength={MAX_NOTE_LENGTH}
              multiline
            />
            <Text style={styles.counter}>
              {c.note.length}/{MAX_NOTE_LENGTH}
            </Text>
          </>
        )}

        {!offer && c.kind !== 'dips' && placeRow(c, placeText)}
        {!offer && recipientRow(c)}

        <Pressable
          accessibilityRole="button"
          disabled={!ready || busy === 'send'}
          onPress={() => send(c)}
          style={({ pressed }) => [
            styles.sendButton,
            (!ready || busy === 'send') && styles.disabled,
            pressed && { opacity: 0.85 },
          ]}>
          <Text style={styles.sendText} numberOfLines={2}>
            {busy === 'send'
              ? 'Sender…'
              : !ready
                ? noteProblem
                  ? 'Ta bort tallet først'
                  : needsCount
                    ? 'Velg antall først'
                    : 'Velg antall hjelpere først'
                : 'Send'}
          </Text>
        </Pressable>
      </View>
    );
  }

  /** Én linje «Hvor?  S205 · rom 07 ▾». Trykk åpner postene og rom under (Rikard 9. des). */
  function placeRow(c: Confirm, placeText: string) {
    const value = c.place === NO_PLACE ? 'Ingen bestemt plass' : placeText;
    return (
      <View style={styles.choiceBox}>
        <Pressable
          accessibilityRole="button"
          aria-expanded={!!c.placeOpen}
          accessibilityLabel={`Hvor? ${value}. Trykk for å endre.`}
          onPress={() => setConfirm({ ...c, placeOpen: !c.placeOpen })}
          style={({ pressed }) => [
            styles.choiceRow,
            !c.placeOpen && styles.choiceRowClosed,
            pressed && { opacity: 0.7 },
          ]}>
          <Text style={styles.choiceLabel}>Hvor?</Text>
          {/* Åpen liste viser valget som haket knapp, så verdien står ikke to ganger. */}
          <Text style={styles.choiceValue} numberOfLines={1}>
            {c.placeOpen ? '' : value}
          </Text>
          {c.placeOpen && <Text style={styles.choiceClose}>Lukk</Text>}
          <ChevronDown color={colors.link} size={20} up={!!c.placeOpen} />
        </Pressable>
        {!c.placeOpen && (places.find((p) => p.id === splitRoom(c.place).base)?.rom ?? 0) > 0 && (
          <View style={styles.roomPick}>
            <RoomRow
              places={places}
              current={c.place}
              onSelect={(id) => setConfirm({ ...c, place: id })}
            />
          </View>
        )}
        {c.placeOpen && (
          <View style={styles.choiceBody}>
            {/* Et trykk på et sted lukker lista; er det en post, vises romraden under
                (Rikard 10. des: slippe å trykke «Ferdig»). */}
            <PlaceButtons
              places={places}
              current={c.place}
              rooms={false}
              shortIds={splitPlaces(places, c.place, recentPlaces).first.map((p) => p.id)}
              onSelect={(id) => {
                rememberPlace(id);
                const same = splitRoom(c.place).base === id;
                setConfirm({ ...c, place: same ? c.place : id, placeOpen: false });
              }}
              onAdd={async (name) => {
                const id = await onAddPlace(name);
                rememberPlace(id);
                setConfirm((cur) => (cur ? { ...cur, place: id, placeOpen: false } : cur));
              }}
            />
            {c.place !== NO_PLACE && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirm({ ...c, place: NO_PLACE, placeOpen: false })}
                style={({ pressed }) => [styles.smallLink, pressed && { opacity: 0.6 }]}>
                <Text style={styles.smallLinkText}>Ingen bestemt plass</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  }

  /**
   * «Til hvem?»: Ledige / Alle på jobb / Én person (Rikard 9. des). Erstatter avkrysningen
   * «Varsle alle på jobb». «Tungt løft» kan ikke gå til én person.
   */
  function recipientRow(c: Confirm) {
    const target = c.to ?? askTarget;
    const freeCount = members.filter(
      (m) => m.uid !== uid && shownStatus(m, now) === 'ledig',
    ).length;
    const onDuty = members
      .filter((m) => m.uid !== uid && shownStatus(m, now) !== 'ikke_pa_jobb')
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'nb'));
    const mode = target ? 'en' : notifyAll ? 'alle' : 'ledige';
    const options: { id: 'ledige' | 'alle' | 'en'; text: string }[] = [
      { id: 'ledige', text: `Ledige (${freeCount})` },
      { id: 'alle', text: 'Alle på jobb' },
      ...(c.kind === 'tung' ? [] : [{ id: 'en' as const, text: 'Én person' }]),
    ];
    function pick(id: 'ledige' | 'alle' | 'en') {
      if (id === 'en') {
        setConfirm({ ...c, pickPerson: true });
        return;
      }
      if (askTarget) onClearTarget();
      setNotifyAll(id === 'alle');
      setConfirm({ ...c, to: undefined, pickPerson: false });
    }
    return (
      <View style={styles.choiceBox}>
        <View style={styles.choiceRow}>
          <Text style={styles.choiceLabel}>Til hvem?</Text>
        </View>
        <View style={[styles.choiceBody, styles.segments]}>
          {options.map((o) => {
            const on = o.id === 'en' ? !!target || !!c.pickPerson : !c.pickPerson && mode === o.id;
            return (
              <Pressable
                key={o.id}
                accessibilityRole="radio"
                aria-checked={on}
                onPress={() => pick(o.id)}
                style={({ pressed }) => [
                  styles.segment,
                  on && styles.segmentOn,
                  pressed && { opacity: 0.7 },
                ]}>
                <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.text}</Text>
              </Pressable>
            );
          })}
        </View>
        {c.pickPerson && (
          <View style={[styles.choiceBody, styles.segments]}>
            {onDuty.length === 0 && <Text style={styles.detail}>Ingen andre er på jobb nå.</Text>}
            {onDuty.map((m) => {
              const on = target?.uid === m.uid;
              return (
                <Pressable
                  key={m.uid}
                  accessibilityRole="radio"
                  aria-checked={on}
                  onPress={() =>
                    setConfirm({
                      ...c,
                      to: { uid: m.uid, name: m.displayName },
                      pickPerson: false,
                    })
                  }
                  style={({ pressed }) => [
                    styles.segment,
                    on && styles.segmentOn,
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Text style={[styles.segmentText, on && styles.segmentTextOn]}>
                    {m.displayName}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
        {mode === 'ledige' && freeCount === 0 && !c.pickPerson && (
          <Text style={styles.toggleSub}>Ingen får varsel. Velg «Alle på jobb».</Text>
        )}
      </View>
    );
  }

  function numberRow(
    title: string,
    values: number[],
    chosen: number | undefined,
    onPick: (n: number) => void,
    a11y: (n: number) => string,
  ) {
    return (
      <View style={styles.choiceBox}>
        <Text style={styles.choiceLabel}>{title}</Text>
        <View style={styles.numbers}>
          {values.map((n) => {
            const selected = chosen === n;
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={a11y(n)}
                aria-selected={selected}
                onPress={() => onPick(n)}
                style={({ pressed }) => [
                  styles.number,
                  selected && styles.numberOn,
                  pressed && { opacity: 0.7 },
                ]}>
                <Text style={[styles.numberText, selected && styles.numberTextOn]}>{n}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  /**
   * «Ta 1 · Ta 2 · Ta 3»: velg hvor mange av pasientene (Rikard 9. des). Ett trykk; resten blir
   * stående på kortet for andre.
   */
  function takeButtons(r: HelpRequest, quiet: boolean) {
    const left = r.left ?? 0;
    const offer = r.kind === 'kapasitet';
    return (
      <View style={styles.takeBox}>
        <Text style={styles.takeLabel}>
          {offer ? `Hvor mange skal ${r.fromName} ta?` : 'Hvor mange tar du?'}
        </Text>
        <View style={styles.takeRow}>
          {Array.from({ length: left }, (_, i) => i + 1).map((n) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={
                offer
                  ? `${r.fromName} tar ${patients(n)} for meg`
                  : `Jeg tar ${patients(n)} for ${r.fromName}`
              }
              disabled={busy === r.id}
              onPress={() => accept(r, undefined, n)}
              style={({ pressed }) => [
                styles.take,
                quiet && styles.takeQuiet,
                pressed && { opacity: 0.8 },
              ]}>
              <Text style={[styles.takeText, quiet && styles.takeTextQuiet]}>
                {n === left && n > 1 ? `Alle ${n}` : `Ta ${n}`}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }

  /** Én Ahus-farge per hjelpetype (skisse F, Rikard 10. des): lys flate, sterk sirkel, farget tekst. */
  const tileColors = (id: HelpKind): { bg: string; fg: string } => {
    switch (id) {
      case 'forflytning':
        return { bg: colors.greenTint, fg: colors.green };
      case 'tung':
        return { bg: colors.purpleBg, fg: colors.purple };
      case 'pasienter':
      case 'kapasitet':
        return { bg: colors.burgundyBg, fg: colors.burgundy };
      case 'dips':
        return { bg: colors.primarySoft, fg: colors.blue };
      case 'sporsmal':
        return { bg: colors.neutralBg, fg: colors.heading };
      default:
        return { bg: colors.neutralBg, fg: colors.text3 };
    }
  };
  /** Kort navn på flisen, så alle står på én linje («Noen må ta pasienter» ble to linjer). */
  const tileName = (k: { id: HelpKind; navn: string }) =>
    k.id === 'pasienter' ? 'Pasienter' : k.navn;

  // «Spør» en bestemt kollega: alle typer unntatt «Tungt løft», pluss tilbud om å ta pasienter.
  const kinds: { id: HelpKind; navn: string }[] = askTarget
    ? [
        ...HELP_KINDS.filter((k) => k.id !== 'tung'),
        ...(askTarget.offer
          ? []
          : [{ id: 'kapasitet' as HelpKind, navn: 'Jeg kan ta pasienter for deg' }]),
      ]
    : HELP_KINDS;

  /**
   * «Be om hjelp» (flisene, eller Send-trinnet når en type er valgt). Står under forespørslene;
   * kompakt når det finnes noen (Rikard 14. des, erstatter «kompakt øverst» fra 10. des).
   */
  function askBlock(compact: boolean) {
    if (mine) return null;
    if (confirm) return confirmCard(confirm);
    if (offDuty) return null;
    return (
      <View ref={askRef} style={styles.askBox}>
        <View style={styles.nameRow}>
          <Text style={[styles.heading, styles.flex]} accessibilityRole="header">
            {askTarget ? `Spør ${askTarget.name}` : 'Be om hjelp'}
          </Text>
          {askTarget && (
            <Pressable
              accessibilityRole="button"
              onPress={closePicker}
              style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
              <Text style={styles.linkText}>Avbryt</Text>
            </Pressable>
          )}
        </View>
        <View style={[styles.grid, styles.tileCard, compact && styles.tileCardCompact]}>
          {kinds.map((k) => {
            const c = tileColors(k.id);
            return (
              <Pressable
                key={k.id}
                accessibilityRole="button"
                accessibilityLabel={k.navn}
                onPress={() => pickKind(k.id)}
                style={({ pressed }) => [
                  styles.kind,
                  compact && styles.kindCompact,
                  { backgroundColor: c.bg },
                  pressed && styles.kindPressed,
                ]}>
                <View
                  style={[
                    styles.kindIcon,
                    compact && styles.kindIconCompact,
                    { backgroundColor: c.fg },
                  ]}>
                  <HelpIcon kind={k.id} color={colors.onSolid} size={compact ? 18 : undefined} />
                </View>
                <Text
                  style={[styles.kindText, compact && styles.kindTextCompact, { color: c.fg }]}
                  numberOfLines={compact ? 1 : undefined}>
                  {tileName(k)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  // Forespørsler og tilbud står øverst, «Be om hjelp» under (Rikard 14. des): det som haster
  // og må svares på kommer først. Uten forespørsler står «Be om hjelp» øverst som før.
  // Kompakte fliser når det finnes forespørsler, så den ikke havner langt nede.
  const askCompact = !askTarget && open.length > 0;

  return (
    <View style={styles.wrap}>
      {notice && <Text style={styles.notice}>{notice}</Text>}

      {undo && (
        <View style={styles.undoBar} aria-live="polite">
          <Text style={[styles.undoText, styles.flex]}>✓ {undo.text}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Angre"
            disabled={busy === `angre-${undo.id}`}
            onPress={() => {
              const r = requests.find((x) => x.id === undo.id);
              if (r) withdraw(r, undo.prevStatus);
            }}
            style={({ pressed }) => [styles.undoButton, pressed && { opacity: 0.7 }]}>
            <Text style={styles.undoButtonText}>
              Angre ({Math.max(1, Math.ceil((undo.until - tick) / 1000))})
            </Text>
          </Pressable>
        </View>
      )}

      {offDuty && !mine && (
        <View style={[styles.card, styles.startCard]}>
          <Text style={styles.bigLine} accessibilityRole="header">
            {staleLabel ? 'Er du fortsatt på jobb?' : 'Er du på jobb nå?'}
          </Text>
          <Text style={styles.detail}>
            {staleLabel
              ? 'Du har ikke oppdatert statusen på over 3 timer, så kollegene ser deg som Borte.'
              : 'Da ser kollegene at du er ledig, og du kan be om hjelp.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onStart}
            style={({ pressed }) => [styles.startButton, pressed && { opacity: 0.85 }]}>
            <Text style={styles.startText}>
              {staleLabel
                ? `Ja – jeg er fortsatt ${staleLabel}`
                : 'Ja – start vakt og sett meg Ledig'}
            </Text>
          </Pressable>
        </View>
      )}

      {myAsk && myRequest(myAsk)}
      {/* Ett kort for tilbudet mitt, og det samme kortet blir skjemaet når jeg trykker «Endre». */}
      {offering && offerForm
        ? offerFormCard(offerForm)
        : (myOffer || (offering && !offDuty && !confirm && !askTarget)) && myOfferCard()}

      {helping.map((r) => {
        const others = r.helperNames.filter((_, i) => r.helperUids[i] !== uid);
        const fromPhone = phoneOf(r.fromUid);
        const took = tookAt(r, r.helperUids.indexOf(uid));
        return (
          <View key={r.id} style={[styles.card, styles.cardDone]}>
            <Text style={styles.bigLine}>
              {r.kind === 'kapasitet'
                ? took
                  ? `${r.fromName} tar ${patients(took)} for deg`
                  : `${r.fromName} tar pasienter for deg`
                : r.kind === 'dips'
                  ? `Du tar ${took ? patients(took) : 'pasientene'} fra DIPS`
                  : took
                    ? `Du tar ${patients(took)} for ${r.fromName}`
                    : `Du skal hjelpe ${r.fromName}`}
            </Text>
            <Text style={styles.detail}>
              {took ? placeName(r.place) : `${kindText(r)} · ${placeName(r.place)}`}
            </Text>
            {r.note && <Text style={styles.note}>{quoted(r.note)}</Text>}
            {others.length > 0 && (
              <Text style={styles.detail}>
                {partial(r) ? 'Også: ' : 'Sammen med '}
                {partial(r)
                  ? takersText({
                      helperNames: r.helperNames.filter((_, i) => r.helperUids[i] !== uid),
                      takes: r.takes?.filter((_, i) => r.helperUids[i] !== uid),
                    })
                  : others.join(', ')}
              </Text>
            )}
            {r.state === 'open' && (
              <Text style={styles.detail}>
                {partial(r)
                  ? leftText(r.kind, r.left)
                  : `Venter på ${r.helpersNeeded - r.helperUids.length} til …`}
              </Text>
            )}
            {fromPhone && (
              <View style={styles.calls}>
                <CallButton phone={fromPhone} label={`Ring ${r.fromName}`} />
              </View>
            )}
            {replies(r)}
            <BigButton
              title={NOT_BUSY_KINDS.includes(r.kind) ? 'Skjul' : 'Ferdig – sett meg Ledig'}
              variant="secondary"
              busy={busy === `ferdig-${r.id}`}
              onPress={() => finish([r.id], !NOT_BUSY_KINDS.includes(r.kind))}
            />
            <Pressable
              accessibilityRole="button"
              disabled={busy === `angre-${r.id}`}
              onPress={() => withdraw(r, NOT_BUSY_KINDS.includes(r.kind) ? undefined : 'ledig')}
              style={({ pressed }) => [
                styles.linkButton,
                styles.center,
                pressed && { opacity: 0.6 },
              ]}>
              <Text style={styles.linkText}>
                {took ? `Jeg kan likevel ikke (gi tilbake ${took})` : 'Jeg kan likevel ikke'}
              </Text>
            </Pressable>
          </View>
        );
      })}

      {finished.length > 0 && (
        <View style={[styles.card, styles.cardDone]}>
          <Text style={styles.bigLine}>Ferdig med å hjelpe?</Text>
          <Text style={styles.detail}>
            {finished.map((r) => r.fromName).join(', ')} har avsluttet forespørselen. Du står
            fortsatt som Opptatt.
          </Text>
          <BigButton
            title="Ferdig – sett meg Ledig"
            busy={busy === `ferdig-${finished.map((r) => r.id).join()}`}
            onPress={() =>
              finish(
                finished.map((r) => r.id),
                true,
              )
            }
          />
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              finish(
                finished.map((r) => r.id),
                false,
              )
            }
            style={({ pressed }) => [
              styles.linkButton,
              styles.center,
              pressed && { opacity: 0.6 },
            ]}>
            <Text style={styles.linkText}>Nei, fortsatt opptatt</Text>
          </Pressable>
        </View>
      )}

      {open.length > 0 && (
        <Text style={styles.heading} accessibilityRole="header">
          Forespørsler <Text style={styles.headingCount}>· {open.length}</Text>
        </Text>
      )}
      {offDuty && !showWhileOff && open.length > 0 && (
        <Pressable
          accessibilityRole="button"
          aria-expanded={false}
          onPress={() => setShowWhileOff(true)}
          style={({ pressed }) => [styles.moreOpen, pressed && { opacity: 0.7 }]}>
          <Text style={styles.moreOpenText}>
            {open.length === 1 ? '1 kollega trenger' : `${open.length} kolleger trenger`} hjelp nå ·
            Vis ▾
          </Text>
        </Pressable>
      )}
      {(offDuty && !showWhileOff ? [] : showAllOpen ? open : open.slice(0, MAX_OPEN_SHOWN)).map(
        (r) => {
          const fromPhone = phoneOf(r.fromUid);
          const offer = r.kind === 'kapasitet';
          // Generelt tilbud «Kan hjelpe» (Rikard 9. des): «Ja, trenger hjelp» spør henne direkte.
          const general = r.kind === 'kanhjelpe';
          const dips = r.kind === 'dips';
          // Nye i DIPS haster ikke på samme måte, så kortet dempes ikke når jeg er Opptatt.
          const quiet = iAmBusy && r.toUid !== uid && !offer && !general && !dips;
          // Ekte hjelpebehov som ikke er dempet får sterk oransje topp (ikke DIPS og tilbud).
          const strong = !quiet && !offer && !general && !dips;
          return (
            <View
              key={r.id}
              style={[
                styles.card,
                offer || general ? styles.cardOffer : styles.cardNeed,
                strong && styles.cardStrong,
                quiet && styles.cardQuiet,
              ]}>
              {/* Sterk farge øverst der det haster (idé fra Samønsk, Rikard 9. des). */}
              <View style={strong ? styles.needHead : styles.needHeadPlain}>
                <Text
                  style={[
                    styles.needLabel,
                    (offer || general) && styles.offerLabel,
                    strong && styles.onStrongSoft,
                  ]}>
                  {offer || general
                    ? 'TILBYR HJELP'
                    : r.toUid === uid
                      ? 'SPØR DEG DIREKTE'
                      : dips
                        ? 'NYE I DIPS · NOEN MED KAPASITET?'
                        : 'TRENGER HJELP NÅ'}
                </Text>
                <View style={styles.nameRow}>
                  {face(r.fromUid, r.fromName, 40)}
                  <Text style={[styles.bigLine, styles.flex, strong && styles.onStrong]}>
                    {r.fromName} · {kindText(r)}
                  </Text>
                  {fromPhone && (
                    <CallButton phone={fromPhone} compact label={`Ring ${r.fromName}`} />
                  )}
                </View>
                <Text style={[styles.needWhere, strong && styles.onStrongSoft]}>
                  {placeName(r.place)} · {ago(r.createdAt, now)}
                </Text>
              </View>
              {r.note && <Text style={styles.note}>{quoted(r.note)}</Text>}
              {r.helperNames.length > 0 && (
                <View style={styles.nameRow}>
                  {r.helperUids.map((u, i) => face(u, r.helperNames[i] ?? '?', 28))}
                  <Text style={[styles.detail, styles.flex]}>
                    {partial(r)
                      ? offer
                        ? `Har allerede ${fromWhom(r)}`
                        : `${takersText(r)} allerede`
                      : `${helpersText(r.helperNames)}, trenger ${r.helpersNeeded - r.helperUids.length} til`}
                  </Text>
                </View>
              )}
              {quiet && (
                <Text style={styles.detail}>Du er Opptatt. Svar bare hvis du kan gå nå.</Text>
              )}
              {general ? (
                <BigButton
                  title="Ja, trenger hjelp"
                  onPress={() => onAskMember(r.fromUid, r.fromName)}
                />
              ) : (
                replies(
                  r,
                  offer || r.kind === 'pasienter' || r.kind === 'dips'
                    ? []
                    : QUICK_COME.map((label) => ({ label, onPress: () => accept(r, label) })),
                  partial(r) && (r.left ?? 0) > 1 ? (
                    takeButtons(r, quiet)
                  ) : (
                    <BigButton
                      title={
                        offer
                          ? partial(r)
                            ? 'Ja, ta 1 av mine'
                            : 'Ja, ta mine pasienter'
                          : (r.kind === 'pasienter' || r.kind === 'dips') && partial(r)
                            ? 'Jeg tar pasienten'
                            : 'Jeg kommer'
                      }
                      variant={quiet ? 'secondary' : undefined}
                      busy={busy === r.id}
                      onPress={() => accept(r)}
                    />
                  ),
                )
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Kan ikke nå: skjul ${offer ? 'tilbudet' : 'forespørselen'} fra ${r.fromName}`}
                onPress={() => onHide(r.id)}
                style={({ pressed }) => [
                  styles.linkButton,
                  styles.center,
                  pressed && { opacity: 0.6 },
                ]}>
                <Text style={[styles.hideText, strong && styles.hideOnStrong]}>
                  {offer || general ? 'Trenger ikke nå – skjul' : 'Kan ikke nå – skjul'}
                </Text>
              </Pressable>
              {isAdmin &&
                (confirmDelete === r.id ? (
                  <View style={[styles.adminRow, styles.center]}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setConfirmDelete(null);
                        deleteRequest(team, r.id).catch(() => {});
                      }}
                      style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
                      <Text
                        style={[styles.hideText, strong ? styles.hideOnStrong : styles.deleteText]}>
                        Ja, slett for alle
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setConfirmDelete(null)}
                      style={({ pressed }) => [styles.linkButton, pressed && { opacity: 0.6 }]}>
                      <Text style={[styles.hideText, strong && styles.hideOnStrong]}>Avbryt</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Admin: slett forespørselen fra ${r.fromName} for alle`}
                    onPress={() => setConfirmDelete(r.id)}
                    style={({ pressed }) => [
                      styles.linkButton,
                      styles.center,
                      pressed && { opacity: 0.6 },
                    ]}>
                    <Text style={[styles.hideText, strong && styles.hideOnStrong]}>
                      Slett for alle (admin)
                    </Text>
                  </Pressable>
                ))}
            </View>
          );
        },
      )}
      {open.length > MAX_OPEN_SHOWN && !(offDuty && !showWhileOff) && (
        <Pressable
          accessibilityRole="button"
          aria-expanded={showAllOpen}
          onPress={() => setShowAllOpen((v) => !v)}
          style={({ pressed }) => [styles.moreOpen, pressed && { opacity: 0.7 }]}>
          <Text style={styles.moreOpenText}>
            {showAllOpen
              ? 'Vis færre'
              : `+${open.length - MAX_OPEN_SHOWN} ${open.length - MAX_OPEN_SHOWN === 1 ? 'forespørsel' : 'forespørsler'} til ▾`}
          </Text>
        </Pressable>
      )}
      {hiddenCount > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={onShowHidden}
          style={({ pressed }) => [styles.hiddenRow, pressed && { opacity: 0.7 }]}>
          <Text style={styles.hiddenText}>
            {hiddenCount === 1 ? '1 skjult forespørsel' : `${hiddenCount} skjulte forespørsler`} ·{' '}
            <Text style={styles.hiddenLink}>Vis igjen</Text>
          </Text>
        </Pressable>
      )}

      {/* «Tilby hjelp» over «Be om hjelp» (skisse F, Rikard 10. des). */}
      {!offDuty && !confirm && !askTarget && !offering && (
        <View style={styles.askBox}>
          <Text style={styles.heading} accessibilityRole="header">
            Tilby hjelp
          </Text>
          {offerForm ? offerFormCard(offerForm) : offerButton()}
        </View>
      )}

      {askBlock(askCompact)}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  moreOpen: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  moreOpenText: { ...font.heading, color: colors.link, textAlign: 'center' },
  notice: { ...font.body, color: colors.danger },
  askBox: { gap: 10 },
  heading: { ...font.title, color: colors.heading },
  headingCount: { ...font.body, fontWeight: '700', color: colors.text3 },
  linkButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  linkText: { ...font.body, fontWeight: '700', color: colors.link },
  hideText: { ...font.body, fontWeight: '700', color: colors.muted },
  hideOnStrong: { color: colors.onUrgentCard },
  deleteText: { color: colors.danger },
  adminRow: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  hiddenRow: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  hiddenText: { ...font.body, color: colors.muted },
  hiddenLink: { fontWeight: '800', color: colors.link },
  startCard: { borderWidth: 2, borderColor: colors.greenSolid },
  startButton: {
    minHeight: 72,
    borderRadius: radius.lg,
    backgroundColor: colors.greenSolid,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    ...shadow,
  },
  startText: { color: colors.onPrimary, ...font.heading, textAlign: 'center' },
  sendButton: {
    minHeight: 64,
    borderRadius: radius.md,
    backgroundColor: HELP_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sendText: { color: '#FFFFFF', ...font.heading, textAlign: 'center' },
  disabled: { opacity: 0.45 },
  placeHint: { ...font.body, fontWeight: '600', color: colors.text },
  offerHint: { ...font.small, color: colors.muted },
  offerHintProblem: { color: colors.danger, fontWeight: '700' },
  // «Hvor?» og «Til hvem?» er like seksjoner skilt med en strek, ikke bokser i kortet
  // (Rikard 10. des: «litt rart» med boks i boks og ulike knapper).
  choiceBox: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  choiceRowClosed: {
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
  },
  choiceLabel: { ...font.body, fontWeight: '700', color: colors.text },
  choiceValue: { ...font.body, fontWeight: '700', color: colors.text, flex: 1, textAlign: 'right' },
  choiceClose: { ...font.small, fontWeight: '700', color: colors.link },
  choiceBody: { gap: 8 },
  roomPick: {},
  smallLink: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  smallLinkText: { ...font.small, fontWeight: '700', color: colors.link },
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentOn: { backgroundColor: HELP_BLUE, borderColor: HELP_BLUE },
  segmentText: { ...font.body, fontWeight: '700', color: colors.text },
  segmentTextOn: { color: '#FFFFFF' },
  cardNeed: { borderColor: HELP_BLUE, borderWidth: 3, backgroundColor: colors.card },
  cardOffer: {
    borderColor: colors.successBorder,
    borderWidth: 2,
    backgroundColor: colors.greenSoft,
  },
  offerLabel: { color: colors.green },
  // Samme form som hjelpeflisene (hjørner, høyde, ikon), Rikard 11. des.
  offerButton: {
    minHeight: 72,
    borderRadius: radius.md,
    backgroundColor: colors.greenSolid,
    paddingLeft: 10,
    paddingRight: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  offerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerText: { ...font.heading, fontWeight: '800', color: '#FFFFFF' },
  offerSub: { ...font.small, color: fixedColors.onGreenSoft },
  offerArrow: { color: '#FFFFFF', fontSize: 28, fontWeight: '700' },
  canTakeHint: {
    ...font.body,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.greenTint,
    padding: 8,
    borderRadius: 8,
  },
  cardQuiet: { borderColor: colors.borderStrong, borderWidth: 1.5 },
  cardStrong: {
    borderColor: colors.urgent,
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: colors.urgentCard,
  },
  needHead: {
    marginTop: -16,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 4,
    backgroundColor: colors.urgent,
  },
  needHeadPlain: { gap: 10 },
  onStrong: { color: colors.onUrgent },
  onStrongSoft: { color: colors.onUrgent },
  center: { alignItems: 'center' },
  needLabel: { ...font.small, fontWeight: '700', letterSpacing: 0.6, color: colors.link },
  needWhere: { ...font.body, color: colors.text2 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  takeBox: { gap: 6 },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  undoText: { ...font.body, fontWeight: '700', color: colors.text },
  undoButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoButtonText: { ...font.body, fontWeight: '700', color: '#FFFFFF' },
  // Samme kort som hjelpetypene over (skygge, ingen kant, samme ikon), så linja flukter (Rikard 10. des).
  takeLabel: { ...font.body, fontWeight: '700', color: colors.text },
  takeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  take: {
    flexGrow: 1,
    minWidth: 64,
    // Like høy som «Svar» ved siden av (Rikard 11. des).
    minHeight: 56,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: HELP_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  takeQuiet: { backgroundColor: colors.card, borderWidth: 2, borderColor: colors.borderStrong },
  takeText: { ...font.heading, color: '#FFFFFF' },
  takeTextQuiet: { color: colors.text },
  number: {
    minWidth: 56,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberOn: { backgroundColor: HELP_BLUE, borderColor: HELP_BLUE },
  numberText: { ...font.heading, color: colors.text },
  numberTextOn: { color: '#FFFFFF' },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    padding: 16,
    gap: 10,
    backgroundColor: colors.card,
    ...shadow,
  },
  cardWaiting: { borderColor: colors.warningBorder, backgroundColor: colors.amberSoft },
  cardDone: { borderColor: colors.successBorder, backgroundColor: colors.greenSoft },
  cardChoose: { borderColor: colors.border, backgroundColor: colors.card },
  bigLine: { ...font.title, color: colors.text },
  tag: {
    alignSelf: 'flex-start',
    ...font.small,
    fontWeight: '700',
    color: colors.link,
    backgroundColor: colors.helpSoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.input,
  },
  toggleOn: { borderColor: colors.help, backgroundColor: colors.helpSoft },
  toggleBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBoxOn: { backgroundColor: colors.help, borderColor: colors.help },
  toggleCheck: { color: '#FFFFFF', ...font.body, fontWeight: '700' },
  toggleTitle: { ...font.body, fontWeight: '700', color: colors.text },
  toggleSub: { ...font.small, color: colors.muted },
  detail: { ...font.body, color: colors.muted },
  note: { ...font.heading, fontStyle: 'italic', color: colors.text },
  warning: {
    ...font.body,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.warningBg,
    padding: 8,
    borderRadius: 8,
  },
  input: {
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...font.body,
    backgroundColor: colors.card,
    color: colors.text,
    textAlignVertical: 'top',
  },
  counter: { ...font.small, color: colors.muted },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  flex: { flex: 1 },
  calls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileCard: {
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 14,
    gap: 10,
  },
  kind: {
    flexGrow: 1,
    flexBasis: '45%',
    // Under ca. 340 px innvendig bredde (smal telefon, stor skrift) blir det én kolonne.
    minWidth: 150,
    minHeight: 72,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  kindPressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  kindIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kindText: { ...font.body, fontWeight: '700', flexShrink: 1 },
  // Kompakt: tre i bredden, ikon over teksten.
  tileCardCompact: { padding: 10, gap: 8 },
  kindCompact: {
    flexBasis: '30%',
    minWidth: 92,
    minHeight: 64,
    flexDirection: 'column',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  kindIconCompact: { width: 30, height: 30, borderRadius: 15 },
  kindTextCompact: { ...font.small, fontWeight: '700', textAlign: 'center' },
});
