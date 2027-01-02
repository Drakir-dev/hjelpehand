// Teamchat i Firestore. Logikken ligger i chat.ts.
// - Meldinger: `teams/{team}/chat/{YYYY-MM}` = { msgs: [...] }. Én lesing per måned.
// - Fravær: `teams/{team}/absences/{id}`. Få dokumenter (gamle slettes), så vi lytter på alt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  runTransaction,
  updateDoc,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';

import {
  monthOf,
  prevMonth,
  newMsgId,
  toAbsence,
  toChatMsg,
  type Absence,
  type AbsenceKind,
  type ChatKind,
  type ChatMsg,
  type ReactionId,
} from './chat';
import { reportListenError } from './connection';
import { notifyChat } from './push';
import { db } from './firebaseApp';
import { workDayFor } from './workDay';

const monthRef = (team: string, month: string) => doc(db, 'teams', team, 'chat', month);

function msgsFrom(month: string, data: Record<string, unknown> | undefined): ChatMsg[] {
  const list = Array.isArray(data?.msgs) ? (data!.msgs as unknown[]) : [];
  const reacts = (data?.reacts ?? {}) as Record<string, unknown>;
  const votes = (data?.votes ?? {}) as Record<string, unknown>;
  const ordnet = (data?.ordnet ?? {}) as Record<string, unknown>;
  return list
    .map((r, index) => {
      const id = (r as { id?: unknown } | null)?.id;
      const key = typeof id === 'string' ? id : '';
      return toChatMsg(month, r, {
        reacts: reacts[key],
        ordnet: ordnet[key],
        votes: votes[key],
        index,
      });
    })
    .filter((m): m is ChatMsg => m !== null);
}

/** Lytter på meldingene i noen måneder (f.eks. forrige og denne). */
export function useChatMonths(team: string, months: string[]): ChatMsg[] {
  const [byMonth, setByMonth] = useState<Record<string, ChatMsg[]>>({});
  const key = months.join(',');
  useEffect(() => {
    const stops = key
      .split(',')
      .filter(Boolean)
      .map((month) =>
        onSnapshot(
          monthRef(team, month),
          (snap) => setByMonth((prev) => ({ ...prev, [month]: msgsFrom(month, snap.data()) })),
          reportListenError,
        ),
      );
    return () => stops.forEach((s) => s());
  }, [team, key]);
  return key
    .split(',')
    .filter(Boolean)
    .flatMap((m) => byMonth[m] ?? []);
}

/** Henter en eldre måned én gang (søk lenger tilbake). */
export async function loadMonth(team: string, month: string): Promise<ChatMsg[]> {
  const snap = await getDoc(monthRef(team, month));
  return msgsFrom(month, snap.data());
}

type Sender = { team: string; uid: string; name: string };

/**
 * Sender en melding: legges bakerst i denne månedens liste.
 * Meldingen vises med en gang (Firestore viser den lokalt), men `done` blir først ferdig når
 * serveren har tatt imot den. Uten nett venter `done` til nettet er tilbake («Sender…»), og
 * avvises den, er meldingen ikke sendt («Ikke sendt – prøv igjen»).
 */
export function sendChatNow(
  { team, uid, name }: Sender,
  content: {
    text?: string;
    kind?: ChatKind;
    day?: string;
    sub?: string;
    re?: string;
    to?: string[];
    opts?: string[];
    /** Bilde (id i `chatImages`). Bare i vanlige meldinger. */
    img?: string;
  },
): { id: string; done: Promise<void> } {
  const msg: Record<string, unknown> = { id: newMsgId(), uid, name, at: Timestamp.now() };
  if (content.text) msg.text = content.text.trim();
  if (content.kind) msg.kind = content.kind;
  if (content.day) msg.day = content.day;
  if (content.sub) msg.sub = content.sub;
  if (content.re && !content.kind) msg.re = content.re;
  if (content.to?.length && !content.kind) msg.to = content.to;
  if (content.img && !content.kind) msg.img = content.img;
  if (content.kind === 'avstemning' && content.opts) msg.opts = content.opts.map((o) => o.trim());
  const month = monthOf(workDayFor());
  const id = msg.id as string;
  const done = setDoc(monthRef(team, month), { msgs: arrayUnion(msg) }, { merge: true }).then(() =>
    notifyChat(team, { type: 'msg', month, id }),
  );
  return { id, done };
}

