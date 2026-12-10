// Automatiske feilrapporter (idé fra Samønsk, Rikard 9. des): gjør en feil om til en kort tekst
// som sendes som tilbakemelding av typen «feil», så admin ser den i 📥 Tilbakemeldinger.
// Ren logikk uten Firebase, testet i tests/errorReport.test.ts. Sendingen ligger i errorReporter.ts.

export const REPORT_PREFIX = 'Automatisk feilrapport:';
const REPORT_MAX = 300; // samme grense som tilbakemeldinger i reglene

/** Feil som ikke er appens skyld (nett, nettleser), og som bare ville fylt opp listen. */
const IGNORE = [
  /ResizeObserver/i,
  /Failed to fetch/i,
  /NetworkError/i,
  /Load failed/i,
  /client is offline/i,
  /unavailable/i,
  /resource-exhausted/i,
  /quota/i,
  /AbortError/i,
  // Nettleseren skjuler alt om feil fra skript fra et annet nettsted (f.eks. Google-skript som
  // Firebase laster, utvidelser eller innholdsblokkere). Uten detaljer kan ingen rette dem.
  /^Script error\.?$/i,
];

function messageOf(err: unknown): string {
  if (err instanceof Error) {
    const name = err.name && err.name !== 'Error' ? `${err.name}: ` : '';
    return `${name}${err.message || 'Ukjent feil'}`;
  }
  if (typeof err === 'string' && err.trim() !== '') return err;
  try {
    return JSON.stringify(err) ?? String(err);
  } catch {
    return String(err);
  }
}

/** Sann for feil vi ikke rapporterer. */
export function shouldIgnore(err: unknown): boolean {
  const msg = messageOf(err);
  return IGNORE.some((re) => re.test(msg));
}

/** Hvor i koden feilen skjedde: «entry-ab12.js:1:20345» (bare filnavnet, aldri hele adressen). */
export function codeLocation(file?: string, line?: number, col?: number): string {
  if (!file) return '';
  const name = (file.split(/[?#]/)[0].split('/').pop() ?? '').replace(/[^\w.-]/g, '').slice(0, 40);
  if (!name) return '';
  // Linje og kolonne er korte tall (høyst 9 siffer), så de kan aldri ligne et fødselsnummer.
  const num = (n?: number) => (Number.isInteger(n) && n! > 0 && n! < 1e9 ? `:${n}` : '');
  return `${name}${num(line)}${num(col)}`;
}

type Extra = { location?: string; version?: string };

/**
 * Teksten som lagres: «Automatisk feilrapport: TypeError: x er undefined · Hjem · android».
 * Med sted i koden og versjon: «… · ukjent sted · iphone-app · entry-ab.js:1:2034 · v 1a2b3c4».
 * Lange tallrekker i meldingen byttes med # (aldri noe som kan ligne et fødselsnummer),
 * og alt kuttes til 300 tegn.
 */
export function errorToText(
  err: unknown,
  where: string,
  device: string,
  extra: Extra = {},
): string {
  const msg = messageOf(err)
    .replace(/\s+/g, ' ')
    .replace(/\d{5,}/g, '#')
    .trim();
  const version = (extra.version ?? '').replace(/[^0-9a-f]/gi, '').slice(0, 7);
  const tail = [extra.location, version && `v ${version}`].filter(Boolean).join(' · ');
  const end = ` · ${where} · ${device}${tail ? ` · ${tail}` : ''}`;
  // Lang melding kuttes, så sted, telefon og versjon alltid kommer med.
  const room = REPORT_MAX - REPORT_PREFIX.length - 1 - end.length;
  const short = msg.length > room ? `${msg.slice(0, Math.max(0, room - 1))}…` : msg;
  const text = `${REPORT_PREFIX} ${short}${end}`;
  return text.length > REPORT_MAX ? `${text.slice(0, REPORT_MAX - 1)}…` : text;
}

/** Ny for hver gang appen starter: samme feil bare én gang, og høyst `max` feil totalt. */
export function makeReportGate(max = 5): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key) || seen.size >= max) return false;
    seen.add(key);
    return true;
  };
}
