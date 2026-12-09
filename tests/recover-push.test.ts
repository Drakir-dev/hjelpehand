import { describe, expect, it } from 'vitest';

import { customToken } from '../push/src/google';
import { parseRecoverBody, recoveryQuery } from '../push/src/recover';

describe('parseRecoverBody', () => {
  it('godtar teamkode og kode (rydder koden)', () => {
    expect(parseRecoverBody({ team: 'bla-elg-trapp-47', code: 'k7qm-4xtb' })).toEqual({
      team: 'bla-elg-trapp-47',
      code: 'K7QM4XTB',
    });
  });
  it('avviser ugyldig team eller kode', () => {
    expect(parseRecoverBody({ team: '../x', code: 'K7QM4XTB' })).toBeNull();
    expect(parseRecoverBody({ team: 'bla-elg-trapp-47', code: '123' })).toBeNull();
    expect(parseRecoverBody(null)).toBeNull();
  });
  it('spør etter nøyaktig koden', () => {
    expect(JSON.stringify(recoveryQuery('K7QM4XTB'))).toContain('"stringValue":"K7QM4XTB"');
  });
});

describe('customToken', () => {
  it('har feltene Firebase krever og gyldig signatur', async () => {
    const pair = (await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
    const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(pkcs8).toString('base64')}\n-----END PRIVATE KEY-----\n`;
    const sa = { client_email: 'plan-leser@hjelphand.iam.gserviceaccount.com', private_key: pem };
    const now = new Date('2026-12-09T12:00:00Z');
    const jwt = await customToken(sa, 'abcUID123', now);
    const [h, p, s] = jwt.split('.');
    const dec = (x: string) => JSON.parse(Buffer.from(x, 'base64url').toString());
    expect(dec(h)).toEqual({ alg: 'RS256', typ: 'JWT' });
    const claims = dec(p);
    expect(claims.uid).toBe('abcUID123');
    expect(claims.iss).toBe(sa.client_email);
    expect(claims.sub).toBe(sa.client_email);
    expect(claims.aud).toBe(
      'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    );
    expect(claims.exp - claims.iat).toBe(3600);
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      pair.publicKey,
      Buffer.from(s, 'base64url'),
      new TextEncoder().encode(`${h}.${p}`),
    );
    expect(ok).toBe(true);
  });
});