/** Som `sendChatNow`, men venter til meldingen er sendt. */
export function sendChat(
  sender: Sender,
  content: {
    text?: string;
    kind?: ChatKind;
    day?: string;
    sub?: string;
    re?: string;
    opts?: string[];
  },
) {
  return sendChatNow(sender, content).done;
}

/** Min stemme i en avstemning (plassen til valget, null = fjern). Gir ikke varsel. */
export function voteInPoll(team: string, uid: string, msg: ChatMsg, choice: number | null) {
  return updateDoc(monthRef(team, msg.month), {
    [`votes.${msg.id}.${uid}`]: choice ?? deleteField(),
    // Reglene trenger å vite hvilken avstemning som endres.
    voteMsg: msg.id,
  });
}

/** Min reaksjon på en melding (null = fjern). Gir ikke varsel. */
export function reactToMsg(team: string, uid: string, msg: ChatMsg, r: ReactionId | null) {
  return updateDoc(monthRef(team, msg.month), {
    [`reacts.${msg.id}.${uid}`]: r ?? deleteField(),
    // Reglene trenger å vite hvilken melding som endres.
    reactMsg: msg.id,
  });
}

/** «Ordnet ✅» på et vaktbytte (eier eller admin). `index` = plassen i månedens liste. */
export function setOrdnet(team: string, msg: ChatMsg, done: boolean) {
  return updateDoc(monthRef(team, msg.month), {
    [`ordnet.${msg.id}`]: done ? true : deleteField(),
    // Reglene sjekker eier og type på meldingen på denne plassen.
    ordnetAt: msg.index ?? -1,
  });
}

/** Min reaksjon på et fravær (f.eks. ❤️ på «Syk»). Gir ikke varsel. */
export function reactToAbsence(team: string, uid: string, abs: Absence, r: ReactionId | null) {
  return updateDoc(doc(db, 'teams', team, 'absences', abs.id), {
    [`reacts.${uid}`]: r ?? deleteField(),
  });
}

/** Sletter én melding (egen, eller alle hvis admin). */
/**
 * Endrer teksten i en egen melding (Rikard 11. des). Hele månedslisten skrives tilbake med
 * meldingen byttet ut på samme plass; `editAt` sier hvilken plass, så reglene kan sjekke den.
 * Gjøres i en transaksjon, så meldinger som kommer samtidig ikke går tapt.
 */
export async function editChat(team: string, msg: ChatMsg, text: string) {
  const ref = monthRef(team, msg.month);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const list = (snap.data()?.msgs ?? []) as Record<string, unknown>[];
    const i = list.findIndex((m) => m && m.id === msg.id);
    if (i < 0) throw new Error('Meldingen finnes ikke lenger.');
    const next = list.slice();
    next[i] = { ...list[i], text: text.trim(), edited: true };
    tx.update(ref, { msgs: next, editAt: i });
  });
}

/**
 * Bytter teksten i en egen melding som har nøyaktig `oldText` (denne og forrige måned), og
 * merker den «endret». Brukes når et arrangement endres: den opprinnelige «📌 …»-meldingen
 * oppdateres i stedet for at det kommer en ny melding (Rikard 11. des: «for mye info»).
 * Gir `false` når meldingen ikke finnes (f.eks. eldre, slettet eller lagt inn av en annen).
 */
export async function replaceOwnChatText(
  team: string,
  uid: string,
  oldText: string,
  text: string,
): Promise<boolean> {
  const month = monthOf(workDayFor());
  for (const m of [month, prevMonth(month)]) {
    const ref = monthRef(team, m);
    const found = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const list = (snap.data()?.msgs ?? []) as Record<string, unknown>[];
      let i = -1;
      for (let k = list.length - 1; k >= 0; k--) {
        const x = list[k];
        if (x && x.uid === uid && !x.kind && x.text === oldText) {
          i = k;
          break;
        }
      }
      if (i < 0) return false;
      const next = list.slice();
      next[i] = { ...list[i], text: text.trim(), edited: true };
      tx.update(ref, { msgs: next, editAt: i });
      return true;
    });
    if (found) return true;
  }
  return false;
}

