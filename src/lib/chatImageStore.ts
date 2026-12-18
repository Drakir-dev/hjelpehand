// Bilder i teamchatten: `teams/{team}/chatImages/{id}` = { uid, img, w, h, at }.
// Egen samling, så månedslisten med meldinger holder seg liten. Bildet hentes én gang når
// meldingen vises (og huskes i appen); appen har lokal Firestore-lagring, så det koster ikke ny
// lesing neste gang. Bilder eldre enn 7 dager slettes når chatten åpnes (reglene tillater at alle
// i teamet sletter utløpte bilder, siden gratisplanen ikke har planlagte jobber).
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { imgCutoff, validChatImg, validImgId } from './chatImage';
import { db } from './firebaseApp';

export type ChatImageData = { img: string; w: number; h: number };
/** `undefined` = lastes, `null` = slettet eller finnes ikke, `'feil'` = kunne ikke hentes nå. */
export type ChatImageState = ChatImageData | null | undefined | 'feil';

const imgCol = (team: string) => collection(db, 'teams', team, 'chatImages');

/** Bilder som allerede er hentet (eller sendt fra denne telefonen). Bildene endres aldri. */
const cache = new Map<string, ChatImageData | null>();
const loading = new Map<string, Promise<ChatImageData | null>>();

function toData(d: Record<string, unknown> | undefined): ChatImageData | null {
  if (!d || !validChatImg(d.img)) return null;
  const w = typeof d.w === 'number' ? d.w : 0;
  const h = typeof d.h === 'number' ? d.h : 0;
  return { img: d.img, w, h };
}

function load(team: string, id: string): Promise<ChatImageData | null> {
  const key = `${team}/${id}`;
  const running = loading.get(key);
  if (running) return running;
  const p = getDoc(doc(imgCol(team), id))
    .then((snap) => {
      const data = snap.exists() ? toData(snap.data()) : null;
      cache.set(key, data);
      return data;
    })
    .finally(() => loading.delete(key));
  loading.set(key, p);
  return p;
}

/** Bildet til en melding. Hentes én gang; feil (f.eks. uten nett) gir nytt forsøk neste gang. */
export function useChatImage(team: string, id: string | undefined): ChatImageState {
  const key = id ? `${team}/${id}` : '';
  const [state, setState] = useState<ChatImageState>(() =>
    key && cache.has(key) ? cache.get(key) : undefined,
  );
  useEffect(() => {
    if (!id || !validImgId(id)) {
      setState(null);
      return;
    }
    if (cache.has(key)) {
      setState(cache.get(key));
      return;
    }
    let alive = true;
    setState(undefined);
    load(team, id)
      .then((d) => alive && setState(d))
      .catch(() => {
        // Ingen nett: si fra uten å huske det, så det prøves igjen neste gang.
        if (alive) setState('feil');
      });
    return () => {
      alive = false;
    };
  }, [team, id, key]);
  return state;
}

/**
 * Lagrer et bilde og gir id-en, som meldingen så får som `img`. Skrivingen venter ikke på
 * serveren: Firestore sender bildet før meldingen (samme rekkefølge), også når nettet kommer tilbake.
 */
export function saveChatImage(
  team: string,
  uid: string,
  data: ChatImageData,
): { id: string; done: Promise<void> } {
  const ref = doc(imgCol(team));
  cache.set(`${team}/${ref.id}`, data);
  const done = setDoc(ref, { uid, img: data.img, w: data.w, h: data.h, at: serverTimestamp() });
  return { id: ref.id, done };
}

/** Sletter et bilde (eier eller admin, f.eks. når meldingen slettes). */
export function deleteChatImage(team: string, id: string): Promise<void> {
  cache.set(`${team}/${id}`, null);
  return deleteDoc(doc(imgCol(team), id));
}

/**
 * Sletter bilder eldre enn 7 dager. Kjøres én gang når chatten åpnes. Henter bare de utløpte
 * (vanligvis ingen), høyst 20 om gangen, så det aldri blir mange skrivinger.
 */
export async function cleanExpiredChatImages(team: string): Promise<void> {
  const snap = await getDocs(
    query(imgCol(team), where('at', '<', Timestamp.fromDate(imgCutoff())), limit(20)),
  );
  await Promise.all(
    snap.docs.map((d) => {
      cache.set(`${team}/${d.id}`, null);
      return deleteDoc(d.ref).catch(() => {});
    }),
  );
}
