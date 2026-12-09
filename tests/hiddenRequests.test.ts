import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

const { hiddenOn, hideRequest, parseHidden, NO_HIDDEN } = await import('../src/lib/hiddenRequests');

describe('skjulte forespørsler («Kan ikke nå»)', () => {
  it('huskes for dagens arbeidsdag og glemmes neste dag', () => {
    const h = hideRequest(NO_HIDDEN, '2026-12-09', 'a');
    expect(hiddenOn(h, '2026-12-09')).toEqual(['a']);
    expect(hiddenOn(h, '2026-12-10')).toEqual([]);
    const next = hideRequest(h, '2026-12-10', 'b');
    expect(next).toEqual({ day: '2026-12-10', ids: ['b'] });
  });

  it('samme id lagres bare én gang', () => {
    const h = hideRequest(hideRequest(NO_HIDDEN, 'd', 'a'), 'd', 'a');
    expect(h.ids).toEqual(['a']);
  });

  it('tåler ødelagt lagring', () => {
    expect(parseHidden('{oops')).toEqual(NO_HIDDEN);
    expect(parseHidden(null)).toEqual(NO_HIDDEN);
    expect(parseHidden('{"day":"d","ids":["a",3]}')).toEqual({ day: 'd', ids: ['a'] });
  });
});
