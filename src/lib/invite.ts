// Invitasjonslenken til teamet: <nettadresse>/?team=<kode>. Se CLAUDE.md («Datamodell»).
import { Platform, Share } from 'react-native';

export const WEB_ADDRESS = 'https://hjelphand.web.app';

export function inviteLink(teamCode: string, origin?: string): string {
  const base = origin && origin.startsWith('http') ? origin : WEB_ADDRESS;
  return `${base.replace(/\/+$/, '')}/?team=${encodeURIComponent(teamCode)}`;
}

export function inviteText(teamName: string, link: string): string {
  return `Bli med i ${teamName} på Hjelpe(h)ånd: ${link}\nIkke del lenken utenfor teamet.`;
}

/**
 * Deler lenken med telefonens delemeny, eller kopierer den.
 * Gir 'delt', 'kopiert' eller 'avbrutt'. Kaster feil hvis ingen av delene virker.
 */
export async function shareInvite(
  teamCode: string,
  teamName: string,
): Promise<'delt' | 'kopiert' | 'avbrutt'> {
  if (Platform.OS !== 'web') {
    const link = inviteLink(teamCode);
    const r = await Share.share({ message: inviteText(teamName, link) });
    return r.action === Share.dismissedAction ? 'avbrutt' : 'delt';
  }
  const link = inviteLink(teamCode, window.location.origin);
  const text = inviteText(teamName, link);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Hjelpe(h)ånd', text });
      return 'delt';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'avbrutt';
      // Deling virket ikke: prøv å kopiere.
    }
  }
  await navigator.clipboard.writeText(link);
  return 'kopiert';
}
