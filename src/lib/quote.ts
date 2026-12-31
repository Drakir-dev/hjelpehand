/**
 * Teksten i «…». Skrev personen anførselstegn rundt alt selv, tas de bort, så det ikke står
 * «"Alt"» (Rikard 31. des). Anførselstegn inne i teksten får stå.
 */
export function quoted(text: string): string {
  const own = /^["“”„«]\s*([^"“”„«»]+?)\s*["“”»]$/.exec(text.trim());
  return `«${own ? own[1] : text.trim()}»`;
}
