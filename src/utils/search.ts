/** Texte comparable pour une recherche : minuscules, sans accents ni espaces superflus. */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Un des textes contient-il la recherche ? (recherche vide = tout correspond) */
export function matchesSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  return texts.some(text => !!text && normalizeSearch(text).includes(q));
}
