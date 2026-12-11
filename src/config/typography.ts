// Skriftskala (Rikard 9. des: «vurder font, skriftstørrelse og tykkelse kritisk»).
// Seks nivåer og faste tykkelser, brukt likt i hele appen. Ny tekst skal bruke ett av disse
// (`...font.body`) i stedet for egne tall. Skrift: Plus Jakarta Sans på nett (Ahus, 10. des).
// Rikard 10. des («teksten er veldig stor»): skalaen tonet ned ett hakk (28/22/18 → 24/20/17),
// tekstfelt bruker `body` og store knapper `heading`. Android følger telefonens skriftstørrelse;
// i tillegg kan man velge Stor/Større i appen (se TEXT_SIZES).
// Rikard 11. des (skisse A, «litt mindre skrift i hele appen»): ett hakk til ned,
// 24/20/17/16/14/12 → 22/18/16/15/13/12. «Stor» (×1.15) er nå omtrent den gamle Normal.
// Tykkelse: 800 bare for store titler, 700 for knapper og det som skal fremheves, 500 for vanlig
// tekst (400 så tynn og «fremmed» ut ved siden av de fete knappene).
import { Platform } from 'react-native';

/**
 * Plus Jakarta Sans fra Ahus-profilen (Rikard 10. des) på nett, der teamet bruker appen. Fila
 * ligger i public/fonts (variabel tykkelse 200–800). I Expo Go brukes telefonens skrift.
 */
const family = Platform.OS === 'web' ? "'Plus Jakarta Sans', system-ui, sans-serif" : undefined;
const f = family ? { fontFamily: family } : {};

/**
 * Tekststørrelse i appen (gjennomgang 10. des): iPhone bruker ikke telefonens tekststørrelse i
 * nettapper, så man velger under Meny → Utseende. Leses én gang ved start; et nytt valg laster
 * appen på nytt (`src/lib/textSize.ts`).
 */
export const TEXT_SIZES = [
  { id: 'normal', label: 'Normal', scale: 1 },
  { id: 'stor', label: 'Stor', scale: 1.15 },
  { id: 'storre', label: 'Større', scale: 1.3 },
] as const;
export type TextSizeId = (typeof TEXT_SIZES)[number]['id'];
export const TEXT_SIZE_KEY = 'hh-text-size';

export function readTextSize(): TextSizeId {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'normal';
  try {
    const v = window.localStorage.getItem(TEXT_SIZE_KEY);
    return TEXT_SIZES.some((t) => t.id === v) ? (v as TextSizeId) : 'normal';
  } catch {
    return 'normal';
  }
}

/** Gjeldende skala (1, 1.15 eller 1.3). */
export const textScale = TEXT_SIZES.find((t) => t.id === readTextSize())?.scale ?? 1;
const size = (n: number) => Math.round(n * textScale);

export const font = {
  /** «Hei, Rikard», store tall. */
  display: { ...f, fontSize: size(22), fontWeight: '800' },
  /** Overskrifter: «Be om hjelp», «Kolleger», skjermtitler. */
  title: { ...f, fontSize: size(18), fontWeight: '800' },
  /** Kort-titler og store knapper. */
  heading: { ...f, fontSize: size(16), fontWeight: '700' },
  /** Vanlig tekst og vanlige knapper. */
  body: { ...f, fontSize: size(15), fontWeight: '500' },
  /** Hjelpetekst, klokkeslett, små knapper. */
  small: { ...f, fontSize: size(13), fontWeight: '500' },
  /** Merkelapper og små overskrifter med store bokstaver. */
  label: { ...f, fontSize: size(12), fontWeight: '700' },
} as const;

export type FontLevel = keyof typeof font;

/**
 * Tekstfelt får aldri mindre enn 16 px på nett: iPhone zoomer inn hele siden når man trykker i
 * et felt med mindre skrift. Gjelder alle felt uten å endre hver enkelt stil.
 */
export const INPUT_MIN_PX = 16;
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const px = Math.max(INPUT_MIN_PX, font.body.fontSize);
  const el = document.createElement('style');
  el.textContent = `input, textarea { font-size: ${px}px !important; }`;
  document.head.appendChild(el);
}
