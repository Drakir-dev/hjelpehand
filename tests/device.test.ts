import { describe, expect, it } from 'vitest';

import { deviceKindFrom, unblockHelp } from '../src/lib/device';

describe('deviceKindFrom', () => {
  it('kjenner igjen iPhone, Android og PC', () => {
    expect(deviceKindFrom('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('iphone');
    expect(deviceKindFrom('Mozilla/5.0 (Linux; Android 15; SM-S931B)')).toBe('android');
    expect(deviceKindFrom('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('pc');
    expect(deviceKindFrom('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe('iphone');
  });
  it('sier ikke «telefonens innstillinger» på PC', () => {
    expect(unblockHelp('pc')).not.toMatch(/telefon/);
  });
});
