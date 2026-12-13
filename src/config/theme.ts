// Fargene i appen, lys og mørk (mørk modus valgt 8. des, Ahus-profilen 10. des).
// Komponentene bruker `colors` fra ui.tsx. På nett er det CSS-variabler, så hele appen
// bytter farger uten å tegnes på nytt. I Expo Go brukes bare de lyse fargene.

export const lightPalette = {
  // Ahus-profilen (Rikard 10. des, skisse F): blekk #1a1a1a, mørk blå overskrifter,
  // logoblå for alt man trykker på, sand bakgrunn og hvite kort.
  text: '#1A1A1A',
  /** Litt svakere tekst (sted, detaljer). */
  text2: '#333333',
  text3: '#4D4D4D',
  muted: '#5C5C5C',
  faint: '#8F8A7E',
  border: '#E0DCD2',
  borderStrong: '#C9C4B8',
  /** Logoblå: alt man kan trykke på. */
  primary: '#003087',
  /** Blå tekst (lenker, «Spør»). Lysere i mørk modus. */
  link: '#003087',
  primarySoft: '#D5EEF6',
  primaryDark: '#002042',
  /** Den mørkeblå toppen og overskriftene. */
  brand: '#002042',
  /** Myk fargeovergang i toppen (Rikard 11. des): lysere midt bak ringen, mørkere i kantene. */
  brandGlow: '#0A3A7A',
  brandEdge: '#00172F',
  /** Lyse knapper oppå toppfeltet. */
  onBrand: '#FFFFFF',
  /** Overskrifter (mørk blå i lys modus). */
  heading: '#002042',
  help: '#003087',
  helpSoft: '#D5EEF6',
  danger: '#AF2C2C',
  /** Oransje «Trenger hjelp nå» (Ahus gul-700, Rikard 10. des) med mørk blå tekst (`onUrgent`). */
  urgent: '#FBB04C',
  /** Resten av hastekortet: oransje topp og lys gul kropp (Rikard 11. des, «C»). */
  urgentCard: '#FFF4E0',
  onUrgent: '#002042',
  /** Svak tekst nederst på hastekortet («Kan ikke nå – skjul»). */
  onUrgentCard: '#5C4A2E',
  warningBg: '#FFF4E0',
  warningBorder: '#FBB04C',
  successBg: '#E9F4EB',
  successBorder: '#006651',
  background: '#EFEDE6',
  card: '#FFFFFF',
  input: '#F7F6F2',
  /** Grå flate (faner, ukedager). */
  neutralBg: '#EFF3F5',
  green: '#006651',
  greenSoft: '#F1F8F3',
  greenTint: '#E9F4EB',
  purple: '#54307E',
  purpleBg: '#EBE6F3',
  amber: '#7A4300',
  amberSoft: '#FFF8EC',
  red: '#AF2C2C',
  redBg: '#FCE8DE',
  /** Burgunder (flisen «Pasienter») og klar blå (flisen «Nye i DIPS»). */
  burgundy: '#832D42',
  burgundyBg: '#F5E6EB',
  blue: '#00529B',
  /** Sterk grønn flate med hvit tekst («Jeg kan hjelpe»). */
  greenSolid: '#006651',
  /** Ikon oppå en sterk farge (hvitt i lys modus, mørkt i mørk der fargene er lyse). */
  onSolid: '#FFFFFF',
  /** Tekst og ikon på `primary` (blå knapper og egne chatbobler): hvit i begge moduser. */
  onPrimary: '#FFFFFF',
  pauseTint: '#FFF4E0',
  /** Båndet «Nytt i dag» under toppen: litt mørkere sand, så det glir inn men synes. */
  band: '#E6E2D8',
  bandText: '#4D4D4D',
  bandStrong: '#2B2B2B',
  bandDot: '#B3AD9F',
  /** Den flytende bunnmenyen. */
  nav: '#002042',
  navText: '#D5EEF6',
  navOn: '#D5EEF6',
  navOnText: '#002042',
  /** Bakgrunn bak den faste «Be om hjelp»-knappen. */
  overlay: 'rgba(239,237,230,0.94)',
};

export type Palette = typeof lightPalette;
export type ColorName = keyof Palette;

