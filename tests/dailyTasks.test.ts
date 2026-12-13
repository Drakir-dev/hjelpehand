import { describe, expect, it } from 'vitest';

import {
  daysText,
  doneSummary,
  isLate,
  taskOn,
  taskProblem,
  tasksForDay,
  toTakes,
  toTask,
} from '../src/lib/dailyTasks';

// 2026-12-14 er en mandag, 2026-12-19 en lørdag.
const MON = '2026-12-14';
const SAT = '2026-12-19';

describe('dagsoppgaver', () => {
  it('leser oppgaver og ser bort fra ugyldige felt', () => {
    expect(toTask('a', { title: 'Vaske kjøkken', time: '25:00', days: [1, 9, 3, 1] })).toEqual({
      id: 'a',
      title: 'Vaske kjøkken',
      days: [1, 3],
    });
    expect(toTask('b', { title: ' ' })).toBeNull();
  });

  it('hverdager som standard, ellers valgte dager', () => {
    expect(taskOn({ id: 'a', title: 'X' }, MON)).toBe(true);
    expect(taskOn({ id: 'a', title: 'X' }, SAT)).toBe(false);
    expect(taskOn({ id: 'a', title: 'X', days: [6] }, SAT)).toBe(true);
    expect(taskOn({ id: 'a', title: 'X', days: [2] }, MON)).toBe(false);
  });

  it('sorterer med klokkeslett først', () => {
    const list = tasksForDay(
      [
        { id: 'c', title: 'Rydde gymsal' },
        { id: 'b', title: 'Sjekke DIPS', time: '11:30' },
        { id: 'a', title: 'Bestille utstyr', time: '09:00' },
        { id: 'd', title: 'Vaske kjøkken' },
      ],
      MON,
    );
    expect(list.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('tekst for dager, oppsummering og forsinket', () => {
    expect(daysText(undefined)).toBe('Hverdager');
    expect(daysText([1, 3])).toBe('Man, Ons');
    expect(daysText([1, 2, 3, 4, 5, 6, 7])).toBe('Hver dag');
    const tasks = [
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
      { id: 'c', title: 'C' },
    ];
    const takes = toTakes({
      a: { uid: 'k', name: 'Kari', done: true },
      b: { uid: 'o', name: 'Ola' },
      x: 3,
    });
    expect(doneSummary(tasks, takes)).toEqual({ done: 1, open: 1, total: 3 });
    expect(isLate({ id: 'a', title: 'A', time: '11:30' }, undefined, 11 * 60 + 31)).toBe(true);
    expect(isLate({ id: 'a', title: 'A', time: '11:30' }, takes.a, 13 * 60)).toBe(false);
  });

  it('tittel: 2–40 tegn uten fødselsnummer', () => {
    expect(taskProblem('Vaske kjøkken')).toBeNull();
    expect(taskProblem('x')).not.toBeNull();
    expect(taskProblem('x'.repeat(41))).not.toBeNull();
    expect(taskProblem('Ring 01019912345')).not.toBeNull();
  });
});
