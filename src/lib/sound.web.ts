// Varsellyd i nettleseren, laget med Web Audio (ingen lydfil å laste ned).
// Nettlesere spiller bare lyd etter at man har trykket i siden, så første trykk «låser opp» lyden.
import { type Jingle, jingleSeconds, midiToHz, sixteenth } from '@/lib/easterEgg';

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

// ---- Påskeegg: kort 8-bit-melodi (fem trykk på statusringen) ----

let playingUntil = 0;

/** Pulsbølge med 25 % pulsbredde, den typiske «8-bit»-klangen. */
function pulseWave(c: Ctx, duty: number): PeriodicWave {
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return c.createPeriodicWave(real, imag);
}

const clips = new Map<string, Promise<AudioBuffer>>();

/** Henter og pakker ut en innspilling (lagres av service workeren etter første gang). */
function loadClip(c: Ctx, src: string): Promise<AudioBuffer> {
  let p = clips.get(src);
  if (!p) {
    p = fetch(src)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.arrayBuffer();
      })
      .then((b) => c.decodeAudioData(b));
    p.catch(() => clips.delete(src));
    clips.set(src, p);
  }
  return p;
}

/** Spiller melodien én gang. Gir lengden i sekunder (0 hvis nettleseren ikke har lyd). */
export function playJingle(jingle: Jingle): number {
  const c = getCtx();
  if (!c) return 0;
  unlock();
  if (jingle.audio) {
    const { src, seconds } = jingle.audio;
    if (c.currentTime < playingUntil) return Math.max(0, playingUntil - c.currentTime);
    playingUntil = c.currentTime + seconds;
    loadClip(c, src)
      .then((buf) => {
        const node = c.createBufferSource();
        node.buffer = buf;
        const g = c.createGain();
        g.gain.value = 0.9;
        node.connect(g).connect(c.destination);
        node.start();
      })
      .catch(() => {
        // Uten nett eller fil: spill 8-bit-versjonen i stedet.
        playingUntil = 0;
        playJingle({ ...jingle, audio: undefined });
      });
    return seconds;
  }
  const total = jingleSeconds(jingle);
  const SIXTEENTH = sixteenth(jingle.bpm);
  if (c.currentTime < playingUntil) return Math.max(0, playingUntil - c.currentTime);
  const start = c.currentTime + 0.06;
  playingUntil = start + total;

  const master = c.createGain();
  master.gain.value = 0.18;
  master.connect(c.destination);
  const lp = c.createBiquadFilter(); // demper de skarpeste diskantene i bassen
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.connect(master);

  const lead = pulseWave(c, 0.25);
  const noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.1), c.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  for (const n of jingle.notes) {
    const t0 = start + n.at * SIXTEENTH;
    const dur = n.len * SIXTEENTH;
    const g = c.createGain();
    if (n.voice === 'noise' || n.voice === 'snare') {
      // Støy: kort og lys (hi-hat) eller fyldigere (skarptromme).
      const snare = n.voice === 'snare';
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const hp = c.createBiquadFilter();
      hp.type = snare ? 'bandpass' : 'highpass';
      hp.frequency.value = snare ? 1800 : 6000;
      g.gain.setValueAtTime(snare ? 0.6 : 0.25, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (snare ? 0.09 : 0.04));
      src.connect(hp).connect(g).connect(master);
      src.start(t0);
      src.stop(t0 + 0.1);
      continue;
    }
    const osc = c.createOscillator();
    osc.frequency.value = midiToHz(n.midi);
    if (n.voice === 'lead') {
      osc.setPeriodicWave(lead);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.01);
      g.gain.setValueAtTime(0.32, t0 + dur * 0.8);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur * 0.98);
      osc.connect(g).connect(master);
    } else {
      osc.type = 'square';
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.5, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.05, t0 + dur * 0.9);
      osc.connect(g).connect(lp);
    }
    osc.start(t0);
    osc.stop(t0 + dur);
  }
  return total + 0.1;
}

// ---- Talesyntese for påskeegget (nettleserens egen stemme, ingen lydfil) ----
function synth(): SpeechSynthesis | null {
  const w = globalThis as unknown as { speechSynthesis?: SpeechSynthesis };
  return w.speechSynthesis ?? null;
}

/** Kalles i selve trykket: iPhone tillater bare tale som er «låst opp» av et trykk. */
export function primeSpeech() {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  s.speak(u);
}

/** Leser teksten med dyp og langsom stemme (norsk hvis den finnes). Gir false uten tale. */
export function speakDark(text: string): boolean {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return false;
  const voices = s.getVoices();
  const voice =
    voices.find((v) => /^(nb|no|nn)/i.test(v.lang)) ?? voices.find((v) => /^(sv|da)/i.test(v.lang));
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice?.lang ?? 'nb-NO';
  if (voice) u.voice = voice;
  u.pitch = 0.1;
  u.rate = 0.7;
  u.volume = 1;
  s.cancel();
  s.speak(u);
  return true;
}
