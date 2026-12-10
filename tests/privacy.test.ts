import { describe, expect, it } from 'vitest';

import { looksLikeIdNumber, privacyProblem, sameNameTaken } from '../src/lib/privacy';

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

describe('fødselsnummer med skilletegn (gjennomgang 10. des)', () => {
  it('stopper bindestrek, punktum og dato-form', () => {
    for (const t of ['010190-12345', '01.01.90 12345', '01-01-90-12345', '01/01/90 12345', '010190.12345']) {
      expect(looksLikeIdNumber(t)).toBe(true);
    }
  });
  it('slipper gjennom datoer, klokkeslett og telefon', () => {
    for (const t of ['Møte 10.12.2026 kl 14', '12:30-13:15', '+47 912 34 567', 'S205 rom 07', '2026-12-10']) {
      expect(looksLikeIdNumber(t)).toBe(false);
    }
  });
});

describe('samme navn som en annen', () => {
  it('ser bort fra store/små bokstaver og ekstra mellomrom', () => {
    expect(sameNameTaken(' kari  nordmann', ['Kari Nordmann'])).toBe(true);
    expect(sameNameTaken('Kari N', ['Kari Nordmann'])).toBe(false);
  });
});
