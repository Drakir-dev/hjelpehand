import { describe, expect, it } from 'vitest';

import { cleanOpts, pollProblem, pollRows, votedText } from '../src/lib/poll';

describe('pollProblem', () => {
  it('godtar spørsmål med to svar', () => {
    expect(pollProblem('Pizza fredag?', ['Ja', 'Nei', ''])).toBeNull();
  });
  it('krever spørsmål og minst to svar', () => {
    expect(pollProblem(' ', ['Ja', 'Nei'])).toMatch(/spørsmålet/);
    expect(pollProblem('Pizza?', ['Ja', ' '])).toMatch(/to svar/);
  });
  it('stopper like svar, for lange svar og fødselsnummer', () => {
    expect(pollProblem('Pizza?', ['Ja', 'ja'])).toMatch(/like/);
    expect(pollProblem('Pizza?', ['Ja', 'x'.repeat(31)])).toMatch(/30/);
    expect(pollProblem('Pizza?', ['Ja', '01019912345'])).not.toBeNull();
  });
});

describe('pollRows', () => {
  it('teller stemmer, finner min og regner andel', () => {
    const { rows, total } = pollRows(['Ja', 'Nei'], { a: 0, b: 0, me: 1, x: 3 }, 'me');
    expect(total).toBe(3);
    expect(rows[0].uids).toEqual(['a', 'b']);
    expect(rows[1].mine).toBe(true);
    expect(rows[0].share).toBeCloseTo(2 / 3);
  });
  it('uten stemmer', () => {
    expect(pollRows(['Ja', 'Nei'], undefined, 'me').total).toBe(0);
    expect(votedText(0)).toBe('Ingen har stemt ennå');
    expect(votedText(2)).toBe('2 har stemt');
  });
  it('cleanOpts fjerner tomme', () => {
    expect(cleanOpts([' Ja ', '', 'Nei'])).toEqual(['Ja', 'Nei']);
  });
});
