import { fitSize } from './photos';

/** Plus grand côté d'une illustration de système (enregistrée en base, en data URL). */
export const ILLUSTRATION_MAX_SIDE = 1200;
/** Taille maximale du fichier choisi (avant réduction). */
export const ILLUSTRATION_MAX_BYTES = 20 * 1024 * 1024;

/**
 * Prépare une illustration : image réduite (1200 px au plus) et réencodée en WebP, en data URL.
 * Renvoie un message d'erreur si le fichier ne convient pas.
 */
export async function prepareIllustration(file: File): Promise<{ dataUrl: string } | { error: string }> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif)$/i.test(file.name)) return { error: 'Le fichier doit être une image.' };
  if (file.size > ILLUSTRATION_MAX_BYTES) return { error: `L’image dépasse ${ILLUSTRATION_MAX_BYTES / 1024 / 1024} Mo.` };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { error: 'Cette image ne peut pas être lue.' };
  }
  const size = fitSize(bitmap.width, bitmap.height, ILLUSTRATION_MAX_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL('image/webp', 0.85);
  return dataUrl.startsWith('data:image/') ? { dataUrl } : { error: 'Cette image ne peut pas être convertie.' };
}
