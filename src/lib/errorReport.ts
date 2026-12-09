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

/**
 * Teksten som lagres: «Automatisk feilrapport: TypeError: x er undefined · Hjem · android».
 * Lange tallrekker byttes med # (aldri noe som kan ligne et fødselsnummer), og alt kuttes til 300 tegn.
 */
export function errorToText(err: unknown, where: string, device: string): string {
  const msg = messageOf(err)
    .replace(/\s+/g, ' ')
    .replace(/\d{5,}/g, '#')
    .trim();
  const text = `${REPORT_PREFIX} ${msg} · ${where} · ${device}`;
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
