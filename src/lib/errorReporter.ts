// Sender automatiske feilrapporter som tilbakemelding (type «feil»). Teksten lages i errorReport.ts.
// Hjem-skjermen sier hvem som er innlogget (setErrorReporter); før det sendes ingenting, fordi
// reglene krever et medlem. Ingen rapporter under utvikling (__DEV__).
import { Platform } from 'react-native';

import { deviceKind } from './device';
import { codeLocation, errorToText, makeReportGate, shouldIgnore } from './errorReport';
import { sendFeedback } from './feedbackStore';
import { homeScreenHint } from './homeScreen';

// Kort versjon (de første tegnene i Git-commiten), satt av publiseringen. Viser hvilken utgave
// av appen feilen kom fra.
const APP_VERSION = process.env.EXPO_PUBLIC_APP_VERSION ?? '';

type Reporter = { team: string; uid: string; name: string };

let reporter: Reporter | null = null;
const gate = makeReportGate(5);

export function setErrorReporter(r: Reporter | null) {
  reporter = r;
}

/** «iphone-app» (fra hjemskjermen), «iphone-nettleser», «iphone-i-annen-app», «pc» osv. */
function deviceText(): string {
  if (Platform.OS !== 'web') return Platform.OS;
  const kind = deviceKind();
  if (kind === 'pc') return 'pc';
  const hint = homeScreenHint();
  if (hint === null) return `${kind}-app`;
  if (hint.startsWith('inapp-')) return `${kind}-i-annen-app`;
  return `${kind}-nettleser`;
}

/** Fil og linje fra feilens stack (første linje som peker på en .js-fil). */
function stackLocation(err: unknown): string {
  const stack = err instanceof Error && typeof err.stack === 'string' ? err.stack : '';
  const m = stack.match(/([^\s()@]+\.js[^\s():]*):(\d+):(\d+)/);
  return m ? codeLocation(m[1], Number(m[2]), Number(m[3])) : '';
}

export function reportError(err: unknown, where: string, location = '') {
  if (__DEV__ || !reporter || shouldIgnore(err)) return;
  let device = 'ukjent';
  try {
    device = deviceText();
  } catch {
    // ikke viktig
  }
  const text = errorToText(err, where, device, {
    location: location || stackLocation(err),
    version: APP_VERSION,
  });
  if (!gate(text)) return;
  sendFeedback(reporter, 'feil', text).catch(() => {});
}

let installed = false;

/** Fanger feil som ingen andre tar (nett: window-hendelser; Expo Go: ErrorUtils). Kalles én gang. */
export function installGlobalErrorHandlers() {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (e) =>
      reportError(e.error ?? e.message, 'ukjent sted', codeLocation(e.filename, e.lineno, e.colno)),
    );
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
