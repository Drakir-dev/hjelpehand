// Ren logikk for varseltjenesten (ingen nett, ingen krypto). Testes i tests/push-logic.test.ts.
// Bruker de samme reglene som appen: hvem som skal varsles (alerts.ts) og arbeidsdag (workDay.ts).
import { inConversation, shouldAlertMe } from '../../src/lib/alerts';
import {
  shownCount,
  toReplies,
  toTakes,
  tookAt,
  type HelpRequest,
} from '../../src/lib/requestTypes';
import { quoted } from '../../src/lib/quote';
import { onDutyToday, shownStatus, type Status } from '../../src/lib/workDay';
import {
  answerTitle,
  helpKindName,
  leftText,
  newAlertTitle,
  type HelpKind,
} from '../../src/config/helpKinds';
import { PLACES, roomText, specialPlaceName, splitRoom } from '../../src/config/places';

// ---------- Firestore REST: les verdier ----------

type FsValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
};
export type FsDoc = { name: string; fields?: Record<string, FsValue> };

export function fsValue(v: FsValue | undefined): unknown {
  if (!v) return undefined;
  if (v.stringValue !== undefined) return v.stringValue;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return v.doubleValue;
  if (v.booleanValue !== undefined) return v.booleanValue;
  if (v.timestampValue !== undefined) return new Date(v.timestampValue);
  if (v.arrayValue !== undefined) return (v.arrayValue.values ?? []).map(fsValue);
  if (v.mapValue !== undefined) return fsFields(v.mapValue.fields);
  return null;
}

export function fsFields(fields: Record<string, FsValue> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields ?? {})) out[k] = fsValue(v);
  return out;
}

export const docId = (d: FsDoc) => d.name.slice(d.name.lastIndexOf('/') + 1);

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strings = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
const date = (v: unknown) => (v instanceof Date ? v : new Date(0));

export function toRequest(d: FsDoc): HelpRequest {
  const f = fsFields(d.fields);
  return {
    id: docId(d),
    fromUid: str(f.fromUid),
    fromName: str(f.fromName),
    place: str(f.place),
    kind: str(f.kind) as HelpKind,
    count: typeof f.count === 'number' ? f.count : undefined,
    note: typeof f.note === 'string' ? f.note : undefined,
    toUid: typeof f.toUid === 'string' ? f.toUid : undefined,
    toName: typeof f.toName === 'string' ? f.toName : undefined,
    notifyAll: f.notifyAll === true,
    createdAt: date(f.createdAt),
    workDay: str(f.workDay),
    state: (str(f.state) || 'closed') as HelpRequest['state'],
    helpersNeeded: typeof f.helpersNeeded === 'number' ? f.helpersNeeded : 1,
    helperUids: strings(f.helperUids),
    helperNames: strings(f.helperNames),
    replies: toReplies(f.replies),
    left: typeof f.left === 'number' ? f.left : undefined,
    takes: toTakes(f.takes),
  };
}

export type PushMember = { uid: string; status: Status; workDay: string; updatedAt: Date };

export function toMember(d: FsDoc): PushMember {
  const f = fsFields(d.fields);
  return {
    uid: docId(d),
    status: (str(f.status) || 'ikke_pa_jobb') as Status,
    workDay: str(f.workDay),
    updatedAt: date(f.updatedAt),
  };
}

export type PushSub = { uid: string; endpoint: string; p256dh: string; auth: string };

export function toSub(d: FsDoc): PushSub | null {
  const f = fsFields(d.fields);
  const endpoint = str(f.endpoint);
  if (!endpoint.startsWith('https://') || !str(f.p256dh) || !str(f.auth)) return null;
  return { uid: docId(d), endpoint, p256dh: str(f.p256dh), auth: str(f.auth) };
}

// ---------- Hvem skal ha varsel, og hva står i det ----------

export type PushEvent = 'ny' | 'kommer' | 'svar';

/** Ny forespørsel må sendes rett etter at den ble laget (hindrer gjentatt mas). */
export const NEW_REQUEST_MAX_AGE_MS = 3 * 60 * 1000;

export type Plan =
  | { ok: false; status: number; reason: string }
  | { ok: true; recipients: string[]; title: string; body: string; tag: string };

