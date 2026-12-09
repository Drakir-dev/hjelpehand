// Doble brukere (Rikard 9. des): på iPhone har hjemskjerm-appen egen lagring, så den som ble
// med i Safari blir en ny bruker på hjemskjermen. Finnes det en eldre bruker med samme navn,
// spør appen «Er du Kari fra før?» og ber om gjenopprettingskoden (recovery.ts). Uten koden
// skjer ingenting, så ingen kan ta over en annens bruker bare ved å bruke samme navn.
import type { Member } from './members';

/** Hvor lenge etter «Bli med» appen spør «Er du … fra før?». */
export const ASK_DAYS = 14;

export function sameName(a: string, b: string): boolean {
  const norm = (s: string) => s.trim().toLocaleLowerCase('nb').replace(/\s+/g, ' ');
  return norm(a) !== '' && norm(a) === norm(b);
}

/**
 * En eldre bruker med samme navn som meg, som trolig er meg selv fra Safari eller en
 * gammel telefon. null hvis det ikke finnes, jeg har svart «Nei», eller jeg ble med for
 * lenge siden. Den gamle må ikke ha vært brukt etter at jeg ble med (da er det trolig en
 * annen person med samme navn).
 */
export function possibleOldMe(
  me: Member,
  members: Member[],
  notMe: string[],
  now: Date,
): Member | null {
  if (now.getTime() - me.joinedAt.getTime() > ASK_DAYS * 24 * 60 * 60 * 1000) return null;
  const candidates = members.filter(
    (m) =>
      m.uid !== me.uid &&
      sameName(m.displayName, me.displayName) &&
      m.joinedAt.getTime() < me.joinedAt.getTime() &&
      m.updatedAt.getTime() <= me.joinedAt.getTime() &&
      !notMe.includes(m.uid),
  );
  if (candidates.length === 0) return null;
  // Den som sist var i bruk.
  return candidates.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a));
}

/** For admin under ⚙: merk brukere som har samme navn som en annen (trolig dobbel). */
export function hasTwin(m: Member, members: Member[]): boolean {
  return members.some((o) => o.uid !== m.uid && sameName(o.displayName, m.displayName));
}
