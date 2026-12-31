// Hjelpe(h)ånd – varseltjeneste (Cloudflare Worker, gratisplan).
// Sender web push til låst skjerm når noen ber om hjelp eller svarer «Jeg kommer», og
// påminnelser fra «Dagens plan» og om teamets arrangementer (kjøres hvert 5. minutt, se
// `scheduled` nederst).
//
// Sikkerhet: tjenesten har ingen egen tilgang til databasen. Den leser Firestore med
// innloggingsbeviset til den som spør, så sikkerhetsreglene gjelder som i appen: bare
// medlemmer av teamet kommer gjennom. VAPID-nøkkelen (som signerer varslene) ligger bare her,
// som hemmelighet i Cloudflare, og lages automatisk ved første publisering.
// Unntak: påminnelsene har ingen bruker som spør, så de leses med en egen tjenestekonto som
// bare kan lese (FIRESTORE_READER, se google.ts). Uten den sendes ingen påminnelser.
import { buildPushPayload } from '@block65/webcrypto-web-push';

import {
  ID_RE,
  docId,
  TEAM_RE,
  fixedPlaceName,
  fsFields,
  planPush,
  toMember,
  toRequest,
  toSub,
  uidFromToken,
  type FsDoc,
  type PushSub,
  type PushEvent,
} from './logic';
import { accessToken, customToken, parseServiceAccount } from './google';
import { parseRecoverBody, recoveryQuery } from './recover';
import {
  reminderSlot,
  planReminders,
  slotStarts,
  type PlanReminder,
  type Slot,
} from './planReminders';
import { eventReminders, eventStart, toCalEvent, type CalEvent } from './eventReminders';
import { toPlanItem, type PlanItem } from '../../src/lib/plan';
import {
  toCancel,
  toMeeting,
  toSkip,
  withCancels,
  type Meeting,
  type MeetingCancel,
  type MeetingSkip,
} from '../../src/lib/meetings';
import { cancelQueryDays, meetingReminderItems, needsCancels } from './meetingReminders';
import {
  planChatPush,
  toChatAbsence,
  toChatMsgPush,
  toChatPref,
  type ChatItem,
  type ChatPref,
} from './chatPush';

export interface Env {
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  /** Firestore REST-adresse til `documents` (emulator under utvikling). */
  FIRESTORE_BASE: string;
  /** Kommaseparert liste over adresser som får bruke tjenesten fra nettleseren. */
  ALLOWED_ORIGINS: string;
  VAPID_SUBJECT: string;
  /** JSON-nøkkel til tjenestekontoen som leser planene (bare lesetilgang). Valgfri. */
  FIRESTORE_READER?: string;
  /** Bare lokalt mot emulatoren: bruk dette beviset i stedet for tjenestekontoen («owner»). */
  DEV_FIRESTORE_TOKEN?: string;
  /** Fartsgrenser (wrangler.toml). Mangler lokalt; da slipper alt gjennom. */
  RECOVER_IP?: RateLimit;
  RECOVER_ALL?: RateLimit;
  NOTIFY_IP?: RateLimit;
  NOTIFY_UID?: RateLimit;
}

/** Spør en fartsgrense. Mangler den eller feiler den, slipper vi gjennom (varsler er viktigere). */
async function underLimit(limit: RateLimit | undefined, key: string): Promise<boolean> {
  if (!limit) return true;
  try {
    return (await limit.limit({ key })).success;
  } catch {
    return true;
  }
}

const tooMany = (headers: Record<string, string>) =>
  json({ error: 'for mange forsøk, vent litt' }, 429, headers);

function cors(env: Env, origin: string | null): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  return origin && allowed.includes(origin)
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '86400',
        vary: 'origin',
      }
    : {};
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

async function fsGet(env: Env, path: string, token: string): Promise<Response> {
  return fetch(`${env.FIRESTORE_BASE}/${path}`, { headers: { authorization: `Bearer ${token}` } });
}

