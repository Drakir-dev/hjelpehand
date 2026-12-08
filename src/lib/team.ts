// Alt om å bli med i, huske og forlate et team.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { db } from './firebaseApp';
import { workDayFor } from './workDay';

const STORAGE_KEY = 'hjelpehand.teamCode';
export const MAX_NAME_LENGTH = 30;

/** Rydder en kode fra lenke eller tastatur: små bokstaver, uten mellomrom. */
export function normalizeTeamCode(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

/** Bare a–z, tall og bindestrek, 6–60 tegn. Stopper rare tegn før vi spør databasen. */
export function isValidTeamCodeFormat(code: string): boolean {
  return /^[a-z0-9-]{6,60}$/.test(code);
}

/** Navnet på teamet, eller null hvis koden ikke finnes. */
export async function fetchTeamName(code: string): Promise<string | null> {
  if (!isValidTeamCodeFormat(code)) return null;
  try {
    const snap = await getDoc(doc(db, 'teams', code));
    if (!snap.exists()) return null;
    const name = snap.data().name;
    return typeof name === 'string' ? name : 'Teamet';
  } catch {
    return null;
  }
}

export type Membership = { teamCode: string; teamName: string; displayName: string };

/** Oppretter (eller fornyer) mitt medlemsdokument og husker teamet på denne enheten. */
export async function joinTeam(uid: string, code: string, rawName: string): Promise<void> {
  const displayName = rawName.trim().slice(0, MAX_NAME_LENGTH);
  const ref = doc(db, 'teams', code, 'members', uid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    // Samme bruker som har vært med før: behold «ble med»-tidspunktet.
    await updateDoc(ref, { displayName, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, {
      displayName,
      status: 'ikke_pa_jobb',
      place: 'annet',
      updatedAt: serverTimestamp(),
      workDay: workDayFor(),
      joinedAt: serverTimestamp(),
    });
  }
  await AsyncStorage.setItem(STORAGE_KEY, code);
}

/**
 * Teamet denne enheten er med i, eller null.
 * Sjekker at medlemsdokumentet fortsatt finnes (det kan være slettet).
 */
export async function loadMembership(uid: string): Promise<Membership | null> {
  const code = await AsyncStorage.getItem(STORAGE_KEY);
  if (!code) return null;
  try {
    const [memberSnap, teamName] = await Promise.all([
      getDoc(doc(db, 'teams', code, 'members', uid)),
      fetchTeamName(code),
    ]);
    if (!memberSnap.exists() || teamName === null) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const displayName = memberSnap.data().displayName;
    return { teamCode: code, teamName, displayName: String(displayName ?? '') };
  } catch {
    // Uten nett: la brukeren være i teamet, så vi ikke kaster dem ut ved et uhell.
    return { teamCode: code, teamName: 'Teamet', displayName: '' };
  }
}

/** Forlater teamet: sletter mitt medlemsdokument og glemmer teamet på denne enheten. */
export async function leaveTeam(uid: string, code: string): Promise<void> {
  // Varselabonnementet først, mens jeg fortsatt er medlem (reglene krever det).
  await deleteDoc(doc(db, 'teams', code, 'pushSubs', uid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'members', uid));
  await AsyncStorage.removeItem(STORAGE_KEY);
}
