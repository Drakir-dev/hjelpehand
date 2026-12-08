// Varsellyd i nettleseren, laget med Web Audio (ingen lydfil å laste ned).
// Nettlesere spiller bare lyd etter at man har trykket i siden, så første trykk «låser opp» lyden.
type Ctx = AudioContext;
let ctx: Ctx | null = null;
let installed = false;

function getCtx(): Ctx | null {
  if (ctx) return ctx;
  const w = globalThis as unknown as {
    AudioContext?: new () => Ctx;
    webkitAudioContext?: new () => Ctx;
  };
  const C = w.AudioContext ?? w.webkitAudioContext;
  if (!C) return null;
  ctx = new C();
  return ctx;
}

function unlock() {
  const c = getCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

/** Kalles én gang: første trykk i appen låser opp lyden. */
export function installSoundUnlock() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const handler = () => unlock();
  document.addEventListener('pointerdown', handler, { capture: true });
  document.addEventListener('keydown', handler, { capture: true });
}

/** To korte toner, to ganger. Tydelig, men ikke skummelt. */
export function playAlertSound() {
  const c = getCtx();
  if (!c) return;
  unlock();
  const start = c.currentTime + 0.05;
  const tones: [number, number][] = [
    [880, 0],
    [660, 0.22],
    [880, 0.6],
    [660, 0.82],
  ];
  for (const [freq, at] of tones) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start + at);
    gain.gain.exponentialRampToValueAtTime(0.4, start + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + 0.2);
    osc.connect(gain).connect(c.destination);
    osc.start(start + at);
    osc.stop(start + at + 0.22);
  }
}
