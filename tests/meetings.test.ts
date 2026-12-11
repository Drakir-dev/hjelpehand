import { describe, expect, it } from 'vitest';

import {
  meetingNameProblem,
  meetingWhen,
  newMeetingId,
  replacesMeeting,
  sameAsMeetingCopies,
  toMeeting,
  withMeetings,
  type Meeting,
} from '../src/lib/meetings';
import { itemsForDay, occursOn, type PlanItem } from '../src/lib/plan';

const FAG: Meeting = {
  id: 'fagmote',
  name: 'Fagmøte',
  weekday: 1,
  start: 840,
  minutes: 60,
  place: 'moterom',
};
const SEKSJON: Meeting = {
  id: 'seksjonsmote',
  name: 'Seksjonsmøte',
  weekday: 3,
  start: 750,
  minutes: 45,
};
const MANDAG = '2026-12-14';
const NESTE_MANDAG = '2026-12-21';

const own = (uid: string, extra: Partial<PlanItem> = {}): PlanItem => ({
  id: `p-${uid}`,
  uid,
  type: 'mote',
  place: 'moterom',
  start: 870,
  minutes: 60,
  repeat: 'weekly',
  weekday: 1,
  clinic: 'fagmote',
  title: 'Fagmøte',
  ...extra,
});

describe('withMeetings', () => {
  it('gir alle i teamet møtene i planen', () => {
    const plan = withMeetings([], [FAG, SEKSJON], ['anna', 'kari'], []);
    expect(plan).toHaveLength(4);
    const anna = plan.filter((i) => i.uid === 'anna');
    expect(itemsForDay(anna, MANDAG).map((i) => i.title)).toEqual(['Fagmøte']);
    expect(anna[0]).toMatchObject({
      id: 'm_fagmote',
      meeting: 'fagmote',
      type: 'mote',
      repeat: 'weekly',
      place: 'moterom',
    });
  });

  it('«Jeg deltar ikke» tar møtet bort bare hos meg', () => {
    const plan = withMeetings([], [FAG], ['anna', 'kari'], [{ uid: 'anna', meeting: 'fagmote' }]);
    expect(plan.map((i) => i.uid)).toEqual(['kari']);
  });

  it('egen versjon hver uke erstatter teammøtet', () => {
    const mine = own('anna');
    const plan = withMeetings([mine], [FAG], ['anna', 'kari'], []);
    expect(plan.filter((i) => i.uid === 'anna')).toEqual([mine]);
    expect(replacesMeeting(mine, [FAG])).toBe(true);
    expect(replacesMeeting({ clinic: 'orttek' }, [FAG])).toBe(false);
  });

  it('egen versjon én gang tar bort teammøtet bare den dagen', () => {
    const once = own('anna', { repeat: 'once', date: MANDAG, weekday: undefined });
    const plan = withMeetings([once], [FAG], ['anna'], []);
    const team = plan.find((i) => i.meeting)!;
    expect(occursOn(team, MANDAG)).toBe(false);
    expect(occursOn(team, NESTE_MANDAG)).toBe(true);
    expect(itemsForDay(plan, MANDAG)).toEqual([once]);
  });

  it('uten møter er planen uendret', () => {
    const p = [own('anna')];
    expect(withMeetings(p, [], ['anna'], [])).toBe(p);
  });
});

describe('gamle kopier av teammøter', () => {
  it('sletter bare kopier som er helt like møtet', () => {
    const lik = own('anna', { id: 'a', start: 840, title: undefined });
    const endret = own('anna', { id: 'b', start: 870 });
    const egenPaminnelse = own('anna', { id: 'c', start: 840, remind: 30 });
    const poliklinikk = own('anna', { id: 'd', clinic: 'orttek', start: 840 });
    expect(sameAsMeetingCopies([lik, endret, egenPaminnelse, poliklinikk], [FAG])).toEqual([lik]);
  });
});

describe('navn og tekst', () => {
  it('sjekker navnet', () => {
    expect(meetingNameProblem('Fagmøte')).toBeNull();
    expect(meetingNameProblem(' a ')).toMatch(/minst 2/);
    expect(meetingNameProblem('x'.repeat(41))).toMatch(/40/);
    expect(meetingNameProblem('Pas 01019912345')).toMatch(/fødselsnummer/);
  });

  it('skriver ukedag og tid', () => {
    expect(meetingWhen(FAG)).toBe('mandag 14:00–15:00');
  });

  it('lager id med samme form som i reglene', () => {
    expect(newMeetingId()).toMatch(/^[a-z0-9_]{1,24}$/);
  });

  it('leser møter trygt', () => {
    expect(toMeeting('x', { name: 'Fagmøte', weekday: 1, start: 840, minutes: 60 })).toEqual({
      id: 'x',
      name: 'Fagmøte',
      weekday: 1,
      start: 840,
      minutes: 60,
      place: undefined,
    });
    expect(toMeeting('x', { name: '', weekday: 1, start: 840, minutes: 60 })).toBeNull();
    expect(toMeeting('x', { name: 'A', weekday: 9, start: 840, minutes: 60 })).toBeNull();
  });
});
