import { describe, expect, it } from 'vitest';

import { errorToText, makeReportGate, REPORT_PREFIX, shouldIgnore } from '../src/lib/errorReport';
import { looksLikeIdNumber } from '../src/lib/privacy';

describe('errorToText', () => {
  it('tar med type, melding, sted og telefon', () => {
    const t = errorToText(new TypeError('x is undefined'), 'skjermen krasjet', 'android');
    expect(t).toBe(`${REPORT_PREFIX} TypeError: x is undefined · skjermen krasjet · android`);
  });
  it('bytter lange tallrekker, så det aldri ligner et fødselsnummer', () => {
    const t = errorToText(new Error('id 01019012345 og 123456 7890'), 'x', 'pc');
    expect(t).not.toMatch(/\d{5}/);
    expect(looksLikeIdNumber(t)).toBe(false);
  });
  it('holder seg innenfor 300 tegn', () => {
    const t = errorToText(new Error('a'.repeat(500)), 'x', 'pc');
    expect(t.length).toBe(300);
    expect(t.endsWith('…')).toBe(true);
  });
  it('tåler tekst og rare verdier', () => {
    expect(errorToText('noe skjedde', 'x', 'pc')).toContain('noe skjedde');
    expect(errorToText({ a: 1 }, 'x', 'pc')).toContain('{"a":1}');
  });
});

describe('shouldIgnore', () => {
  it('hopper over nettfeil og nettleserstøy', () => {
    expect(shouldIgnore(new Error('Failed to fetch'))).toBe(true);
    expect(shouldIgnore(new Error('ResizeObserver loop limit exceeded'))).toBe(true);
    expect(shouldIgnore(new Error('Failed to get document because the client is offline.'))).toBe(
      true,
    );
  });
  it('rapporterer vanlige feil', () => {
    expect(shouldIgnore(new TypeError('Cannot read properties of undefined'))).toBe(false);
  });
});

describe('makeReportGate', () => {
  it('slipper samme feil bare én gang og høyst max totalt', () => {
    const gate = makeReportGate(2);
    expect(gate('a')).toBe(true);
    expect(gate('a')).toBe(false);
    expect(gate('b')).toBe(true);
    expect(gate('c')).toBe(false);
  });
});
