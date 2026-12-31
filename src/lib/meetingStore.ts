// Faste teammøter i Firestore (Rikard 11. des). Logikken ligger i meetings.ts.
// Møter: `teams/{team}/meetings/{id}` (bare admin skriver). «Jeg deltar ikke»:
// `teams/{team}/meetingSkips/{uid}_{møte}`. «Avlys denne gangen»:
// `teams/{team}/meetingCancels/{møte}_{dag}`. Alle er små, så vi lytter på alt.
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
import { sendChat } from './chatStore';
import { reportListenError } from './connection';
import { db } from './firebaseApp';
import {
  cancelAnnouncement,
  cancelId,
  newMeetingId,
  skipId,
  sortMeetings,
  toCancel,
  toMeeting,
  toSkip,
  uncancelAnnouncement,
  type Meeting,
  type MeetingCancel,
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

/** Avlyste teammøter (få dokumenter, gamle slettes). */
export function useMeetingCancels(team: string): MeetingCancel[] {
  const [list, setList] = useState<MeetingCancel[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'meetingCancels'),
        (snap) =>
          setList(
            snap.docs
              .map((d) => toCancel(d.id, d.data()))
              .filter((c): c is MeetingCancel => c !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

type Who = { team: string; uid: string; name: string };

/** «Avlys denne gangen»: gjelder hele teamet den dagen. `announce` = si fra i chatten (Rikard 31. des). */
export async function cancelMeeting(who: Who, m: Meeting, day: string, announce: boolean) {
  await setDoc(doc(db, 'teams', who.team, 'meetingCancels', cancelId(m.id, day)), {
    meeting: m.id,
    day,
    uid: who.uid,
    name: who.name,
    ...(announce ? {} : { quiet: true }),
    createdAt: serverTimestamp(),
  });
  if (announce) await sendChat(who, { text: cancelAnnouncement(m, day) }).catch(() => {});
}

/** «Møtet går likevel»: angrer avlysningen, og sier fra i chatten hvis avlysningen gjorde det. */
export async function uncancelMeeting(who: Who, m: Meeting, c: MeetingCancel) {
  await removeCancel(who.team, c.id);
  if (!c.quiet) await sendChat(who, { text: uncancelAnnouncement(m, c.day) }).catch(() => {});
}

export function removeCancel(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'meetingCancels', id));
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
