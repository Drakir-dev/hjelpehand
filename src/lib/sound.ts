// Mobil (Expo Go): ingen lydfil ennå. Teamet bruker nettversjonen (se sound.web.ts).
// Vibrasjon og banner virker likevel.
import type { Jingle } from '@/lib/easterEgg';

export function installSoundUnlock() {}
export function playAlertSound() {}
/** Påskeegget har ingen lyd i Expo Go. */
export function playJingle(_jingle: Jingle): number {
  return 0;
}
export function primeSpeech() {}
/** Ingen talesyntese i Expo Go: teksten vises bare på skjermen. */
export function speakDark(_text: string): boolean {
  return false;
}
