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

export type Jingle = {
  id: string;
  bpm: number;
  notes: Note[];
  /** Tekst som leses opp (talesyntese) og vises stort, fra sekstendel `at`. */
  speech?: { text: string; shown: string; at: number };
  /** Ekte innspilling (fri lisens) i public/paskeegg/. 8-bit-notene brukes hvis den ikke lastes. */
  audio?: { src: string; seconds: number };
};

/**
 * Innspillingene i påskeegget: alle er public domain (Wikimedia Commons). Kildene vises nederst i
 * Meny og står i public/paskeegg/KILDER.md.
 */
export const AUDIO_CREDITS: { id: string; text: string }[] = [
  {
    id: 'dovregubben',
    text: 'Grieg: I Dovregubbens hall – Musopen Symphony Orchestra (public domain)',
  },
  {
    id: 'humlebien',
    text: 'Rimskij-Korsakov: Humlebiens flukt – US Army Band (public domain)',
  },
];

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

// ---- Klassiske melodier (fri bruk: komponistene døde for over 70 år siden) ----
// Skrevet ut for hånd fra originalene, forenklet til én melodistemme og bass (Rikard 11. des).
type Line = [number, number][];

/** Legger en rekke toner etter hverandre fra `start`, og gir tidspunktet der rekka slutter. */
function seq(notes: Note[], voice: Voice, line: Line, start = 0, shift = 0, scale = 1): number {
  let at = start;
  for (const [midi, len] of line) {
    notes.push({ voice, at, len: len * scale, midi: midi + shift });
    at += len * scale;
  }
  return at;
}

/** Bass som veksler mellom to toner, én per `step` sekstendel, fra `start` til `end`. */
function pump(notes: Note[], start: number, end: number, a: number, b: number, step = 2) {
  for (let t = start, i = 0; t < end; t += step, i++) {
    notes.push({ voice: 'bass', at: t, len: step, midi: i % 2 ? b : a });
  }
}

function drums(notes: Note[], start: number, end: number, every: number, voice: Voice = 'snare') {
  for (let t = start; t < end; t += every) notes.push({ voice, at: t, len: 1, midi: 0 });
}

// Grieg (1843–1907): «I Dovregubbens hall», h-moll. Andre gang dobbelt så fort og en oktav opp.
const DOVRE: Line = [
  [59, 2],
  [61, 2],
  [62, 2],
  [64, 2],
  [66, 2],
  [62, 2],
  [66, 4],
  [65, 2],
  [61, 2],
  [65, 4],
  [64, 2],
  [60, 2],
  [64, 4],
  [59, 2],
  [61, 2],
  [62, 2],
  [64, 2],
  [66, 2],
  [62, 2],
  [66, 2],
  [71, 2],
  [69, 2],
  [66, 2],
  [62, 2],
  [66, 2],
  [69, 8],
];
function buildDovre(): Note[] {
  const notes: Note[] = [];
  const mid = seq(notes, 'lead', DOVRE, 0);
  pump(notes, 0, mid, 47, 42, 2);
  const end = seq(notes, 'lead', DOVRE, mid, 12, 0.5);
  pump(notes, mid, end, 47, 42, 1);
  drums(notes, mid, end, 2);
  notes.push({ voice: 'lead', at: end, len: 4, midi: 71 });
  notes.push({ voice: 'bass', at: end, len: 4, midi: 35 });
  notes.push({ voice: 'snare', at: end, len: 1, midi: 0 });
  return notes;
}

// Rossini (1792–1868): «Wilhelm Tell»-ouverturen, galoppen i finalen (E-dur).
const E = 4; // skrevet i C, flyttet til E
const TELL_A: Line = [
  [67, 1],
  [67, 1],
  [67, 2],
  [67, 1],
  [67, 1],
  [67, 2],
  [67, 1],
  [67, 1],
  [72, 2],
  [74, 2],
  [76, 2],
  [67, 1],
  [67, 1],
  [67, 2],
  [67, 1],
  [67, 1],
  [67, 2],
  [67, 1],
  [67, 1],
  [74, 2],
  [76, 2],
  [77, 2],
];
const TELL_B: Line = [
  [76, 1],
  [76, 1],
  [76, 2],
  [72, 1],
  [72, 1],
  [72, 2],
  [74, 1],
  [74, 1],
  [74, 2],
  [71, 1],
  [71, 1],
  [71, 2],
  [72, 1],
  [72, 1],
  [76, 2],
  [74, 1],
  [74, 1],
  [71, 2],
  [72, 4],
  [67, 4],
];
function buildTell(): Note[] {
  const notes: Note[] = [];
  let at = 0;
  // Bass i galopp: grunntone og kvint, akkord per takt (C G C G | C G G C).
  const roots = [48, 43, 48, 43, 48, 43, 43, 48];
  for (let pass = 0; pass < 2; pass++) {
    const start = at;
    at = seq(notes, 'lead', TELL_A, at, E);
    at = seq(notes, 'lead', TELL_B, at, E);
    roots.forEach((r, i) => pump(notes, start + i * 8, start + i * 8 + 8, r + E, r + E + 7, 2));
    drums(notes, start + 2, at, 4);
  }
  notes.push({ voice: 'lead', at, len: 4, midi: 72 + E });
  notes.push({ voice: 'bass', at, len: 4, midi: 36 + E });
  return notes;
}

