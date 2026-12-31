import { describe, expect, it } from 'vitest';

import { quoted } from '../src/lib/quote';

describe('quoted', () => {
  it('setter « » rundt teksten', () => {
    expect(quoted('Har tid til 11')).toBe('«Har tid til 11»');
  });
  it('fjerner anførselstegn personen skrev selv', () => {
    for (const t of ['"Alt"', '“Alt”', '„Alt“', '«Alt»', ' "Alt" '])
      expect(quoted(t)).toBe('«Alt»');
  });
  it('lar anførselstegn inne i teksten stå', () => {
    expect(quoted('Rom "7" eller "8"')).toBe('«Rom "7" eller "8"»');
    expect(quoted('"A" og "B"')).toBe('«"A" og "B"»');
    expect(quoted('"')).toBe('«"»');
  });
});
