// Teamkalender i Firestore. Logikken ligger i calendar.ts.
// Hendelser: `teams/{team}/events/{id}`. Få dokumenter (gamle slettes), så vi lytter på alt.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { eventAnnouncement, toEvent, type TeamEvent } from './calendar';
import { sendChat } from './chatStore';
import { reportListenError } from './connection';
import { db } from './firebaseApp';

export function useTeamEvents(team: string): TeamEvent[] {
  const [list, setList] = useState<TeamEvent[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'events'),
        (snap) =>
          setList(
            snap.docs.map((d) => toEvent(d.id, d.data())).filter((e): e is TeamEvent => e !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

export async function addEvent(
  { team, uid, name }: { team: string; uid: string; name: string },
  e: { title: string; day: string; start?: number; minutes?: number; to?: string },
) {
  const data: Record<string, unknown> = {
    uid,
    name,
    title: e.title.trim(),
    day: e.day,
    createdAt: serverTimestamp(),
  };
  if (e.start !== undefined) data.start = e.start;
  if (e.start !== undefined && e.minutes) data.minutes = e.minutes;
  if (e.start === undefined && e.to && e.to > e.day) data.to = e.to;
  await addDoc(collection(db, 'teams', team, 'events'), data);
}

/**
 * Legger inn et arrangement og sier fra i teamchatten («📌 Julelunsj · ons 16. des kl. 12:00»),
 * så teamet får beskjed (og varsel etter eget valg under 🔔) uten ny varsellogikk.
 */
export async function addEventAndAnnounce(
  who: { team: string; uid: string; name: string },
  e: { title: string; day: string; start?: number; minutes?: number; to?: string },
) {
  await addEvent(who, e);
  await sendChat(who, { text: eventAnnouncement(e) }).catch(() => {});
}

export function removeEvent(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'events', id));
}
