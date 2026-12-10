// Gjenopprettingskode i Firestore (`teams/{team}/recovery/{uid}` = { code, createdAt }) og
// innlogging med koden via varseltjenesten. Logikken for selve koden ligger i recovery.ts.
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { signInWithCustomToken } from 'firebase/auth';
import { useEffect, useState } from 'react';

import { auth } from './auth';
import { db } from './firebaseApp';
import { isValidRecoveryCode, makeRecoveryCode, normalizeRecoveryCode } from './recovery';
import { rememberTeam, setSwitchingAccount } from './team';

const PUSH_URL = (process.env.EXPO_PUBLIC_PUSH_URL ?? '').replace(/\/+$/, '');

const recoveryRef = (team: string, uid: string) => doc(db, 'teams', team, 'recovery', uid);

function randomBytes(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

/**
 * Min kode. Lages automatisk første gang (én lesing per oppstart, én skriving én gang),
 * så alle har en kode før de eventuelt mister brukeren. undefined = laster, null = feil.
 */
export function useMyRecoveryCode(team: string, uid: string): string | null | undefined {
  const [code, setCode] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    (async () => {
      const ref = recoveryRef(team, uid);
      const snap = await getDoc(ref);
      const existing = snap.exists() ? snap.data().code : null;
      if (typeof existing === 'string' && isValidRecoveryCode(existing)) return existing;
      const fresh = makeRecoveryCode(randomBytes);
      await setDoc(ref, { code: fresh, createdAt: serverTimestamp() });
      return fresh;
    })()
      .then((c) => alive && setCode(c))
      .catch(() => alive && setCode(null));
    return () => {
      alive = false;
    };
  }, [team, uid]);
  return code;
}

/** Admin-reserve: koden til en kollega (null hvis de ikke har fått en ennå). */
export async function colleagueRecoveryCode(team: string, uid: string): Promise<string | null> {
  const snap = await getDoc(recoveryRef(team, uid));
  const code = snap.exists() ? snap.data().code : null;
  return typeof code === 'string' ? code : null;
}

export class RecoverError extends Error {
  constructor(public reason: 'ugyldig' | 'ukjent' | 'ikke_satt_opp' | 'nett' | 'teamkode' | 'for_mange') {
    super(reason);
  }
}

/** Feilmelding på norsk for skjermen. */
export function recoverErrorText(e: unknown): string {
  const reason = e instanceof RecoverError ? e.reason : 'nett';
  if (reason === 'teamkode') return 'Skriv teamkoden først (f.eks. bla-elg-trapp-47).';
  if (reason === 'ugyldig') return 'Koden har 8 tegn, f.eks. K7QM-4XTB. Sjekk at den er riktig.';
  if (reason === 'ukjent') return 'Fant ikke koden i dette teamet. Sjekk at den er riktig.';
  if (reason === 'for_mange') return 'For mange forsøk. Vent ett minutt og prøv igjen.';
  if (reason === 'ikke_satt_opp') return 'Gjenoppretting er ikke slått på ennå. Spør admin.';
  return 'Noe gikk galt. Sjekk at du er på nett og prøv igjen.';
}

/**
 * Logger inn som den gamle brukeren med koden. Er jeg allerede med i teamet som en ny
 * (dobbel) bruker, slettes den nye først, så det ikke står to av meg i listen.
 */
export async function recoverAccount(
  team: string,
  rawCode: string,
  currentUid?: string,
): Promise<void> {
  const code = normalizeRecoveryCode(rawCode);
  if (!isValidRecoveryCode(code)) throw new RecoverError('ugyldig');
  if (!PUSH_URL || !auth) throw new RecoverError('ikke_satt_opp');
  let res: Response;
  try {
    res = await fetch(`${PUSH_URL}/gjenopprett`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ team, code }),
    });
  } catch {
    throw new RecoverError('nett');
  }
  if (res.status === 400) throw new RecoverError('ugyldig');
  if (res.status === 404) throw new RecoverError('ukjent');
  if (res.status === 503) throw new RecoverError('ikke_satt_opp');
  if (res.status === 429) throw new RecoverError('for_mange');
  if (!res.ok) throw new RecoverError('nett');
  const { token } = (await res.json()) as { token: string };

  setSwitchingAccount(true);
  try {
    await rememberTeam(team);
    if (currentUid) {
      // Den nye, doble brukeren: slett mens jeg fortsatt er logget inn som den.
      await deleteDoc(doc(db, 'teams', team, 'pushSubs', currentUid)).catch(() => {});
      await deleteDoc(recoveryRef(team, currentUid)).catch(() => {});
      await deleteDoc(doc(db, 'teams', team, 'members', currentUid)).catch(() => {});
    }
    await signInWithCustomToken(auth, token);
  } finally {
    setSwitchingAccount(false);
  }
}
