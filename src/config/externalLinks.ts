// Eksterne verktøy som åpnes fra Meny › Verktøy (lett å endre: legg til, fjern eller bytt
// rekkefølge her). Hjelpe(h)ånd sender aldri noe til disse sidene: knappen åpner bare adressen
// i en ny fane. Senere kan en sektor få egne lenker ved å filtrere på `sectors`.
import type { IconName } from '../components/icons';

export type ExternalLink = {
  id: string;
  label: string;
  /** Kort forklaring under navnet. */
  sub: string;
  url: string;
  icon: IconName;
  /** Tom eller mangler = vises for alle team. */
  sectors?: string[];
};

export const EXTERNAL_LINKS: ExternalLink[] = [
  {
    // Rikards egen testside, i hans eget repo på GitHub Pages (8. des). Aldri koblet til Firebase.
    id: 'testbank',
    label: 'Testbank Fysio',
    sub: 'Tester og tekst til DIPS. Ny fane.',
    url: 'https://drakir-dev.github.io/testbank/',
    icon: 'testbank',
  },
  {
    // Medisinske fraser på 130+ språk, nettversjonen av appen (14. des).
    id: 'caretotranslate',
    label: 'CareToTranslate',
    sub: 'Fraser på 130+ språk. Ny fane.',
    url: 'https://app.caretotranslate.com/',
    icon: 'translate',
  },
];
