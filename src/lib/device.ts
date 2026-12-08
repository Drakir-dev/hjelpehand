// Hvilken enhet appen kjører på, så veiledningen om varsler passer (tilbakemelding 8. des).
export type DeviceKind = 'iphone' | 'android' | 'pc';

export function deviceKindFrom(userAgent: string, touchPoints = 0): DeviceKind {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iphone';
  // iPad med «skrivebordsside» later som Mac, men har berøringsskjerm.
  if (/Macintosh/i.test(userAgent) && touchPoints > 1) return 'iphone';
  if (/Android/i.test(userAgent)) return 'android';
  return 'pc';
}

export function deviceKind(): DeviceKind {
  // Expo Go (bare Rikard) har ingen nettleser-userAgent; da blir det «pc»-teksten.
  if (typeof navigator === 'undefined' || typeof navigator.userAgent !== 'string') return 'pc';
  return deviceKindFrom(navigator.userAgent, navigator.maxTouchPoints ?? 0);
}

/** Hvordan man slår på varsler igjen når de er blokkert. */
export function unblockHelp(kind: DeviceKind): string {
  if (kind === 'iphone') return 'Slå dem på i Innstillinger → Varslinger → Hjelpehånd.';
  if (kind === 'android') {
    return 'Trykk og hold på app-ikonet på hjemskjermen → Appinfo → Varsler → Tillat.';
  }
  return 'Klikk på hengelåsen eller innstillingsikonet til venstre i adressefeltet → Varsler → Tillat. På jobb-PC kan dette være stengt av IT.';
}

/** Hvordan man legger appen på hjemskjermen (kreves for varsler på iPhone). */
export function homescreenHelp(kind: DeviceKind): string {
  if (kind === 'iphone') {
    return 'På iPhone virker varsler på låst skjerm bare fra hjemskjermen: trykk Del-knappen (firkant med pil) → «Legg til på Hjem-skjerm», og åpne appen derfra.';
  }
  return 'Varsler på låst skjerm virker bare når appen er åpnet fra hjemskjermen.';
}
