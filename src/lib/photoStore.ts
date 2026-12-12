// Profilbilder: `teams/{team}/photos/{uid}` = { img, at }. Egen samling, så bildene bare leses
// når noen bytter bilde, ikke hver gang en kollega bytter status.
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { reportListenError } from './connection';
import { db } from './firebaseApp';
import { validPhoto } from './photo';

export function useTeamPhotos(team: string): Record<string, string> {
  const [photos, setPhotos] = useState<Record<string, string>>({});
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'photos'),
        (snap) => {
          const out: Record<string, string> = {};
          for (const d of snap.docs) {
            const img = d.data().img;
            if (validPhoto(img)) out[d.id] = img;
          }
          setPhotos(out);
        },
        reportListenError,
      ),
    [team],
  );
  return photos;
}

export function setMyPhoto(team: string, uid: string, img: string): Promise<void> {
  return setDoc(doc(db, 'teams', team, 'photos', uid), { img, at: serverTimestamp() });
}

export function removePhoto(team: string, uid: string): Promise<void> {
  return deleteDoc(doc(db, 'teams', team, 'photos', uid));
}
