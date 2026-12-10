import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

const { addRecent, splitPlaces } = await import('../src/lib/recentPlaces');
const { PLACES } = await import('../src/config/places');

const places = [
  ...PLACES.map((p) => ({ ...p, custom: false })),
  { id: 'basseng', navn: 'Basseng', custom: true },
  { id: 'hjemme', navn: 'Hjemme', custom: true },
];
const ids = (ps: { id: string }[]) => ps.map((p) => p.id);

describe('recentPlaces', () => {
  it('viser postene og Gymsal først når ingenting er brukt', () => {
    const { first, rest } = splitPlaces(places, null, []);
    expect(ids(first)).toEqual(['s105', 's205', 's305', 's401', 'treningssal', 'intensiv']);
    expect(rest).toHaveLength(places.length - 6);
  });

  it('tar med valgt sted og sist brukte, i stedslistas rekkefølge', () => {
    const { first, rest } = splitPlaces(places, 'basseng', ['kontor', 'lunsj']);
    expect(ids(first)).toEqual(['s105', 's205', 's305', 'kontor', 'lunsj', 'basseng']);
    expect(ids(rest)).toContain('s401');
  });

  it('bruker posten uten rom', () => {
    expect(ids(splitPlaces(places, 's305_r07', ['moterom'], 2).first)).toEqual(['s305', 'moterom']);
  });

  it('hopper over steder som ikke finnes lenger', () => {
    expect(ids(splitPlaces(places, null, ['borte', 'annet'], 2).first)).toEqual(['s105', 'annet']);
  });

  it('husker sist brukte først, uten rom og uten dobbel', () => {
    expect(addRecent(['kontor', 's205'], 's205_r03')).toEqual(['s205', 'kontor']);
    expect(addRecent(['s205'], 's205')).toEqual(['s205']);
  });
});
