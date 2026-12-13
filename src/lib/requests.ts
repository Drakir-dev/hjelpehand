// Hjelpeforespørsler: «Be om hjelp», «Jeg kommer» og «Avslutt».
// Skriver bare når noen trykker. Leser bare dagens arbeidsdag.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { COUNT_KINDS, MAX_NOTE_LENGTH, NOTE_KINDS, type HelpKind } from '../config/helpKinds';

import { reportListenError } from './connection';
import { db } from './firebaseApp';
import { addDays } from './plan';
import { workDayFor } from './workDay';

import {
  MAX_REPLIES,
  MAX_REPLY_LENGTH,
  sameReply,
  toReplies,
  toTakes,
  type HelpRequest,
  type Reply,
  type RequestState,
} from './requestTypes';

export type { HelpRequest, Reply, RequestState } from './requestTypes';

function toDate(value: unknown): Date | undefined {
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return undefined;
}

function toRequest(snap: QueryDocumentSnapshot): HelpRequest {
  const d = snap.data({ serverTimestamps: 'estimate' });
  return {
    id: snap.id,
    fromUid: String(d.fromUid ?? ''),
    fromName: String(d.fromName ?? ''),
    place: String(d.place ?? 'annet'),
    kind: String(d.kind ?? 'annet'),
    count: typeof d.count === 'number' ? d.count : undefined,
    note: typeof d.note === 'string' && d.note ? d.note : undefined,
    toUid: typeof d.toUid === 'string' ? d.toUid : undefined,
    toName: typeof d.toName === 'string' ? d.toName : undefined,
    notifyAll: d.notifyAll === true,
    createdAt: toDate(d.createdAt) ?? new Date(),
    workDay: String(d.workDay ?? ''),
    state: (d.state as RequestState) ?? 'closed',
    helpersNeeded: typeof d.helpersNeeded === 'number' ? d.helpersNeeded : 1,
    helperUids: Array.isArray(d.helperUids) ? d.helperUids.map(String) : [],
    helperNames: Array.isArray(d.helperNames) ? d.helperNames.map(String) : [],
    replies: toReplies(d.replies),
    left: typeof d.left === 'number' ? d.left : undefined,
    takes: toTakes(d.takes),
  };
}

const requestsCol = (team: string) => collection(db, 'teams', team, 'requests');

/** Dagens forespørsler, live. Gamle dager hentes ikke (nattlig nullstilling). */
export function useTodaysRequests(team: string, today: string): HelpRequest[] {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  useEffect(() => {
    const q = query(requestsCol(team), where('workDay', '==', today));
    return onSnapshot(q, (snap) => setRequests(snap.docs.map(toRequest)), reportListenError);
  }, [team, today]);
  return requests;
}

/** Deler forespørslene opp i det hovedskjermen viser. Ren funksjon, testes i tests/requests.test.ts. */
export function splitRequests(requests: HelpRequest[], myUid: string) {
  const byTime = [...requests].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return {
    /** Min egen forespørsel som ikke er avsluttet (den nyeste). */
    mine: byTime.filter((r) => r.fromUid === myUid && r.state !== 'closed').pop() ?? null,
    /** Andres åpne forespørsler jeg ikke har svart på, eldste først (lengst ventet øverst). */
    open: byTime.filter(
      (r) =>
        r.fromUid !== myUid &&
        r.state === 'open' &&
        !r.helperUids.includes(myUid) &&
        (!r.toUid || r.toUid === myUid),
    ),
    /** Forespørsler jeg har sagt «Jeg kommer» til, som ikke er avsluttet. */
    helping: byTime.filter((r) => r.helperUids.includes(myUid) && r.state !== 'closed'),
    /** Alle forespørsler i dag jeg har sagt «Jeg kommer» til, også avsluttede. */
    helped: byTime.filter((r) => r.helperUids.includes(myUid)),
  };
}

export type SendOptions = {
  kind: HelpKind;
  count?: number;
  helpersNeeded?: number;
  note?: string;
  /** Spør én bestemt kollega. */
  to?: { uid: string; name: string };
  notifyAll?: boolean;
};

