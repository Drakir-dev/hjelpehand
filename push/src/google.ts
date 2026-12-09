// Innlogging for påminnelser fra «Dagens plan»: tjenesten leser planene med en egen
// tjenestekonto som bare kan LESE databasen (rollen «Cloud Datastore Viewer»).
// Nøkkelen (JSON) ligger som hemmeligheten FIRESTORE_READER i Cloudflare, satt av publiseringen.
// Ingen bibliotek: JWT signeres med WebCrypto og byttes mot et tilgangsbevis hos Google.

export type ServiceAccount = { client_email: string; private_key: string; token_uri?: string };

const SCOPE = 'https://www.googleapis.com/auth/datastore';
const TOKEN_URI = 'https://oauth2.googleapis.com/token';

const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const b64urlJson = (v: unknown) => b64url(new TextEncoder().encode(JSON.stringify(v)));

/** «-----BEGIN PRIVATE KEY-----…» → nøkkel for signering. */
async function importKey(pem: string): Promise<CryptoKey> {
  const body = pem
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export function parseServiceAccount(json: string | undefined): ServiceAccount | null {
  if (!json) return null;
  try {
    const sa = JSON.parse(json) as Partial<ServiceAccount>;
    if (typeof sa.client_email !== 'string' || typeof sa.private_key !== 'string') return null;
    return { client_email: sa.client_email, private_key: sa.private_key, token_uri: sa.token_uri };
  } catch {
    return null;
  }
}

/** Signert JWT som Google bytter mot et tilgangsbevis (gyldig i én time). */
export async function signedJwt(sa: ServiceAccount, now: Date): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  const unsigned = `${b64urlJson({ alg: 'RS256', typ: 'JWT' })}.${b64urlJson({
    iss: sa.client_email,
    scope: SCOPE,
    aud: sa.token_uri ?? TOKEN_URI,
    iat,
    exp: iat + 3600,
  })}`;
  const key = await importKey(sa.private_key);
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${b64url(new Uint8Array(sig))}`;
}

export async function accessToken(sa: ServiceAccount, now = new Date()): Promise<string> {
  const res = await fetch(sa.token_uri ?? TOKEN_URI, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: await signedJwt(sa, now),
    }),
  });
  if (!res.ok) throw new Error(`google token ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

const CUSTOM_TOKEN_AUD =
  'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';

/**
 * Firebase «custom token» for en bestemt bruker (gjenopprettingskode, push/src/recover.ts).
 * Signeres lokalt med tjenestekontoens nøkkel, slik Firebase beskriver for egne JWT-bibliotek
 * (https://firebase.google.com/docs/auth/admin/create-custom-tokens). Gyldig i én time.
 */
export async function customToken(sa: ServiceAccount, uid: string, now: Date): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  const unsigned = `${b64urlJson({ alg: 'RS256', typ: 'JWT' })}.${b64urlJson({
    iss: sa.client_email,
    sub: sa.client_email,
    aud: CUSTOM_TOKEN_AUD,
    iat,
    exp: iat + 3600,
    uid,
  })}`;
  const key = await importKey(sa.private_key);
  const sig = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${b64url(new Uint8Array(sig))}`;
}
