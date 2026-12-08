// Lager et nytt VAPID-nøkkelpar (P-256) og skriver det som JSON for `wrangler secret bulk`.
// Brukes bare av GitHub-publiseringen første gang. Nøkkelen vises aldri i loggen.
import { writeFileSync } from 'node:fs';

const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
]);
const jwk = await crypto.subtle.exportKey('jwk', keys.privateKey);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

writeFileSync(
  process.argv[2],
  JSON.stringify({ VAPID_PUBLIC_KEY: b64url(raw), VAPID_PRIVATE_KEY: jwk.d }),
);
console.log('Nytt VAPID-nøkkelpar laget.');
