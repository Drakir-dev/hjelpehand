// Faste dagsoppgaver i Firestore (Rikard 12. des). Logikken ligger i dailyTasks.ts.
// Lytter på hele oppgavelista (liten) og bare dagens fordelingsdokument.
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

import { reportListenError } from './connection';
import {
  newTaskId,
  toTakes,
  toTask,
  type DailyTask,
  type TaskInput,
  type TaskTake,
} from './dailyTasks';
import { db } from './firebaseApp';

const tasksCol = (team: string) => collection(db, 'teams', team, 'tasks');
const dayRef = (team: string, day: string) => doc(db, 'teams', team, 'taskDay', day);

export function useDailyTasks(team: string, enabled = true): DailyTask[] {
  const [list, setList] = useState<DailyTask[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      tasksCol(team),
      (snap) =>
        setList(
          snap.docs.map((d) => toTask(d.id, d.data())).filter((t): t is DailyTask => t !== null),
        ),
      reportListenError,
    );
  }, [team, enabled]);
  return list;
}

/** Hvem som har tatt hvilke oppgaver i dag. Bare lytt når det finnes oppgaver. */
export function useTaskTakes(team: string, day: string, enabled: boolean) {
  const [takes, setTakes] = useState<Record<string, TaskTake>>({});
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(
      dayRef(team, day),
      (snap) => setTakes(toTakes(snap.data()?.take)),
      reportListenError,
    );
  }, [team, day, enabled]);
  return takes;
}

function fields(t: TaskInput) {
  const data: Record<string, unknown> = { title: t.title.trim() };
  if (t.time) data.time = t.time;
  if (t.days?.length) data.days = t.days;
  return data;
}

export async function addTask(team: string, uid: string, t: TaskInput) {
  await setDoc(doc(tasksCol(team), newTaskId()), {
    ...fields(t),
    createdByUid: uid,
    createdAt: serverTimestamp(),
  });
}

/** Legger inn forslagene i én skriving. */
export async function addTasks(team: string, uid: string, list: TaskInput[]) {
  const batch = writeBatch(db);
  for (const t of list) {
    batch.set(doc(tasksCol(team), newTaskId()), {
      ...fields(t),
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function updateTask(team: string, id: string, t: TaskInput) {
  await updateDoc(doc(tasksCol(team), id), {
    title: t.title.trim(),
    time: t.time ?? deleteField(),
    days: t.days?.length ? t.days : deleteField(),
  });
}

export async function removeTask(team: string, id: string) {
  await deleteDoc(doc(tasksCol(team), id));
}

/** «Jeg tar den» (done = false), «Ferdig» (done = true) eller angre (null). */
export async function setTaskTake(
  team: string,
  day: string,
  taskId: string,
  me: { uid: string; name: string } | null,
  done = false,
) {
  await setDoc(
    dayRef(team, day),
    {
      take: { [taskId]: me ? { uid: me.uid, name: me.name, done } : deleteField() },
      // Reglene trenger å vite hvilken oppgave som endres.
      takeTask: taskId,
    },
    { merge: true },
  );
}
