import { createContext } from 'react';

/**
 * true = le contenu des cartes repliables (CollapsibleCard) en dessous est en lecture seule : champs et boutons
 * désactivés, titres toujours dépliables. Ex. système homebrew reçu par code.
 */
export const CardLockContext = createContext(false);
