/**
 * Réglages publics de SideQuest.
 */

/** Pseudo Ko-fi (https://ko-fi.com/<pseudo>). Vide = le bouton de don n'est pas affiché. */
export const KOFI_USERNAME = 'marieso';

export const KOFI_URL = KOFI_USERNAME ? `https://ko-fi.com/${KOFI_USERNAME}` : null;

/** Widget de don Ko-fi intégré (code fourni par Ko-fi, sans le fil d'actualité). */
export const KOFI_EMBED_URL = KOFI_USERNAME
  ? `https://ko-fi.com/${KOFI_USERNAME}/?hidefeed=true&widget=true&embed=true&preview=true`
  : null;

/**
 * Adresse publique de l'app, utilisée dans les liens de partage (fiche, système de jeu) : un lien créé
 * en local ou depuis l'app installée doit ouvrir le site en ligne. VITE_PUBLIC_URL la remplace si besoin.
 */
export const PUBLIC_URL = ((import.meta.env.VITE_PUBLIC_URL as string | undefined) || 'https://sidequest-dnd.vercel.app').replace(/\/+$/, '');
