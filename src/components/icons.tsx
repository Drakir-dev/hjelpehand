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
export function ChevronDown({ color, size = 16 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        d="M6 9l6 6 6-6"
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
