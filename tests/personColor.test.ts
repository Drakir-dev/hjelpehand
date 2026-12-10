import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { PERSON_COLORS } from '../src/config/theme';
import { isPersonColor, personColorId, personHex, PERSON_COLOR_IDS } from '../src/lib/personColor';

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

describe('egen farge', () => {
  it('valgt farge brukes', () => {
    expect(personColorId('abc', 'rosa')).toBe('rosa');
    expect(personHex('abc', 'petrol')).toBe(PERSON_COLORS.petrol.hex);
  });

  it('uten valg (eller ukjent verdi) gir en fast farge ut fra uid', () => {
    const a = personColorId('uid-123');
    expect(personColorId('uid-123')).toBe(a);
    expect(personColorId('uid-123', 'gronn')).toBe(a);
    expect(PERSON_COLOR_IDS).toContain(a);
  });

  it('kjenner bare fargene i lista', () => {
    expect(isPersonColor('bla')).toBe(true);
    expect(isPersonColor('#FF0000')).toBe(false);
    expect(isPersonColor(undefined)).toBe(false);
  });

  it('hvit forbokstav har minst 4,5:1 kontrast på alle fargene', () => {
    for (const { hex } of Object.values(PERSON_COLORS)) {
      expect(1.05 / (lum(hex) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reglene kjenner de samme fargene', () => {
    const rules = readFileSync('firestore.rules', 'utf8');
    const m = rules.match(/d\.color in \[([^\]]+)\]/);
    const ids = m![1].split(',').map((x) => x.trim().replace(/'/g, ''));
    expect(ids.sort()).toEqual([...PERSON_COLOR_IDS].sort());
  });
});
