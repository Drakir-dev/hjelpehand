// Hjelpeforespørsler: «Be om hjelp», «Jeg kommer» og «Avslutt».
// Skriver bare når noen trykker. Leser bare dagens arbeidsdag.
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { MAX_NOTE_LENGTH, NOTE_KINDS, type HelpKind } from '../config/helpKinds';

import { reportListenError } from './connection';
import { db } from './firebaseApp';
import { workDayFor } from './workDay';

export type RequestState = 'open' | 'accepted' | 'closed';

export type HelpRequest = {
  id: string;
  fromUid: string;
  fromName: string;
  place: string;
  kind: string;
  /** Antall pasienter for «Ta pasienter». */
  count?: number;
  /** Frivillig kort tekst ved «Spørsmål» og «Annet». */
  note?: string;
  /** Direkte til én kollega («Spør»). */
  toUid?: string;
  toName?: string;
  /** Varsle alle på jobb, ikke bare de som er Ledig. */
  notifyAll?: boolean;
  createdAt: Date;
  workDay: string;
  state: RequestState;
  /** Hvor mange hjelpere som trengs (1, eller 2–4 ved «Tung pasient»). */
  helpersNeeded: number;
  /** De som har trykket «Jeg kommer», i rekkefølge. */
  helperUids: string[];
  helperNames: string[];
};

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
    ...(kind === 'pasienter' && count ? { count } : {}),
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
 */
export async function acceptRequest(team: string, id: string, uid: string, name: string) {
  const ref = doc(db, 'teams', team, 'requests', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const d = snap.data();
    const uids: string[] = Array.isArray(d.helperUids) ? d.helperUids : [];
    const names: string[] = Array.isArray(d.helperNames) ? d.helperNames : [];
    const needed = typeof d.helpersNeeded === 'number' ? d.helpersNeeded : 1;
    if (d.state !== 'open' || uids.includes(uid) || uids.length >= needed) return false;
    const helperUids = [...uids, uid];
    tx.update(ref, {
      helperUids,
      helperNames: [...names, name],
      state: helperUids.length >= needed ? 'accepted' : 'open',
    });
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
