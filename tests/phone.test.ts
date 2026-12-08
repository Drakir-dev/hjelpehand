import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Linking: { openURL: vi.fn() } }));

const { cleanPhone, formatPhone, isValidPhone } = await import('../src/lib/phone');

describe('telefonnummer', () => {
  it('rydder og sjekker', () => {
    expect(cleanPhone('912 34 567')).toBe('91234567');
    expect(isValidPhone('912 34 567')).toBe(true);
    expect(isValidPhone('+47 912 34 567')).toBe(true);
    expect(isValidPhone('1234')).toBe(false);
    expect(isValidPhone('ring meg')).toBe(false);
  });

  it('viser norske nummer pent', () => {
    expect(formatPhone('91234567')).toBe('912 34 567');
    expect(formatPhone('+4791234567')).toBe('912 34 567');
    expect(formatPhone('+46701234567')).toBe('+46701234567');
  });
});
