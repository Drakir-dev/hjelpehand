// Varsler mens appen er åpen: hvem skal varsles om hva. Ren logikk, testes i tests/alerts.test.ts.
import type { HelpRequest } from './requests';

export type Alert =
  | { type: 'ny'; request: HelpRequest }
  | { type: 'kommer'; request: HelpRequest; name: string };

export type AlertMemory = {
  /** Forespørsler jeg allerede er varslet om. */
  alerted: ReadonlySet<string>;
  /** Antall hjelpere sist jeg så på mine egne forespørsler. */
  helpersSeen: ReadonlyMap<string, number>;
};

export const emptyMemory = (): AlertMemory => ({ alerted: new Set(), helpersSeen: new Map() });

/**
 * Finner nye varsler og oppdatert minne.
 * - Er jeg Ledig: varsle om andres åpne forespørsler jeg ikke er varslet om før.
 *   Er jeg ikke Ledig, huskes de ikke, så jeg varsles når jeg blir Ledig mens de står åpne.
 * - Mine egne: varsle når nye hjelpere kommer til (ikke ved første titt, f.eks. ved oppstart).
 */
export function computeAlerts(
  memory: AlertMemory,
  requests: HelpRequest[],
  myUid: string,
  iAmFree: boolean,
): { alerts: Alert[]; memory: AlertMemory } {
  const alerts: Alert[] = [];
  const alerted = new Set(memory.alerted);
  const helpersSeen = new Map(memory.helpersSeen);

  for (const r of requests) {
    if (r.fromUid === myUid) {
      if (r.state === 'closed') continue;
      const before = helpersSeen.get(r.id);
      if (before !== undefined) {
        for (let i = before; i < r.helperNames.length; i++) {
          alerts.push({ type: 'kommer', request: r, name: r.helperNames[i] });
        }
      }
      helpersSeen.set(r.id, r.helperNames.length);
      continue;
    }
    const needsMe = r.state === 'open' && !r.helperUids.includes(myUid);
    if (needsMe && iAmFree && !alerted.has(r.id)) {
      alerts.push({ type: 'ny', request: r });
      alerted.add(r.id);
    }
  }
  return { alerts, memory: { alerted, helpersSeen } };
}
