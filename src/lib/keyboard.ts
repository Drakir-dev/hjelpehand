// Er tastaturet oppe? Chatten skjuler bunnmenyen da, så skrivefeltet får plassen (Rikard 10. des).
// Telefon-appen: Keyboard-hendelser. Nettet: synlig del av skjermen (visualViewport) blir lavere
// enn vinduet når tastaturet kommer (iPhone og nyere Android). På PC skjer det aldri.
import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Så mye lavere (px) den synlige delen må være før vi regner med at tastaturet er oppe. */
export const KEYBOARD_MIN = 120;

/** Ren regel (testes): tastaturet er oppe når synlig høyde er klart lavere enn vinduet. */
export function keyboardOpenFrom(visibleHeight: number, windowHeight: number): boolean {
  return windowHeight - visibleHeight > KEYBOARD_MIN;
}

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web') {
      const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
      const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const check = () => setOpen(keyboardOpenFrom(vv.height * vv.scale, window.innerHeight));
    vv.addEventListener('resize', check);
    check();
    return () => vv.removeEventListener('resize', check);
  }, []);
  return open;
}
