import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/firebaseApp', () => ({ db: {} }));
vi.mock('@/config/places', async () => await import('../src/config/places'));

const { isValidPlaceName, placeIdFromName, placeNameFrom } = await import('../src/lib/places');
const { splitRoom, withRoom } = await import('../src/config/places');

describe('ingen bestemt plass', () => {
  it('«flere_steder» vises som «Flere steder»', () => {
    expect(placeNameFrom([], 'flere_steder')).toBe('Flere steder');
  });
  it('id-en passer formen reglene krever', () => {
    expect('flere_steder').toMatch(/^[a-z0-9_]{1,24}$/);
  });
});

describe('rom på posten', () => {
  const places = [
    { id: 's205', navn: 'S205', custom: false, rom: 20 },
    { id: 'kontor', navn: 'Kontor', custom: false },
  ];
  it('lagrer rom i stedets id', () => {
    expect(withRoom('s205', 7)).toBe('s205_r07');
    expect(withRoom('s205', null)).toBe('s205');
    expect(splitRoom('s205_r07')).toEqual({ base: 's205', room: 7 });
    expect(splitRoom('s205')).toEqual({ base: 's205', room: null });
  });
  it('godtar bare rom 01–20 på steder med rom', () => {
    expect(splitRoom('s205_r21').room).toBeNull();
    expect(splitRoom('s205_r00').room).toBeNull();
    expect(splitRoom('kontor_r03')).toEqual({ base: 'kontor_r03', room: null });
  });
  it('viser «S205 · rom 07»', () => {
    expect(placeNameFrom(places, 's205_r07')).toBe('S205 · rom 07');
    expect(placeNameFrom(places, 's205')).toBe('S205');
    expect(placeNameFrom(places, 'sengepost')).toBe('Annet sted');
  });
});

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

describe('DIPS som sted (Rikard 9. des)', async () => {
  const { placeName, DIPS_PLACE } = await import('../src/config/places');
  const { fixedPlaceName } = await import('../push/src/logic');
  it('vises som DIPS i appen og i varsler', () => {
    expect(placeName(DIPS_PLACE)).toBe('DIPS');
    expect(fixedPlaceName(DIPS_PLACE)).toBe('DIPS');
  });
});
