/**
 * PDF d'aide-mémoire d'un système : fichier privé du bucket « system-files », rangé dans le dossier
 * de son propriétaire (<user_id>/<uuid>.pdf). Voir la migration system_help_pdf.
 */

export const HELP_PDF_BUCKET = 'system-files';
/** Taille maximale (identique à la limite du bucket). */
export const HELP_PDF_MAX_BYTES = 20 * 1024 * 1024;
/** Durée de validité d'un lien de lecture. */
export const HELP_PDF_URL_SECONDS = 60 * 60;

/** Message d'erreur si le fichier ne peut pas être joint, sinon null. */
export function checkHelpPdf(file: { name: string; type: string; size: number }): string | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) return 'Le fichier doit être un PDF.';
  if (file.size > HELP_PDF_MAX_BYTES) return `Le PDF dépasse ${HELP_PDF_MAX_BYTES / 1024 / 1024} Mo.`;
  if (file.size === 0) return 'Le PDF est vide.';
  return null;
}

/** Nouveau chemin de fichier dans le dossier de l'utilisateur. */
export function newHelpPdfPath(userId: string): string {
  return `${userId}/${crypto.randomUUID()}.pdf`;
}

/** Le fichier est-il dans le dossier de l'utilisateur (il peut alors le supprimer) ? */
export function isOwnHelpPdf(path: string | null | undefined, userId: string | undefined): boolean {
  return !!path && !!userId && path.startsWith(`${userId}/`);
}

/** Nom affiché (et enregistré) : nom d'origine du fichier, 200 caractères au plus. */
export function helpPdfDisplayName(fileName: string): string {
  return fileName.trim().slice(0, 200) || 'aide-memoire.pdf';
}
