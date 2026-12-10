// Skriftskala (Rikard 9. des: «vurder font, skriftstørrelse og tykkelse kritisk»).
// Seks nivåer og faste tykkelser, brukt likt i hele appen. Ny tekst skal bruke ett av disse
// (`...font.body`) i stedet for egne tall. Skrift: Plus Jakarta Sans på nett (Ahus, 10. des).
// Rikard 10. des («teksten er veldig stor»): skalaen tonet ned ett hakk (28/22/18 → 24/20/17),
// tekstfelt bruker `body` og store knapper `heading`. Telefonens egen skriftstørrelse virker fortsatt.
// Tykkelse: 800 bare for store titler, 700 for knapper og det som skal fremheves, 500 for vanlig
// tekst (400 så tynn og «fremmed» ut ved siden av de fete knappene).
import { Platform } from 'react-native';

/**
 * Plus Jakarta Sans fra Ahus-profilen (Rikard 10. des) på nett, der teamet bruker appen. Fila
 * ligger i public/fonts (variabel tykkelse 200–800). I Expo Go brukes telefonens skrift.
 */
const family = Platform.OS === 'web' ? "'Plus Jakarta Sans', system-ui, sans-serif" : undefined;
const f = family ? { fontFamily: family } : {};

export const font = {
  /** «Hei, Rikard», store tall. */
  display: { ...f, fontSize: 24, fontWeight: '800' },
  /** Overskrifter: «Be om hjelp», «Kolleger», skjermtitler. */
  title: { ...f, fontSize: 20, fontWeight: '800' },
  /** Kort-titler og store knapper. */
  heading: { ...f, fontSize: 17, fontWeight: '700' },
  /** Vanlig tekst og vanlige knapper. */
  body: { ...f, fontSize: 16, fontWeight: '500' },
  /** Hjelpetekst, klokkeslett, små knapper. */
  small: { ...f, fontSize: 14, fontWeight: '500' },
  /** Merkelapper og små overskrifter med store bokstaver. */
  label: { ...f, fontSize: 12, fontWeight: '700' },
} as const;

export type FontLevel = keyof typeof font;
