// Teamkalender i Firestore. Logikken ligger i calendar.ts.
// Hendelser: `teams/{team}/events/{id}`. Få dokumenter (gamle slettes), så vi lytter på alt.
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { eventAnnouncement, toEvent, type TeamEvent } from './calendar';
import { replaceOwnChatText, sendChat } from './chatStore';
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
 * Rikard 18. des: valgfritt med «Si fra i chatten» (på som standard); uten står det bare i kalenderen.
 */
export async function addEventAndAnnounce(
  who: { team: string; uid: string; name: string },
  e: { title: string; day: string; start?: number; minutes?: number; to?: string },
  announce = true,
) {
  await addEvent(who, e);
  if (!announce) return;
  await sendChat(who, { text: eventAnnouncement(e) }).catch(() => {});
}

export function removeEvent(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'events', id));
}

/**
 * Endrer et arrangement (Rikard 11. des: «redigere i stedet for å slette og lage nytt»).
 * Felt som ikke lenger gjelder (f.eks. klokkeslett når man bytter til «Hele dagen»), fjernes.
 * Ingen ny melding i chatten (Rikard 11. des: «for mye info»): den opprinnelige «📌 …»-meldingen
 * får ny tekst og «endret», hvis den finnes og er min. Ellers viser bare kalenderen endringen.
 */
export async function updateEventAndAnnounce(
  who: { team: string; uid: string; name: string },
  old: TeamEvent,
  e: { title: string; day: string; start?: number; minutes?: number; to?: string },
) {
  const data: Record<string, unknown> = {
    title: e.title.trim(),
    day: e.day,
    start: e.start ?? deleteField(),
    minutes: e.start !== undefined && e.minutes ? e.minutes : deleteField(),
    to: e.start === undefined && e.to && e.to > e.day ? e.to : deleteField(),
    editedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, 'teams', who.team, 'events', old.id), data);
  const before = eventAnnouncement(old);
  const after = eventAnnouncement(e);
  if (before !== after)
    await replaceOwnChatText(who.team, who.uid, before, after).catch(() => false);
}
