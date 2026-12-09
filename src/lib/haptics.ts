// Lett vibrasjon som bekrefter et trykk (idé fra Samønsk, Rikard 9. des): Ledig/Opptatt/Pause/Borte,
// «Jeg kommer» og «Send». Virker på Android (nett og app). iPhone-nettlesere kan ikke vibrere,
// og da skjer det bare ingenting.
import { Vibration } from 'react-native';

export function tapFeedback() {
  try {
    Vibration.vibrate(15);
  } catch {
    // ikke viktig
  }
}
