import { useEffect, useState, type ReactNode } from 'react';

/**
 * Contenu repliable animé (dépliage en hauteur + fondu), commun à toute l'app.
 * Le contenu n'est monté qu'à l'ouverture, et démonté une fois l'animation de fermeture finie.
 * Animation désactivée si l'appareil demande moins de mouvement.
 */
export function Collapse({ open, children, className = '', wrapperClassName = '' }: {
  open: boolean; children: ReactNode;
  /** Classes du contenu (espacements internes, grille…). */
  className?: string;
  /** Classes du conteneur animé (ex. occuper deux colonnes d'une grille). */
  wrapperClassName?: string;
}) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);
  // Ouvert et animation finie : plus de découpe (ombres, contours des champs visibles).
  const [settled, setSettled] = useState(open);
  // Ouverture : monter le contenu replié, puis le déplier à l'image suivante (sinon pas de transition).
  if (open && !mounted) setMounted(true);
  if (!open && expanded) setExpanded(false);
  if (!open && settled) setSettled(false);

  useEffect(() => {
    if (!open || !mounted || expanded) return;
    const frame = requestAnimationFrame(() => {
      setExpanded(true);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setSettled(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, mounted, expanded]);

  // Fermeture sans transition (mouvement réduit) : démonter quand même.
  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), 320);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out motion-reduce:transition-none ${wrapperClassName}`}
      style={{ gridTemplateRows: expanded ? '1fr' : '0fr', opacity: expanded ? 1 : 0 }}
      onTransitionEnd={(e) => {
        if (e.target !== e.currentTarget) return;
        if (!open) setMounted(false);
        else if (expanded) setSettled(true);
      }}
      aria-hidden={!open}
      inert={!open}
    >
      <div className={`min-h-0 ${settled ? '' : 'overflow-hidden'} ${className}`}>{children}</div>
    </div>
  );
}
