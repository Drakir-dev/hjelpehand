// «Dagens plan» i Firestore (`teams/{team}/plan/{id}`) og lokalt minne for påminnelser.
// Logikken ligger i plan.ts.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';

import { reportListenError } from './connection';
import { db } from './firebaseApp';
import { REMIND_BEFORE, hasPlace, toPlanItem, toggleCancelled, type PlanItem } from './plan';

/** Hele teamets plan (synlig for alle, valgt 8. des). Få dokumenter, så vi lytter på alt. */
export function useTeamPlan(team: string): PlanItem[] {
  const [items, setItems] = useState<PlanItem[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'plan'),
        (snap) =>
          setItems(
            snap.docs
              .map((d) => toPlanItem(d.id, d.data()))
              .filter((i): i is PlanItem => i !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return items;
}

export type NewPlanItem = Omit<PlanItem, 'id' | 'uid'>;

export async function addPlanItem(team: string, uid: string, item: NewPlanItem) {
  const ref = doc(collection(db, 'teams', team, 'plan'));
  const data: Record<string, unknown> = {
    uid,
    type: item.type,
    start: item.start,
    minutes: item.minutes,
    repeat: item.repeat,
    createdAt: serverTimestamp(),
  };
  if (item.place && hasPlace(item.type)) data.place = item.place;
  if (item.remind !== undefined && item.remind !== REMIND_BEFORE) data.remind = item.remind;
  if (item.repeat === 'once') data.date = item.date;
  if (item.repeat === 'weekly') data.weekday = item.weekday;
  if (item.clinic) data.clinic = item.clinic;
  const title = item.title?.trim();
  if (title) data.title = title;
  await setDoc(ref, data);
}

/**
 * Endrer en avtale (Rikard 11. des: «redigere i stedet for å slette og lage nytt»).
 * Felt som ikke lenger gjelder (f.eks. dato når den blir «Hver tirsdag»), fjernes.
 */
export async function updatePlanItem(team: string, id: string, item: NewPlanItem) {
  const title = item.title?.trim();
  await updateDoc(doc(db, 'teams', team, 'plan', id), {
    type: item.type,
    start: item.start,
    minutes: item.minutes,
    repeat: item.repeat,
    place: item.place && hasPlace(item.type) ? item.place : deleteField(),
    remind:
      item.remind !== undefined && item.remind !== REMIND_BEFORE ? item.remind : deleteField(),
    date: item.repeat === 'once' ? item.date : deleteField(),
    weekday: item.repeat === 'weekly' ? item.weekday : deleteField(),
    clinic: item.clinic ? item.clinic : deleteField(),
    title: title ? title : deleteField(),
    editedAt: serverTimestamp(),
  });
}

/**
 * Avlyser (eller angrer) én dag av en egen fast avtale, f.eks. poliklinikken neste mandag
 * (Rikard 31. des). Resten av ukene står som før.
 */
export function cancelPlanDay(
  team: string,
  item: PlanItem,
  day: string,
  on: boolean,
  today: string,
) {
  const cancelled = toggleCancelled(item.cancelled, day, on, today);
  return updateDoc(doc(db, 'teams', team, 'plan', item.id), {
    cancelled: cancelled.length ? cancelled : deleteField(),
    editedAt: serverTimestamp(),
  });
}

export function removePlanItem(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'plan', id));
}

/** Lokalt minne (per dag): påminnelser jeg har fått, og «Ja» jeg har sagt ved start. */
export type PlanMemory = { day: string; handled: string[]; accepted: string[] };

export function usePlanMemory(team: string, uid: string, day: string) {
  const key = `hjelpehand.plan.${team}.${uid}`;
  const [mem, setMem] = useState<PlanMemory>({ day, handled: [], accepted: [] });
  // Påminnelser vises først når minnet er lest, så de ikke gjentas ved omstart.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (!alive) return;
        setLoaded(true);
        try {
          const v = raw ? (JSON.parse(raw) as PlanMemory) : null;
          if (v && v.day === day && Array.isArray(v.handled) && Array.isArray(v.accepted)) {
            setMem(v);
            return;
          }
        } catch {
          // Ødelagt lagring: start på nytt.
        }
        setMem({ day, handled: [], accepted: [] });
      })
      .catch(() => setLoaded(true));
    return () => {
      alive = false;
    };
  }, [key, day]);

  const update = useCallback(
    (change: (m: PlanMemory) => PlanMemory) => {
      setMem((cur) => {
        const next = change(cur.day === day ? cur : { day, handled: [], accepted: [] });
        AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    [key, day],
  );

  return [mem, update, loaded] as const;
}
