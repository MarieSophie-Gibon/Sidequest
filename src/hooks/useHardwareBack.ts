import { useEffect, useRef, useState } from 'react';

/**
 * Bouton « précédent » du téléphone (ou du navigateur) : sans entrée d'historique, il quitte l'app.
 * Tant qu'il y a un écran à refermer (`level` non nul : fenêtre, fiche, éditeur…), on garde une entrée
 * d'historique en réserve ; « précédent » la consomme et appelle `onBack` au lieu de quitter.
 * À l'accueil (`level` nul), « précédent » garde son comportement normal.
 *
 * `level` décrit l'écran courant (ex. « sheet:spells ») : à chaque changement, l'entrée est remise en place.
 */
export function useHardwareBack(level: string | null, onBack: () => void) {
  const pushed = useRef(false);
  const ignoreNextPop = useRef(false);
  const callback = useRef(onBack);
  useEffect(() => { callback.current = onBack; });
  // Après un retour qui n'a rien changé (ex. confirmation « quitter sans enregistrer ? »), remet l'entrée.
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (level && !pushed.current) {
      window.history.pushState({ sidequestBack: true }, '');
      pushed.current = true;
    } else if (!level && pushed.current) {
      // Retour à l'accueil par un bouton de l'app : on retire l'entrée en réserve, sans rien déclencher.
      pushed.current = false;
      ignoreNextPop.current = true;
      window.history.back();
    }
  }, [level, tick]);

  useEffect(() => {
    const onPop = () => {
      if (ignoreNextPop.current) { ignoreNextPop.current = false; return; }
      if (!pushed.current) return;
      pushed.current = false;
      callback.current();
      setTick(n => n + 1);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}
