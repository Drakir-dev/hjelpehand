import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Keyboard: {}, Platform: { OS: 'web' } }));

import { keyboardOpenFrom } from '../src/lib/keyboard';

describe('tastatur oppe', () => {
  it('bare når synlig høyde er klart lavere enn vinduet', () => {
    expect(keyboardOpenFrom(844, 844)).toBe(false);
    expect(keyboardOpenFrom(780, 844)).toBe(false); // adresselinja
    expect(keyboardOpenFrom(500, 844)).toBe(true);
  });
});
