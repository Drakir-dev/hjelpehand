import { describe, expect, it } from 'vitest';

import { looksLikeIdNumber, privacyProblem } from '../src/lib/privacy';

describe('fødselsnummer-sperre', () => {
  it('stopper 11 siffer, også med mellomrom etter de seks første', () => {
    expect(looksLikeIdNumber('01019912345')).toBe(true);
    expect(looksLikeIdNumber('tar pas 010199 12345 nå')).toBe(true);
    expect(privacyProblem('010199 12345')).toMatch(/fødselsnummer/);
  });
  it('slipper gjennom vanlig tekst, klokkeslett, rom og telefonnummer', () => {
    for (const t of ['Kommer om 5 min', 'Rom 07 kl. 12:30', '912 34 567', '98765432', '']) {
      expect(looksLikeIdNumber(t)).toBe(false);
      expect(privacyProblem(t)).toBeNull();
    }
  });
});
