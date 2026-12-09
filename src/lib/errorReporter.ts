// Sender automatiske feilrapporter som tilbakemelding (type «feil»). Teksten lages i errorReport.ts.
// Hjem-skjermen sier hvem som er innlogget (setErrorReporter); før det sendes ingenting, fordi
// reglene krever et medlem. Ingen rapporter under utvikling (__DEV__).
import { Platform } from 'react-native';

import { deviceKind } from './device';
import { errorToText, makeReportGate, shouldIgnore } from './errorReport';
import { sendFeedback } from './feedbackStore';

type Reporter = { team: string; uid: string; name: string };

let reporter: Reporter | null = null;
const gate = makeReportGate(5);

export function setErrorReporter(r: Reporter | null) {
  reporter = r;
}

export function reportError(err: unknown, where: string) {
  if (__DEV__ || !reporter || shouldIgnore(err)) return;
  let device = 'ukjent';
  try {
    device = Platform.OS === 'web' ? deviceKind() : Platform.OS;
  } catch {
    // ikke viktig
  }
  const text = errorToText(err, where, device);
  if (!gate(text)) return;
  sendFeedback(reporter, 'feil', text).catch(() => {});
}

let installed = false;

/** Fanger feil som ingen andre tar (nett: window-hendelser; Expo Go: ErrorUtils). Kalles én gang. */
export function installGlobalErrorHandlers() {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (e) => reportError(e.error ?? e.message, 'ukjent sted'));
    window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'ukjent sted'));
    return;
  }
  const g = globalThis as {
    ErrorUtils?: {
      getGlobalHandler: () => (e: unknown, fatal?: boolean) => void;
      setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void;
    };
  };
  const eu = g.ErrorUtils;
  if (!eu) return;
  const previous = eu.getGlobalHandler();
  eu.setGlobalHandler((e, fatal) => {
    reportError(e, fatal ? 'krasj' : 'ukjent sted');
    previous(e, fatal);
  });
}