// Offenbach (1819–1880): «Galop infernal» (cancan) fra «Orfeus i underverdenen».
const CANCAN: Line = [
  [60, 4],
  [62, 1],
  [65, 1],
  [64, 1],
  [62, 1],
  [67, 4],
  [67, 4],
  [67, 4],
  [69, 1],
  [64, 1],
  [65, 1],
  [62, 1],
  [62, 4],
  [62, 4],
  [62, 4],
  [65, 1],
  [64, 1],
  [62, 1],
  [60, 1],
  [72, 2],
  [71, 2],
  [69, 2],
  [67, 2],
  [65, 2],
  [64, 2],
  [62, 2],
  [67, 2],
  [60, 4],
  [60, 4],
];
function buildCancan(): Note[] {
  const notes: Note[] = [];
  let at = 0;
  const roots = [48, 43, 43, 43, 43, 48, 43, 48];
  for (let pass = 0; pass < 2; pass++) {
    const start = at;
    at = seq(notes, 'lead', CANCAN, at, pass * 12);
    roots.forEach((r, i) => pump(notes, start + i * 8, start + i * 8 + 8, r, r + 7, 2));
    drums(notes, start + 2, at, 4);
  }
  notes.push({ voice: 'lead', at, len: 4, midi: 84 });
  notes.push({ voice: 'bass', at, len: 4, midi: 36 });
  return notes;
}

// Rimskij-Korsakov (1844–1908): «Humlebiens flukt», a-moll. Kromatiske 16-deler som surrer.
const BEE: number[] = [
  // ned fra E6 med små vendinger
  88, 87, 86, 85, 86, 85, 84, 83, 84, 83, 82, 81, 80, 79, 78, 77, 76, 75, 74, 73, 74, 73, 72, 71,
  72, 71, 70, 69, 68, 67, 66, 65,
  // surrer rundt A
  64, 65, 64, 63, 64, 69, 68, 67, 66, 67, 66, 65, 64, 65, 64, 63, 64, 65, 64, 63, 64, 69, 68, 67,
  66, 67, 66, 65, 64, 69, 70, 71,
  // opp igjen
  72, 71, 72, 73, 74, 73, 74, 75, 76, 75, 76, 77, 78, 77, 78, 79, 80, 79, 80, 81, 82, 81, 80, 79,
  80, 81, 82, 83, 84, 85, 86, 87,
];
function buildBee(): Note[] {
  const notes: Note[] = [];
  BEE.forEach((midi, i) => notes.push({ voice: 'lead', at: i, len: 1, midi }));
  const end = BEE.length;
  // Bass: A og E i fjerdedeler, så E (dominant) før slutten.
  for (let t = 0; t < end; t += 4) {
    const bar = Math.floor(t / 16);
    notes.push({ voice: 'bass', at: t, len: 2, midi: bar === 5 ? 40 : t % 8 ? 52 : 45 });
  }
  notes.push({ voice: 'lead', at: end, len: 8, midi: 81 });
  notes.push({ voice: 'bass', at: end, len: 8, midi: 45 });
  return notes;
}

// «Den mørke herskeren» (Rikard 11. des): egen tung 8-bit-fanfare i c-moll, og så sier en dyp
// stemme at du er utvalgt til å bake kake. Melodi og stemme er laget for appen (ingen filmlyd).
const RULER_FANFARE: Line = [
  [48, 6],
  [51, 2],
  [55, 8],
  [56, 4],
  [55, 2],
  [53, 2],
  [51, 4],
  [47, 4],
  [48, 16],
];
const RULER_SPEAK = 48;
const RULER_TALK = 40;
function buildRuler(): Note[] {
  const notes: Note[] = [];
  const end = seq(notes, 'lead', RULER_FANFARE, 0, 12);
  // Tung bass i åttendeler, som en mørk marsj inn mot beskjeden.
  [36, 32, 36].forEach((r, i) => pump(notes, i * 16, i * 16 + 16, r, r + 7, 2));
  drums(notes, 0, end, 8);
  // Mens stemmen snakker: lang, lav dur i bassen og noen tunge slag.
  for (let t = RULER_SPEAK; t < RULER_SPEAK + RULER_TALK; t += 8) {
    notes.push({ voice: 'bass', at: t, len: 8, midi: 36 });
    notes.push({ voice: 'snare', at: t, len: 1, midi: 0 });
  }
  const last = RULER_SPEAK + RULER_TALK;
  notes.push({ voice: 'lead', at: last, len: 4, midi: 48 });
  notes.push({ voice: 'bass', at: last, len: 4, midi: 36 });
  return notes;
}

export const JINGLES: Jingle[] = [
  { id: 'natt', bpm: 140, notes: buildNight() },
  { id: 'marsj', bpm: 176, notes: buildMarch() },
  {
    id: 'dovregubben',
    bpm: 130,
    notes: buildDovre(),
    audio: { src: '/paskeegg/dovregubben.mp3', seconds: 12 },
  },
  { id: 'wilhelm-tell', bpm: 170, notes: buildTell() },
  { id: 'cancan', bpm: 165, notes: buildCancan() },
  {
    id: 'humlebien',
    bpm: 160,
    notes: buildBee(),
    audio: { src: '/paskeegg/humlebien.mp3', seconds: 11 },
  },
  {
    id: 'hersker',
    bpm: 132,
    notes: buildRuler(),
    speech: {
      text: 'Du … er utvalgt … til å bake kake!',
      shown: 'Du er utvalgt til å bake kake!',
      at: RULER_SPEAK,
    },
  },
];

/** Velger en av melodiene tilfeldig («enten eller», Rikard 11. des). */
export function pickJingle(random: number = Math.random()): Jingle {
  return JINGLES[Math.min(JINGLES.length - 1, Math.floor(random * JINGLES.length))];
}

/** Hvor lenge melodien varer, i sekunder (8-bit-versjonen). */
export function jingleSeconds(j: Jingle): number {
  return Math.max(...j.notes.map((n) => n.at + n.len)) * sixteenth(j.bpm);
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
