// Varsler på låst skjerm (web push). Finnes bare i nettversjonen (push.web.ts).
// I Expo Go gjør disse ingenting.
export type PushEvent = 'ny' | 'kommer' | 'svar';

/**
 * - unavailable: varseltjenesten er ikke satt opp, eller nettleseren støtter det ikke
 * - needs_homescreen: iPhone i Safari; appen må åpnes fra hjemskjermen
 * - denied: brukeren har sagt nei til varsler (må endres i telefonens innstillinger)
 * - off / on
 */
export type PushState = 'unavailable' | 'needs_homescreen' | 'denied' | 'off' | 'on';

export async function getPushState(): Promise<PushState> {
  return 'unavailable';
}
export async function enablePush(_team: string, _uid: string): Promise<PushState> {
  return 'unavailable';
}
export async function disablePush(_team: string, _uid: string): Promise<void> {}
export async function syncPush(_team: string, _uid: string): Promise<void> {}
export function notifyPush(_team: string, _id: string, _event: PushEvent): void {}
