import { describe, expect, it } from 'vitest';

import {
  CHAT_IMG_MAX_SIDE,
  MAX_CHAT_IMG_CHARS,
  displaySize,
  fitSize,
  imgCutoff,
  imgExpired,
  validChatImg,
  validImgId,
} from '../src/lib/chatImage';

describe('validChatImg', () => {
  it('godtar JPEG-data', () => {
    expect(validChatImg('data:image/jpeg;base64,/9j/4AAQ==')).toBe(true);
  });
  it('stopper alt annet', () => {
    expect(validChatImg('data:image/png;base64,AAAA')).toBe(false);
    expect(validChatImg('https://x/a.jpg')).toBe(false);
    expect(validChatImg('data:image/jpeg;base64,<script>')).toBe(false);
    expect(validChatImg('data:image/jpeg;base64,' + 'A'.repeat(MAX_CHAT_IMG_CHARS))).toBe(false);
    expect(validChatImg(null)).toBe(false);
  });
});

describe('validImgId', () => {
  it('godtar Firestore-id-er på 20 tegn', () => {
    expect(validImgId('aB3dE5fG7hJ9kL1mN2pQ')).toBe(true);
    expect(validImgId('kort')).toBe(false);
    expect(validImgId('aB3dE5fG7hJ9kL1mN2p/')).toBe(false);
    expect(validImgId(12)).toBe(false);
  });
});

describe('fitSize', () => {
  it('gjør store bilder mindre og beholder formen', () => {
    expect(fitSize(4000, 3000)).toEqual({ w: CHAT_IMG_MAX_SIDE, h: 960 });
    expect(fitSize(3000, 4000)).toEqual({ w: 960, h: CHAT_IMG_MAX_SIDE });
  });
  it('gjør aldri små bilder større', () => {
    expect(fitSize(800, 600)).toEqual({ w: 800, h: 600 });
  });
  it('tåler tomme mål', () => {
    expect(fitSize(0, 10)).toEqual({ w: 0, h: 0 });
  });
});

describe('displaySize', () => {
  it('passer inn i boksen', () => {
    expect(displaySize(1280, 960)).toEqual({ width: 240, height: 180 });
    expect(displaySize(960, 1280)).toEqual({ width: 225, height: 300 });
    expect(displaySize(100, 50)).toEqual({ width: 100, height: 50 });
  });
  it('har en standard når målene mangler', () => {
    expect(displaySize(0, 0)).toEqual({ width: 240, height: 180 });
  });
});

describe('imgExpired', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  it('er utløpt etter 7 dager', () => {
    expect(imgExpired(new Date('2026-12-11T10:00:00Z'), now)).toBe(true);
    expect(imgExpired(new Date('2026-12-11T10:01:00Z'), now)).toBe(false);
    expect(imgCutoff(now).toISOString()).toBe('2026-12-11T10:00:00.000Z');
  });
});