export function deleteChat(team: string, msg: ChatMsg) {
  return updateDoc(monthRef(team, msg.month), { msgs: arrayRemove(msg.raw) });
}

export function useAbsences(team: string): Absence[] {
  const [list, setList] = useState<Absence[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'absences'),
        (snap) =>
          setList(
            snap.docs
              .map((d) => toAbsence(d.id, d.data({ serverTimestamps: 'estimate' })))
              .filter((a): a is Absence => a !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

export async function addAbsence(
  { team, uid, name }: Sender,
  a: {
    kind: AbsenceKind;
    sub?: string;
    from: string;
    to: string;
    note?: string;
    /** Bare i Plan: ingen melding i chatten og ingen varsel. */
    quiet?: boolean;
  },
) {
  const data: Record<string, unknown> = {
    uid,
    name,
    kind: a.kind,
    from: a.from,
    to: a.to < a.from ? a.from : a.to,
    createdAt: serverTimestamp(),
  };
  if (a.kind === 'fravaer') data.sub = a.sub ?? 'annet';
  if (a.note?.trim()) data.note = a.note.trim();
  const quiet = a.kind === 'fravaer' && a.quiet === true;
  if (quiet) data.quiet = true;
  const ref = await addDoc(collection(db, 'teams', team, 'absences'), data);
  if (!quiet) notifyChat(team, { type: 'abs', id: ref.id });
}

/**
 * Endrer type og datoer på eget fravær (eller som admin). Rikard 11. des: redigere i stedet
 * for å slette og lage nytt. Meldingen i chatten viser de nye datoene av seg selv.
 */
export function updateAbsence(
  team: string,
  id: string,
  a: { kind: AbsenceKind; sub?: string; from: string; to: string; quiet?: boolean },
) {
  return updateDoc(doc(db, 'teams', team, 'absences', id), {
    kind: a.kind,
    sub: a.kind === 'fravaer' ? (a.sub ?? 'annet') : deleteField(),
    from: a.from,
    to: a.to < a.from ? a.from : a.to,
    quiet: a.kind === 'fravaer' && a.quiet ? true : deleteField(),
    editedAt: serverTimestamp(),
  });
}

export function removeAbsence(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'absences', id));
}

/** Når jeg sist så chatten (lokalt på enheten), for tallet på 💬. */
export function useChatSeen(team: string, uid: string) {
  const key = `hjelpehand.chatSeen.${team}.${uid}`;
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((v) => setSeen(v ? Number(v) || 0 : Date.now()))
      .catch(() => setSeen(Date.now()));
  }, [key]);
  const markSeen = useCallback(() => {
    const t = Date.now();
    setSeen(t);
    AsyncStorage.setItem(key, String(t)).catch(() => {});
  }, [key]);
  return { seen, markSeen };
}

/**
 * «Sett av N» (Rikard 10. des): når hver i teamet sist hadde chatten åpen (servertid).
 * Lyttes på bare mens chatten er åpen.
 */
export function useChatSeenBy(team: string): Record<string, Date> {
  const [seen, setSeenBy] = useState<Record<string, Date>>({});
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'chatSeen'),
        (snap) => {
          const out: Record<string, Date> = {};
          for (const d of snap.docs) {
            const at = d.data({ serverTimestamps: 'estimate' }).at;
            if (at instanceof Timestamp) out[d.id] = at.toDate();
          }
          setSeenBy(out);
        },
        reportListenError,
      ),
    [team],
  );
  return seen;
}

/** Lagrer at jeg har sett chatten nå. Én skriving, bare når det er noe nytt å si fra om. */
export function markChatSeenBy(team: string, uid: string): Promise<void> {
  return setDoc(doc(db, 'teams', team, 'chatSeen', uid), { at: serverTimestamp() });
}
