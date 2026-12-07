// Stedene som vises som knapper i appen.
// Rikard: legg til, fjern eller endre rekkefølgen her. Bruk bare små bokstaver uten
// mellomrom i «id» (den lagres i databasen), og skriv det som skal vises i «navn».
// Ikke endre «id» på et sted som er i bruk; legg heller til et nytt.

export const PLACES = [
  { id: 'treningssal', navn: 'Treningssal' },
  { id: 'sengepost', navn: 'Sengepost' },
  { id: 'intensiv', navn: 'Intensiv' },
  { id: 'poliklinikk', navn: 'Poliklinikk' },
  { id: 'kontor', navn: 'Kontor' },
  { id: 'moterom', navn: 'Møterom' },
  { id: 'lunsj', navn: 'Lunsj' },
  { id: 'annet', navn: 'Annet' },
] as const;

export type PlaceId = (typeof PLACES)[number]['id'];

export function placeName(id: string): string {
  return PLACES.find((p) => p.id === id)?.navn ?? 'Ukjent sted';
}