async function fsList(env: Env, path: string, token: string): Promise<FsDoc[]> {
  const res = await fsGet(env, `${path}?pageSize=200`, token);
  if (!res.ok) throw new Error(`firestore ${res.status}`);
  const data = (await res.json()) as { documents?: FsDoc[] };
  return data.documents ?? [];
}

type Message = { title: string; body: string; tag: string; ttl: number };

/** Sender ett varsel til hvert abonnement. Gir HTTP-status per abonnement (0 = feil). */
async function sendAll(env: Env, subs: PushSub[], m: Message): Promise<number[]> {
  const vapid = {
    subject: env.VAPID_SUBJECT,
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  };
  const message = {
    data: { title: m.title, body: m.body, tag: m.tag },
    options: { ttl: m.ttl, urgency: 'high' as const },
  };
  return Promise.all(
    subs.map(async (s) => {
      try {
        const payload = await buildPushPayload(
          message,
          { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } },
          vapid,
        );
        return (await fetch(s.endpoint, payload)).status;
      } catch {
        return 0;
      }
    }),
  );
}

async function notify(req: Request, env: Env, headers: Record<string, string>) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'mangler innlogging' }, 401, headers);

  let input: { team?: unknown; id?: unknown; event?: unknown; month?: unknown; type?: unknown };
  try {
    input = await req.json();
  } catch {
    return json({ error: 'ugyldig' }, 400, headers);
  }
  const team = String(input.team ?? '');
  const id = String(input.id ?? '');
  if (input.event === 'chat') return notifyChat(env, headers, token, team, id, input);
  if (input.event === 'medlem') return notifyNewMember(env, headers, token, team);
  const event = input.event as PushEvent;
  if (!TEAM_RE.test(team) || !ID_RE.test(id) || !['ny', 'kommer', 'svar'].includes(event)) {
    return json({ error: 'ugyldig' }, 400, headers);
  }

  // Les forespørselen med brukerens egen innlogging. Er man ikke medlem, sier reglene nei.
  const reqRes = await fsGet(env, `teams/${team}/requests/${id}`, token);
  if (!reqRes.ok)
    return json({ error: 'ingen tilgang' }, reqRes.status === 404 ? 404 : 403, headers);
  const uid = uidFromToken(token);
  if (!uid) return json({ error: 'ugyldig innlogging' }, 401, headers);
  const request = toRequest((await reqRes.json()) as FsDoc);

  const [memberDocs, subDocs] = await Promise.all([
    fsList(env, `teams/${team}/members`, token),
    fsList(env, `teams/${team}/pushSubs`, token),
  ]);

  let placeName = fixedPlaceName(request.place);
  if (!placeName) {
    const p = await fsGet(env, `teams/${team}/places/${request.place}`, token);
    placeName = p.ok ? String(fsFields(((await p.json()) as FsDoc).fields).name ?? '') : '';
    placeName = placeName || 'Annet sted';
  }

  const plan = planPush(event, request, uid, memberDocs.map(toMember), placeName, new Date());
  if (!plan.ok) return json({ error: plan.reason }, plan.status, headers);

  const wanted = new Set(plan.recipients);
  const subs = subDocs.map(toSub).filter((s) => s !== null && wanted.has(s.uid));
  const results = await sendAll(env, subs as PushSub[], {
    title: plan.title,
    body: plan.body,
    tag: plan.tag,
    ttl: 600,
  });
  const sent = results.filter((s) => s >= 200 && s < 300).length;
  return json({ sent, of: plan.recipients.length, withPush: subs.length }, 200, headers);
}

// ---------- Ny kollega venter på godkjenning (gjennomgang 10. des) ----------

