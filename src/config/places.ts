// Stedene som vises som knapper i appen.
// Rikard: legg til, fjern eller endre rekkefølgen her. Bruk bare små bokstaver uten
// mellomrom i «id» (den lagres i databasen), og skriv det som skal vises i «navn».
// Ikke endre «id» på et sted som er i bruk; legg heller til et nytt.
// «rom: 20» betyr at man etter å ha valgt stedet kan trykke romnummer 01–20 (frivillig).

export const PLACES: readonly { id: string; navn: string; rom?: number }[] = [
  { id: 's105', navn: 'S105', rom: 20 },
  { id: 's205', navn: 'S205', rom: 20 },
  { id: 's305', navn: 'S305', rom: 20 },
  { id: 's401', navn: 'S401 Poliklinikk', rom: 20 },
  { id: 'treningssal', navn: 'Gymsal' }, // het «Treningssal» før 9. des (id beholdt)
  { id: 'intensiv', navn: 'Intensiv' },
  { id: 'kontor', navn: 'Kontor' },
  { id: 'moterom', navn: 'Møterom' },
  { id: 'lunsj', navn: 'Lunsj' },
  { id: 'annet', navn: 'Annet' },
];

/**
 * Stedet man settes på ved «Sett meg Ledig på Kontor» (Rikard 13. des: alle starter dagen på kontoret).
 * Et annet team kan sette sitt eget startsted her senere.
 */
export const START_PLACE = 'kontor';

/**
 * «Ingen bestemt plass» for «Noen må ta pasienter», der pasientene kan ligge over hele sykehuset
 * (valgt 8. des). Lagres som stedets id, så ingen regelendring trengs.
 */
export const NO_PLACE = 'flere_steder';
export const NO_PLACE_NAME = 'Flere steder';

/**
 * «Nye i DIPS» gjelder pasienter som ligger i journalsystemet, så stedet er alltid DIPS
 * (Rikard 9. des). Står ikke i stedslista; brukes bare på slike forespørsler.
 */
export const DIPS_PLACE = 'dips';
export const DIPS_PLACE_NAME = 'DIPS';

/** Navn på de to spesielle stedene, ellers null. */
export function specialPlaceName(id: string): string | null {
  if (id === NO_PLACE) return NO_PLACE_NAME;
  if (id === DIPS_PLACE) return DIPS_PLACE_NAME;
  return null;
}

export function placeName(id: string): string {
  const special = specialPlaceName(id);
  if (special) return special;
  return PLACES.find((p) => p.id === id)?.navn ?? 'Ukjent sted';
}

// Rom lagres i samme felt som stedet: «s205_r07» = S205, rom 07. Da trengs ingen nye felt,
// og rommet følger automatisk med i hjelpeforespørsler og varsler.

/** Deler «s205_r07» i sted og rom. Uten rom: { base: id, room: null }. */
export function splitRoom(id: string): { base: string; room: number | null } {
  const m = /^(.+)_r(\d{2})$/.exec(id);
  if (!m) return { base: id, room: null };
  const room = Number(m[2]);
  const base = PLACES.find((p) => p.id === m[1]);
  if (!base?.rom || room < 1 || room > base.rom) return { base: id, room: null };
  return { base: m[1], room };
}

export function withRoom(base: string, room: number | null): string {
  return room === null ? base : `${base}_r${String(room).padStart(2, '0')}`;
}

/** «rom 07», for å hengte på stedsnavnet. */
export function roomText(room: number): string {
  return `rom ${String(room).padStart(2, '0')}`;
}
