import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'web' }, Share: {} }));

const { inviteLink, inviteText } = await import('../src/lib/invite');

describe('invitasjonslenke', () => {
  it('bruker nettadressen appen kjører på', () => {
    expect(inviteLink('bla-elg-trapp-47', 'https://hjelphand.web.app')).toBe(
      'https://hjelphand.web.app/?team=bla-elg-trapp-47',
    );
  });
  it('faller tilbake til den faste adressen (Expo Go)', () => {
    expect(inviteLink('kode-1')).toBe('https://hjelphand.web.app/?team=kode-1');
    expect(inviteLink('kode-1', 'exp://192.168.1.2')).toBe(
      'https://hjelphand.web.app/?team=kode-1',
    );
  });
  it('teksten minner om å ikke dele utenfor teamet', () => {
    expect(inviteText('Fysio Ahus', 'L')).toContain('Ikke del lenken utenfor teamet');
  });
});
