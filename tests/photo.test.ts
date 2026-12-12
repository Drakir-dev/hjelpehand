import { describe, expect, it } from 'vitest';

import { centerSquare, MAX_PHOTO_CHARS, validPhoto } from '../src/lib/photo';

describe('validPhoto', () => {
  it('godtar små JPEG-data', () => {
    expect(validPhoto('data:image/jpeg;base64,/9j/4AAQ==')).toBe(true);
  });
  it('stopper alt annet', () => {
    expect(validPhoto('data:image/png;base64,AAAA')).toBe(false);
    expect(validPhoto('https://x/a.jpg')).toBe(false);
    expect(validPhoto('data:image/jpeg;base64,<script>')).toBe(false);
    expect(validPhoto('data:image/jpeg;base64,' + 'A'.repeat(MAX_PHOTO_CHARS))).toBe(false);
    expect(validPhoto(42)).toBe(false);
  });
});

describe('centerSquare', () => {
  it('tar midten av et stående og et liggende bilde', () => {
    expect(centerSquare(300, 400)).toEqual({ x: 0, y: 50, side: 300 });
    expect(centerSquare(400, 300)).toEqual({ x: 50, y: 0, side: 300 });
  });
});
