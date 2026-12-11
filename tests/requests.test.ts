import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseApp', () => ({ db: {} }));

const { helpersText, splitRequests } = await import('../src/lib/requests');
type R = Parameters<typeof splitRequests>[0][number];

const at = (min: number) => new Date(Date.UTC(2026, 11, 8, 8, min));
const r = (id: string, fromUid: string, min: number, extra: Partial<R> = {}): R => ({
  id,
  fromUid,
  fromName: fromUid,
  place: 'treningssal',
  kind: 'forflytning',
  createdAt: at(min),
  workDay: '2026-12-08',
  state: 'open',
  helpersNeeded: 1,
  helperUids: [],
  helperNames: [],
  replies: [],
  ...extra,
});

describe('splitRequests', () => {
  it('viser andres åpne forespørsler, eldste først, og ikke mine', () => {
    const s = splitRequests([r('b', 'per', 5), r('a', 'kari', 1), r('m', 'meg', 2)], 'meg');
    expect(s.open.map((x) => x.id)).toEqual(['a', 'b']);
    expect(s.mine?.id).toBe('m');
  });

  it('skjuler tatte og avsluttede forespørsler for andre', () => {
    const s = splitRequests(
      [
        r('a', 'kari', 1, { state: 'accepted', helperUids: ['per'], helperNames: ['Per'] }),
        r('b', 'kari', 2, { state: 'closed' }),
      ],
      'meg',
    );
    expect(s.open).toEqual([]);
    expect(s.helping).toEqual([]);
  });

  it('viser det jeg har sagt «Jeg kommer» til', () => {
    const s = splitRequests(
      [r('a', 'kari', 1, { state: 'accepted', helperUids: ['meg'], helperNames: ['Meg'] })],
      'meg',
    );
    expect(s.helping.map((x) => x.id)).toEqual(['a']);
  });

  it('tung pasient: jeg ser den til jeg har svart, og så som «Du skal hjelpe»', () => {
    const half = r('t', 'kari', 1, {
      kind: 'tung',
      helpersNeeded: 2,
      helperUids: ['per'],
      helperNames: ['Per'],
    });
    expect(splitRequests([half], 'meg').open.map((x) => x.id)).toEqual(['t']);
    expect(splitRequests([half], 'per').open).toEqual([]);
    expect(splitRequests([half], 'per').helping.map((x) => x.id)).toEqual(['t']);
  });

  it('min avsluttede forespørsel vises ikke, den nyeste aktive gjør', () => {
    const s = splitRequests(
      [r('gammel', 'meg', 1, { state: 'closed' }), r('ny', 'meg', 9, { state: 'accepted' })],
      'meg',
    );
    expect(s.mine?.id).toBe('ny');
    expect(splitRequests([r('x', 'meg', 1, { state: 'closed' })], 'meg').mine).toBeNull();
  });
});

describe('helpKindName', async () => {
  const { helpKindName } = await import('../src/config/helpKinds');
  it('viser antall pasienter', () => {
    expect(helpKindName('pasienter', 1)).toBe('Trenger at noen tar 1 pasient');
    expect(helpKindName('pasienter', 3)).toBe('Trenger at noen tar 3 pasienter');
    expect(helpKindName('forflytning')).toBe('Forflytning');
    expect(helpKindName('tung', undefined, 3)).toBe('Tungt løft, trenger 3');
    expect(helpKindName('tung', undefined, 1)).toBe('Tungt løft');
    expect(helpKindName('to_personsloft')).toBe('To-personsløft');
    expect(helpKindName('kapasitet', 2)).toBe('Kan ta 2 pasienter');
    expect(helpKindName('kapasitet', 1)).toBe('Kan ta 1 pasient');
  });
});

describe('helpersText', () => {
  it('lister navn på norsk', () => {
    expect(helpersText(['Kari'])).toBe('Kari kommer');
    expect(helpersText(['Kari', 'Per'])).toBe('Kari og Per kommer');
    expect(helpersText(['Kari', 'Per', 'Ola'])).toBe('Kari, Per og Ola kommer');
  });
});

describe('direkte forespørsler', () => {
  it('vises bare for den som er spurt', () => {
    const req = r('d', 'kari', 1, { toUid: 'meg', toName: 'Meg' });
    expect(splitRequests([req], 'meg').open.map((x) => x.id)).toEqual(['d']);
    expect(splitRequests([req], 'per').open).toEqual([]);
  });
});

