import { describe, expect, it } from 'vitest';

import {
  absenceInText,
  absenceName,
  absenceWhen,
  plannedAbsences,
  absentOn,
  addDays,
  dayLabel,
  expiredAbsences,
  findMsg,
  firstUnreadIndex,
  msgPreview,
  monthOf,
  nextReaction,
  reactionCounts,
  prevMonth,
  search,
  textProblem,
  timeline,
  toAbsence,
  toChatMsg,
  toReacts,
  unreadCount,
  weekDays,
  type Absence,
  type ChatMsg,
  type TimelineItem,
  seenCount,
} from '../src/lib/chat';

const TUE = '2026-12-08';
const at = (iso: string) => new Date(iso);
const msg = (o: Partial<ChatMsg> = {}): ChatMsg => ({
  id: 'm1',
  uid: 'kari',
  name: 'Kari',
  at: at('2026-12-08T10:00:00Z'),
  text: 'Hei',
  month: '2026-12',
  raw: {},
  ...o,
});
const abs = (o: Partial<Absence> = {}): Absence => ({
  id: 'a1',
  uid: 'ola',
  name: 'Ola',
  kind: 'fravaer',
  sub: 'kurs',
  from: '2026-12-09',
  to: '2026-12-10',
  at: at('2026-12-07T20:00:00Z'),
  ...o,
});