/** Mørk modus: dyp marineblå bakgrunn, Ahus-blå knapper, tydelige statusfarger. */
export const darkPalette: Palette = {
  text: '#ECEFF4',
  text2: '#CDD5E0',
  text3: '#B3BDCB',
  muted: '#9FAABA',
  faint: '#6F7B8E',
  border: '#2E3F5E',
  borderStrong: '#4A5C7E',
  primary: '#1F56C2',
  link: '#9CC8EE',
  primarySoft: '#1E3A66',
  primaryDark: '#D5EEF6',
  brand: '#143462',
  brandGlow: '#1F4985',
  brandEdge: '#0D2549',
  onBrand: '#D5EEF6',
  heading: '#D5EEF6',
  help: '#1F56C2',
  helpSoft: '#1E3A66',
  danger: '#F2A59A',
  urgent: '#FBB04C',
  urgentCard: '#2B220C',
  onUrgent: '#002042',
  onUrgentCard: '#D9C7A3',
  warningBg: '#3A2C0B',
  warningBorder: '#FBB04C',
  successBg: '#0F2E22',
  successBorder: '#90BFAE',
  background: '#121C2E',
  card: '#1C2A44',
  input: '#23324F',
  neutralBg: '#26365A',
  green: '#90D5B5',
  greenSoft: '#0F2A20',
  greenTint: '#144232',
  purple: '#C9B6EC',
  purpleBg: '#2C2148',
  amber: '#FECF8D',
  amberSoft: '#2B220C',
  red: '#F2A59A',
  redBg: '#3E1A1F',
  burgundy: '#E9A9BC',
  burgundyBg: '#3A1A27',
  blue: '#9CC8EE',
  greenSolid: '#1E7A62',
  onSolid: '#121C2E',
  onPrimary: '#FFFFFF',
  pauseTint: '#3A330D',
  band: '#0E1726',
  bandText: '#B3BDCB',
  bandStrong: '#E6EBF2',
  bandDot: '#55657F',
  nav: '#26457D',
  navText: '#D5EEF6',
  navOn: '#D5EEF6',
  navOnText: '#002042',
  overlay: 'rgba(18,28,46,0.94)',
};

/**
 * Faste farger som er like i lys og mørk modus (gjennomgang 13. des): toppen, bunnmenyen og
 * varselbanneret er mørk blå i begge, så fargene oppå dem endres ikke med modus.
 * Kontrasten testes i tests/theme.test.ts.
 */
export const fixedColors = {
  /** Lys tekst og stedsnål på den mørkeblå toppen. */
  topText: '#D5EEF6',
  topPin: '#6CADDF',
  /** «Bytt» i toppen og ett svar på påminnelsen «Er du fortsatt Ledig?». */
  topAccent: '#FECF8D',
  topWarning: '#FEF3C7',
  /** Lys kant rundt statusringen i toppen (Ahus -300-fargene). */
  ringLedig: '#90BFAE',
  ringOpptatt: '#FABAA6',
  ringPause: '#FECF8D',
  ringBorte: '#9AA3AD',
  ringUsikker: '#C9C4B8',
  /** Tall-merket i bunnmenyen. */
  badge: '#6CADDF',
  onBadge: '#002042',
  badgeRed: '#AF2C2C',
  /** Varselbanneret øverst (Ahus-farger), hvit tekst. */
  alertNy: '#003087',
  alertKommer: '#006651',
  alertSvar: '#002042',
  alertTest: '#424242',
  /** Undertekst på det grønne «Jeg kan hjelpe»-kortet. */
  onGreenSoft: '#E9F4EB',
  /** Prikken i logoen på velkomstsiden. */
  logoDot: '#FACC15',
  /** Påskeegget (rødt lys og mørk boks). */
  party: '#FF2A1A',
  partyBg: '#120000E6',
} as const;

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
    // Plus Jakarta Sans (Ahus-profilen, Rikard 10. des). Ligger i appen (public/fonts), så den
    // virker uten nett og ingen andre tjenester ser hvem som bruker appen.
    `@font-face{font-family:'Plus Jakarta Sans';font-style:normal;font-weight:200 800;font-display:swap;src:url('/fonts/plus-jakarta-sans.woff2') format('woff2');}`,
  ].join('\n');
}

/**
 * Bakgrunnen i toppen på Hjem: en svak radial overgang i Ahus-blått (Rikard 11. des, «litt spill
 * i fargen»). Bare CSS, ingen bilder, så den koster ingenting å tegne. `backgroundColor: brand`
 * ligger under som reserve.
 */
export function brandGradient(p: Pick<Palette, 'brand' | 'brandGlow' | 'brandEdge'>): string {
  return `radial-gradient(ellipse 85% 75% at 50% 40%, ${p.brandGlow} 0%, ${p.brand} 55%, ${p.brandEdge} 100%)`;
}

/** Er mørk modus i bruk, gitt valget og telefonens innstilling? */
export function isDark(mode: ThemeMode, systemDark: boolean): boolean {
  return mode === 'dark' || (mode === 'system' && systemDark);
}

/**
 * Egen farge på rundingen med forbokstav (Rikard 10. des). Samme i lys og mørk modus, hvit
 * tekst (minst 4,5:1). Ingen ren grønn, rød eller gul, så de ikke forveksles med statusringen.
 */
export const PERSON_COLORS = {
  bla: { label: 'Blå', hex: '#1F5FAD' },
  indigo: { label: 'Indigo', hex: '#3F3D99' },
  lilla: { label: 'Lilla', hex: '#6B3FA0' },
  rosa: { label: 'Rosa', hex: '#B0306A' },
  petrol: { label: 'Petrol', hex: '#0F6674' },
  oransje: { label: 'Oransje', hex: '#B4520F' },
  brun: { label: 'Brun', hex: '#7A5230' },
  skifer: { label: 'Skifer', hex: '#4A5A70' },
} as const;
export type PersonColorId = keyof typeof PERSON_COLORS;