describe('ta noen av pasientene (Rikard 9. des)', async () => {
  const { shownCount, takersText, tookAt } = await import('../src/lib/requestTypes');
  const { answerTitle, leftText } = await import('../src/config/helpKinds');

  it('viser det som gjenstår, og hvem som tok hva', () => {
    const x = { count: 3, left: 1, takes: [2], helperNames: ['Kari'] };
    expect(shownCount(x)).toBe(1);
    expect(shownCount({ count: 3, left: 0 })).toBe(3);
    expect(shownCount({ count: 3 })).toBe(3);
    expect(takersText(x)).toBe('Kari tar 2');
    expect(takersText({ helperNames: ['Kari'] })).toBe('Kari');
    expect(tookAt(x, 0)).toBe(2);
    expect(tookAt({}, 0)).toBeUndefined();
  });

  it('tekster for gjenstår og svar', () => {
    expect(leftText('pasienter', 1)).toBe('Trenger fortsatt 1 pasient');
    expect(leftText('kapasitet', 2)).toBe('Kan ta 2 til');
    expect(leftText('pasienter', 0)).toBe('');
    expect(answerTitle('pasienter', 'Kari', 2)).toBe('✓ Kari tar 2 pasienter');
    expect(answerTitle('pasienter', 'Kari')).toBe('✓ Kari kommer!');
    expect(answerTitle('kapasitet', 'Kari')).toBe('✓ Kari tar imot tilbudet');
  });
});

describe('nye i DIPS (Rikard 9. des)', async () => {
  const { answerTitle, helpKindName, leftText, newAlertTitle, NOT_BUSY_KINDS, COUNT_KINDS } =
    await import('../src/config/helpKinds');
  it('tekster', () => {
    expect(helpKindName('dips', 3)).toBe('3 nye i DIPS til vurdering');
    expect(helpKindName('dips', 1)).toBe('1 ny i DIPS til vurdering');
    expect(helpKindName('dips')).toBe('Nye i DIPS');
    expect(leftText('dips', 2)).toBe('Fortsatt 2 i DIPS');
    expect(answerTitle('dips', 'Kari', 1)).toBe('✓ Kari tar 1 pasient fra DIPS');
    expect(newAlertTitle({ kind: 'dips', fromName: 'Rikard' })).toBe('📋 Nye i DIPS – fra Rikard');
    expect(COUNT_KINDS).toContain('dips');
    expect(NOT_BUSY_KINDS).toContain('dips');
  });
});

describe('canTakeNow («Kan ta X» følger tilbudet)', async () => {
  const { canTakeNow } = await import('../src/lib/requestTypes');
  const offer = (extra: Partial<R> = {}, min = 1) =>
    r(`o${min}`, 'vilde', min, { kind: 'kapasitet', count: 2, ...extra });

  it('uten tilbud vises merket som det er', () => {
    expect(canTakeNow(2, 'vilde', [])).toBe(2);
    expect(canTakeNow(undefined, 'vilde', [offer()])).toBeUndefined();
  });

  it('trekkes ned når noen tar, og forsvinner når alt er tatt', () => {
    expect(canTakeNow(2, 'vilde', [offer({ left: 1, takes: [1] })])).toBe(1);
    expect(canTakeNow(2, 'vilde', [offer({ left: 0, takes: [2], state: 'accepted' })])).toBe(
      undefined,
    );
  });

  it('gamle tilbud uten left: borte når tatt imot', () => {
    expect(canTakeNow(2, 'vilde', [offer({ state: 'accepted' })])).toBeUndefined();
    expect(canTakeNow(2, 'vilde', [offer()])).toBe(2);
  });

  it('avsluttede tilbud og andres tilbud teller ikke; nyeste tilbud gjelder', () => {
    expect(canTakeNow(3, 'vilde', [offer({ state: 'closed', left: 0 })])).toBe(3);
    expect(canTakeNow(3, 'kari', [offer({ left: 0, state: 'accepted' })])).toBe(3);
    expect(
      canTakeNow(3, 'vilde', [offer({ left: 0, state: 'accepted' }, 1), offer({ left: 3 }, 5)]),
    ).toBe(3);
  });
});

describe('rydding og sletting (gjennomgang 10. des)', async () => {
  const { requestCutoff } = await import('../src/lib/requests');
  const { sameReply } = await import('../src/lib/requestTypes');

  it('forespørsler eldre enn i går slettes', () => {
    expect(requestCutoff('2026-12-10')).toBe('2026-12-09');
    expect(requestCutoff('2027-01-01')).toBe('2026-12-31');
  });

  it('sameReply krever samme person, navn og tekst', () => {
    const a = { uid: 'u1', name: 'Kari', text: 'Kommer straks' };
    expect(sameReply(a, { ...a })).toBe(true);
    expect(sameReply(a, { ...a, text: 'Annet' })).toBe(false);
    expect(sameReply(a, { ...a, uid: 'u2' })).toBe(false);
  });
});
