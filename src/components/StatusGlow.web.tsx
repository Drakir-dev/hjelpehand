// Tynn ring utenfor statusringen i toppen, der et mykt lys sakte går rundt (Rikard 11. des).
// Ren CSS (conic-gradient + rotate), så nettleseren tegner den uten JavaScript i hver ramme.
// Står stille for dem som har «Reduser bevegelse» på telefonen.
import type { StatusGlowProps } from './StatusGlow.types';

const GAP = 4; // mellomrom mellom statusringen og lysringen
const THICK = 3; // tykkelsen på lysringen

const CSS = `
@keyframes hh-glow-spin { to { transform: rotate(360deg); } }
.hh-glow { animation: hh-glow-spin var(--hh-glow-s, 6s) linear infinite; will-change: transform; }
@media (prefers-reduced-motion: reduce) { .hh-glow { animation: none; } }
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
