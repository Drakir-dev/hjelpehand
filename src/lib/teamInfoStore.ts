// «Nyttig å vite» i Firestore (Rikard 12. des). Logikken ligger i teamInfo.ts.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { reportListenError } from './connection';
import { db } from './firebaseApp';
import { toInfo, type TeamInfo } from './teamInfo';

const infoCol = (team: string) => collection(db, 'teams', team, 'info');

export function useTeamInfo(team: string, enabled = true): TeamInfo[] {
  const [list, setList] = useState<TeamInfo[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      infoCol(team),
      (snap) =>
        setList(
          snap.docs.map((d) => toInfo(d.id, d.data())).filter((i): i is TeamInfo => i !== null),
        ),
      reportListenError,
    );
  }, [team, enabled]);
  return list;
}

export async function addInfo(team: string, byName: string, title: string, text: string) {
  await addDoc(infoCol(team), {
    title: title.trim(),
    text: text.trim(),
    byName,
    updatedAt: serverTimestamp(),
  });
}

export async function updateInfo(
  team: string,
  id: string,
  byName: string,
  title: string,
  text: string,
) {
  await updateDoc(doc(infoCol(team), id), {
    title: title.trim(),
    text: text.trim(),
    byName,
    updatedAt: serverTimestamp(),
  });
}

export async function removeInfo(team: string, id: string) {
  await deleteDoc(doc(infoCol(team), id));
}