describe('datoer', () => {
  it('måned, forrige måned og dager', () => {
    expect(monthOf(TUE)).toBe('2026-12');
    expect(prevMonth('2026-12')).toBe('2026-11');
    expect(prevMonth('2027-01')).toBe('2026-12');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('dagnavn', () => {
    expect(dayLabel('2026-12-09')).toBe('ons 9. des');
    expect(dayLabel(TUE, TUE)).toBe('I dag');
    expect(dayLabel('2026-12-09', TUE)).toBe('I morgen');
    expect(dayLabel('2026-12-07', TUE)).toBe('I går');
  });

  it('uka som vises: man–fre, neste uke i helgen', () => {
    expect(weekDays(TUE)).toEqual([
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ]);
    expect(weekDays('2026-12-12')[0]).toBe('2026-12-14');
    expect(weekDays('2026-12-13')[0]).toBe('2026-12-14');
  });
});

describe('fravær', () => {
  it('navn og tidsrom', () => {
    expect(absenceName(abs())).toBe('Kurs');
    expect(absenceName(abs({ kind: 'syk', sub: undefined }))).toBe('Syk');
    expect(absenceWhen(abs(), TUE)).toBe('I morgen – tor 10. des');
    expect(absenceWhen(abs({ from: TUE, to: TUE }), TUE)).toBe('I dag');
  });

  it('hvem er borte en dag, og hva er utløpt', () => {
    const list = [abs(), abs({ id: 'a2', from: '2026-12-01', to: '2026-12-07' })];
    expect(absentOn(list, '2026-12-10').map((a) => a.id)).toEqual(['a1']);
    expect(absentOn(list, TUE)).toEqual([]);
    expect(expiredAbsences(list, TUE).map((a) => a.id)).toEqual(['a2']);
  });
});

describe('fravær uten melding i chatten (31. des)', () => {
  it('vises ikke i tidslinja og gir ikke ulest', () => {
    const items = timeline([], [abs({ quiet: true }), abs({ id: 'a2' })]);
    expect(items.map((i) => i.type === 'abs' && i.abs.id)).toEqual(['a2']);
    expect(unreadCount(items, 'meg', 0)).toBe(1);
  });

  it('syk vises alltid, også om feltet skulle stå der', () => {
    const d = { uid: 'ola', name: 'Ola', from: TUE, to: TUE, quiet: true };
    expect(toAbsence('x', { ...d, kind: 'syk' })?.quiet).toBeUndefined();
    expect(toAbsence('x', { ...d, kind: 'fravaer', sub: 'ferie' })?.quiet).toBe(true);
  });
});

describe('ferie, F1 og F2 (31. des)', () => {
  it('F1 og F2 beholder stor bokstav i setninger', () => {
    expect(absenceName(abs({ sub: 'f1' }))).toBe('F1');
    expect(absenceInText(abs({ sub: 'f2' }))).toBe('F2');
    expect(absenceInText(abs({ sub: 'ferie' }))).toBe('ferie');
    expect(absenceInText(abs({ kind: 'syk', sub: undefined }))).toBe('syk');
  });

  it('planlagt fravær: ikke syk, ikke utløpt, tidligste først', () => {
    const list = [
      abs({ id: 'sommer', sub: 'ferie', from: '2027-07-05', to: '2027-07-25' }),
      abs({ id: 'f1', sub: 'f1', from: '2027-01-08', to: '2027-01-08' }),
      abs({ id: 'syk', kind: 'syk', sub: undefined, from: TUE, to: TUE }),
      abs({ id: 'over', from: '2026-12-01', to: '2026-12-07' }),
      abs({ id: 'naa', from: '2026-12-07', to: TUE }),
    ];
    expect(plannedAbsences(list, TUE).map((a) => a.id)).toEqual(['naa', 'f1', 'sommer']);
  });
});

describe('tekst', () => {
  it('tom, for lang og fødselsnummer stoppes', () => {
    expect(textProblem('  ')).not.toBeNull();
    expect(textProblem('x'.repeat(201))).not.toBeNull();
    expect(textProblem('Hun har nr 01019012345')).toMatch(/pasientinformasjon/);
    expect(textProblem('010190 12345')).toMatch(/pasientinformasjon/);
    expect(textProblem('Møte kl 14, rom 7')).toBeNull();
  });
});

describe('tidslinje, søk og uleste', () => {
  const items = timeline(
    [
      msg(),
      msg({
        id: 'm2',
        uid: 'ola',
        name: 'Ola',
        text: 'Nøkkel til treningssalen?',
        at: at('2026-12-08T11:00:00Z'),
      }),
    ],
    [abs()],
  );

  it('sortert på tid', () => {
    expect(items.map((i) => i.type)).toEqual(['abs', 'msg', 'msg']);
  });

  it('søk på ord, navn og fraværstype, nyeste først', () => {
    expect(search(items, 'nøkkel').length).toBe(1);
    expect(search(items, 'ola').length).toBe(2);
    expect(search(items, 'KURS')[0].type).toBe('abs');
    expect(search(items, 'ola nøkkel').length).toBe(1);
    expect(search(items, '  ')).toEqual([]);
  });

  it('uleste: bare fra andre, etter sist sett', () => {
    expect(unreadCount(items, 'kari', at('2026-12-08T09:00:00Z').getTime())).toBe(1);
    expect(unreadCount(items, 'meg', 0)).toBe(3);
  });
});

describe('lesing fra Firestore', () => {
  const ts = { toDate: () => at('2026-12-08T10:00:00Z') };

  it('melding', () => {
    const m = toChatMsg('2026-12', {
      id: 'x',
      uid: 'k',
      name: 'K',
      at: ts,
      kind: 'sent',
      day: TUE,
      sub: '09:00',
    });
    expect(m?.kind).toBe('sent');
    expect(m?.raw.id).toBe('x');
    expect(toChatMsg('2026-12', { id: 'x' })).toBeNull();
  });

  it('fravær uten servertid ennå', () => {
    const a = toAbsence('a', {
      uid: 'k',
      name: 'K',
      kind: 'syk',
      from: TUE,
      to: TUE,
      createdAt: null,
    });
    expect(a?.kind).toBe('syk');
    expect(toAbsence('a', { uid: 'k', name: 'K', kind: 'ferie', from: TUE, to: TUE })).toBeNull();
  });
});

describe('reaksjoner', () => {
  it('leser bare kjente reaksjoner', () => {
    expect(toReacts({ kari: 'tommel', ola: 'tull', per: 3 })).toEqual({ kari: 'tommel' });
    expect(toReacts({})).toBeUndefined();
    expect(toReacts(null)).toBeUndefined();
  });

  it('teller per reaksjon i fast rekkefølge, med navn og min egen', () => {
    const c = reactionCounts({ kari: 'hjerte', ola: 'tommel', meg: 'tommel' }, 'meg', {
      kari: 'Kari',
    });
    expect(c.map((x) => [x.emoji, x.count, x.mine])).toEqual([
      ['👍', 2, true],
      ['❤️', 1, false],
    ]);
    expect(c[0].who).toEqual(['En kollega', 'Deg']);
    expect(c[1].who).toEqual(['Kari']);
    expect(reactionCounts(undefined, 'meg')).toEqual([]);
  });

  it('samme reaksjon igjen fjerner den, ny bytter', () => {
    expect(nextReaction('tommel', 'tommel')).toBeNull();
    expect(nextReaction('tommel', 'ok')).toBe('ok');
    expect(nextReaction(undefined, 'takk')).toBe('takk');
  });

  it('toChatMsg tar med reaksjonene', () => {
    const raw = {
      id: 'abcdefgh',
      uid: 'u',
      name: 'U',
      at: { toDate: () => new Date(0) },
      text: 'Hei',
    };
    expect(toChatMsg('2026-12', raw, { reacts: { kari: 'ok' } })?.reacts).toEqual({ kari: 'ok' });
  });
});

describe('Nye meldinger-linja', () => {
  const m = (uid: string, ms: number) =>
    ({ type: 'msg', at: new Date(ms), msg: { uid } }) as unknown as TimelineItem;
  it('første fra andre etter sist sett', () => {
    const items = [m('ola', 100), m('meg', 300), m('kari', 400), m('ola', 500)];
    expect(firstUnreadIndex(items, 'meg', 200)).toBe(2);
    expect(firstUnreadIndex(items, 'meg', 600)).toBe(-1);
  });
});

describe('svar og ordnet', () => {
  const raw = (o: Record<string, unknown>) => ({
    id: 'abcdefgh',
    uid: 'u',
    name: 'Kari',
    at: { toDate: () => new Date(0) },
    ...o,
  });
  it('leser svar bare på tekst, og ordnet bare på bytte', () => {
    expect(toChatMsg('2026-12', raw({ text: 'Ja', re: 'zzzzzzzz' }))?.re).toBe('zzzzzzzz');
    const bytte = toChatMsg('2026-12', raw({ kind: 'bytte', day: TUE }), {
      ordnet: true,
      index: 3,
    });
    expect(bytte?.ordnet).toBe(true);
    expect(bytte?.index).toBe(3);
    expect(toChatMsg('2026-12', raw({ text: 'Hei' }), { ordnet: true })?.ordnet).toBeUndefined();
  });

  it('leser bilde bare på vanlige meldinger, og viser «📷 Bilde»', () => {
    const img = 'aB3dE5fG7hJ9kL1mN2pQ';
    const m = toChatMsg('2026-12', raw({ img }));
    expect(m?.img).toBe(img);
    expect(m && msgPreview(m)).toBe('📷 Bilde');
    expect(msgPreview(msg({ text: 'Ny benk', img }))).toBe('📷 Ny benk');
    expect(toChatMsg('2026-12', raw({ kind: 'bytte', day: TUE, img }))?.img).toBeUndefined();
  });

  it('kort forhåndsvisning og oppslag', () => {
    const long = msg({ text: 'x'.repeat(80) });
    expect(msgPreview(long)).toHaveLength(60);
    expect(msgPreview(msg({ kind: 'bytte', text: undefined, day: TUE }), TUE)).toBe(
      '🔁 Vil bytte vakt i dag',
    );
    expect(findMsg([msg()], 'm1')?.name).toBe('Kari');
    expect(findMsg([msg()], 'nei')).toBeUndefined();
    expect(findMsg([msg()], undefined)).toBeUndefined();
  });
});

describe('sett av', () => {
  const at = new Date('2026-12-10T08:00:00Z');
  const seen = {
    anna: new Date('2026-12-10T08:05:00Z'),
    kari: new Date('2026-12-10T07:59:00Z'),
    ola: new Date('2026-12-10T09:00:00Z'),
    borte: new Date('2026-12-10T09:00:00Z'),
  };
  it('teller andre som har sett etter meldingen, ikke avsender eller tidligere kolleger', () => {
    expect(seenCount(at, 'ola', seen, ['anna', 'kari', 'ola'])).toBe(1);
    expect(seenCount(at, 'kari', seen, ['anna', 'kari', 'ola'])).toBe(2);
    expect(seenCount(at, 'kari', {}, ['anna'])).toBe(0);
  });
});
