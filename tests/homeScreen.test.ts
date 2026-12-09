import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

import { homeScreenHintFrom, shouldHoldBackJoin } from '../src/lib/homeScreen';

const SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const CHROME_ANDROID =
  'Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const MESSENGER_IOS =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/480.0]';
const WEBVIEW_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36';
const PC =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

describe('homeScreenHintFrom', () => {
  it('iPhone i Safari: vis hjemskjerm-stegene', () => {
    expect(homeScreenHintFrom(SAFARI, false)).toBe('iphone');
  });
  it('fra hjemskjermen: ingen tips', () => {
    expect(homeScreenHintFrom(SAFARI, true)).toBeNull();
    expect(homeScreenHintFrom(CHROME_ANDROID, true)).toBeNull();
  });
  it('Android i Chrome og PC', () => {
    expect(homeScreenHintFrom(CHROME_ANDROID, false)).toBe('android');
    expect(homeScreenHintFrom(PC, false)).toBeNull();
  });
  it('kjenner igjen app-nettlesere', () => {
    expect(homeScreenHintFrom(MESSENGER_IOS, false)).toBe('inapp-iphone');
    expect(homeScreenHintFrom(WEBVIEW_ANDROID, false)).toBe('inapp-android');
  });
});

describe('shouldHoldBackJoin', () => {
  it('holder igjen navnefeltet bare der brukeren lett mistes', () => {
    expect(shouldHoldBackJoin('iphone')).toBe(true);
    expect(shouldHoldBackJoin('inapp-iphone')).toBe(true);
    expect(shouldHoldBackJoin('inapp-android')).toBe(true);
    expect(shouldHoldBackJoin('android')).toBe(false);
    expect(shouldHoldBackJoin(null)).toBe(false);
  });
});
