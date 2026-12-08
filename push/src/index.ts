// Hjelpe(h)ånd – varseltjeneste (Cloudflare Worker, gratisplan).
// Sender web push til låst skjerm når noen ber om hjelp eller svarer «Jeg kommer».
//
// Sikkerhet: tjenesten har ingen egen tilgang til databasen. Den leser Firestore med
// innloggingsbeviset til den som spør, så sikkerhetsreglene gjelder som i appen: bare
// medlemmer av teamet kommer gjennom. VAPID-nøkkelen (som signerer varslene) ligger bare her,
// som hemmelighet i Cloudflare, og lages automatisk ved første publisering.
import { buildPushPayload } from '@block65/webcrypto-web-push';

import {
  ID_RE,
  TEAM_RE,
  fixedPlaceName,
  fsFields,
  planPush,
  toMember,
  toRequest,
  toSub,
  uidFromToken,
  type FsDoc,
  type PushEvent,
} from './logic';

export interface Env {
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  /** Firestore REST-adresse til `documents` (emulator under utvikling). */
  FIRESTORE_BASE: string;
  /** Kommaseparert liste over adresser som får bruke tjenesten fra nettleseren. */
  ALLOWED_ORIGINS: string;
  VAPID_SUBJECT: string;
}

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

async function notify(req: Request, env: Env, headers: Record<string, string>) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'mangler innlogging' }, 401, headers);

  let input: { team?: unknown; id?: unknown; event?: unknown };
  try {
    input = await req.json();
  } catch {
    return json({ error: 'ugyldig' }, 400, headers);
  }
  const team = String(input.team ?? '');
  const id = String(input.id ?? '');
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
  const vapid = {
    subject: env.VAPID_SUBJECT,
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
  };
  const message = {
    data: { title: plan.title, body: plan.body, tag: plan.tag },
    options: { ttl: 600, urgency: 'high' as const },
  };

  const results = await Promise.all(
    subs.map(async (s) => {
      try {
        const payload = await buildPushPayload(
          message,
          {
            endpoint: s!.endpoint,
            expirationTime: null,
            keys: { p256dh: s!.p256dh, auth: s!.auth },
          },
          vapid,
        );
        const res = await fetch(s!.endpoint, payload);
        return res.status;
      } catch {
        return 0;
      }
    }),
  );
  const sent = results.filter((s) => s >= 200 && s < 300).length;
  return json({ sent, of: plan.recipients.length, withPush: subs.length }, 200, headers);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const headers = cors(env, req.headers.get('origin'));
    const { pathname } = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (req.method === 'GET' && pathname === '/vapid') {
      if (!env.VAPID_PUBLIC_KEY) return json({ error: 'ikke satt opp' }, 503, headers);
      return json({ publicKey: env.VAPID_PUBLIC_KEY }, 200, headers);
    }
    if (req.method === 'POST' && pathname === '/notify') {
      try {
        return await notify(req, env, headers);
      } catch {
        return json({ error: 'feil' }, 502, headers);
      }
    }
    return json({ ok: true, service: 'hjelpehand-varsler' }, 200, headers);
  },
};
