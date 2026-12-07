/** Photos de l'album d'un personnage (bucket privé, un dossier par joueur puis par personnage). */
export const PHOTO_BUCKET = 'character-photos';
/** Limite du bucket (20 Mo) ; les grandes images sont d'abord réduites. */
export const PHOTO_MAX_BYTES = 20 * 1024 * 1024;
/** Types acceptés par le champ d'ajout : images seulement. */
export const ALBUM_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif';
export const FILE_NAME_MAX = 200;
/** Durée de validité d'un lien d'affichage. */
export const PHOTO_URL_SECONDS = 3600;
/** Côté le plus long d'une photo enregistrée (au-delà, elle est réduite). */
export const PHOTO_MAX_SIDE = 2400;
export const ALBUM_TITLE_MAX = 80;

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
};

/** Extension d'une image acceptée, ou null si le type est refusé (les PDF ne sont plus acceptés). */
export function photoExtension(mime: string): string | null {
  return EXTENSIONS[mime] ?? null;
}

/** Le fichier de l'album est-il un PDF ? (d'après son chemin ; anciens ajouts, encore affichés) */
export function isPdfPath(path: string): boolean {
  return path.toLowerCase().endsWith('.pdf');
}

/** Type d'un fichier choisi : certains navigateurs ne donnent pas de type aux PDF, on se fie alors à l'extension. */
export function fileMime(file: { type: string; name: string }): string {
  if (file.type) return file.type;
  return file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : '';
}

/** Chemin d'une nouvelle photo : <user_id>/<character_id>/<uuid>.<ext>. */
export function newPhotoPath(userId: string, characterId: string, ext: string): string {
  return `${userId}/${characterId}/${crypto.randomUUID()}.${ext}`;
}

/** Dossier des photos d'un personnage (pour tout supprimer avec lui). */
export function characterPhotoFolder(userId: string, characterId: string): string {
  return `${userId}/${characterId}`;
}

/** Index suivant / précédent dans un diaporama, en boucle. */
export function wrapIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return ((index % length) + length) % length;
}

/** Taille réduite pour que le plus grand côté ne dépasse pas `max` (proportions gardées). */
export function fitSize(width: number, height: number, max = PHOTO_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Prépare un fichier avant envoi : les grandes photos sont réduites et réencodées en WebP, les autres
 * images que le navigateur sait lire (HEIC d'iPhone…) sont converties en WebP.
 * Les GIF (animation) et les petites images restent tels quels. Renvoie null si le type est refusé.
 */
export async function preparePhoto(file: File): Promise<{ blob: Blob; mime: string } | null> {
  const mime = fileMime(file);
  const accepted = !!photoExtension(mime);
  const convertible = !accepted && (mime.startsWith('image/') || /.(heic|heif)$/i.test(file.name));
  if (!accepted && !convertible) return null;
  const original = { blob: file as Blob, mime };
  if (mime === 'image/gif') return original;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return accepted ? original : null;
  }
  const size = fitSize(bitmap.width, bitmap.height);
  const needsResize = convertible || size.width < bitmap.width || file.size > 2 * 1024 * 1024;
  if (!needsResize) { bitmap.close(); return original; }
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.86));
  if (convertible) return blob ? { blob, mime: 'image/webp' } : null;
  return blob && blob.size < file.size ? { blob, mime: 'image/webp' } : original;
}
