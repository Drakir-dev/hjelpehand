// @navn i teamchatten (Rikard 12. des: «rette en beskjed rett mot en person, gjerne med et
// varsel»). Skriv @ og velg en kollega; meldingen lagrer hvem den nevner (`to`, bare uid-er), og
// de får varsel. Ren logikk, testes i tests/mentions.test.ts.

/** Flest personer én melding kan nevne (samme grense i reglene). */
export const MAX_MENTIONS = 5;

export type MentionLabel = { uid: string; label: string };

const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n.trim();
const norm = (s: string) => s.toLocaleLowerCase('nb');

/** Navnet som skrives etter @: fornavnet, eller hele navnet når to har samme fornavn. */
export function mentionLabels(names: Record<string, string>, myUid: string): MentionLabel[] {
  const entries = Object.entries(names).filter(([uid, n]) => uid !== myUid && n.trim());
  const count = new Map<string, number>();
  for (const [, n] of entries)
    count.set(norm(firstName(n)), (count.get(norm(firstName(n))) ?? 0) + 1);
  return entries
    .map(([uid, n]) => ({
      uid,
      label:
        (count.get(norm(firstName(n))) ?? 0) > 1 ? n.trim().replace(/\s+/g, ' ') : firstName(n),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, 'nb'));
}

/** Det som står etter en @ på slutten av teksten (null = ingen @ å fullføre). */
export function mentionQuery(text: string): string | null {
  const m = /(?:^|\s)@([\p{L}\p{M}-]*)$/u.exec(text);
  return m ? m[1] : null;
}

/** Kollegaer som passer til det som er skrevet etter @ (starten av et navn). */
export function mentionMatches(labels: MentionLabel[], query: string, max = 6): MentionLabel[] {
  const q = norm(query);
  return labels
    .filter(
      (l) =>
        norm(l.label).startsWith(q) ||
        norm(l.label)
          .split(' ')
          .some((w) => w.startsWith(q)),
    )
    .slice(0, max);
}

/** Bytter ut «@ka» på slutten med «@Kari ». */
export function insertMention(text: string, label: string): string {
  return text.replace(/@([\p{L}\p{M}-]*)$/u, `@${label} `);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Hvor i teksten hver @navn står (lengste navn først, så «@Kari N» vinner over «@Kari»). */
function findAll(text: string, labels: MentionLabel[]) {
  const hits: { start: number; end: number; uid: string }[] = [];
  const sorted = [...labels].sort((a, b) => b.label.length - a.label.length);
  for (const l of sorted) {
    const re = new RegExp(`@${escape(l.label)}(?![\\p{L}\\p{M}])`, 'giu');
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const start = m.index;
      const end = start + m[0].length;
      if (!hits.some((h) => start < h.end && end > h.start)) hits.push({ start, end, uid: l.uid });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/** Hvem meldingen nevner (uid-er, uten dubletter, høyst MAX_MENTIONS). */
export function mentionsIn(text: string, labels: MentionLabel[]): string[] {
  return [...new Set(findAll(text, labels).map((h) => h.uid))].slice(0, MAX_MENTIONS);
}

/** Teksten delt opp, så @navn kan vises i fet skrift. */
export function splitMentions(
  text: string,
  labels: MentionLabel[],
): { text: string; uid?: string }[] {
  const out: { text: string; uid?: string }[] = [];
  let pos = 0;
  for (const h of findAll(text, labels)) {
    if (h.start > pos) out.push({ text: text.slice(pos, h.start) });
    out.push({ text: text.slice(h.start, h.end), uid: h.uid });
    pos = h.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}
