// Varsler på låst skjerm (web push). Finnes bare i nettversjonen (push.web.ts).
// I Expo Go gjør disse ingenting.
import type { ChatPref } from './chatPref';

export type { ChatPref } from './chatPref';

export type PushEvent = 'ny' | 'kommer' | 'svar';

/** Hva varseltjenesten skal varsle om: en melding (måned + id) eller et fravær (id). */
export type ChatNotify = { type: 'msg'; month: string; id: string } | { type: 'abs'; id: string };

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
export function notifyChat(_team: string, _n: ChatNotify): void {}
export function notifyNewMember(_team: string): void {}
export async function getChatPref(_team: string, _uid: string): Promise<ChatPref | null> {
  return null;
}
export async function setChatPref(_team: string, _uid: string, _chat: ChatPref): Promise<void> {}
