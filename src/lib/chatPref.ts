// Valg for varsel fra teamchatten. Egen fil, så både appen og varseltjenesten (push/) kan bruke den.
/**
 * Varsel fra teamchatten (valgt 8. des), lagret som `chat` i pushSubs:
 * - alltid: alle meldinger, hele døgnet
 * - viktig (standard): fravær, syk, vaktbytte og «kommer sent» alltid; resten bare på jobb
 * - jobb: alt, men bare når jeg er på jobb
 * - aldri: ingen varsler fra chatten
 */
export type ChatPref = 'alltid' | 'viktig' | 'jobb' | 'aldri';
export const CHAT_PREFS: ChatPref[] = ['alltid', 'viktig', 'jobb', 'aldri'];
export const DEFAULT_CHAT_PREF: ChatPref = 'viktig';
export const toChatPref = (v: unknown): ChatPref =>
  CHAT_PREFS.includes(v as ChatPref) ? (v as ChatPref) : DEFAULT_CHAT_PREF;