async function notifyNewMember(
  env: Env,
  headers: Record<string, string>,
  token: string,
  team: string,
) {
  if (!TEAM_RE.test(team)) return json({ error: 'ugyldig' }, 400, headers);
  const uid = uidFromToken(token);
  if (!uid || !ID_RE.test(uid)) return json({ error: 'ugyldig innlogging' }, 401, headers);
  // Eget medlemsdokument, lest med egen innlogging (reglene sjekker at beviset er ekte).
  const meRes = await fsGet(env, `teams/${team}/members/${uid}`, token);
  if (!meRes.ok) return json({ error: 'ingen tilgang' }, 403, headers);
  const me = fsFields(((await meRes.json()) as FsDoc).fields);
  if (me.pending !== true) return json({ error: 'ikke ny' }, 409, headers);
  const teamRes = await fsGet(env, `teams/${team}`, token);
  if (!teamRes.ok) return json({ error: 'ingen tilgang' }, 403, headers);
  const admins = fsFields(((await teamRes.json()) as FsDoc).fields).admins;
  // Den nye kan ikke lese abonnementene, så de leses med lesenøkkelen.
  const reader = await readerToken(env);
  if (!reader || !Array.isArray(admins)) return json({ sent: 0 }, 200, headers);
  const subs: PushSub[] = [];
  for (const a of admins) {
    if (typeof a !== 'string' || !ID_RE.test(a)) continue;
    const r = await fsGet(env, `teams/${team}/pushSubs/${a}`, reader);
    const sub = r.ok ? toSub((await r.json()) as FsDoc) : null;
    if (sub) subs.push(sub);
  }
  const name = String(me.displayName ?? '').slice(0, 30) || 'En ny';
  const results = await sendAll(env, subs, {
    title: `👋 ${name} vil bli med i teamet`,
    body: 'Åpne appen og trykk «Godta» eller «Avvis».',
    tag: `medlem-${uid}`,
    ttl: 86400,
  });
  return json({ sent: results.filter((x) => x >= 200 && x < 300).length }, 200, headers);
}

// ---------- Teamchat: ny melding eller nytt fravær ----------

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

async function notifyChat(
  env: Env,
  headers: Record<string, string>,
  token: string,
  team: string,
  id: string,
  input: { month?: unknown; type?: unknown },
) {
  const type = input.type === 'abs' ? 'abs' : 'msg';
  const month = String(input.month ?? '');
  if (!TEAM_RE.test(team) || !ID_RE.test(id) || (type === 'msg' && !MONTH_RE.test(month))) {
    return json({ error: 'ugyldig' }, 400, headers);
  }
  // Les med brukerens egen innlogging, så reglene gjelder.
  const path = type === 'abs' ? `teams/${team}/absences/${id}` : `teams/${team}/chat/${month}`;
  const res = await fsGet(env, path, token);
  if (!res.ok) return json({ error: 'ingen tilgang' }, res.status === 404 ? 404 : 403, headers);
  const uid = uidFromToken(token);
  if (!uid) return json({ error: 'ugyldig innlogging' }, 401, headers);
  const doc = (await res.json()) as FsDoc;

  let item: ChatItem | null = null;
  let replyToUid: string | undefined;
  if (type === 'abs') {
    const abs = toChatAbsence(id, fsFields(doc.fields));
    if (abs) item = { type: 'abs', abs };
  } else {
    const msgs = fsFields(doc.fields).msgs;
    const raw = Array.isArray(msgs) ? msgs.find((m) => (m as { id?: unknown })?.id === id) : null;
    const msg = raw ? toChatMsgPush(raw) : null;
    if (msg) item = { type: 'msg', msg };
    // Svar på en melding i samme måned: den som fikk svar, varsles.
    const target =
      msg?.re && Array.isArray(msgs)
        ? msgs.find((m) => (m as { id?: unknown })?.id === msg.re)
        : null;
    const t = (target as { uid?: unknown } | null)?.uid;
    if (typeof t === 'string') replyToUid = t;
  }
  if (!item) return json({ error: 'finnes ikke' }, 404, headers);

  const [memberDocs, subDocs] = await Promise.all([
    fsList(env, `teams/${team}/members`, token),
    fsList(env, `teams/${team}/pushSubs`, token),
  ]);
  const subs = subDocs.map((d) => ({ sub: toSub(d), pref: toChatPref(fsFields(d.fields).chat) }));
  const prefs = new Map<string, ChatPref>();
  for (const s of subs) if (s.sub) prefs.set(s.sub.uid, s.pref);

  const plan = planChatPush(item, uid, memberDocs.map(toMember), prefs, new Date(), replyToUid);
  if (!plan.ok) return json({ error: plan.reason }, plan.status, headers);
  const subsFor = (uids: string[]) => {
    const wanted = new Set(uids);
    return subs.map((s) => s.sub).filter((s): s is PushSub => s !== null && wanted.has(s.uid));
  };
  const results = [
    ...(await sendAll(env, subsFor(plan.recipients), {
      title: plan.title,
      body: plan.body,
      tag: plan.tag,
      ttl: 3600,
    })),
    // Nevnt med @navn: eget varsel «Kari til deg» (Rikard 12. des).
    ...(await sendAll(env, subsFor(plan.direct), {
      title: plan.directTitle,
      body: plan.body,
      tag: plan.tag,
      ttl: 3600,
    })),
  ];
  const sent = results.filter((s) => s >= 200 && s < 300).length;
  return json({ sent, of: plan.recipients.length + plan.direct.length }, 200, headers);
}

