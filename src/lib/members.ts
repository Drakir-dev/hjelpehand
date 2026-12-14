// Lesing og skriving av medlemmer. Skriver bare når brukeren trykker (aldri i løkke).
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { reportFromCache, reportListenError } from './connection';
import { db } from './firebaseApp';
import { MAX_NAME_LENGTH } from './team';
import { workDayFor, type Status } from './workDay';

export type Member = {
  uid: string;
  displayName: string;
  status: Status;
  place: string;
  workDay: string;
  updatedAt: Date;
  joinedAt: Date;
  /** Frivillig, uten mellomrom. */
  phone?: string;
  /** «Kan ta X pasienter» (1–6), merke i kollegalisten. Nullstilles ved ny arbeidsdag. */
  canTake?: number;
  /** «Kan hjelpe» (Rikard 9. des): ledig til å hjelpe med noe. Nullstilles ved ny arbeidsdag. */
  canHelp?: boolean;
  /** Egen farge på rundingen (Rikard 10. des), id fra PERSON_COLORS. */
  color?: string;
  /** Ny som venter på at admin godtar (gjennomgang 10. des). Vises ikke for teamet. */
  pending?: boolean;
};

function toDate(value: unknown): Date {
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  return new Date();
}

function toMember(snap: DocumentSnapshot): Member | null {
  if (!snap.exists()) return null;
  // «estimate»: egne endringer vises med en gang, før servertiden er kommet tilbake.
  const d = snap.data({ serverTimestamps: 'estimate' });
  return {
    uid: snap.id,
    displayName: String(d.displayName ?? ''),
    status: d.status as Status,
    place: String(d.place ?? 'annet'),
    workDay: String(d.workDay ?? ''),
    updatedAt: toDate(d.updatedAt),
    joinedAt: toDate(d.joinedAt),
    phone: typeof d.phone === 'string' && d.phone ? d.phone : undefined,
    canTake: typeof d.canTake === 'number' && d.canTake > 0 ? d.canTake : undefined,
    canHelp: d.canHelp === true ? true : undefined,
    color: typeof d.color === 'string' && d.color ? d.color : undefined,
    pending: d.pending === true ? true : undefined,
  };
}

const memberRef = (team: string, uid: string) => doc(db, 'teams', team, 'members', uid);

/** Mitt eget medlemsdokument, live. `undefined` = laster, `null` = finnes ikke (forlatt). */
export function useMyMember(team: string, uid: string): Member | null | undefined {
  const [me, setMe] = useState<Member | null | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        memberRef(team, uid),
        (snap) => setMe(toMember(snap)),
        // Feil betyr ikke at jeg har forlatt teamet: vis feilmelding, ikke Velkommen.
        reportListenError,
      ),
    [team, uid],
  );
  return me;
}

/** Alle i teamet, live (teamet er lite, 5–15 personer). Gammel arbeidsdag vises som Ikke på jobb. */
export function useAllMembers(team: string): Member[] {
  const [members, setMembers] = useState<Member[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'members'),
        // Metadata sier fra når vi mister eller får kontakt med serveren (koster ingen lesing).
        { includeMetadataChanges: true },
        (snap) => {
          reportFromCache(snap.metadata.fromCache);
          setMembers(snap.docs.map(toMember).filter((m): m is Member => m !== null));
        },
        reportListenError,
      ),
    [team],
  );
  return members;
}

