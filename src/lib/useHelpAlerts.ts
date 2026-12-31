// Viser banner, spiller lyd og vibrerer når appen er åpen og noe skjer.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Vibration } from 'react-native';

import { answerTitle, newAlertTitle } from '../config/helpKinds';

import { computeAlerts, emptyMemory, type Alert } from './alerts';
import { quoted } from './quote';
import type { HelpRequest } from './requests';
import { installSoundUnlock, playAlertSound } from './sound';
import type { ShownStatus } from './workDay';

export type Banner = {
  id: number;
  title: string;
  detail: string;
  tone: 'ny' | 'kommer' | 'svar' | 'plan' | 'test';
};

/** Banneret forsvinner etter 8 sek (gjennomgang 10. des; før 30 sek). Forespørselen står på Hjem. */
const HIDE_AFTER_MS = 6_000;

/** Lyd + vibrasjon (vibrasjon virker på Android, ikke i iPhone-nettleser). */
export function signal() {
  playAlertSound();
  try {
    Vibration.vibrate([0, 300, 150, 300]);
  } catch {
    // Ikke støttet: banner og lyd holder.
  }
}

export function useHelpAlerts(
  requests: HelpRequest[],
  myUid: string,
  myStatus: ShownStatus,
  describe: (r: HelpRequest) => string,
  /** null = ikke lest fra lagringen ennå: vent med å regne ut varsler. */
  hidden: string[] | null = [],
  /** Satt status i dag (også gammel): får varsler til «alle på jobb». */
  onDuty = myStatus !== 'ikke_pa_jobb',
) {
  const memory = useRef(emptyMemory());
  const [banner, setBanner] = useState<Banner | null>(null);
  const nextId = useRef(1);

  useEffect(() => installSoundUnlock(), []);

  const show = useCallback((b: Omit<Banner, 'id'>) => {
    setBanner({ ...b, id: nextId.current++ });
    signal();
  }, []);

  useEffect(() => {
    if (hidden === null) return;
    const result = computeAlerts(
      memory.current,
      requests,
      myUid,
      myStatus,
      hidden,
      new Date(),
      onDuty,
    );
    memory.current = result.memory;
    const last: Alert | undefined = result.alerts[result.alerts.length - 1];
    if (!last) return;
    if (last.type === 'ny') {
      const more = result.alerts.length > 1 ? ` (+${result.alerts.length - 1} til)` : '';
      show({
        tone: 'ny',
        title: `${newAlertTitle(last.request)}${more}`,
        detail: describe(last.request),
      });
    } else if (last.type === 'svar') {
      show({
        tone: 'svar',
        title: `💬 ${last.name} svarte`,
        detail: `${quoted(last.text)} · ${describe(last.request)}`,
      });
    } else {
      show({
        tone: 'kommer',
        title: answerTitle(last.request.kind, last.name, last.took),
        detail: last.text
          ? `${quoted(last.text)} · ${describe(last.request)}`
          : describe(last.request),
      });
    }
    // describe endres ved hver visning; varsler skal bare regnes ut når dataene endres.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests, myUid, myStatus, show, hidden, onDuty]);

  // Skjul banneret av seg selv etter en stund.
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), HIDE_AFTER_MS);
    return () => clearTimeout(t);
  }, [banner]);

  const test = useCallback(
    () =>
      show({
        tone: 'test',
        title: '🔔 Test av varsel',
        detail: 'Hørte du lyden? (Mens appen er åpen, vibrerer bare Android.)',
      }),
    [show],
  );

  return { banner, dismiss: () => setBanner(null), test, show };
}