// ---------- Gjenopprettingskode → innlogging som samme bruker ----------

async function recover(req: Request, env: Env, headers: Record<string, string>) {
  const input = parseRecoverBody(await req.json().catch(() => null));
  if (!input) return json({ error: 'ugyldig' }, 400, headers);
  const sa = parseServiceAccount(env.FIRESTORE_READER);
  const token = await readerToken(env);
  if (!token || (!sa && !env.DEV_FIRESTORE_TOKEN)) {
    return json({ error: 'ikke satt opp' }, 503, headers);
  }
  const res = await fetch(`${env.FIRESTORE_BASE}/teams/${input.team}:runQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(recoveryQuery(input.code)),
  });
  if (!res.ok) throw new Error(`firestore query ${res.status}`);
  const rows = (await res.json()) as { document?: FsDoc }[];
  const found = rows.map((r) => r.document).find((d): d is FsDoc => !!d);
  // Litt venting ved feil kode, så det ikke lønner seg å prøve mange koder.
  if (!found) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: 'ukjent' }, 404, headers);
  }
  const uid = docId(found);
  // Brukeren må fortsatt være med i teamet (ikke fjernet av admin).
  const member = await fsGet(env, `teams/${input.team}/members/${uid}`, token);
  if (!member.ok) return json({ error: 'ukjent' }, 404, headers);
  if (!sa) {
    // Bare lokalt mot emulatoren: Auth-emulatoren godtar usignerte tokens.
    const b64 = (v: unknown) =>
      btoa(JSON.stringify(v)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const iat = Math.floor(Date.now() / 1000);
    const claims = {
      iss: 'dev@demo.iam.gserviceaccount.com',
      sub: 'dev@demo.iam.gserviceaccount.com',
      aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
      iat,
      exp: iat + 3600,
      uid,
    };
    return json({ token: `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims)}.` }, 200, headers);
  }
  return json({ token: await customToken(sa, uid, new Date()) }, 200, headers);
}

// ---------- Påminnelser fra «Dagens plan» (cron hvert 5. minutt) ----------

async function readerToken(env: Env): Promise<string | null> {
  if (env.DEV_FIRESTORE_TOKEN) return env.DEV_FIRESTORE_TOKEN;
  const sa = parseServiceAccount(env.FIRESTORE_READER);
  return sa ? accessToken(sa) : null;
}

/** Spørring på én samling i teamet: `field IN values` (så bare treff koster lesing). */
async function queryIn(
  env: Env,
  team: string,
  collectionId: string,
  field: string,
  values: object[],
  token: string,
): Promise<FsDoc[]> {
  const res = await fetch(`${env.FIRESTORE_BASE}/teams/${team}:runQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'IN',
            value: { arrayValue: { values } },
          },
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`firestore query ${res.status}`);
  const rows = (await res.json()) as { document?: FsDoc }[];
  return rows.map((r) => r.document).filter((d): d is FsDoc => !!d);
}

