import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import { Collapse } from './Collapse';

interface Props {
  title: ReactNode;
  /** À droite du titre (bouton d'ajout, compteur…), toujours visible. */
  aside?: ReactNode;
  /** Sous le titre, toujours visible, même replié (ex. définition d'un groupe). */
  intro?: ReactNode;
  /**
   * false = section sans dépliage : pas de flèche, contenu toujours affiché. À utiliser pour une
   * section vide (le contenu est alors le message « Aucun … »), qui n'a rien à déplier.
   */
  collapsible?: boolean;
  defaultOpen?: boolean;
  /** Ancre (pour faire défiler la page jusqu'à la carte). */
  id?: string;
  /** Chaque changement de valeur ouvre la carte (ex. « Ajouter une valeur spéciale… »). */
  openSignal?: number;
  className?: string;
  /** Sous-section discrète (retrait, fond léger, titre plus petit), ex. éléments de la fiche dans l'éditeur de système. */
  nested?: boolean;
  children?: ReactNode;
}

/**
 * Carte repliable commune à toute l'app (fiches, inventaire, éditeur de système…) : titre avec flèche,
 * contenu déplié avec animation. Une section vide (`collapsible={false}`) s'affiche sans flèche.
 */
export function CollapsibleCard({ title, aside, intro, collapsible = true, defaultOpen = false, id, openSignal = 0, className = '', nested = false, children }: Props) {
  const t = useThemeClasses();
  const [open, setOpen] = useState(defaultOpen);
  const [lastSignal, setLastSignal] = useState(openSignal);
  if (openSignal !== lastSignal) { setLastSignal(openSignal); setOpen(true); }

  const heading = <h4 className={`${nested ? `text-[11px] font-semibold ${t.textSecondary}` : `text-xs font-semibold ${t.textPrimary}`} uppercase tracking-wider truncate flex items-center gap-1.5 min-w-0`}>{title}</h4>;
  const hasBody = children !== undefined && children !== null && children !== false;

  return (
    <div id={id} className={`${nested ? `${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-2.5 ml-3` : `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`} scroll-mt-2 ${className}`}>
      <div className="flex justify-between items-center gap-2 min-h-6">
        {collapsible ? (
          <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className="flex items-center gap-1.5 flex-1 min-w-0 text-left">
            <ChevronDown size={12} className={`${t.textMuted} transition-transform duration-250 shrink-0 ${open ? 'rotate-0' : '-rotate-90'}`} />
            {heading}
          </button>
        ) : (
          <div className="flex items-center gap-1.5 flex-1 min-w-0">{heading}</div>
        )}
        {aside && <div className="flex items-center gap-2 shrink-0">{aside}</div>}
      </div>
      {intro && <div className="pt-2">{intro}</div>}
      {hasBody && (collapsible
        ? <Collapse open={open} className="pt-3">{children}</Collapse>
        : <div className="pt-3">{children}</div>)}
    </div>
  );
}