export function sendRequest(
  team: string,
  uid: string,
  fromName: string,
  place: string,
  { kind, count, helpersNeeded = 1, note, to, notifyAll }: SendOptions,
) {
  const cleanNote = note?.trim().slice(0, MAX_NOTE_LENGTH);
  return addDoc(requestsCol(team), {
    fromUid: uid,
    fromName,
    place,
    kind,
    // Antallet trekkes fra etter hvert som noen tar noen av pasientene (Rikard 9. des).
    ...(COUNT_KINDS.includes(kind) && count ? { count, left: count, takes: [] } : {}),
    ...(NOTE_KINDS.includes(kind) && cleanNote ? { note: cleanNote } : {}),
    ...(to && kind !== 'tung' ? { toUid: to.uid, toName: to.name } : {}),
    ...(notifyAll && !to ? { notifyAll: true } : {}),
    helpersNeeded: kind === 'tung' ? helpersNeeded : 1,
    helperUids: [],
    helperNames: [],
    createdAt: serverTimestamp(),
    workDay: workDayFor(),
    state: 'open',
  });
}

/**
 * «Jeg kommer». Transaksjon, så det aldri blir flere hjelpere enn det trengs.
 * Gir `false` hvis nok hjelpere alt har meldt seg (eller den er avsluttet).
 *
 * «Noen må ta pasienter» og «Kan ta X pasienter» (med `left`): `take` sier hvor mange jeg tar.
 * Antallet trekkes fra, og forespørselen står åpen til alt er tatt (Rikard 9. des). Gir `false`
 * hvis det ikke er så mange igjen lenger.
 */
export async function acceptRequest(
  team: string,
  id: string,
  uid: string,
  name: string,
  /** Frivillig kort svar i samme skriving, f.eks. «Kommer om 5 min». */
  text?: string,
  /** Hvor mange pasienter jeg tar (standard: alle som gjenstår). */
  take?: number,
) {
  const reply = text?.trim().slice(0, MAX_REPLY_LENGTH);
  const ref = doc(db, 'teams', team, 'requests', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const d = snap.data();
    const uids: string[] = Array.isArray(d.helperUids) ? d.helperUids : [];
    const names: string[] = Array.isArray(d.helperNames) ? d.helperNames : [];
    const needed = typeof d.helpersNeeded === 'number' ? d.helpersNeeded : 1;
    if (d.state !== 'open' || uids.includes(uid)) return false;
    const helperUids = [...uids, uid];
    const old: unknown[] = Array.isArray(d.replies) ? d.replies : [];
    const withReply =
      reply && old.length < MAX_REPLIES ? { replies: [...old, { uid, name, text: reply }] } : {};
    if (typeof d.left === 'number') {
      const n = take ?? d.left;
      if (!Number.isInteger(n) || n < 1 || n > d.left) return false;
      const left = d.left - n;
      tx.update(ref, {
        helperUids,
        helperNames: [...names, name],
        left,
        takes: [...(Array.isArray(d.takes) ? d.takes : []), n],
        state: left === 0 ? 'accepted' : 'open',
        ...withReply,
      });
      return true;
    }
    if (uids.length >= needed) return false;
    tx.update(ref, {
      helperUids,
      helperNames: [...names, name],
      state: helperUids.length >= needed ? 'accepted' : 'open',
      ...withReply,
    });
    return true;
  });
}

/**
 * «Angre» / «Jeg kan likevel ikke» (Rikard 9. des): tar meg ut av hjelperne. Det jeg tok legges
 * tilbake, og forespørselen blir åpen igjen. Gir `false` hvis jeg ikke er med (eller den er lukket).
 */
export async function withdrawRequest(team: string, id: string, uid: string) {
  const ref = doc(db, 'teams', team, 'requests', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const d = snap.data();
    const uids: string[] = Array.isArray(d.helperUids) ? d.helperUids : [];
    const i = uids.indexOf(uid);
    if (i < 0 || d.state === 'closed') return false;
    const without = <T>(l: T[]) => l.filter((_, j) => j !== i);
    const names: string[] = Array.isArray(d.helperNames) ? d.helperNames : [];
    const takes: number[] = Array.isArray(d.takes) ? d.takes : [];
    tx.update(ref, {
      helperUids: without(uids),
      helperNames: without(names),
      state: 'open',
      ...(typeof d.left === 'number'
        ? { left: d.left + (takes[i] ?? 0), takes: without(takes) }
        : {}),
    });
    return true;
  });
}