const ints = (list: number[]) => list.map((n) => ({ integerValue: String(n) }));

/** Planer i teamet som starter nå eller om 10 min (spørring, så bare treff koster lesing). */
async function planItemsStarting(env: Env, team: string, starts: number[], token: string) {
  return (await queryIn(env, team, 'plan', 'start', ints(starts), token))
    .map((d) => toPlanItem(docId(d), fsFields(d.fields)))
    .filter((i): i is PlanItem => i !== null);
}

/**
 * Teamets faste møter (Rikard 11. des) som starter nå eller snart, som avtaler for hver person på
 * jobb i dag. Leser medlemmer, «Jeg deltar ikke» og egne versjoner bare når et møte treffer.
 */
async function meetingItemsStarting(
  env: Env,
  team: string,
  slot: Slot,
  token: string,
): Promise<PlanItem[]> {
  const meetings = (await queryIn(env, team, 'meetings', 'start', ints(slotStarts(slot)), token))
    .map((d) => toMeeting(docId(d), fsFields(d.fields)))
    .filter((m): m is Meeting => m !== null);
  if (!meetings.length) return [];
  const members = (await fsList(env, `teams/${team}/members`, token)).map(toMember);
  const skips = (await fsList(env, `teams/${team}/meetingSkips`, token))
    .map((d) => toSkip(fsFields(d.fields)))
    .filter((s): s is MeetingSkip => s !== null);
  const own = (
    await queryIn(
      env,
      team,
      'plan',
      'clinic',
      meetings.slice(0, 30).map((m) => ({ stringValue: m.id })),
      token,
    )
  )
    .map((d) => toPlanItem(docId(d), fsFields(d.fields)))
    .filter((i): i is PlanItem => i !== null);
  return meetingReminderItems(meetings, members, skips, own, slot.workDay);
}

/** Teammøter som er avlyst denne uka (Rikard 31. des). */
async function cancelsThisWeek(env: Env, team: string, slot: Slot, token: string) {
  const days = cancelQueryDays(slot.workDay).map((d) => ({ stringValue: d }));
  return (await queryIn(env, team, 'meetingCancels', 'day', days, token))
    .map((d) => toCancel(docId(d), fsFields(d.fields)))
    .filter((c): c is MeetingCancel => c !== null);
}

async function placeNames(env: Env, team: string, items: PlanItem[], token: string) {
  const names = new Map<string, string>();
  for (const id of new Set(items.map((i) => i.place).filter((p): p is string => !!p))) {
    let name = fixedPlaceName(id);
    if (!name) {
      const p = await fsGet(env, `teams/${team}/places/${id}`, token);
      name = p.ok ? String(fsFields(((await p.json()) as FsDoc).fields).name ?? '') : '';
    }
    names.set(id, name || 'Annet sted');
  }
  return (id: string) => names.get(id) ?? 'Annet sted';
}

/** Teamets arrangementer i dag som starter om 15 min (spørring, så bare treff koster lesing). */
async function eventsStarting(env: Env, team: string, slot: Slot, token: string) {
  const eq = (field: string, value: object) => ({
    fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value },
  });
  const res = await fetch(`${env.FIRESTORE_BASE}/teams/${team}:runQuery`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'events' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              eq('day', { stringValue: slot.workDay }),
              eq('start', { integerValue: String(eventStart(slot)) }),
            ],
          },
        },
      },
    }),
  });
  if (!res.ok) throw new Error(`firestore query ${res.status}`);
  const rows = (await res.json()) as { document?: FsDoc }[];
  return rows
    .map((r) => r.document)
    .filter((d): d is FsDoc => !!d)
    .map((d) => toCalEvent(docId(d), fsFields(d.fields)))
    .filter((e): e is CalEvent => e !== null);
}

