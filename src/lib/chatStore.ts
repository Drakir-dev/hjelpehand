// Teamchat i Firestore. Logikken ligger i chat.ts.
// - Meldinger: `teams/{team}/chat/{YYYY-MM}` = { msgs: [...] }. Én lesing per måned.
// - Fravær: `teams/{team}/absences/{id}`. Få dokumenter (gamle slettes), så vi lytter på alt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useCallback, useEffect, useState } from 'react';

import {
  monthOf,
  newMsgId,
  toAbsence,
  toChatMsg,
  type Absence,
  type AbsenceKind,
  type ChatKind,
  type ChatMsg,
} from './chat';
import { reportListenError } from './connection';
import { notifyChat } from './push';
import { db } from './firebaseApp';
import { workDayFor } from './workDay';

const monthRef = (team: string, month: string) => doc(db, 'teams', team, 'chat', month);

function msgsFrom(month: string, data: Record<string, unknown> | undefined): ChatMsg[] {
  const list = Array.isArray(data?.msgs) ? (data!.msgs as unknown[]) : [];
  return list.map((r) => toChatMsg(month, r)).filter((m): m is ChatMsg => m !== null);
}

/** Lytter på meldingene i noen måneder (f.eks. forrige og denne). */
export function useChatMonths(team: string, months: string[]): ChatMsg[] {
  const [byMonth, setByMonth] = useState<Record<string, ChatMsg[]>>({});
  const key = months.join(',');
  useEffect(() => {
    const stops = key
      .split(',')
      .filter(Boolean)
      .map((month) =>
        onSnapshot(
          monthRef(team, month),
          (snap) => setByMonth((prev) => ({ ...prev, [month]: msgsFrom(month, snap.data()) })),
          reportListenError,
        ),
      );
    return () => stops.forEach((s) => s());
  }, [team, key]);
  return key
    .split(',')
    .filter(Boolean)
    .flatMap((m) => byMonth[m] ?? []);
}

/** Henter en eldre måned én gang (søk lenger tilbake). */
export async function loadMonth(team: string, month: string): Promise<ChatMsg[]> {
  const snap = await getDoc(monthRef(team, month));
  return msgsFrom(month, snap.data());
}

type Sender = { team: string; uid: string; name: string };

/** Sender en melding: legges bakerst i denne månedens liste. */
export async function sendChat(
  { team, uid, name }: Sender,
  content: { text?: string; kind?: ChatKind; day?: string; sub?: string },
) {
  const msg: Record<string, unknown> = { id: newMsgId(), uid, name, at: Timestamp.now() };
  if (content.text) msg.text = content.text.trim();
  if (content.kind) msg.kind = content.kind;
  if (content.day) msg.day = content.day;
  if (content.sub) msg.sub = content.sub;
  const month = monthOf(workDayFor());
  await setDoc(monthRef(team, month), { msgs: arrayUnion(msg) }, { merge: true });
  notifyChat(team, { type: 'msg', month, id: msg.id as string });
}

/** Sletter én melding (egen, eller alle hvis admin). */
export function deleteChat(team: string, msg: ChatMsg) {
  return updateDoc(monthRef(team, msg.month), { msgs: arrayRemove(msg.raw) });
}

export function useAbsences(team: string): Absence[] {
  const [list, setList] = useState<Absence[]>([]);
  useEffect(
    () =>
      onSnapshot(
        collection(db, 'teams', team, 'absences'),
        (snap) =>
          setList(
            snap.docs
              .map((d) => toAbsence(d.id, d.data({ serverTimestamps: 'estimate' })))
              .filter((a): a is Absence => a !== null),
          ),
        reportListenError,
      ),
    [team],
  );
  return list;
}

export async function addAbsence(
  { team, uid, name }: Sender,
  a: { kind: AbsenceKind; sub?: string; from: string; to: string },
) {
  const data: Record<string, unknown> = {
    uid,
    name,
    kind: a.kind,
    from: a.from,
    to: a.to < a.from ? a.from : a.to,
    createdAt: serverTimestamp(),
  };
  if (a.kind === 'fravaer') data.sub = a.sub ?? 'annet';
  const ref = await addDoc(collection(db, 'teams', team, 'absences'), data);
  notifyChat(team, { type: 'abs', id: ref.id });
}

export function removeAbsence(team: string, id: string) {
  return deleteDoc(doc(db, 'teams', team, 'absences', id));
}

/** Når jeg sist så chatten (lokalt på enheten), for tallet på 💬. */
export function useChatSeen(team: string, uid: string) {
  const key = `hjelpehand.chatSeen.${team}.${uid}`;
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((v) => setSeen(v ? Number(v) || 0 : Date.now()))
      .catch(() => setSeen(Date.now()));
  }, [key]);
  const markSeen = useCallback(() => {
    const t = Date.now();
    setSeen(t);
    AsyncStorage.setItem(key, String(t)).catch(() => {});
  }, [key]);
  return { seen, markSeen };
}
