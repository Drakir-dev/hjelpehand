import { describe, expect, it } from 'vitest';

import { infoProblem, isNewMember, searchInfo, sortInfo, toInfo } from '../src/lib/teamInfo';

const at = new Date('2026-12-01T09:00:00Z');
const a = {
  id: 'a',
  title: 'Nøkler',
  text: 'Henges i skapet på kontoret',
  byName: 'Kari',
  updatedAt: at,
};
const b = {
  id: 'b',
  title: 'Gymsal',
  text: 'Rydd matter etter bruk',
  byName: 'Ola',
  updatedAt: at,
};

describe('nyttig å vite', () => {
  it('leser, sorterer og søker', () => {
    expect(toInfo('x', { title: 'T' })).toBeNull();
    expect(sortInfo([a, b]).map((i) => i.id)).toEqual(['b', 'a']);
    expect(searchInfo([a, b], 'skapet').map((i) => i.id)).toEqual(['a']);
    expect(searchInfo([a, b], ' ')).toHaveLength(2);
  });

  it('krever overskrift og tekst, med grenser og uten fødselsnummer', () => {
    expect(infoProblem('Nøkler', 'I skapet')).toBeNull();
    expect(infoProblem('N', 'I skapet')).not.toBeNull();
    expect(infoProblem('Nøkler', ' ')).not.toBeNull();
    expect(infoProblem('Nøkler', 'x'.repeat(301))).not.toBeNull();
    expect(infoProblem('Nøkler', 'Ring 01019912345')).not.toBeNull();
  });

  it('ny i teamet de første 14 dagene', () => {
    expect(isNewMember(at, new Date('2026-12-10T09:00:00Z'))).toBe(true);
    expect(isNewMember(at, new Date('2026-12-20T09:00:00Z'))).toBe(false);
  });
});
