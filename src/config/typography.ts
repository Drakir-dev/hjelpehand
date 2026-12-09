// Skriftskala (Rikard 9. des: «vurder font, skriftstørrelse og tykkelse kritisk»).
// Seks nivåer og faste tykkelser, brukt likt i hele appen. Ny tekst skal bruke ett av disse
// (`...font.body`) i stedet for egne tall. Telefonens egen skrift (Roboto / San Francisco).
// Tykkelse: 800 bare for store titler, 700 for knapper og det som skal fremheves, 500 for vanlig
// tekst (400 så tynn og «fremmed» ut ved siden av de fete knappene).
export const font = {
  /** «Hei, Rikard», store tall. */
  display: { fontSize: 28, fontWeight: '800' },
  /** Overskrifter: «Be om hjelp», «Kolleger», skjermtitler. */
  title: { fontSize: 22, fontWeight: '800' },
  /** Kort-titler og store knapper. */
  heading: { fontSize: 18, fontWeight: '700' },
  /** Vanlig tekst og vanlige knapper. */
  body: { fontSize: 16, fontWeight: '500' },
  /** Hjelpetekst, klokkeslett, små knapper. */
  small: { fontSize: 14, fontWeight: '500' },
  /** Merkelapper og små overskrifter med store bokstaver. */
  label: { fontSize: 12, fontWeight: '700' },
} as const;

export type FontLevel = keyof typeof font;
