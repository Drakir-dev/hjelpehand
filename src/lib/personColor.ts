// Egen farge på rundingen med forbokstav (Rikard 10. des). Har man ikke valgt selv, får man en
// fast farge ut fra bruker-ID-en, så alle har en farge fra start og den aldri hopper.
import { PERSON_COLORS, type PersonColorId } from '../config/theme';

export const PERSON_COLOR_IDS = Object.keys(PERSON_COLORS) as PersonColorId[];

export function isPersonColor(id: unknown): id is PersonColorId {
  return typeof id === 'string' && (PERSON_COLOR_IDS as string[]).includes(id);
}

/** Valgt farge, ellers en fast farge ut fra uid. */
export function personColorId(uid: string, chosen?: string): PersonColorId {
  if (isPersonColor(chosen)) return chosen;
  let h = 0;
  for (const c of uid) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PERSON_COLOR_IDS[h % PERSON_COLOR_IDS.length];
}

export function personHex(uid: string, chosen?: string): string {
  return PERSON_COLORS[personColorId(uid, chosen)].hex;
}