export function setMyStatus(team: string, uid: string, status: Status) {
  return updateDoc(memberRef(team, uid), {
    status,
    // Tilbud om hjelp gjelder bare mens jeg er Ledig (Rikard 14. des): merket fjernes i samme skriv.
    ...(status !== 'ledig' ? { canTake: deleteField(), canHelp: deleteField() } : {}),
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

export function setMyPlace(team: string, uid: string, place: string) {
  return updateDoc(memberRef(team, uid), {
    place,
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

export function renameMe(team: string, uid: string, name: string) {
  return updateDoc(memberRef(team, uid), {
    displayName: name.trim().slice(0, MAX_NAME_LENGTH),
    updatedAt: serverTimestamp(),
  });
}

/** Lagrer eller fjerner (tom tekst) mitt telefonnummer. */
export function setMyPhone(team: string, uid: string, phone: string) {
  return updateDoc(memberRef(team, uid), {
    phone: phone ? phone : deleteField(),
    updatedAt: serverTimestamp(),
  });
}

/** Egen farge på rundingen (Rikard 10. des). Én skriving per trykk. */
export function setMyColor(team: string, uid: string, color: string) {
  return updateDoc(memberRef(team, uid), {
    color,
    updatedAt: serverTimestamp(),
  });
}

/** «Kan ta X pasienter»: setter (1–6) eller fjerner (null) merket mitt. */
export function setMyCanTake(team: string, uid: string, count: number | null) {
  return updateDoc(memberRef(team, uid), {
    canTake: count ? count : deleteField(),
    // Ett merke om gangen: «Kan ta X» erstatter «Kan hjelpe».
    ...(count ? { canHelp: deleteField() } : {}),
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

/** «Kan hjelpe» (Rikard 9. des): setter eller fjerner merket. Erstatter «Kan ta X». */
export function setMyCanHelp(team: string, uid: string, on: boolean) {
  return updateDoc(memberRef(team, uid), {
    canHelp: on ? true : deleteField(),
    ...(on ? { canTake: deleteField() } : {}),
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

/** Tilbudet mitt er utløpt (Rikard 14. des): fjern merket «Kan hjelpe»/«Kan ta X». */
export function clearMyCanHelp(team: string, uid: string) {
  return updateDoc(memberRef(team, uid), {
    canTake: deleteField(),
    canHelp: deleteField(),
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

/** Nattlig nullstilling: ny arbeidsdag → Ikke på jobb. */
export function resetForNewDay(team: string, uid: string) {
  return updateDoc(memberRef(team, uid), {
    status: 'ikke_pa_jobb',
    canTake: deleteField(),
    canHelp: deleteField(),
    workDay: workDayFor(),
    updatedAt: serverTimestamp(),
  });
}

// ---------- Godkjenning og sperring (gjennomgang 10. des) ----------

/** Admin godtar en ny kollega. */
export function approveMember(team: string, uid: string) {
  return updateDoc(memberRef(team, uid), { pending: deleteField() });
}

/** Admin sperrer en bruker (kan ikke bli med igjen fra samme telefon) og fjerner den. */
export async function blockMember(team: string, uid: string, name: string) {
  await setDoc(doc(db, 'teams', team, 'blocked', uid), {
    name: name.slice(0, 30),
    at: serverTimestamp(),
  });
  await deleteDoc(doc(db, 'teams', team, 'pushSubs', uid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', team, 'recovery', uid)).catch(() => {});
  await deleteDoc(memberRef(team, uid));
}

export function unblockMember(team: string, uid: string) {
  return deleteDoc(doc(db, 'teams', team, 'blocked', uid));
}

export type Blocked = { uid: string; name: string };

/** Sperrede brukere. Bare for admin (andre får ikke lese). */
export function useBlocked(team: string, enabled: boolean): Blocked[] {
  const [list, setList] = useState<Blocked[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      collection(db, 'teams', team, 'blocked'),
      (snap) => setList(snap.docs.map((d) => ({ uid: d.id, name: String(d.data().name ?? '') }))),
      reportListenError,
    );
  }, [team, enabled]);
  return list;
}

/** Mitt eget dokument mens jeg venter på godkjenning: true = venter, false = godtatt, null = fjernet. */
export function useMyPending(team: string, uid: string): boolean | null | undefined {
  const [state, setState] = useState<boolean | null | undefined>(undefined);
  useEffect(
    () =>
      onSnapshot(
        memberRef(team, uid),
        (snap) => setState(snap.exists() ? snap.data().pending === true : null),
        () => {},
      ),
    [team, uid],
  );
  return state;
}
