// Tynn ring utenfor statusringen i toppen, der et mykt lys sakte går rundt (Rikard 11. des).
// Ren CSS (conic-gradient + rotate), så nettleseren tegner den uten JavaScript i hver ramme.
// Står stille for dem som har «Reduser bevegelse» på telefonen.
import type { ScannerProps, StatusGlowProps } from './StatusGlow.types';

const GAP = 4; // mellomrom mellom statusringen og lysringen
const THICK = 3; // tykkelsen på lysringen

const CSS = `
@keyframes hh-glow-spin { to { transform: rotate(360deg); } }
.hh-glow { animation: hh-glow-spin var(--hh-glow-s, 6s) linear infinite; will-change: transform; }
@keyframes hh-scan { from { left: 0; } to { left: calc(100% - 48px); } }
.hh-scan-dot { animation: hh-scan 1.4s ease-in-out infinite alternate; }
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

// Påskeegget (fem trykk på ringen): en rød lysstripe som glir fram og tilbake langs hele
// skillelinja under den blå toppen, i 80-talls bilfront-stil (Rikard 11. des). Vises bare mens
// melodien spiller.
export function Scanner(_props: ScannerProps) {
  // Hele linja lyser svakt mørkerødt. Et sterkt rødt lys glir over, og etter det følger noen
  // svakere kopier litt forsinket, så lyset får en hale som fader ut (som KITT).
  const trail = [1, 0.55, 0.32, 0.18, 0.08];
  return (
    <div
      aria-hidden
      className="hh-scan"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 6,
        background: '#4A0606',
        boxShadow: '0 0 4px #7A0A0A',
        pointerEvents: 'none',
        zIndex: 2,
      }}>
      {trail.map((opacity, i) => (
        <div
          key={i}
          className="hh-scan-dot"
          style={{
            position: 'absolute',
            top: 0,
            width: 48,
            height: 6,
            opacity,
            animationDelay: `${i * 0.07}s`,
            background:
              i === 0
                ? 'linear-gradient(90deg, #FF2A1A00, #FF2A1A 25%, #FFB4A8 50%, #FF2A1A 75%, #FF2A1A00)'
                : 'linear-gradient(90deg, #FF2A1A00, #FF2A1A 30%, #FF2A1A 70%, #FF2A1A00)',
            boxShadow: i === 0 ? '0 0 10px 3px #FF2A1A' : 'none',
          }}
        />
      ))}
    </div>
  );
}
