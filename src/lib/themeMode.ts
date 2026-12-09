// Expo Go: appen har bare lyse farger. Valget under ⚙ vises bare på nett.
import type { ThemeMode } from '@/config/theme';

export const themeChoiceAvailable = false;

export function getThemeMode(): ThemeMode {
  return 'system';
}

export function setThemeMode(_mode: ThemeMode): void {}
