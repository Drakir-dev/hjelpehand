// Enkle strek-ikoner for hjelpeknappene (react-native-svg, virker i Expo Go og på nett).
import Svg, { Circle, Path } from 'react-native-svg';

import type { HelpKind } from '@/config/helpKinds';

type Props = { kind: HelpKind; color: string; size?: number };

export function HelpIcon({ kind, color, size = 22 }: Props) {
  const common = {
    fill: 'none',
    stroke: color,
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {kind === 'forflytning' && <Path d="M4 12h14M14 7l5 5-5 5" {...common} />}
      {(kind === 'to_personsloft' || kind === 'tung') && (
        <>
          <Circle cx="8" cy="6" r="2.5" {...common} />
          <Circle cx="16" cy="6" r="2.5" {...common} />
          <Path d="M4 20v-5a4 4 0 0 1 8 0M12 15a4 4 0 0 1 8 0v5" {...common} />
        </>
      )}
      {kind === 'pasienter' && (
        <>
          <Path d="M8 6h12M8 12h12M8 18h12" {...common} />
          <Circle cx="4" cy="6" r="1" {...common} />
          <Circle cx="4" cy="12" r="1" {...common} />
          <Circle cx="4" cy="18" r="1" {...common} />
        </>
      )}
      {kind === 'dips' && (
        <>
          <Path d="M9 4h6v3H9z" {...common} />
          <Path d="M15 5h3v15H6V5h3" {...common} />
          <Path d="M12 10v6M9 13h6" {...common} />
        </>
      )}
      {kind === 'sporsmal' && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" {...common} />
        </>
      )}
      {kind === 'kapasitet' && (
        <>
          <Circle cx="12" cy="12" r="9" {...common} />
          <Path d="M12 8v8M8 12h8" {...common} />
        </>
      )}
      {kind === 'annet' && <Path d="M5 12h.01M12 12h.01M19 12h.01" {...common} strokeWidth={3} />}
    </Svg>
  );
}

