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

import type { HelpKind } from '@/config/helpKinds';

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
  createdAt: Date;
  workDay: string;
  state: RequestState;
  acceptedByUid?: string;
  acceptedByName?: string;
  acceptedAt?: Date;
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
    createdAt: toDate(d.createdAt) ?? new Date(),
    workDay: String(d.workDay ?? ''),
    state: (d.state as RequestState) ?? 'closed',
    acceptedByUid: d.acceptedByUid ? String(d.acceptedByUid) : undefined,
    acceptedByName: d.acceptedByName ? String(d.acceptedByName) : undefined,
    acceptedAt: toDate(d.acceptedAt),
  };
}

const requestsCol = (team: string) => collection(db, 'teams', team, 'requests');

/** Dagens forespørsler, live. Gamle dager hentes ikke (nattlig nullstilling). */
export function useTodaysRequests(team: string, today: string): HelpRequest[] {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  useEffect(() => {
    const q = query(requestsCol(team), where('workDay', '==', today));
    return onSnapshot(
      q,
      (snap) => setRequests(snap.docs.map(toRequest)),
      () => setRequests([]),
    );
  }, [team, today]);
  return requests;
}

/** Deler forespørslene opp i det hovedskjermen viser. Ren funksjon, testes i tests/requests.test.ts. */
export function splitRequests(requests: HelpRequest[], myUid: string) {
  const byTime = [...requests].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return {
    /** Min egen forespørsel som ikke er avsluttet (den nyeste). */
    mine: byTime.filter((r) => r.fromUid === myUid && r.state !== 'closed').pop() ?? null,
    /** Andres åpne forespørsler, eldste først: de som har ventet lengst står øverst. */
    open: byTime.filter((r) => r.fromUid !== myUid && r.state === 'open'),
    /** Forespørsler jeg har sagt «Jeg kommer» til, som ikke er avsluttet. */
    helping: byTime.filter((r) => r.acceptedByUid === myUid && r.state === 'accepted'),
  };
}

export function sendRequest(
  team: string,
  uid: string,
  fromName: string,
  place: string,
  kind: HelpKind,
  count?: number,
) {
  return addDoc(requestsCol(team), {
    fromUid: uid,
    fromName,
    place,
    kind,
    ...(kind === 'pasienter' && count ? { count } : {}),
    createdAt: serverTimestamp(),
    workDay: workDayFor(),
    state: 'open',
  });
}

/**
 * «Jeg kommer». Transaksjon, så bare én kan ta forespørselen.
 * Gir `false` hvis noen andre kom først (eller den er avsluttet).
 */
export async function acceptRequest(team: string, id: string, uid: string, name: string) {
  const ref = doc(db, 'teams', team, 'requests', id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists() || snap.data().state !== 'open') return false;
    tx.update(ref, {
      state: 'accepted',
      acceptedByUid: uid,
      acceptedByName: name,
      acceptedAt: serverTimestamp(),
    });
    return true;
  });
}

export function closeRequest(team: string, id: string) {
  return updateDoc(doc(db, 'teams', team, 'requests', id), { state: 'closed' });
}
