import { describe, expect, it } from 'vitest';

import {
  CODE_ALPHABET,
  formatRecoveryCode,
  isValidRecoveryCode,
  makeRecoveryCode,
  normalizeRecoveryCode,
} from '../src/lib/recovery';

describe('gjenopprettingskode', () => {
  it('lager 8 tegn uten I, O, 0 og 1', () => {
    for (let i = 0; i < 50; i++) {
      const code = makeRecoveryCode((n) => crypto.getRandomValues(new Uint8Array(n)));
      expect(isValidRecoveryCode(code)).toBe(true);
      expect(code).not.toMatch(/[IO01]/);
    }
    expect(CODE_ALPHABET).toHaveLength(32);
  });
  it('godtar mellomrom, bindestrek og små bokstaver når man skriver', () => {
    expect(normalizeRecoveryCode(' k7qm-4xtb ')).toBe('K7QM4XTB');
    expect(isValidRecoveryCode(normalizeRecoveryCode('k7qm 4xtb'))).toBe(true);
  });
  it('avviser feil lengde og ukjente tegn', () => {
    expect(isValidRecoveryCode('K7QM4XT')).toBe(false);
    expect(isValidRecoveryCode('K7QM4XTO')).toBe(false);
  });
  it('vises med bindestrek i midten', () => {
    expect(formatRecoveryCode('K7QM4XTB')).toBe('K7QM-4XTB');
  });
});
