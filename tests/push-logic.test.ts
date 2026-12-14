import { describe, expect, it } from 'vitest';

import {
  fsFields,
  planPush,
  toRequest,
  toSub,
  uidFromToken,
  type PushMember,
} from '../push/src/logic';
import type { HelpRequest } from '../src/lib/requestTypes';
import { workDayFor } from '../src/lib/workDay';

const now = new Date('2026-12-08T10:00:00Z');
const today = workDayFor(now);
const m = (uid: string, status: PushMember['status'], minutesAgo = 5): PushMember => ({
  uid,
  status,
  workDay: today,
  updatedAt: new Date(now.getTime() - minutesAgo * 60_000),
});
const members = [
  m('anna', 'ledig'),
  m('kari', 'ledig'),
  m('per', 'opptatt'),
  m('ola', 'ledig', 4 * 60), // glemt status: vises som Borte
  { ...m('lise', 'ledig'), workDay: '2026-12-07' }, // gårsdagen: ikke på jobb
];
const req = (o: Partial<HelpRequest> = {}): HelpRequest => ({
  id: 'r1',
  fromUid: 'anna',
  fromName: 'Anna',
  place: 'treningssal',
  kind: 'forflytning',
  createdAt: new Date(now.getTime() - 10_000),
  workDay: today,
  state: 'open',
  helpersNeeded: 1,
  helperUids: [],
  helperNames: [],
  replies: [],
  ...o,
});