/**
 * Bestemmer mottakere og tekst. `callerUid` er den som ba om utsendingen (fra innloggingen).
 * - «ny»: bare den som laget forespørselen, mens den er åpen og fersk. Samme mottakere som
 *   varselet i åpen app (Ledig, «alle på jobb» eller den som ble spurt direkte).
 * - «kommer»: bare en som står i hjelperlisten. Mottaker er den som spurte.
 * - «svar»: bare den som skrev siste fritekstsvar. Mottakere er de andre i samtalen
 *   (`inConversation`: den som spurte, hjelpere, den som ble spurt og tidligere svarere).
 */
export function planPush(
  event: PushEvent,
  r: HelpRequest,
  callerUid: string,
  members: PushMember[],
  placeName: string,
  now: Date,
): Plan {
  const what = `${helpKindName(r.kind, shownCount(r), r.helpersNeeded)} · ${placeName}`;
  if (event === 'ny') {
    if (r.fromUid !== callerUid) return { ok: false, status: 403, reason: 'ikke din' };
    if (r.state !== 'open') return { ok: false, status: 409, reason: 'ikke åpen' };
    if (now.getTime() - r.createdAt.getTime() > NEW_REQUEST_MAX_AGE_MS) {
      return { ok: false, status: 409, reason: 'for gammel' };
    }
    const recipients = members
      .filter((m) => m.uid !== r.fromUid && !r.helperUids.includes(m.uid))
      .filter((m) => shouldAlertMe(r, m.uid, shownStatus(m, now), onDutyToday(m, now)))
      .map((m) => m.uid);
    return {
      ok: true,
      recipients,
      title: newAlertTitle(r),
      body: what,
      tag: `ny-${r.id}`,
    };
  }
  if (event === 'svar') {
    const n = r.replies.length;
    const last = r.replies[n - 1];
    if (!last || last.uid !== callerUid)
      return { ok: false, status: 403, reason: 'ikke ditt svar' };
    if (r.state === 'closed') return { ok: false, status: 409, reason: 'avsluttet' };
    const recipients = members
      .map((m) => m.uid)
      .filter((uid) => uid !== callerUid && inConversation(r, uid, n - 1));
    return {
      ok: true,
      recipients,
      title: `💬 ${last.name} svarte`,
      body: `${quoted(last.text)} · ${what}`,
      tag: `svar-${r.id}-${n}`,
    };
  }
  const i = r.helperUids.indexOf(callerUid);
  if (i < 0) return { ok: false, status: 403, reason: 'ikke hjelper' };
  if (r.state === 'closed') return { ok: false, status: 409, reason: 'avsluttet' };
  // Skrev hjelperen et svar samtidig («Kommer om 5 min»), står det først i teksten.
  const said = r.replies.filter((x) => x.uid === callerUid).pop()?.text;
  // Tok hjelperen bare noen av pasientene, står det som gjenstår i teksten (Rikard 9. des).
  const rest = leftText(r.kind, r.left);
  const kindLine = rest ? `${rest} · ${placeName}` : what;
  return {
    ok: true,
    recipients: [r.fromUid],
    title: answerTitle(r.kind, r.helperNames[i] ?? 'Noen', tookAt(r, i)),
    body: said ? `${quoted(said)} · ${kindLine}` : kindLine,
    tag: `kommer-${r.id}-${callerUid}`,
  };
}

/** Navn på et fast sted, eller null (da må tjenesten slå opp teamets egne steder). */
export function fixedPlaceName(id: string): string | null {
  const special = specialPlaceName(id);
  if (special) return special;
  const { base, room } = splitRoom(id);
  const name = PLACES.find((p) => p.id === base)?.navn;
  if (!name) return null;
  return room === null ? name : `${name} · ${roomText(room)}`;
}

/** Leser brukerens uid fra innloggingsbeviset (JWT). Kalles først etter at Firestore har godtatt det. */
export function uidFromToken(token: string): string | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    const uid = json.user_id ?? json.sub;
    return typeof uid === 'string' && uid ? uid : null;
  } catch {
    return null;
  }
}

export const TEAM_RE = /^[a-z0-9-]{3,60}$/;
export const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
