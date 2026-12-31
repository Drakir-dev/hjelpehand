import { describe, expect, it } from 'vitest';

import { cancelQueryDays, meetingReminderItems, needsCancels } from '../push/src/meetingReminders';
import { planReminders } from '../push/src/planReminders';
import { withCancels } from '../src/lib/meetings';
import type { PushMember } from '../push/src/logic';

const MANDAG = '2026-12-14';
const FAG = {
  id: 'fagmote',
  name: 'Fagmøte',
  weekday: 1,
  start: 840,
  minutes: 60,
  place: 'moterom',
};
const member = (uid: string, extra: Partial<PushMember> = {}): PushMember =>
  ({ uid, status: 'ledig', workDay: MANDAG, ...extra }) as PushMember;

describe('påminnelse om faste teammøter', () => {
  it('går til dem som er på jobb, ikke til Borte eller de som har valgt det bort', () => {
    const items = meetingReminderItems(
      [FAG],
      [
        member('anna'),
        member('kari', { status: 'ikke_pa_jobb' }),
        member('ola', { workDay: '2026-12-13' }),
        member('per'),
        member('liv'),
      ],
      [{ uid: 'per', meeting: 'fagmote' }],
      [
        {
          id: 'x',
          uid: 'liv',
          type: 'mote',
          start: 870,
          minutes: 60,
          repeat: 'weekly',
          weekday: 1,
          clinic: 'fagmote',
        },
      ],
      MANDAG,
    );
    expect(items.map((i) => i.uid)).toEqual(['anna']);
    const r = planReminders(items, { workDay: MANDAG, minute: 830 }, () => 'Møterom');
    expect(r).toEqual([
      expect.objectContaining({
        uid: 'anna',
        title: '📋 Fagmøte om 10 min',
        tag: 'plan-m_fagmote',
      }),
    ]);
  });

  it('ingenting på andre ukedager', () => {
    expect(
      meetingReminderItems(
        [FAG],
        [member('anna', { workDay: '2026-12-15' })],
        [],
        [],
        '2026-12-15',
      ),
    ).toEqual([]);
  });

  it('avlyst møte gir ingen påminnelse den dagen (Rikard 31. des)', () => {
    const items = meetingReminderItems([FAG], [member('anna')], [], [], MANDAG);
    const cancels = [
      { id: `fagmote_${MANDAG}`, meeting: 'fagmote', day: MANDAG, uid: 'kari', name: 'Kari' },
    ];
    for (const minute of [830, 840]) {
      const slot = { workDay: MANDAG, minute };
      expect(planReminders(items, slot, () => 'Møterom')).toHaveLength(1);
      expect(planReminders(withCancels(items, cancels), slot, () => 'Møterom')).toEqual([]);
    }
  });

  it('leser avlysninger bare når det trengs, og for hele uka', () => {
    const [team] = meetingReminderItems([FAG], [member('anna')], [], [], MANDAG);
    expect(needsCancels([team])).toBe(true);
    expect(needsCancels([{ ...team, meeting: undefined, clinic: 'fagmote' }])).toBe(true);
    expect(needsCancels([{ ...team, meeting: undefined }])).toBe(false);
    expect(cancelQueryDays('2026-12-16')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
  });
});