describe('planPush «svar»', () => {
  const kari = { uid: 'kari', name: 'Kari', text: 'Kommer om 5 min' };
  it('bare den som skrev siste svar kan sende, og de andre i samtalen varsles', () => {
    const r = req({
      helperUids: ['per'],
      helperNames: ['Per'],
      state: 'accepted',
      replies: [kari],
    });
    const p = planPush('svar', r, 'kari', members, 'Treningssal', now);
    expect(p).toMatchObject({
      ok: true,
      title: '💬 Kari svarte',
      body: '«Kommer om 5 min» · Forflytning · Treningssal',
      tag: 'svar-r1-1',
    });
    expect(p.ok && p.recipients.sort()).toEqual(['anna', 'per']);
    expect(planPush('svar', r, 'anna', members, 'X', now)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(planPush('svar', req(), 'kari', members, 'X', now)).toMatchObject({ ok: false });
  });
  it('«kommer» tar med svaret hjelperen skrev samtidig', () => {
    const r = req({
      helperUids: ['kari'],
      helperNames: ['Kari'],
      state: 'accepted',
      replies: [kari],
    });
    const p = planPush('kommer', r, 'kari', members, 'Treningssal', now);
    expect(p).toMatchObject({ ok: true, body: '«Kommer om 5 min» · Forflytning · Treningssal' });
  });
  it('tidligere svarere tas med, men ikke på avsluttede', () => {
    const ola = { uid: 'ola', name: 'Ola', text: 'Ok' };
    const p = planPush('svar', req({ replies: [ola, kari] }), 'kari', members, 'X', now);
    expect(p.ok && p.recipients.sort()).toEqual(['anna', 'ola']);
    const closed = req({ replies: [kari], state: 'closed' });
    expect(planPush('svar', closed, 'kari', members, 'X', now)).toMatchObject({ status: 409 });
  });
});

describe('planPush «ny»', () => {
  it('varsler bare de som er Ledig (ikke meg selv, glemt status eller gårsdagens)', () => {
    const p = planPush('ny', req(), 'anna', members, 'Treningssal', now);
    expect(p).toMatchObject({
      ok: true,
      recipients: ['kari'],
      title: '🔔 Anna trenger hjelp',
      body: 'Forflytning · Treningssal',
      tag: 'ny-r1',
    });
  });
  it('«Varsle alle på jobb» tar med Opptatt og glemt status', () => {
    const p = planPush('ny', req({ notifyAll: true }), 'anna', members, 'X', now);
    expect(p.ok && p.recipients.sort()).toEqual(['kari', 'ola', 'per']);
  });
  it('direkte forespørsel går bare til den som ble spurt, uansett status', () => {
    const p = planPush('ny', req({ toUid: 'per', toName: 'Per' }), 'anna', members, 'X', now);
    expect(p).toMatchObject({ ok: true, recipients: ['per'], title: '🔔 Anna spør deg om hjelp' });
  });
  it('tilbud om å ta pasienter går til alle på jobb med egen overskrift', () => {
    const r = req({ kind: 'kapasitet', count: 2, notifyAll: true });
    const p = planPush('ny', r, 'anna', members, 'S205', now);
    expect(p).toMatchObject({ ok: true, title: '🙋 Anna har ledig kapasitet' });
    expect(p.ok && p.recipients.sort()).toEqual(['kari', 'ola', 'per']);
  });
  it('bare avsenderen kan sende, og bare mens den er åpen og fersk', () => {
    expect(planPush('ny', req(), 'kari', members, 'X', now)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(planPush('ny', req({ state: 'accepted' }), 'anna', members, 'X', now).ok).toBe(false);
    const old = req({ createdAt: new Date(now.getTime() - 5 * 60_000) });
    expect(planPush('ny', old, 'anna', members, 'X', now).ok).toBe(false);
  });
});

describe('planPush «kommer»', () => {
  it('går til den som spurte, med hjelperens navn', () => {
    const r = req({ helperUids: ['kari'], helperNames: ['Kari'], state: 'accepted' });
    expect(planPush('kommer', r, 'kari', members, 'Treningssal', now)).toMatchObject({
      ok: true,
      recipients: ['anna'],
      title: '✓ Kari kommer!',
    });
  });
  it('tilbud om å ta pasienter: «tar imot» i stedet for «kommer»', () => {
    const r = req({ kind: 'kapasitet', count: 2, helperUids: ['kari'], helperNames: ['Kari'] });
    expect(planPush('kommer', r, 'kari', members, 'S205', now)).toMatchObject({
      title: '✓ Kari tar imot tilbudet',
      body: 'Kan ta 2 pasienter · S205',
    });
  });
  it('tok bare noen av pasientene: antallet og det som gjenstår står i varselet', () => {
    const r = req({
      kind: 'pasienter',
      count: 3,
      left: 2,
      takes: [1],
      helperUids: ['kari'],
      helperNames: ['Kari'],
    });
    expect(planPush('kommer', r, 'kari', members, 'S205', now)).toMatchObject({
      title: '✓ Kari tar 1 pasient',
      body: 'Trenger fortsatt 2 pasienter · S205',
    });
    const offer = req({
      kind: 'kapasitet',
      count: 2,
      left: 1,
      takes: [1],
      helperUids: ['kari'],
      helperNames: ['Kari'],
    });
    expect(planPush('kommer', offer, 'kari', members, 'S205', now)).toMatchObject({
      title: '✓ Kari vil at du tar 1 pasient',
      body: 'Kan ta 1 til · S205',
    });
  });
  it('bare en som faktisk er hjelper kan sende', () => {
    const r = req({ helperUids: ['kari'], helperNames: ['Kari'] });
    expect(planPush('kommer', r, 'per', members, 'X', now).ok).toBe(false);
  });
});

describe('Firestore REST og innlogging', () => {
  it('leser felt og forespørsel', () => {
    const doc = {
      name: 'projects/p/databases/(default)/documents/teams/t/requests/abc',
      fields: {
        fromUid: { stringValue: 'anna' },
        kind: { stringValue: 'pasienter' },
        count: { integerValue: '3' },
        notifyAll: { booleanValue: true },
        createdAt: { timestampValue: '2026-12-08T09:59:50Z' },
        helperUids: { arrayValue: { values: [{ stringValue: 'kari' }] } },
        helperNames: { arrayValue: {} },
        state: { stringValue: 'open' },
      },
    };
    const r = toRequest(doc);
    expect(r).toMatchObject({ id: 'abc', count: 3, notifyAll: true, helperUids: ['kari'] });
    expect(r.helperNames).toEqual([]);
    expect(r.createdAt.toISOString()).toBe('2026-12-08T09:59:50.000Z');
    expect(fsFields(undefined)).toEqual({});
  });
  it('godtar bare https-abonnement med nøkler', () => {
    const f = (endpoint: string) => ({
      name: 'x/pushSubs/kari',
      fields: {
        endpoint: { stringValue: endpoint },
        p256dh: { stringValue: 'a' },
        auth: { stringValue: 'b' },
      },
    });
    expect(toSub(f('https://push.example/1'))?.uid).toBe('kari');
    expect(toSub(f('http://push.example/1'))).toBeNull();
  });
  it('henter uid fra innloggingsbeviset', () => {
    const payload = Buffer.from(JSON.stringify({ user_id: 'kari', sub: 'kari' })).toString(
      'base64url',
    );
    expect(uidFromToken(`xx.${payload}.yy`)).toBe('kari');
    expect(uidFromToken('tull')).toBeNull();
  });
});
