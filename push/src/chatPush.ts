// Varsel om nye meldinger i teamchatten (ren logikk, testes i tests/chat-push.test.ts).
// Hver mottaker velger selv i chatten (🔔), lagret som `chat` i pushSubs:
// - alltid: alle meldinger, hele døgnet
// - viktig (standard): fravær, syk, vaktbytte og «kommer sent» alltid; vanlige meldinger bare på jobb
// - jobb: alt, men bare når jeg er på jobb (ikke Borte / Ikke på jobb)
// - aldri: ingen varsler fra chatten
import { absenceName, absenceWhen, dayLabel, type Absence } from '../../src/lib/chat';
import { onDutyToday, workDayFor } from '../../src/lib/workDay';
import type { PushMember } from './logic';

import { toChatPref, type ChatPref } from '../../src/lib/chatPref';

export { toChatPref, type ChatPref };

/** Meldingen slik tjenesten leser den fra Firestore. */
export type ChatPushMsg = {
  id: string;
  uid: string;
  name: string;
  at: Date;
  text?: string;
  kind?: string;
  day?: string;
  sub?: string;
  /** Svar på denne meldingen (id). */
  re?: string;
  /** Nevnt med @navn (uid-er). */
  to?: string[];
  /** Har bilde (id i `chatImages`). Bildet sendes aldri i varselet. */
  img?: string;
};

const str = (v: unknown) => (typeof v === 'string' ? v : undefined);

/** En melding fra Firestore REST (fsFields-verdier; `at` er Date). */
export function toChatMsgPush(raw: unknown): ChatPushMsg | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = str(r.id);
  const uid = str(r.uid);
  const name = str(r.name);
  if (!id || !uid || !name || !(r.at instanceof Date)) return null;
  return {
    id,
    uid,
    name,
    at: r.at,
    text: str(r.text),
    kind: str(r.kind),
    day: str(r.day),
    sub: str(r.sub),
    re: str(r.re),
    img: str(r.img),
    to: Array.isArray(r.to)
      ? r.to.filter((x): x is string => typeof x === 'string').slice(0, 5)
      : undefined,
  };
}

/** Et fravær fra Firestore REST. */
export function toChatAbsence(id: string, f: Record<string, unknown>): Absence | null {
  const uid = str(f.uid);
  const name = str(f.name);
  const from = str(f.from);
  const to = str(f.to);
  if (!uid || !name || !from || !to || (f.kind !== 'syk' && f.kind !== 'fravaer')) return null;
  if (!(f.createdAt instanceof Date)) return null;
  return {
    id,
    uid,
    name,
    kind: f.kind,
    sub: str(f.sub),
    from,
    to,
    note: str(f.note),
    at: f.createdAt,
  };
}

export type ChatItem = { type: 'msg'; msg: ChatPushMsg } | { type: 'abs'; abs: Absence };

/** Varsel må bes om rett etter sending (hindrer gjentatt mas). */
export const CHAT_MAX_AGE_MS = 3 * 60 * 1000;

const short = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Viktig = fravær, syk, vaktbytte og «kommer sent». */
export const isImportant = (i: ChatItem) =>
  i.type === 'abs' || i.msg.kind === 'bytte' || i.msg.kind === 'sent';

export function chatText(i: ChatItem, now: Date): { title: string; body: string; tag: string } {
  const today = workDayFor(now);
  if (i.type === 'abs') {
    const a = i.abs;
    const body = `${absenceWhen(a, today)}${a.note ? ` · ${short(a.note)}` : ''}`;
    return a.kind === 'syk'
      ? { title: `🤒 ${a.name} er syk`, body, tag: `chat-a-${a.id}` }
      : { title: `🌴 ${a.name}: ${absenceName(a)}`, body, tag: `chat-a-${a.id}` };
  }
  const m = i.msg;
  const tag = `chat-${m.id}`;
  if (m.kind === 'bytte') {
    return {
      title: `🔁 ${m.name} vil bytte vakt`,
      body: `${m.day ? dayLabel(m.day, today) : ''}${m.text ? ` · ${short(m.text)}` : ''}`,
      tag,
    };
  }
  if (m.kind === 'sent') {
    return {
      title: `⏰ ${m.name} kommer sent`,
      body: `${m.day ? dayLabel(m.day, today) : ''}, ca. ${m.sub ?? ''}`,
      tag,
    };
  }
  if (m.kind === 'avstemning') {
    return { title: `📊 ${m.name} spør teamet`, body: short(m.text ?? ''), tag };
  }
  if (m.img) return { title: `💬 ${m.name}`, body: `📷 ${m.text ? short(m.text) : 'Bilde'}`, tag };
  return { title: `💬 ${m.name}`, body: short(m.text ?? ''), tag };
}

export type ChatPlan =
  | { ok: false; status: number; reason: string }
  | {
      ok: true;
      recipients: string[];
      title: string;
      body: string;
      tag: string;
      /** Nevnt med @navn: eget varsel «Kari til deg» (Rikard 12. des). */
      direct: string[];
      directTitle: string;
    };

/**
 * Hvem skal ha varsel. Bare den som skrev, rett etter sending, kan be om det.
 * `prefs`: valget til hver som har slått på varsler (uid → valg).
 * `replyToUid`: den som fikk svar (9. des). Varsles uansett valg, unntatt «Aldri».
 * Nevnt med @navn (12. des): varsles også uansett valg, unntatt «Aldri», med eget varsel.
 */
export function planChatPush(
  i: ChatItem,
  callerUid: string,
  members: PushMember[],
  prefs: Map<string, ChatPref>,
  now: Date,
  replyToUid?: string,
): ChatPlan {
  const owner = i.type === 'msg' ? i.msg.uid : i.abs.uid;
  const at = i.type === 'msg' ? i.msg.at : i.abs.at;
  if (owner !== callerUid) return { ok: false, status: 403, reason: 'ikke din' };
  if (Math.abs(now.getTime() - at.getTime()) > CHAT_MAX_AGE_MS) {
    return { ok: false, status: 409, reason: 'for gammel' };
  }
  const important = isImportant(i);
  const mentioned = new Set(i.type === 'msg' ? (i.msg.to ?? []) : []);
  const direct = members
    .filter((m) => m.uid !== callerUid && mentioned.has(m.uid))
    .filter((m) => prefs.has(m.uid) && prefs.get(m.uid) !== 'aldri')
    .map((m) => m.uid);
  const recipients = members
    .filter((m) => m.uid !== callerUid && prefs.has(m.uid) && !mentioned.has(m.uid))
    .filter((m) => {
      const pref = prefs.get(m.uid)!;
      if (pref === 'aldri') return false;
      if (pref === 'alltid' || m.uid === replyToUid) return true;
      if (pref === 'viktig' && important) return true;
      return onDutyToday(m, now);
    })
    .map((m) => m.uid);
  const name = i.type === 'msg' ? i.msg.name : i.abs.name;
  return { ok: true, recipients, direct, directTitle: `💬 ${name} til deg`, ...chatText(i, now) };
}