/** Påminnelse 15 min før et arrangement til alle på jobb som har slått på varsler. */
async function sendEventReminders(env: Env, team: string, slot: Slot, token: string) {
  const events = await eventsStarting(env, team, slot, token);
  if (!events.length) return { found: 0, sent: 0 };
  const members = (await fsList(env, `teams/${team}/members`, token)).map(toMember);
  const reminders = eventReminders(events, members, slot);
  let sent = 0;
  for (const r of reminders) {
    const subRes = await fsGet(env, `teams/${team}/pushSubs/${r.uid}`, token);
    if (!subRes.ok) continue;
    const sub = toSub((await subRes.json()) as FsDoc);
    if (!sub) continue;
    const [status] = await sendAll(env, [sub], r);
    if (status >= 200 && status < 300) sent++;
  }
  return { found: reminders.length, sent };
}

export async function sendPlanReminders(env: Env, now: Date): Promise<number> {
  const slot = reminderSlot(now);
  if (!slot || !env.VAPID_PRIVATE_KEY) return 0;
  const token = await readerToken(env);
  if (!token) return 0;

  const teams = (await fsList(env, 'teams', token)).map(docId).filter((t) => TEAM_RE.test(t));
  let sent = 0;
  let found = 0;
  for (const team of teams) {
    // Arrangementer først: planen under hopper til neste team når den ikke finner noe.
    try {
      const r = await sendEventReminders(env, team, slot, token);
      found += r.found;
      sent += r.sent;
    } catch (e) {
      console.log(`arrangementer for et team feilet: ${String(e)}`);
    }
    try {
      const starting = [
        ...(await planItemsStarting(env, team, slotStarts(slot), token)),
        ...(await meetingItemsStarting(env, team, slot, token)),
      ];
      if (!starting.length) continue;
      const items = needsCancels(starting)
        ? withCancels(starting, await cancelsThisWeek(env, team, slot, token))
        : starting;
      const reminders: PlanReminder[] = planReminders(
        items,
        slot,
        await placeNames(env, team, items, token),
      );
      found += reminders.length;
      for (const r of reminders) {
        const subRes = await fsGet(env, `teams/${team}/pushSubs/${r.uid}`, token);
        if (!subRes.ok) continue; // har ikke slått på varsler
        const sub = toSub((await subRes.json()) as FsDoc);
        if (!sub) continue;
        const [status] = await sendAll(env, [sub], r);
        if (status >= 200 && status < 300) sent++;
      }
    } catch (e) {
      console.log(`påminnelser for et team feilet: ${String(e)}`);
    }
  }
  if (found) console.log(`påminnelser kl. ${slot.minute}: ${found} funnet, ${sent} sendt`);
  return sent;
}

export default {
  async scheduled(_c: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      sendPlanReminders(env, new Date()).catch((e) => console.log(`påminnelser: ${String(e)}`)),
    );
  },

  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = cors(env, req.headers.get('origin'));
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method === 'GET' && pathname === '/vapid') {
      if (!env.VAPID_PUBLIC_KEY) return json({ error: 'ikke satt opp' }, 503, headers);
      return json({ publicKey: env.VAPID_PUBLIC_KEY }, 200, headers);
    }
    const ip = req.headers.get('cf-connecting-ip') ?? 'ukjent';
    if (req.method === 'POST' && pathname === '/notify') {
      if (!(await underLimit(env.NOTIFY_IP, ip))) return tooMany(headers);
      const caller = uidFromToken(
        (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, ''),
      );
      if (caller && !(await underLimit(env.NOTIFY_UID, caller))) return tooMany(headers);
      try {
        return await notify(req, env, headers);
      } catch {
        return json({ error: 'feil' }, 502, headers);
      }
    }
    if (req.method === 'POST' && pathname === '/gjenopprett') {
      // Hver feil kode koster en lesing i Firestore: få forsøk per adresse og totalt.
      if (!(await underLimit(env.RECOVER_IP, ip))) return tooMany(headers);
      if (!(await underLimit(env.RECOVER_ALL, 'alle'))) return tooMany(headers);
      try {
        return await recover(req, env, headers);
      } catch {
        return json({ error: 'feil' }, 502, headers);
      }
    }
    return json({ ok: true, service: 'hjelpehand-varsler' }, 200, headers);
  },
};
