// Alt om å bli med i, huske og forlate et team.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { auth } from './auth';
import { db } from './firebaseApp';
import { workDayFor } from './workDay';

const STORAGE_KEY = 'hjelpehand.teamCode';
export const MAX_NAME_LENGTH = 30;

// Mens man logger inn med gjenopprettingskode (recoveryStore.ts): ikke glem teamet når den
// gamle, doble brukeren slettes.
let switchingAccount = false;
export function setSwitchingAccount(on: boolean) {
  switchingAccount = on;
}
export function isSwitchingAccount(): boolean {
  return switchingAccount;
}

/** Husker teamet på denne enheten. */
export function rememberTeam(code: string): Promise<void> {
  return AsyncStorage.setItem(STORAGE_KEY, code);
}

/** Rydder en kode fra lenke eller tastatur: små bokstaver, uten mellomrom. */
export function normalizeTeamCode(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '');
}

/** Bare a–z, tall og bindestrek, 6–60 tegn. Stopper rare tegn før vi spør databasen. */
export function isValidTeamCodeFormat(code: string): boolean {
  return /^[a-z0-9-]{6,60}$/.test(code);
}

type TeamInfo = { name: string; admins: string[] };

/** Navn og admin-liste for teamet, eller null hvis koden ikke finnes. */
async function fetchTeam(code: string): Promise<TeamInfo | null> {
  if (!isValidTeamCodeFormat(code)) return null;
  try {
    const snap = await getDoc(doc(db, 'teams', code));
    if (!snap.exists()) return null;
    const data = snap.data();
    const admins = Array.isArray(data.admins)
      ? data.admins.filter((a) => typeof a === 'string')
      : [];
    return { name: typeof data.name === 'string' ? data.name : 'Teamet', admins };
  } catch {
    return null;
  }
}

/** Navnet på teamet, eller null hvis koden ikke finnes. */
export async function fetchTeamName(code: string): Promise<string | null> {
  return (await fetchTeam(code))?.name ?? null;
}

export type Membership = {
  teamCode: string;
  teamName: string;
  displayName: string;
  /** Står i `admins` i team-dokumentet: kan fjerne kolleger under ⚙. */
  isAdmin: boolean;
  /** Ny som venter på at admin godtar (gjennomgang 10. des). */
  pending?: boolean;
};

/** Oppretter (eller fornyer) mitt medlemsdokument og husker teamet på denne enheten. */
export async function joinTeam(uid: string, code: string, rawName: string): Promise<void> {
  const displayName = rawName.trim().slice(0, MAX_NAME_LENGTH);
  const ref = doc(db, 'teams', code, 'members', uid);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    // Samme bruker som har vært med før: behold «ble med»-tidspunktet.
    await updateDoc(ref, { displayName, updatedAt: serverTimestamp() });
  } else {
    // Nye venter på godkjenning fra admin (gjennomgang 10. des). Admin selv, og team uten
    // admin, slipper.
    const info = await fetchTeam(code);
    const admins = info?.admins ?? [];
    const pending = admins.length > 0 && !admins.includes(uid);
    await setDoc(ref, {
      ...(pending ? { pending: true } : {}),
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
    const [memberSnap, teamInfo] = await Promise.all([
      getDoc(doc(db, 'teams', code, 'members', uid)),
      fetchTeam(code),
    ]);
    if (!memberSnap.exists() || teamInfo === null) {
      // Under bytte av bruker (eller svar for en bruker som ikke er innlogget lenger): ikke glem teamet.
      if (switchingAccount || (auth && auth.currentUser?.uid !== uid)) return null;
      await AsyncStorage.removeItem(STORAGE_KEY);
      return null;
    }
    const displayName = memberSnap.data().displayName;
    return {
      teamCode: code,
      teamName: teamInfo.name,
      displayName: String(displayName ?? ''),
      isAdmin: teamInfo.admins.includes(uid),
      pending: memberSnap.data().pending === true,
    };
  } catch {
    // Uten nett: la brukeren være i teamet, så vi ikke kaster dem ut ved et uhell.
    return { teamCode: code, teamName: 'Teamet', displayName: '', isAdmin: false };
  }
}

/** Forlater teamet: sletter mitt medlemsdokument og glemmer teamet på denne enheten. */
export async function leaveTeam(uid: string, code: string): Promise<void> {
  // Varselabonnementet først, mens jeg fortsatt er medlem (reglene krever det).
  await deleteDoc(doc(db, 'teams', code, 'pushSubs', uid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'recovery', uid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'photos', uid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'members', uid));
  await AsyncStorage.removeItem(STORAGE_KEY);
}

/** Admin fjerner en kollega fra teamet (gammel bruker eller falskt medlem). */
export async function removeMember(code: string, memberUid: string): Promise<void> {
  await deleteDoc(doc(db, 'teams', code, 'pushSubs', memberUid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'recovery', memberUid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'photos', memberUid)).catch(() => {});
  await deleteDoc(doc(db, 'teams', code, 'members', memberUid));
}
