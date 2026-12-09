// Lys / mørk modus på nett (valgt 8. des): «Som telefonen» følger telefonens innstilling,
// Lys og Mørk overstyrer. Valget huskes bare på denne enheten (nettleserlagring).
import { darkPalette, isDark, lightPalette, themeCss, type ThemeMode } from '@/config/theme';

export const themeChoiceAvailable = true;

const KEY = 'hh-theme';
const STYLE_ID = 'hh-theme-css';

function darkQuery(): MediaQueryList | null {
  return typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
}

export function getThemeMode(): ThemeMode {
  try {
    const v = window.localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // Lagring kan være slått av. Da følger vi telefonen.
  }
  return 'system';
}

function apply(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
  const dark = isDark(mode, darkQuery()?.matches ?? false);
  // Fargen på statuslinja i nettleseren / hjemskjerm-appen.
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', (dark ? darkPalette : lightPalette).brand));
}

export function setThemeMode(mode: ThemeMode): void {
  try {
    if (mode === 'system') window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, mode);
  } catch {
    // Ignorer: valget gjelder da bare til appen lukkes.
  }
  apply(mode);
}

// Legg inn fargene én gang, før første tegning.
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = themeCss();
  document.head.appendChild(style);
  apply(getThemeMode());
  darkQuery()?.addEventListener?.('change', () => apply(getThemeMode()));
}
