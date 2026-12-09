// Tilbakemeldinger i Firestore. Logikken ligger i feedback.ts.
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
import { sortFeedback, toFeedback, type Feedback, type FeedbackKind } from './feedback';
import { db } from './firebaseApp';

export async function sendFeedback(
  { team, uid, name }: { team: string; uid: string; name: string },
  kind: FeedbackKind,
  text: string,
) {
  await addDoc(collection(db, 'teams', team, 'feedback'), {
    uid,
    name,
    kind,
    text: text.trim(),
    createdAt: serverTimestamp(),
  });
}

/** Bare for admin, og bare mens listen vises (få dokumenter). */
export function useFeedback(team: string, enabled: boolean): Feedback[] {
  const [list, setList] = useState<Feedback[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      collection(db, 'teams', team, 'feedback'),
      (snap) =>
        setList(
          sortFeedback(
            snap.docs
              .map((d) => toFeedback(d.id, d.data()))
              .filter((f): f is Feedback => f !== null),
          ),
        ),
      reportListenError,
    );
  }, [team, enabled]);
  return list;
}

export function setFeedbackDone(team: string, id: string, done: boolean) {
  return updateDoc(doc(db, 'teams', team, 'feedback', id), { done });
}

export function removeFeedback(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'feedback', id));
}
