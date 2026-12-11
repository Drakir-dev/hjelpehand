// Påskeegg (Rikard 11. des): fem raske trykk på statusringen spiller en kort 8-bit-melodi.
// Melodiene er laget for appen, ikke kopiert fra kjente låter. Appen velger én av dem tilfeldig.

/** Antall trykk som trengs, og hvor raskt de må komme. */
export const EGG_TAPS = 5;
export const EGG_WINDOW_MS = 2000;

/**
 * Legger til et trykk og sier om påskeegget skal starte.
 * Bare trykk innenfor tidsvinduet teller; etter treff begynner tellingen på nytt.
 */
export function registerTap(
  previous: number[],
  now: number,
  needed = EGG_TAPS,
  windowMs = EGG_WINDOW_MS,
): { taps: number[]; fire: boolean } {
  const taps = [...previous.filter((t) => now - t <= windowMs), now];
  if (taps.length >= needed) return { taps: [], fire: true };
  return { taps, fire: false };
}

export type Voice = 'bass' | 'lead' | 'noise' | 'snare';
export type Note = {
  voice: Voice;
  /** Start i sekstendelsnoter fra begynnelsen. */
  at: number;
  /** Lengde i sekstendelsnoter. */
  len: number;
  /** MIDI-tone (69 = A4). Ikke brukt for trommer. */
  midi: number;
};

export type Jingle = { id: string; bpm: number; notes: Note[] };

/** Sekunder per sekstendelsnote. */
export function sixteenth(bpm: number): number {
  return 60 / bpm / 4;
}

// ---- Melodi 1: «Natt-patrulje» – 80-talls synth i d-moll med drivende 16-dels bass ----
const D2 = 38;
// Akkorder: Dm – Bb – C – A, så avslutning på Dm. Grunntone i bassen (oktav-pumping).
const NIGHT_ROOTS = [D2, D2 - 4, D2 - 2, D2 - 5];
// Egen melodi i pulsbølge: [tone, lengde i sekstendeler] per takt.
const NIGHT_LEAD: [number, number][][] = [
  [
    [69, 4],
    [65, 2],
    [67, 2],
    [69, 4],
    [72, 4],
  ], // A F G A C
  [
    [74, 6],
    [72, 2],
    [70, 4],
    [69, 4],
  ], // D C Bb A
  [
    [67, 4],
    [69, 2],
    [70, 2],
    [72, 4],
    [76, 4],
  ], // G A Bb C E
  [
    [73, 8],
    [76, 4],
    [73, 4],
  ], // C# E C#
];

function buildNight(): Note[] {
  const notes: Note[] = [];
  NIGHT_ROOTS.forEach((root, bar) => {
    for (let i = 0; i < 16; i++) {
      // Drivende 16-deler: grunntone, oktav, grunntone, kvint (lav-høy-veksling).
      const step = [0, 12, 0, 7][i % 4];
      notes.push({ voice: 'bass', at: bar * 16 + i, len: 1, midi: root + step });
      if (i % 2 === 1) notes.push({ voice: 'noise', at: bar * 16 + i, len: 1, midi: 0 });
    }
  });
  NIGHT_LEAD.forEach((bar, b) => {
    let at = b * 16;
    for (const [midi, len] of bar) {
      notes.push({ voice: 'lead', at, len, midi });
      at += len;
    }
  });
  // Sluttslag på d-moll.
  notes.push({ voice: 'bass', at: 64, len: 6, midi: D2 });
  notes.push({ voice: 'lead', at: 64, len: 6, midi: 74 });
  return notes;
}

// ---- Melodi 2: «Marsj i F» – akkordene Rikard ga 11. des, med egen melodi over ----
// Intro: F i bassen med marsjtromme. A: F – Bb C – F – Eb Bb/D C – F – Ab – F – Bb C F.
// B: Dm C Dm C – Dm C G F – Dm C Dm C – Bb C, så sluttakkord F.
// Hvert ledd: [bass-grunntone, lengde i sekstendeler, melodi som [tone, lengde][]].
type Seg = [number, number, [number, number][]];
const F2 = 41,
  BB2 = 46,
  C2 = 36,
  EB2 = 39,
  D2b = 38,
  AB2 = 44,
  G2 = 43;
