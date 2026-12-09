import { describe, expect, it } from 'vitest';

import { feedbackProblem, sortFeedback, toFeedback, type Feedback } from '../src/lib/feedback';

describe('feedbackProblem', () => {
  it('godtar vanlig tekst', () => {
    expect(feedbackProblem('Større knapper, takk')).toBeNull();
  });
  it('krever litt tekst og maks 300 tegn', () => {
    expect(feedbackProblem('  ok ')).toBe('Skriv litt mer.');
    expect(feedbackProblem('a'.repeat(301))).toBe('Maks 300 tegn.');
  });
  it('stopper noe som ligner fødselsnummer', () => {
    expect(feedbackProblem('Pasient 01019012345')).toMatch(/fødselsnummer/);
  });
});

describe('toFeedback og sortFeedback', () => {
  const at = (iso: string) => ({ toDate: () => new Date(iso) });
  it('leser dokumentet og ukjent type blir forslag', () => {
    const f = toFeedback('a', {
      uid: 'u',
      name: 'Kari',
      kind: 'x',
      text: 'Hei',
      createdAt: at('2026-12-09T08:00:00Z'),
    });
    expect(f).toMatchObject({ id: 'a', kind: 'forslag', done: false });
    expect(toFeedback('b', { uid: 'u' })).toBeNull();
  });
  it('ikke ferdige først, så nyeste først', () => {
    const mk = (id: string, iso: string, done = false) =>
      toFeedback(id, {
        uid: 'u',
        name: 'K',
        kind: 'feil',
        text: 't',
        createdAt: at(iso),
        done,
      }) as Feedback;
    const sorted = sortFeedback([
      mk('gammel', '2026-12-08T08:00:00Z'),
      mk('ferdig', '2026-12-09T09:00:00Z', true),
      mk('ny', '2026-12-09T08:00:00Z'),
    ]);
    expect(sorted.map((f) => f.id)).toEqual(['ny', 'gammel', 'ferdig']);
  });
});