/**
 * Fritekstsvar under en forespørsel. Transaksjon, så svaret alltid legges bakerst.
 * Gir `false` hvis forespørselen er avsluttet eller full av svar.
 */
export async function replyToRequest(
  team: string,
  id: string,
  uid: string,
  name: string,
  text: string,
) {
  const clean = text.trim().slice(0, MAX_REPLY_LENGTH);
  if (!clean) return false;
  const ref = doc(db, 'teams', team, 'requests', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const d = snap.data();
    if (d.state === 'closed') return false;
    const old: unknown[] = Array.isArray(d.replies) ? d.replies : [];
    if (old.length >= MAX_REPLIES) return false;
    tx.update(ref, { replies: [...old, { uid, name, text: clean }] });
    return true;
  });
}

/** «Kari kommer», «Kari og Per kommer», «Kari, Per og Ola kommer». */
export function helpersText(names: string[]): string {
  if (names.length <= 1) return `${names[0] ?? ''} kommer`;
  return `${names.slice(0, -1).join(', ')} og ${names[names.length - 1]} kommer`;
}

export function closeRequest(team: string, id: string) {
  return updateDoc(doc(db, 'teams', team, 'requests', id), { state: 'closed' });
}

/** Sletter en forespørsel helt (den som spurte, eller admin). */
export function deleteRequest(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'requests', id));
}

/** Sletter ett svar (eget, eller alle for admin). Transaksjon, så bare det ene svaret forsvinner. */
export async function deleteReply(team: string, id: string, reply: Reply) {
  const ref = doc(db, 'teams', team, 'requests', id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const old: unknown[] = Array.isArray(snap.data().replies) ? snap.data().replies : [];
    const at = toReplies(old).findIndex((r) => sameReply(r, reply));
    if (at < 0) return;
    tx.update(ref, { replies: old.filter((_, i) => i !== at) });
  });
}

/**
 * Endrer teksten i et eget svar (Rikard 11. des). Transaksjon; `replyAt` sier hvilken plass i
 * listen, så reglene kan sjekke at det er mitt svar og at ingenting annet endres.
 */
export async function editReply(team: string, id: string, reply: Reply, text: string) {
  const ref = doc(db, 'teams', team, 'requests', id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Forespørselen finnes ikke lenger.');
    const old: Record<string, unknown>[] = Array.isArray(snap.data().replies)
      ? snap.data().replies
      : [];
    const at = toReplies(old).findIndex((r) => sameReply(r, reply));
    if (at < 0) throw new Error('Svaret finnes ikke lenger.');
    const next = old.slice();
    next[at] = { ...old[at], text: text.trim() };
    tx.update(ref, { replies: next, replyAt: at });
  });
}

/** Forespørsler eldre enn dette slettes (i går får stå, i tilfelle nattevakt). */
export function requestCutoff(today: string): string {
  return addDays(today, -1);
}

/**
 * Sletter gamle forespørsler (gjennomgang 10. des): egne for alle, hele teamets for admin.
 * Én gang per døgn per enhet, maks 50 lest og slettet om gangen, aldri for hvert trykk.
 */
export async function cleanupOldRequests(
  team: string,
  uid: string,
  isAdmin: boolean,
  today: string,
) {
  const key = `hjelpehand.cleanup.${team}.${uid}`;
  if ((await AsyncStorage.getItem(key).catch(() => null)) === today) return;
  await AsyncStorage.setItem(key, today).catch(() => {});
  const cutoff = requestCutoff(today);
  // Vanlige brukere henter bare egne (gjennomgang 13. des): ellers kunne 50 gamle fra andre
  // stå først i køen hver gang, så egne aldri ble slettet. Egne er få, så datoen sjekkes her
  // (to felt i samme spørring ville krevd en egen indeks).
  const snap = await getDocs(
    isAdmin
      ? query(requestsCol(team), where('workDay', '<', cutoff), limit(50))
      : query(requestsCol(team), where('fromUid', '==', uid), limit(50)),
  );
  for (const d of snap.docs) {
    if (String(d.data().workDay ?? '') < cutoff) await deleteDoc(d.ref).catch(() => {});
  }
}
