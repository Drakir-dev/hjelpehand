import { describe, expect, it } from 'vitest';

import { JINGLES, jingleSeconds, midiToHz, pickJingle, registerTap } from '../src/lib/easterEgg';

describe('fem trykk på statusringen', () => {
  it('starter etter fem raske trykk', () => {
    let taps: number[] = [];
    const fires: boolean[] = [];
    for (const t of [0, 200, 400, 600, 800]) {
      const r = registerTap(taps, t);
      taps = r.taps;
      fires.push(r.fire);
    }
    expect(fires).toEqual([false, false, false, false, true]);
    expect(taps).toEqual([]);
  });

  it('starter ikke når trykkene er spredt utover', () => {
    let taps: number[] = [];
    let fired = false;
    for (const t of [0, 900, 1800, 2700, 3600, 4500]) {
      const r = registerTap(taps, t);
      taps = r.taps;
      fired ||= r.fire;
    }
    expect(fired).toBe(false);
  });
});

describe('8-bit-melodiene', () => {
  it('er korte (natt 5–8 s, marsjen under 13 s)', () => {
    const [natt, marsj] = JINGLES;
    expect(jingleSeconds(natt)).toBeGreaterThanOrEqual(5);
    expect(jingleSeconds(natt)).toBeLessThanOrEqual(8);
    expect(jingleSeconds(marsj)).toBeLessThanOrEqual(13);
  });

  it('har seks melodier, de klassiske 8–13 sekunder', () => {
    expect(JINGLES.map((j) => j.id)).toEqual([
      'natt',
      'marsj',
      'dovregubben',
      'wilhelm-tell',
      'cancan',
      'humlebien',
    ]);
    for (const j of JINGLES.slice(2)) {
      expect(jingleSeconds(j)).toBeGreaterThanOrEqual(8);
      expect(jingleSeconds(j)).toBeLessThanOrEqual(13);
    }
  });

  it('har bass og toner i hørbart område', () => {
    for (const j of JINGLES) {
      expect(j.notes.filter((n) => n.voice === 'bass').length).toBeGreaterThanOrEqual(20);
      for (const n of j.notes.filter((x) => x.voice === 'bass' || x.voice === 'lead')) {
        const hz = midiToHz(n.midi);
        expect(hz).toBeGreaterThan(50);
        expect(hz).toBeLessThan(1500);
      }
    }
  });

  it('marsjen følger akkordene: starter på F og slutter på F', () => {
    const marsj = JINGLES[1];
    const bass = marsj.notes.filter((n) => n.voice === 'bass');
    expect(bass[0].midi % 12).toBe(5);
    expect(bass[bass.length - 1].midi % 12).toBe(5);
  });

  it('velger alle melodiene', () => {
    expect(pickJingle(0).id).toBe('natt');
    expect(pickJingle(0.99).id).toBe('humlebien');
    const seen = new Set([0, 0.2, 0.34, 0.5, 0.67, 0.84].map((r) => pickJingle(r).id));
    expect(seen.size).toBe(6);
  });
});
