import { EXTERNAL_LINKS, type ExternalLink } from '../config/externalLinks';

/** Lenkene som skal vises for et team (alle uten `sectors`, og de som nevner sektoren). */
export function linksFor(sector?: string, links: ExternalLink[] = EXTERNAL_LINKS): ExternalLink[] {
  return links.filter(
    (l) => !l.sectors?.length || (sector !== undefined && l.sectors.includes(sector)),
  );
}
