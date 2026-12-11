// Faste teammøter i Firestore (Rikard 11. des). Logikken ligger i meetings.ts.
// Møter: `teams/{team}/meetings/{id}` (bare admin skriver). «Jeg deltar ikke»:
// `teams/{team}/meetingSkips/{uid}_{møte}`. Begge er små, så vi lytter på alt.
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { DEFAULT_MEETINGS } from '../config/meetings';
import { reportListenError } from './connection';
import { db } from './firebaseApp';
import {
  newMeetingId,
  skipId,
  sortMeetings,
  toMeeting,
  toSkip,
  type Meeting,
  type MeetingSkip,
} from './meetings';

export function useTeamMeetings(team: string): Meeting[] {
  const [list, setList] = useState<Meeting[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'meetings'),
        (snap) =>
          setList(
            sortMeetings(
              snap.docs
                .map((d) => toMeeting(d.id, d.data()))
                .filter((m): m is Meeting => m !== null),
            ),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

export function useMeetingSkips(team: string): MeetingSkip[] {
  const [list, setList] = useState<MeetingSkip[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'meetingSkips'),
        (snap) =>
          setList(
            snap.docs.map((d) => toSkip(d.data())).filter((s): s is MeetingSkip => s !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

export type MeetingInput = Omit<Meeting, 'id'>;

function fields(m: MeetingInput) {
  return { name: m.name.trim(), weekday: m.weekday, start: m.start, minutes: m.minutes };
}

/** Nytt møte (bare admin). */
export async function addMeeting(team: string, uid: string, m: MeetingInput, id = newMeetingId()) {
  const data: Record<string, unknown> = { ...fields(m), by: uid, createdAt: serverTimestamp() };
  if (m.place) data.place = m.place;
  await setDoc(doc(db, 'teams', team, 'meetings', id), data);
}

/** Endre et møte (bare admin). Endringen gjelder alle som ikke har sin egen versjon. */
export async function updateMeeting(team: string, uid: string, id: string, m: MeetingInput) {
  await updateDoc(doc(db, 'teams', team, 'meetings', id), {
    ...fields(m),
    place: m.place ? m.place : deleteField(),
    by: uid,
    editedAt: serverTimestamp(),
  });
}

export function removeMeeting(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'meetings', id));
}

/** Legg inn startforslagene (Fagmøte, Sektormøte, Seksjonsmøte) med ett trykk. */
export async function addDefaultMeetings(team: string, uid: string) {
  const batch = writeBatch(db);
  for (const m of DEFAULT_MEETINGS) {
    batch.set(doc(db, 'teams', team, 'meetings', m.id), {
      ...fields(m),
      ...(m.place ? { place: m.place } : {}),
      by: uid,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

/** «Jeg deltar ikke»: møtet forsvinner bare hos meg. */
export function skipMeeting(team: string, uid: string, meeting: string) {
  return setDoc(doc(db, 'teams', team, 'meetingSkips', skipId(uid, meeting)), {
    uid,
    meeting,
    createdAt: serverTimestamp(),
  });
}

/** «Delta likevel». */
export function unskipMeeting(team: string, uid: string, meeting: string) {
  return deleteDoc(doc(db, 'teams', team, 'meetingSkips', skipId(uid, meeting)));
}
