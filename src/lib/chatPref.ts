// Valg for varsel fra teamchatten. Egen fil, så både appen og varseltjenesten (push/) kan bruke den.
/**
 * Varsel fra teamchatten (valgt 8. des), lagret som `chat` i pushSubs:
 * - alltid (standard fra 14. des): alle meldinger, hele døgnet
 * - viktig (standard til 14. des): fravær, syk, vaktbytte og «kommer sent» alltid; resten bare på jobb
 * - jobb: alt, men bare når jeg er på jobb
 * - aldri: ingen varsler fra chatten
 */
export type ChatPref = 'alltid' | 'viktig' | 'jobb' | 'aldri';
export const CHAT_PREFS: ChatPref[] = ['alltid', 'viktig', 'jobb', 'aldri'];
// Rikard 14. des: varsel skal gjelde chatten hele døgnet. Bare de som selv har valgt noe har `chat`
// lagret, så alle som aldri har valgt flyttes automatisk til «Alle meldinger» (også i push/).
export const DEFAULT_CHAT_PREF: ChatPref = 'alltid';
export const toChatPref = (v: unknown): ChatPref =>
  CHAT_PREFS.includes(v as ChatPref) ? (v as ChatPref) : DEFAULT_CHAT_PREF;
