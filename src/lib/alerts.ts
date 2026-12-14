// Varsler mens appen er åpen: hvem skal varsles om hva. Ren logikk, testes i tests/alerts.test.ts.
import { tookAt, type HelpRequest } from './requestTypes';
import type { ShownStatus } from './workDay';
import { isOffer, offerExpired } from './offers';

export type Alert =
  | { type: 'ny'; request: HelpRequest }
  | { type: 'kommer'; request: HelpRequest; name: string; text?: string; took?: number }
  | { type: 'svar'; request: HelpRequest; name: string; text: string };

export type AlertMemory = {
  /** Forespørsler jeg allerede er varslet om. */
  alerted: ReadonlySet<string>;
  /** Antall hjelpere sist jeg så på mine egne forespørsler. */
  helpersSeen: ReadonlyMap<string, number>;
  /** Antall svar sist jeg så på hver forespørsel. */
  repliesSeen: ReadonlyMap<string, number>;
};

export const emptyMemory = (): AlertMemory => ({
  alerted: new Set(),
  helpersSeen: new Map(),
  repliesSeen: new Map(),
});

/**
 * Er jeg med i samtalen under forespørselen? Da får jeg varsel om nye svar:
 * den som spurte og hjelperne, og mens den er åpen også den som ble spurt direkte og de som
 * har svart før.
 */
export function inConversation(
  r: HelpRequest,
  uid: string,
  replyCount = r.replies.length,
): boolean {
  if (r.fromUid === uid || r.helperUids.includes(uid)) return true;
  // Når nok hjelpere er på vei, ser bare den som spurte og hjelperne forespørselen.
  if (r.state !== 'open') return false;
  return r.toUid === uid || r.replies.slice(0, replyCount).some((x) => x.uid === uid);
}

/** Skal jeg varsles om denne (andres, åpne) forespørselen nå, gitt min status? */
export function shouldAlertMe(
  r: HelpRequest,
  myUid: string,
  myStatus: ShownStatus,
  /** Satt status i dag (`onDutyToday`), også om den er gammel og vises som Borte. */
  onDuty = myStatus !== 'ikke_pa_jobb',
): boolean {
  if (r.toUid) return r.toUid === myUid;
  if (r.notifyAll) return onDuty;
  return myStatus === 'ledig';
}

/**
 * Finner nye varsler og oppdatert minne.
 * - Andres åpne forespørsler: varsle hvis `shouldAlertMe` (Ledig, «alle på jobb» eller spurt direkte).
 *   Varsles jeg ikke nå, huskes den ikke, så jeg varsles når jeg blir Ledig mens den står åpen.
 * - Mine egne: varsle når nye hjelpere kommer til (ikke ved første titt, f.eks. ved oppstart).
 * - Nye fritekstsvar fra andre, når jeg er med i samtalen (`inConversation`). Ikke ved første titt.
 */
export function computeAlerts(
  memory: AlertMemory,
  requests: HelpRequest[],
  myUid: string,
  myStatus: ShownStatus,
  /** Skjult med «Kan ikke nå»: ingen varsel om ny forespørsel eller svar (Rikard 9. des). */
  hidden: string[] = [],
  now: Date = new Date(),
  /** Satt status i dag (`onDutyToday`), også om den er gammel og vises som Borte. */
  onDuty = myStatus !== 'ikke_pa_jobb',
): { alerts: Alert[]; memory: AlertMemory } {
  const alerts: Alert[] = [];
  const alerted = new Set(memory.alerted);
  const helpersSeen = new Map(memory.helpersSeen);
  const repliesSeen = new Map(memory.repliesSeen);

  for (const r of requests) {
    const isHidden = hidden.includes(r.id) && r.fromUid !== myUid && !r.helperUids.includes(myUid);
    // Nye hjelpere på min forespørsel (svar de skrev samtidig, følger med i samme varsel).
    const cameNow = new Map<string, Alert & { type: 'kommer' }>();
    if (r.fromUid === myUid && r.state !== 'closed') {
      const before = helpersSeen.get(r.id);
      if (before !== undefined) {
        for (let i = before; i < r.helperNames.length; i++) {
          const a = {
            type: 'kommer' as const,
            request: r,
            name: r.helperNames[i],
            took: tookAt(r, i),
          };
          alerts.push(a);
          cameNow.set(r.helperUids[i], a);
        }
      }
      helpersSeen.set(r.id, r.helperNames.length);
    }

    const seen = repliesSeen.get(r.id);
    if (seen !== undefined && r.state !== 'closed') {
      for (let i = seen; i < r.replies.length; i++) {
        const x = r.replies[i];
        const came = cameNow.get(x.uid);
        if (came && came.text === undefined) {
          came.text = x.text;
        } else if (!isHidden && x.uid !== myUid && inConversation(r, myUid, i)) {
          alerts.push({ type: 'svar', request: r, name: x.name, text: x.text });
        }
      }
    }
    repliesSeen.set(r.id, r.replies.length);

    if (r.fromUid === myUid) continue;
    if (isHidden) {
      // Vises den igjen senere, skal den ikke varsle på nytt.
      alerted.add(r.id);
      continue;
    }
    // Utløpte tilbud om hjelp varsler ikke (Rikard 14. des), f.eks. når jeg åpner appen senere.
    const stale = isOffer(r) && offerExpired(r.createdAt, now);
    const needsMe = r.state === 'open' && !stale && !r.helperUids.includes(myUid);
    if (needsMe && shouldAlertMe(r, myUid, myStatus, onDuty) && !alerted.has(r.id)) {
      alerts.push({ type: 'ny', request: r });
      alerted.add(r.id);
    }
  }
  return { alerts, memory: { alerted, helpersSeen, repliesSeen } };
}
