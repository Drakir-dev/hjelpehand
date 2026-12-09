// Gjenopprettingskode (Rikard 9. des, src/lib/recovery.ts): appen sender teamkode + kode,
// tjenesten finner brukeren med lesenøkkelen og gir tilbake en Firebase-innlogging for den
// brukeren. Da følger alt med (Min plan, chat, fravær, admin), fordi det er samme bruker.
import { isValidRecoveryCode, normalizeRecoveryCode } from '../../src/lib/recovery';
import { TEAM_RE } from './logic';

export type RecoverRequest = { team: string; code: string };

/** Leser og sjekker forespørselen. null = ugyldig (svar 400). */
export function parseRecoverBody(body: unknown): RecoverRequest | null {
  if (typeof body !== 'object' || body === null) return null;
  const { team, code } = body as { team?: unknown; code?: unknown };
  if (typeof team !== 'string' || !TEAM_RE.test(team)) return null;
  if (typeof code !== 'string') return null;
  const clean = normalizeRecoveryCode(code);
  return isValidRecoveryCode(clean) ? { team, code: clean } : null;
}

/** Spørring etter koden i teamets `recovery`-samling (dokument-id = uid). */
export function recoveryQuery(code: string) {
  return {
    structuredQuery: {
      from: [{ collectionId: 'recovery' }],
      where: {
        fieldFilter: { field: { fieldPath: 'code' }, op: 'EQUAL', value: { stringValue: code } },
      },
      limit: 1,
    },
  };
}
