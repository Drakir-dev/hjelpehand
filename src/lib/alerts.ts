// Varsler mens appen er åpen: hvem skal varsles om hva. Ren logikk, testes i tests/alerts.test.ts.
import type { HelpRequest } from './requestTypes';
import type { ShownStatus } from './workDay';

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

/** Skal jeg varsles om denne (andres, åpne) forespørselen nå, gitt min status? */
export function shouldAlertMe(r: HelpRequest, myUid: string, myStatus: ShownStatus): boolean {
  if (r.toUid) return r.toUid === myUid;
  if (r.notifyAll) return myStatus !== 'ikke_pa_jobb';
  return myStatus === 'ledig';
}

/**
 * Finner nye varsler og oppdatert minne.
 * - Andres åpne forespørsler: varsle hvis `shouldAlertMe` (Ledig, «alle på jobb» eller spurt direkte).
 *   Varsles jeg ikke nå, huskes den ikke, så jeg varsles når jeg blir Ledig mens den står åpen.
 * - Mine egne: varsle når nye hjelpere kommer til (ikke ved første titt, f.eks. ved oppstart).
 */
export function computeAlerts(
  memory: AlertMemory,
  requests: HelpRequest[],
  myUid: string,
  myStatus: ShownStatus,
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
    if (needsMe && shouldAlertMe(r, myUid, myStatus) && !alerted.has(r.id)) {
      alerts.push({ type: 'ny', request: r });
      alerted.add(r.id);
    }
  }
  return { alerts, memory: { alerted, helpersSeen } };
}
