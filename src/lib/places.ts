// Egne steder som teamet legger til selv («+ Nytt sted»), i tillegg til de faste i
// src/config/places.ts.
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { looksLikeIdNumber } from './privacy';

import { PLACES, roomText, specialPlaceName, splitRoom } from '@/config/places';

import { reportListenError } from './connection';
import { db } from './firebaseApp';

export const MAX_PLACE_NAME = 20;
/** rom: antall rom (01–rom) man kan velge etter stedet. */
export type Place = { id: string; navn: string; custom: boolean; rom?: number };

/** Lager en id av navnet: «Rom 12» → «rom_12», «Bassengøvelse» → «bassengovelse». */
export function placeIdFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/[øö]/g, 'o')
    .replace(/[åä]/g, 'a')
    .replace(/[éè]/g, 'e')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

/** Tillatte tegn: bokstaver (også æøå), tall, mellomrom, punktum og bindestrek. 2–20 tegn. */
export function isValidPlaceName(name: string): boolean {
  return /^[A-Za-zÆØÅæøåÉéÜüÖöÄä0-9 .-]{2,20}$/.test(name.trim()) && !looksLikeIdNumber(name);
}

/** Faste steder først, så teamets egne i alfabetisk rekkefølge. Live. */
export function useTeamPlaces(team: string): Place[] {
  const [custom, setCustom] = useState<Place[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'places'),
        (snap) =>
          setCustom(
            snap.docs
              .map((d) => ({ id: d.id, navn: String(d.data().name ?? d.id), custom: true }))
              .sort((a, b) => a.navn.localeCompare(b.navn, 'nb')),
          ),
        reportListenError,
      ),
    [team],
  );
  const fixed: Place[] = PLACES.map((p) => ({
    id: p.id,
    navn: p.navn,
    custom: false,
    rom: p.rom,
  }));
  const fixedIds = new Set(fixed.map((p) => p.id));
  return [...fixed, ...custom.filter((p) => !fixedIds.has(p.id))];
}

/** Legger til et sted (eller finner et som finnes fra før) og gir tilbake id-en. */
export async function addPlace(
  team: string,
  uid: string,
  rawName: string,
  existing: Place[],
): Promise<string> {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const id = placeIdFromName(name);
  if (existing.some((p) => p.id === id)) return id;
  await setDoc(doc(db, 'teams', team, 'places', id), {
    name,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });
  return id;
}

/**
 * Gir et eget sted nytt navn (Rikard 11. des: rette skrivefeil). Id-en er den samme, så
 * kolleger som står der nå og avtaler i Min plan følger med.
 */
export function renamePlace(team: string, id: string, rawName: string) {
  return updateDoc(doc(db, 'teams', team, 'places', id), {
    name: rawName.trim().replace(/\s+/g, ' '),
  });
}

export function removePlace(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'places', id));
}

export function placeNameFrom(places: Place[], id: string): string {
  const special = specialPlaceName(id);
  if (special) return special;
  const { base, room } = splitRoom(id);
  const name = places.find((p) => p.id === base)?.navn ?? 'Annet sted';
  return room === null ? name : `${name} · ${roomText(room)}`;
}
