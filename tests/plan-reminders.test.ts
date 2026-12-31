import { describe, expect, it } from 'vitest';

import { parseServiceAccount, signedJwt } from '../push/src/google';
import { planReminders, reminderSlot, slotStarts } from '../push/src/planReminders';
import type { PlanItem } from '../src/lib/plan';

// Tirsdag 8. des 2026, norsk vintertid (UTC+1).
const at = (hhmm: string, sec = 0) =>
  new Date(`2026-12-08T${hhmm}:${String(sec).padStart(2, '0')}+01:00`);

const item = (p: Partial<PlanItem>): PlanItem => ({
  id: 'a',
  uid: 'u1',
  type: 'mote',
  place: 'moterom',
  start: 10 * 60,
  minutes: 60,
  repeat: 'weekdays',
  ...p,
});
const names = (id: string) => (id === 'moterom' ? 'Møterom' : 'Annet sted');

describe('reminderSlot', () => {
  it('runder til nærmeste 5 minutter (cron kan komme litt sent)', () => {
    expect(reminderSlot(at('09:50', 20))).toEqual({ workDay: '2026-12-08', minute: 590 });
    expect(reminderSlot(at('09:52'))).toEqual({ workDay: '2026-12-08', minute: 590 });
  });
  it('gjør ingenting om natten', () => {
    expect(reminderSlot(at('05:30'))).toBeNull();
    expect(reminderSlot(at('21:00'))).toBeNull();
    expect(reminderSlot(at('06:00'))).not.toBeNull();
  });
  it('slår opp starttider nå og for hvert valg av «før»', () => {
    expect(slotStarts({ workDay: 'x', minute: 590 })).toEqual([590, 595, 600, 605, 620, 650]);
  });
});

describe('planReminders', () => {
  const slot = (hhmm: string) => reminderSlot(at(hhmm))!;

  it('påminner 10 min før', () => {
    const [r] = planReminders([item({})], slot('09:50'), names);
    expect(r).toMatchObject({ uid: 'u1', title: '📋 Møte om 10 min', tag: 'plan-a' });
    expect(r.body).toBe('10:00–11:00 · Møterom');
  });
  it('ved start: foreslår Opptatt (fleks: Borte)', () => {
    const [r] = planReminders([item({})], slot('10:00'), names);
    expect(r.title).toBe('📋 Møte nå');
    expect(r.body).toContain('sette deg Opptatt');
    const [f] = planReminders(
      [item({ type: 'fleks', place: undefined, start: 14 * 60 })],
      slot('14:00'),
      names,
    );
    expect(f.body).toBe('14:00–15:00. Trykk for å sette deg Borte.');
  });
  it('bruker navnet på poliklinikken', () => {
    const [r] = planReminders(
      [item({ type: 'poliklinikk', clinic: 'orttek', start: 510, place: 's401' })],
      slot('08:20'),
      () => 'S401 Poliklinikk',
    );
    expect(r.title).toBe('📋 ORTTEK om 10 min');
  });
  it('bare avtaler som gjelder i dag', () => {
    const items = [
      item({ id: 'tir', repeat: 'weekly', weekday: 2 }),
      item({ id: 'ons', repeat: 'weekly', weekday: 3 }),
      item({ id: 'idag', repeat: 'once', date: '2026-12-08' }),
      item({ id: 'igaar', repeat: 'once', date: '2026-12-07' }),
    ];
    expect(planReminders(items, slot('09:50'), names).map((r) => r.tag)).toEqual([
      'plan-tir',
      'plan-idag',
    ]);
  });
  it('valgt påminnelse: 30 min før, eller bare ved start', () => {
    const [r] = planReminders([item({ remind: 30 })], slot('09:30'), names);
    expect(r).toMatchObject({ title: '📋 Møte om 30 min', ttl: 1800 });
    expect(planReminders([item({ remind: 30 })], slot('09:50'), names)).toEqual([]);
    expect(planReminders([item({ remind: 60 })], slot('09:00'), names)[0].title).toBe(
      '📋 Møte om 1 t',
    );
    expect(planReminders([item({ remind: 0 })], slot('09:50'), names)).toEqual([]);
    expect(planReminders([item({ remind: 0 })], slot('10:00'), names)[0].title).toBe('📋 Møte nå');
  });
  it('huskelapp: egen tekst, ikke noe om status', () => {
    const husk = item({ type: 'husk', place: undefined, title: 'Bestille utstyr', minutes: 15 });
    const [r] = planReminders([husk], slot('09:50'), names);
    expect(r).toMatchObject({ title: '📝 Bestille utstyr om 10 min', body: 'Huskelapp kl. 10:00' });
    const [n] = planReminders([husk], slot('10:00'), names);
    expect(n).toMatchObject({ title: '📝 Bestille utstyr nå', body: 'Huskelapp kl. 10:00' });
  });
  it('ingenting når tiden ikke passer', () => {
    expect(planReminders([item({})], slot('09:45'), names)).toEqual([]);
    expect(planReminders([item({})], slot('10:05'), names)).toEqual([]);
  });
});

describe('tjenestekonto', () => {
  it('leser bare gyldig nøkkel', () => {
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount('ikke json')).toBeNull();
    expect(parseServiceAccount('{"client_email":"a"}')).toBeNull();
  });

  it('lager en JWT som kan verifiseres med den offentlige nøkkelen', async () => {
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
    const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
    const b64 = Buffer.from(der)
      .toString('base64')
      .replace(/(.{64})/g, '$1\n');
    const pem = `-----BEGIN PRIVATE KEY-----\n${b64}\n-----END PRIVATE KEY-----\n`;
    const sa = parseServiceAccount(
      JSON.stringify({ client_email: 'leser@hjelphand.iam.gserviceaccount.com', private_key: pem }),
    )!;
    const jwt = await signedJwt(sa, new Date('2026-12-08T09:00:00Z'));
    const [h, c, s] = jwt.split('.');
    const claims = JSON.parse(Buffer.from(c, 'base64url').toString());
    expect(claims).toMatchObject({
      iss: 'leser@hjelphand.iam.gserviceaccount.com',
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
    });
    expect(claims.exp - claims.iat).toBe(3600);
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      pair.publicKey,
      Buffer.from(s, 'base64url'),
      new TextEncoder().encode(`${h}.${c}`),
    );
    expect(ok).toBe(true);
  });
});

describe('avlyst dag (Rikard 31. des)', () => {
  it('gir ingen påminnelse på låst skjerm den dagen, verken før eller ved start', () => {
    const i = item({ cancelled: ['2026-12-08'] });
    for (const t of ['09:50', '10:00']) {
      expect(planReminders([i], reminderSlot(at(t))!, names)).toEqual([]);
      const nesteDag = { ...reminderSlot(at(t))!, workDay: '2026-12-09' };
      expect(planReminders([i], nesteDag, names)).toHaveLength(1);
    }
  });
});
