/**
 * Codes de partage (fiche → MJ, système homebrew) : 8 caractères, sans caractères ambigus
 * (pas de 0/O, 1/I/L). Générés en base (generate_share_code), saisis dans l'app.
 */

export const SHARE_CODE_LENGTH = 8;

/** Garde lettres et chiffres, en majuscules (tirets, espaces, minuscules acceptés à la saisie). */
export function normalizeShareCode(input: string | null | undefined): string {
  return (input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, SHARE_CODE_LENGTH);
}

/** Affichage lisible : « K7QM3XPA » → « K7QM-3XPA ». */
export function formatShareCode(code: string | null | undefined): string {
  const c = normalizeShareCode(code);
  return c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}
