import { describe, expect, it } from 'vitest';

import {
  codeLocation,
  errorToText,
  makeReportGate,
  REPORT_PREFIX,
  shouldIgnore,
} from '../src/lib/errorReport';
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
    expect(t.endsWith('… · x · pc')).toBe(true);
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
  it('hopper over «Script error.» uten detaljer (skript fra et annet nettsted)', () => {
    expect(shouldIgnore('Script error.')).toBe(true);
    expect(shouldIgnore('Script error')).toBe(true);
    expect(shouldIgnore(new Error('Script error in my code'))).toBe(false);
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

describe('codeLocation', () => {
  it('tar bare filnavnet, linje og kolonne', () => {
    expect(
      codeLocation('https://hjelphand.web.app/_expo/static/js/web/entry-ab12.js?x=1', 1, 20345),
    ).toBe('entry-ab12.js:1:20345');
  });
  it('tåler manglende verdier', () => {
    expect(codeLocation('', 0, 0)).toBe('');
    expect(codeLocation(undefined)).toBe('');
    expect(codeLocation('https://x/a.js', 0, 0)).toBe('a.js');
  });
});

describe('errorToText med sted i koden og versjon', () => {
  it('legger til fil, linje og versjon til slutt', () => {
    const t = errorToText(new TypeError('x'), 'ukjent sted', 'iphone-app', {
      location: 'entry-ab.js:1:20345',
      version: '1a2b3c4d5e',
    });
    expect(t).toBe(
      `${REPORT_PREFIX} TypeError: x · ukjent sted · iphone-app · entry-ab.js:1:20345 · v 1a2b3c4`,
    );
  });
  it('kutter meldingen, ikke sted og versjon, når den er lang', () => {
    const t = errorToText(new Error('a'.repeat(500)), 'x', 'pc', {
      location: 'a.js:1:2',
      version: 'abc',
    });
    expect(t.length).toBeLessThanOrEqual(300);
    expect(t.endsWith(' · x · pc · a.js:1:2 · v abc')).toBe(true);
    expect(looksLikeIdNumber(t)).toBe(false);
  });
});
