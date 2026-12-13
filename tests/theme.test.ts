import { describe, expect, it } from 'vitest';

import {
  brandGradient,
  darkPalette,
  fixedColors,
  isDark,
  lightPalette,
  themeCss,
  type Palette,
} from '../src/config/theme';

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// Tekst på flate som må holde WCAG AA (4,5:1) i begge moduser.
const PAIRS: [keyof Palette, keyof Palette][] = [
  ['text', 'background'],
  ['text', 'card'],
  ['text2', 'card'],
  ['text3', 'card'],
  ['muted', 'card'],
  ['muted', 'background'],
  ['link', 'card'],
  ['link', 'background'],
  ['primaryDark', 'primarySoft'],
  ['danger', 'card'],
  ['green', 'greenTint'],
  ['green', 'greenSoft'],
  ['purple', 'purpleBg'],
  ['amber', 'warningBg'],
  ['red', 'redBg'],
  ['text', 'neutralBg'],
  ['text', 'pauseTint'],
  ['text', 'warningBg'],
  ['heading', 'background'],
  ['heading', 'card'],
  ['bandText', 'band'],
  ['bandStrong', 'band'],
  ['link', 'band'],
  ['navText', 'nav'],
  ['navOnText', 'navOn'],
  ['onUrgent', 'urgent'],
  ['onUrgentCard', 'urgentCard'],
  ['burgundy', 'burgundyBg'],
  ['blue', 'primarySoft'],
  ['heading', 'neutralBg'],
  ['text3', 'neutralBg'],
  // Gjennomgang 13. des: ikoner og tekst i blått i chatten og på «Venter»-skjermen.
  ['link', 'primarySoft'],
  ['muted', 'input'],
];

describe('fargetema', () => {
  it('lys og mørk har de samme fargene', () => {
    expect(Object.keys(darkPalette).sort()).toEqual(Object.keys(lightPalette).sort());
  });

  for (const [name, p] of [
    ['lys', lightPalette],
    ['mørk', darkPalette],
  ] as const) {
    it(`${name}: tekst holder 4,5:1`, () => {
      for (const [fg, bg] of PAIRS) {
        expect(contrast(p[fg], p[bg]), `${fg} på ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
    it(`${name}: hvit tekst på knappene holder 4,5:1`, () => {
      expect(contrast('#FFFFFF', p.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast('#FFFFFF', p.brand)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.brand, p.onBrand)).toBeGreaterThanOrEqual(4.5);
      expect(contrast('#FFFFFF', p.greenSolid)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.onPrimary, p.greenSolid)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: teksten i toppen holder 4,5:1 over hele fargeovergangen`, () => {
      for (const bg of [p.brand, p.brandGlow, p.brandEdge]) {
        expect(contrast('#FFFFFF', bg), `hvit på ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast('#D5EEF6', bg), `lys blå på ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast('#FECF8D', bg), `«Bytt» på ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it('faste farger på den mørkeblå toppen og i banneret holder kontrasten', () => {
    const f = fixedColors;
    for (const bg of [lightPalette.brand, darkPalette.brand, darkPalette.brandGlow]) {
      for (const fg of [f.topText, f.topAccent, f.topWarning]) {
        expect(contrast(fg, bg), `${fg} på ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      // Kant rundt statusknappene og stedsnåla: minst 3:1 (ikke tekst).
      for (const fg of [f.ringLedig, f.ringOpptatt, f.ringPause, f.ringBorte, f.topPin]) {
        expect(contrast(fg, bg), `${fg} på ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
    for (const bg of [f.alertNy, f.alertKommer, f.alertSvar, f.alertTest, f.badgeRed]) {
      expect(contrast('#FFFFFF', bg), `hvit på ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(f.onBadge, f.badge)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(f.onGreenSoft, lightPalette.greenSolid)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(f.onGreenSoft, darkPalette.greenSolid)).toBeGreaterThanOrEqual(4.5);
  });

  it('CSS har lyse farger, mørke for telefonen og for valget Mørk', () => {
    const css = themeCss();
    expect(css).toContain('--c-background:#EFEDE6');
    expect(css).toContain('prefers-color-scheme: dark');
    expect(css).toContain(':root[data-theme="dark"]');
    expect(css).toContain(':root:not([data-theme="light"])');
  });

  it('fargeovergangen i toppen bruker Ahus-blått', () => {
    const g = brandGradient(lightPalette);
    expect(g).toContain('radial-gradient');
    expect(g).toContain('#002042');
  });

  it('isDark', () => {
    expect(isDark('system', true)).toBe(true);
    expect(isDark('system', false)).toBe(false);
    expect(isDark('light', true)).toBe(false);
    expect(isDark('dark', false)).toBe(true);
  });
});
