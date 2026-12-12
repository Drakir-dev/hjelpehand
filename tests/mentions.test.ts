import { describe, expect, it } from 'vitest';

import {
  insertMention,
  mentionLabels,
  mentionMatches,
  mentionQuery,
  mentionsIn,
  splitMentions,
} from '../src/lib/mentions';

const names = {
  meg: 'Rikard Moen',
  k1: 'Kari Nordmann',
  k2: 'Kari Berg',
  ola: 'Ola Hansen',
  aase: 'Åse Lie',
};
const labels = mentionLabels(names, 'meg');

describe('mentionLabels', () => {
  it('fornavn, men hele navnet når to har samme fornavn, og ikke meg selv', () => {
    expect(labels).toEqual([
      { uid: 'k2', label: 'Kari Berg' },
      { uid: 'k1', label: 'Kari Nordmann' },
      { uid: 'ola', label: 'Ola' },
      { uid: 'aase', label: 'Åse' },
    ]);
  });
});

describe('mentionQuery og mentionMatches', () => {
  it('finner det som er skrevet etter @ på slutten', () => {
    expect(mentionQuery('Hei @')).toBe('');
    expect(mentionQuery('Hei @ka')).toBe('ka');
    expect(mentionQuery('@Å')).toBe('Å');
    expect(mentionQuery('Hei @ola ')).toBeNull();
    expect(mentionQuery('epost@ahus')).toBeNull();
    expect(mentionQuery('Hei')).toBeNull();
  });
  it('treffer starten av fornavn og etternavn', () => {
    expect(mentionMatches(labels, 'ka').map((l) => l.uid)).toEqual(['k2', 'k1']);
    expect(mentionMatches(labels, 'ber').map((l) => l.uid)).toEqual(['k2']);
    expect(mentionMatches(labels, 'å').map((l) => l.uid)).toEqual(['aase']);
    expect(mentionMatches(labels, '')).toHaveLength(4);
  });
  it('setter inn navnet', () => {
    expect(insertMention('Hei @o', 'Ola')).toBe('Hei @Ola ');
  });
});

describe('mentionsIn og splitMentions', () => {
  it('finner hvem som er nevnt, uten dubletter, store/små bokstaver likt', () => {
    expect(mentionsIn('@Ola og @Kari Berg, og @ola igjen', labels)).toEqual(['ola', 'k2']);
    expect(mentionsIn('@Olav er ikke Ola', labels)).toEqual([]);
    expect(mentionsIn('Ingen her', labels)).toEqual([]);
  });
  it('deler teksten i vanlig tekst og navn', () => {
    expect(splitMentions('Hei @Åse, kan du?', labels)).toEqual([
      { text: 'Hei ' },
      { text: '@Åse', uid: 'aase' },
      { text: ', kan du?' },
    ]);
  });
});
