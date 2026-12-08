import { describe, expect, it } from 'vitest';

import { problemFrom } from '../src/lib/connection';

const ok = { fromCache: false, browserOffline: false, error: null };

describe('problemFrom', () => {
  it('ingen melding når alt er i orden', () => {
    expect(problemFrom(ok, true)).toBeNull();
  });
  it('uten nett vises først etter noen sekunder', () => {
    expect(problemFrom({ ...ok, fromCache: true }, false)).toBeNull();
    expect(problemFrom({ ...ok, fromCache: true }, true)).toBe('uten_nett');
  });
  it('nettleseren sier offline: vis med en gang', () => {
    expect(problemFrom({ ...ok, browserOffline: true }, false)).toBe('uten_nett');
  });
  it('feil og brukt kvote går foran', () => {
    expect(problemFrom({ ...ok, fromCache: true, error: 'kvote' }, true)).toBe('kvote');
    expect(problemFrom({ ...ok, error: 'feil' }, false)).toBe('feil');
  });
});
