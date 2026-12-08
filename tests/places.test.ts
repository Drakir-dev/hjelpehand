import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseApp', () => ({ db: {} }));
vi.mock('@/config/places', () => ({ PLACES: [] }));

const { isValidPlaceName, placeIdFromName } = await import('../src/lib/places');

describe('placeIdFromName', () => {
  it('lager korte id-er', () => {
    expect(placeIdFromName('Rom 12')).toBe('rom_12');
    expect(placeIdFromName('Bassengøvelse')).toBe('bassengovelse');
    expect(placeIdFromName('  Gym – 2. etg ')).toBe('gym_2_etg');
    expect(placeIdFromName('Kjøkken på Ærø')).toBe('kjokken_pa_aero');
  });
});

describe('isValidPlaceName', () => {
  it('godtar vanlige romnavn', () => {
    expect(isValidPlaceName('Rom 12')).toBe(true);
    expect(isValidPlaceName('Bassengøvelse')).toBe(true);
    expect(isValidPlaceName('2. etg')).toBe(true);
  });
  it('stopper for kort, for langt og rare tegn', () => {
    expect(isValidPlaceName('a')).toBe(false);
    expect(isValidPlaceName('a'.repeat(21))).toBe(false);
    expect(isValidPlaceName('Ola (f. 1950)')).toBe(false);
    expect(isValidPlaceName('rom@12')).toBe(false);
  });
});