const MARCH: Seg[] = [
  // A-delen
  [
    F2,
    8,
    [
      [72, 2],
      [69, 2],
      [72, 2],
      [77, 2],
    ],
  ],
  [
    BB2,
    4,
    [
      [74, 2],
      [77, 2],
    ],
  ],
  [
    C2,
    4,
    [
      [76, 2],
      [79, 2],
    ],
  ],
  [
    F2,
    8,
    [
      [77, 6],
      [72, 2],
    ],
  ],
  [
    EB2,
    4,
    [
      [70, 2],
      [75, 2],
    ],
  ],
  [D2b, 2, [[74, 2]]], // Bb/D
  [C2, 2, [[76, 2]]],
  [
    F2,
    8,
    [
      [77, 4],
      [81, 4],
    ],
  ],
  [
    AB2,
    8,
    [
      [75, 2],
      [72, 2],
      [68, 4],
    ],
  ],
  [
    F2,
    8,
    [
      [69, 2],
      [72, 2],
      [77, 4],
    ],
  ],
  [BB2, 2, [[74, 2]]],
  [C2, 2, [[76, 2]]],
  [F2, 4, [[77, 4]]],
  // B-delen
  [
    D2b,
    4,
    [
      [69, 2],
      [74, 2],
    ],
  ],
  [
    C2,
    4,
    [
      [67, 2],
      [72, 2],
    ],
  ],
  [
    D2b,
    4,
    [
      [77, 2],
      [74, 2],
    ],
  ],
  [
    C2,
    4,
    [
      [76, 2],
      [72, 2],
    ],
  ],
  [D2b, 4, [[74, 4]]],
  [C2, 4, [[76, 4]]],
  [
    G2,
    4,
    [
      [74, 2],
      [71, 2],
    ],
  ],
  [F2, 4, [[72, 4]]],
  [
    D2b,
    4,
    [
      [81, 2],
      [77, 2],
    ],
  ],
  [
    C2,
    4,
    [
      [79, 2],
      [76, 2],
    ],
  ],
  [
    D2b,
    4,
    [
      [77, 2],
      [74, 2],
    ],
  ],
  [
    C2,
    4,
    [
      [76, 2],
      [79, 2],
    ],
  ],
  [BB2, 4, [[77, 4]]],
  [
    C2,
    4,
    [
      [76, 2],
      [79, 2],
    ],
  ],
  // Slutt
  [F2, 8, [[77, 8]]],
];
const MARCH_INTRO = 16;
// Marsjtromme i introen: ta – ta-ta – ta … og en liten virvel inn i melodien.
const INTRO_SNARE = [0, 2, 3, 4, 6, 8, 10, 11, 12, 13, 14, 15];

function buildMarch(): Note[] {
  const notes: Note[] = [];
  for (let i = 0; i < MARCH_INTRO; i += 2) notes.push({ voice: 'bass', at: i, len: 2, midi: F2 });
  for (const at of INTRO_SNARE) notes.push({ voice: 'snare', at, len: 1, midi: 0 });
  let at = MARCH_INTRO;
  MARCH.forEach(([root, len, lead], idx) => {
    if (idx === MARCH.length - 1) {
      // Sluttakkorden holdes.
      notes.push({ voice: 'bass', at, len, midi: root });
      notes.push({ voice: 'lead', at, len, midi: lead[0][0] });
      at += len;
      return;
    }
    // Bass i åttendeler: grunntone og kvint om hverandre (marsj-«om-pa»).
    for (let i = 0; i < len; i += 2) {
      notes.push({ voice: 'bass', at: at + i, len: 2, midi: root + ((i / 2) % 2 ? 7 : 0) });
    }
    let t = at;
    for (const [midi, l] of lead) {
      notes.push({ voice: 'lead', at: t, len: l, midi });
      t += l;
    }
    at += len;
  });
  // Skarptromme på 2 og 4 gjennom hele låta.
  for (let t = MARCH_INTRO + 4; t < at - 8; t += 8)
    notes.push({ voice: 'snare', at: t, len: 1, midi: 0 });
  return notes;
}

export const JINGLES: Jingle[] = [
  { id: 'natt', bpm: 140, notes: buildNight() },
  { id: 'marsj', bpm: 176, notes: buildMarch() },
];

/** Velger en av melodiene tilfeldig («enten eller», Rikard 11. des). */
export function pickJingle(random: number = Math.random()): Jingle {
  return JINGLES[Math.min(JINGLES.length - 1, Math.floor(random * JINGLES.length))];
}

/** Hvor lenge melodien varer, i sekunder. */
export function jingleSeconds(j: Jingle): number {
  return Math.max(...j.notes.map((n) => n.at + n.len)) * sixteenth(j.bpm);
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