/** Liten pil ned (▾) for knapper som åpner valg. */
export function ChevronDown({
  color,
  size = 16,
  up = false,
}: {
  color: string;
  size?: number;
  /** Pil opp (▴) når noe er åpnet. */
  up?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Pil tilbake (tydelig vinkel, brukes i «‹ Tilbake»). */
export function ChevronLeft({ color, size = 26 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Tannhjul for innstillinger (Feather «settings»). */
export function GearIcon({ color, size = 22 }: { color: string; size?: number }) {
  const common = {
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Circle cx="12" cy="12" r="3" {...common} />
      <Path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
        {...common}
      />
    </Svg>
  );
}

/** Navn på strek-ikonene i `Icon` (idé fra Samønsk, 9. des: strek-ikoner i stedet for emoji). */
export type IconName =
  | 'plan'
  | 'chat'
  | 'menu'
  | 'home'
  | 'calendar'
  | 'search'
  | 'bell'
  | 'hand'
  | 'phone'
  | 'sick'
  | 'away'
  | 'swap'
  | 'clock'
  | 'pin'
  | 'user'
  | 'contrast'
  | 'key'
  | 'userPlus'
  | 'people'
  | 'inbox'
  | 'feedback'
  | 'testbank'
  | 'translate'
  | 'external'
  | 'leave'
  | 'chevronRight'
  | 'check'
  | 'note'
  | 'info'
  | 'send'
  | 'arrowDown'
  | 'reply'
  | 'trash'
  | 'edit'
  | 'close'
  | 'poll'
  | 'bulb'
  | 'alert'
  | 'image';

// Stiene er tegnet i 24 × 24 med strek 2 (samme stil som Feather og hjelpe-ikonene over).
const PATHS: Record<IconName, string[]> = {
  plan: ['M9 3h6v3H9z', 'M15 4.5h3V21H6V4.5h3', 'M9 11h6M9 15h4'],
  chat: ['M4 5h16v11H9l-5 4z'],
  menu: ['M4 7h16M4 12h16M4 17h16'],
  home: ['M4 11l8-7 8 7', 'M6 9.5V20h4v-6h4v6h4V9.5'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16M9 3v5M15 3v5'],
  search: ['M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z', 'M15.5 15.5L20 20'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l2 2H4z', 'M10 20a2 2 0 0 0 4 0'],
  hand: [
    'M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V12M14 11V6.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-3l-2-4a1.5 1.5 0 0 1 2.6-1.5L8 15',
  ],
  phone: [
    'M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  ],
  sick: ['M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z', 'M12 9v8'],
  away: ['M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z', 'M12 12v8M9 20h6'],
  swap: ['M4 8h14l-4-4M20 16H6l4 4'],
  clock: ['M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M12 7v5l3 2'],
  pin: ['M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z', 'M12 8a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  user: ['M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M4 21c0-4 3.6-7 8-7s8 3 8 7'],
  contrast: ['M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16z', 'M12 4v16', 'M12 8h3M12 12h4M12 16h3'],
  key: ['M8 11a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M11 12l9-9M17 6l3 3'],
  userPlus: ['M9 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M2 21c0-4 3-7 7-7s7 3 7 7', 'M19 8v6M16 11h6'],
  people: [
    'M9 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
    'M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6',
    'M17 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
    'M17 14c2.6 0 4.5 1.9 4.5 5',
  ],
  inbox: ['M4 13l2.5-8h11l2.5 8v6H4z', 'M4 13h5l1 2h4l1-2h5'],
  feedback: ['M4 5h16v11H9l-5 4z', 'M12 8v3M12 13.5h.01'],
  testbank: [
    'M7 4h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
    'M9 4V3h6v1',
    'M9 13l2 2 4-4',
  ],
  // Snakkeboble med «A» og et tegn: oversetting.
  translate: [
    'M3 5h9M7.5 3v2',
    'M5 5c.5 3 2.5 5.5 5.5 7',
    'M10 5c-.6 3.4-2.8 6-6 7.5',
    'M12 21l4.5-10 4.5 10',
    'M13.6 17.5h5.8',
  ],
  external: ['M14 4h6v6M20 4l-9 9', 'M18 14v6H4V6h6'],
  leave: ['M15 4h4v16h-4', 'M10 8l-4 4 4 4M6 12h10'],
  chevronRight: ['M9 6l6 6-6 6'],
  check: ['M5 12l5 5 9-10'],
  note: ['M5 4h14v11l-5 5H5z', 'M14 20v-5h5'],
  info: ['M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M12 11v6M12 7.5h.01'],
  // Papirfly som peker rett mot høyre (vannrett), 18. des.
  send: ['M4 4l17 8-17 8 3-8z', 'M7 12h7'],
  arrowDown: ['M12 5v14M6 13l6 6 6-6'],
  reply: ['M9 7l-5 5 5 5', 'M4 12h10a6 6 0 0 1 6 6v1'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v6M14 11v6'],
  poll: ['M5 20V11M12 20V4M19 20v-7'],
  edit: ['M4 20h4L19 9l-4-4L4 16z', 'M13 7l4 4'],
  close: ['M6 6l12 12M18 6L6 18'],
  // Bilde i chatten (18. des).
  image: ['M4 5h16v14H4z', 'M4 16l5-5 4 4 3-3 4 4', 'M15.5 8.5h.01'],
  // Forslag (lyspære) og «Noe virker ikke» (varseltrekant) i tilbakemeldingen (14. des).
  bulb: [
    'M9 18h6M10 21h4',
    'M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  ],
  alert: ['M12 4L2.5 20h19z', 'M12 10v4.5M12 17.5h.01'],
};

/** Ett strek-ikon etter navn. Brukes i stedet for emoji i knapper og merkelapper. */
export function Icon({
  name,
  color,
  size = 22,
  strokeWidth = 2,
}: {
  name: IconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      {PATHS[name].map((d, i) => (
        <Path
          key={i}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
