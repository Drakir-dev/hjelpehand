import { describe, expect, it } from 'vitest';

import {
  chatText,
  planChatPush,
  toChatAbsence,
  toChatMsgPush,
  toChatPref,
  type ChatItem,
  type ChatPref,
} from '../push/src/chatPush';
import type { PushMember } from '../push/src/logic';
import { workDayFor } from '../src/lib/workDay';

const now = new Date('2026-12-08T10:00:00Z');
const today = workDayFor(now);
const m = (uid: string, status: PushMember['status'], workDay = today): PushMember => ({
  uid,
  status,
  workDay,
  updatedAt: new Date(now.getTime() - 5 * 60_000),
});
const members = [
  m('anna', 'ledig'),
  m('kari', 'ledig'),
  m('per', 'ikke_pa_jobb'),
  m('lise', 'ledig', '2026-12-07'), // i går: regnes som borte
  m('ola', 'opptatt'),
  m('uten', 'ledig'), // har ikke slått på varsler
];
const prefs = new Map<string, ChatPref>([
  ['anna', 'alltid'],
  ['kari', 'viktig'],
  ['per', 'viktig'],
  ['lise', 'jobb'],
  ['ola', 'aldri'],
]);
const msg = (o: Partial<Extract<ChatItem, { type: 'msg' }>['msg']> = {}): ChatItem => ({
  type: 'msg',
  msg: {
    id: 'm1',
    uid: 'kari',
    name: 'Kari',
    at: new Date(now.getTime() - 5000),
    text: 'Hei',
    ...o,
  },
});

describe('chatvarsel: hvem får varsel', () => {
  it('vanlig melding: «alltid» alltid, ellers bare de på jobb; aldri og uten varsler får ingen', () => {
    const p = planChatPush(msg({ uid: 'per', name: 'Per' }), 'per', members, prefs, now);
    expect(p.ok && p.recipients.sort()).toEqual(['anna', 'kari']);
  });

  it('svar: den som fikk svar varsles selv om hen er borte, men ikke med «Aldri»', () => {
    const p = planChatPush(msg({ re: 'x1' }), 'kari', members, prefs, now, 'per');
    expect(p.ok && p.recipients.sort()).toEqual(['anna', 'per']);
    const q = planChatPush(msg({ re: 'x1' }), 'kari', members, prefs, now, 'ola');
    expect(q.ok && q.recipients.sort()).toEqual(['anna']);
  });

  it('@navn: de nevnte får eget varsel «Kari til deg», også når de er borte, men ikke med «Aldri»', () => {
    const p = planChatPush(
      msg({ to: ['per', 'ola', 'uten', 'anna'] }),
      'kari',
      members,
      prefs,
      now,
    );
    expect(p.ok && p.direct.sort()).toEqual(['anna', 'per']);
    expect(p.ok && p.recipients).toEqual([]);
    expect(p.ok && p.directTitle).toBe('💬 Kari til deg');
  });

  it('@navn leses fra Firestore som liste med uid-er', () => {
    const r = toChatMsgPush({ id: 'm1', uid: 'k', name: 'K', at: now, text: '@P', to: ['per', 3] });
    expect(r?.to).toEqual(['per']);
  });

  it('viktig melding (vaktbytte) går også til «viktig» som er borte', () => {
    const p = planChatPush(
      msg({ uid: 'anna', name: 'Anna', kind: 'bytte', day: today, text: undefined }),
      'anna',
      members,
      prefs,
      now,
    );
    expect(p.ok && p.recipients.sort()).toEqual(['kari', 'per']);
  });

  it('fravær regnes som viktig', () => {
    const p = planChatPush(
      {
        type: 'abs',
        abs: { id: 'a1', uid: 'ola', name: 'Ola', kind: 'syk', from: today, to: today, at: now },
      },
      'ola',
      members,
      prefs,
      now,
    );
    expect(p.ok && p.recipients.sort()).toEqual(['anna', 'kari', 'per']);
    expect(p.ok && p.title).toBe('🤒 Ola er syk');
    expect(p.ok && p.body).toBe('I dag');
  });

  it('kommentaren til syk kommer med i varselet', () => {
    const p = planChatPush(
      {
        type: 'abs',
        abs: {
          id: 'a1',
          uid: 'ola',
          name: 'Ola',
          kind: 'syk',
          from: today,
          to: today,
          note: 'Tilbake mandag',
          at: now,
        },
      },
      'ola',
      members,
      prefs,
      now,
    );
    expect(p.ok && p.body).toBe('I dag · Tilbake mandag');
  });

  it('bare den som skrev, og bare rett etter sending', () => {
    expect(planChatPush(msg(), 'anna', members, prefs, now)).toMatchObject({
      ok: false,
      status: 403,
    });
    const old = msg({ at: new Date(now.getTime() - 10 * 60_000) });
    expect(planChatPush(old, 'kari', members, prefs, now)).toMatchObject({
      ok: false,
      status: 409,
    });
  });
});

describe('chatvarsel: tekst og lesing', () => {
  it('lager korte overskrifter', () => {
    expect(chatText(msg({ text: 'Kaffe?' }), now)).toEqual({
      title: '💬 Kari',
      body: 'Kaffe?',
      tag: 'chat-m1',
    });
    expect(
      chatText(msg({ kind: 'sent', day: today, sub: '09:30', text: undefined }), now).title,
    ).toBe('⏰ Kari kommer sent');
    expect(chatText(msg({ text: 'x'.repeat(300) }), now).body.length).toBe(120);
  });

  it('bilde: varselet sier «📷 Bilde», aldri selve bildet', () => {
    const img = 'aB3dE5fG7hJ9kL1mN2pQ';
    expect(chatText(msg({ text: undefined, img }), now).body).toBe('📷 Bilde');
    expect(chatText(msg({ text: 'Ny benk', img }), now).body).toBe('📷 Ny benk');
  });

  it('leser melding og fravær fra Firestore, og ukjent valg blir «alltid» (standard fra 14. des)', () => {
    expect(toChatMsgPush({ id: 'm1', uid: 'u', name: 'N', at: now, text: 'Hei' })).toMatchObject({
      id: 'm1',
      text: 'Hei',
    });
    expect(toChatMsgPush({ id: 'm1', uid: 'u', name: 'N' })).toBeNull();
    expect(
      toChatAbsence('a1', {
        uid: 'u',
        name: 'N',
        kind: 'fravaer',
        sub: 'kurs',
        from: today,
        to: today,
        createdAt: now,
      }),
    ).toMatchObject({ kind: 'fravaer', sub: 'kurs' });
    expect(
      toChatAbsence('a1', {
        uid: 'u',
        name: 'N',
        kind: 'ferie',
        from: today,
        to: today,
        createdAt: now,
      }),
    ).toBeNull();
    expect(toChatPref(undefined)).toBe('alltid');
    expect(toChatPref('viktig')).toBe('viktig');
    expect(toChatPref('aldri')).toBe('aldri');
  });
});
