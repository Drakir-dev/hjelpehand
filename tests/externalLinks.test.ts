import { describe, expect, it } from 'vitest';

import { EXTERNAL_LINKS } from '../src/config/externalLinks';
import { linksFor } from '../src/lib/externalLinks';

describe('eksterne lenker', () => {
  it('har unike id-er og bare https-adresser', () => {
    const ids = EXTERNAL_LINKS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of EXTERNAL_LINKS) expect(l.url.startsWith('https://')).toBe(true);
  });

  it('har Testbank og CareToTranslate', () => {
    expect(EXTERNAL_LINKS.map((l) => l.id)).toEqual(['testbank', 'caretotranslate']);
  });

  it('viser lenker uten sektor for alle, og sektorlenker bare for riktig sektor', () => {
    const links = [
      { id: 'a', label: 'A', sub: '', url: 'https://a', icon: 'testbank' as const },
      {
        id: 'b',
        label: 'B',
        sub: '',
        url: 'https://b',
        icon: 'testbank' as const,
        sectors: ['nevro'],
      },
    ];
    expect(linksFor(undefined, links).map((l) => l.id)).toEqual(['a']);
    expect(linksFor('orto', links).map((l) => l.id)).toEqual(['a']);
    expect(linksFor('nevro', links).map((l) => l.id)).toEqual(['a', 'b']);
  });
});
