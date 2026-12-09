// Fargene i appen, lys og mørk (mørk modus valgt 8. des, UX-gjennomgang nr. 6).
// Komponentene bruker `colors` fra ui.tsx. På nett er det CSS-variabler, så hele appen
// bytter farger uten å tegnes på nytt. I Expo Go brukes bare de lyse fargene.

export const lightPalette = {
  text: '#0F172A',
  /** Litt svakere tekst (sted, detaljer). */
  text2: '#334155',
  text3: '#475569',
  // Litt mørkere enn før, så grå tekst holder WCAG AA også på den lyseblå bakgrunnen.
  muted: '#556274',
  faint: '#94A3B8',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  // Én blåfarge for alt man kan trykke på (valgt 8. des, design F).
  primary: '#0369A1',
  /** Blå tekst (lenker, «Spør»). Lysere i mørk modus. */
  link: '#0369A1',
  primarySoft: '#E0F2FE',
  primaryDark: '#075985',
  /** Det blå toppfeltet. */
  brand: '#075985',
  /** Lyse knapper oppå toppfeltet. */
  onBrand: '#FFFFFF',
  help: '#0369A1',
  helpSoft: '#E0F2FE',
  danger: '#B91C1C',
  /** Sterk oransje topp på «Trenger hjelp nå» (hvit tekst, 5,2:1). Lik i begge moduser. */
  urgent: '#C2410C',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',
  successBg: '#DCFCE7',
  successBorder: '#16A34A',
  background: '#F0F7FC',
  card: '#FFFFFF',
  input: '#F8FAFC',
  /** Grå flate (faner, ukedager). */
  neutralBg: '#F1F5F9',
  green: '#166534',
  greenSoft: '#F0FDF4',
  greenTint: '#DCFCE7',
  purple: '#5B21B6',
  purpleBg: '#EDE9FE',
  amber: '#92400E',
  amberSoft: '#FFFBEB',
  red: '#991B1B',
  redBg: '#FEE2E2',
  pauseTint: '#FEF9C3',
  /** Bakgrunn bak den faste «Be om hjelp»-knappen. */
  overlay: 'rgba(240,247,252,0.94)',
};

export type Palette = typeof lightPalette;
export type ColorName = keyof Palette;

/** Mørk modus: dyp marineblå bakgrunn, samme blåtone, tydelige statusfarger. */
export const darkPalette: Palette = {
  text: '#E8EEF6',
  text2: '#C6D1DE',
  text3: '#AEBBCB',
  muted: '#9AA9BB',
  faint: '#6E7E93',
  border: '#24324A',
  borderStrong: '#3A4B66',
  primary: '#0B74B5',
  link: '#7DD3FC',
  primarySoft: '#0F2F4C',
  primaryDark: '#BAE6FD',
  brand: '#0A2540',
  onBrand: '#DCEFFC',
  help: '#0B74B5',
  helpSoft: '#0F2F4C',
  danger: '#FCA5A5',
  urgent: '#C2410C',
  warningBg: '#3A2C0B',
  warningBorder: '#D97706',
  successBg: '#0F2E1D',
  successBorder: '#22C55E',
  background: '#0A1222',
  card: '#131D30',
  input: '#1A263B',
  neutralBg: '#1C2840',
  green: '#86EFAC',
  greenSoft: '#0F2A1C',
  greenTint: '#14432A',
  purple: '#C4B5FD',
  purpleBg: '#2A2152',
  amber: '#FCD34D',
  amberSoft: '#2B220C',
  red: '#FCA5A5',
  redBg: '#3E1A1F',
  pauseTint: '#3A330D',
  overlay: 'rgba(10,18,34,0.94)',
};

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_LABELS: Record<ThemeMode, string> = {
  system: 'Som telefonen',
  light: 'Lys',
  dark: 'Mørk',
};

export function cssVarName(name: string): string {
  return `--c-${name}`;
}

function block(p: Palette): string {
  return Object.entries(p)
    .map(([k, v]) => `${cssVarName(k)}:${v};`)
    .join('');
}

/**
 * CSS som setter fargene. «Som telefonen» følger `prefers-color-scheme`;
 * Lys/Mørk settes med `data-theme` på <html>.
 */
export function themeCss(): string {
  return [
    `:root{${block(lightPalette)}color-scheme:light;}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${block(darkPalette)}color-scheme:dark;}}`,
    `:root[data-theme="dark"]{${block(darkPalette)}color-scheme:dark;}`,
    `html,body{background-color:var(${cssVarName('background')});}`,
  ].join('\n');
}

/** Er mørk modus i bruk, gitt valget og telefonens innstilling? */
export function isDark(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === 'dark' || (mode === 'system' && systemDark);
}
