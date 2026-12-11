// Tynn ring utenfor statusringen i toppen, der et mykt lys sakte går rundt (Rikard 11. des).
// Ren CSS (conic-gradient + rotate), så nettleseren tegner den uten JavaScript i hver ramme.
// Står stille for dem som har «Reduser bevegelse» på telefonen.
import type { ScannerProps, StatusGlowProps } from './StatusGlow.types';

const GAP = 4; // mellomrom mellom statusringen og lysringen
const THICK = 3; // tykkelsen på lysringen

const CSS = `
@keyframes hh-glow-spin { to { transform: rotate(360deg); } }
.hh-glow { animation: hh-glow-spin var(--hh-glow-s, 6s) linear infinite; will-change: transform; }
@keyframes hh-scan { from { left: 0; } to { left: calc(100% - 14px); } }
.hh-scan-dot { animation: hh-scan 0.55s ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) { .hh-glow { animation: none; } .hh-scan { display: none; } }
`;

export function StatusGlow({ color, size, seconds = 6 }: StatusGlowProps) {
  const outer = size + 2 * (GAP + THICK);
  // Svak fast ring + en lys «komet» med hale som går rundt.
  const comet = `conic-gradient(from 0deg, ${color}26 0deg, ${color}26 200deg, ${color} 320deg, #FFFFFF 352deg, ${color}26 360deg)`;
  const ringOnly = `radial-gradient(farthest-side, transparent calc(100% - ${THICK}px), #000 calc(100% - ${THICK}px + 0.5px))`;
  return (
    <>
      <style>{CSS}</style>
      <div
        aria-hidden
        className="hh-glow"
        style={{
          position: 'absolute',
          top: -(GAP + THICK),
          left: -(GAP + THICK),
          width: outer,
          height: outer,
          borderRadius: '50%',
          pointerEvents: 'none',
          backgroundImage: comet,
          WebkitMaskImage: ringOnly,
          maskImage: ringOnly,
          filter: `drop-shadow(0 0 3px ${color})`,
          ['--hh-glow-s' as string]: `${seconds}s`,
        }}
      />
    </>
  );
}

// Påskeegget (fem trykk på ringen): en rød lysstripe som sveiper fram og tilbake over ringen,
// i 80-talls bilfront-stil. Vises bare mens melodien spiller.
export function Scanner({ size }: ScannerProps) {
  const w = Math.round(size * 0.6);
  return (
    <div
      aria-hidden
      className="hh-scan"
      style={{
        position: 'absolute',
        left: (size - w) / 2,
        top: size * 0.79,
        width: w,
        height: 8,
        borderRadius: 4,
        background: '#1A0505',
        boxShadow: 'inset 0 0 2px #000',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}>
      <div
        className="hh-scan-dot"
        style={{
          position: 'absolute',
          top: 1,
          width: 14,
          height: 6,
          borderRadius: 3,
          background: '#FF2A1A',
          boxShadow: '0 0 6px 2px #FF2A1A, -10px 0 8px #FF2A1A88, 10px 0 8px #FF2A1A88',
        }}
      />
    </div>
  );
}
