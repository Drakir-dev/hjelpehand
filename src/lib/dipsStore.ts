// «Sist sjekket DIPS» i Firestore: ett dokument per team, `teams/{team}/status/dips`.
import { doc, onSnapshot, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { reportListenError } from './connection';
import { toDipsCheck, type DipsCheck } from './dips';
import { db } from './firebaseApp';
import { workDayFor } from './workDay';

const ref = (team: string) => doc(db, 'teams', team, 'status', 'dips');

/** Ett lite dokument, så å lytte koster nesten ingenting. */
export function useDipsCheck(team: string): DipsCheck | null {
  const [check, setCheck] = useState<DipsCheck | null>(null);
  useEffect(
    () =>
      onSnapshot(
        ref(team),
        (snap) => {
          const d = snap.data({ serverTimestamps: 'estimate' });
          const at = (d?.at as Timestamp | undefined)?.toDate?.() ?? null;
          setCheck(toDipsCheck(d, at));
        },
        reportListenError,
      ),
    [team],
  );
  return check;
}

/** «✓ Sjekket, ingen nye» (count 0), eller etter «Nye i DIPS» med antall. */
export function markDipsChecked(team: string, uid: string, name: string, count: number) {
  return setDoc(ref(team), { uid, name, count, at: serverTimestamp(), workDay: workDayFor() });
}
