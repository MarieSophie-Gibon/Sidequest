import { useState } from 'react';
import { Check, Pencil } from 'lucide-react';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import type { Resource } from '../types/rpg.types';

interface Props {
  resource: Resource;
  /** Compteur −/+ (ressources D&D / Pathfinder). */
  onDelta: (id: string, delta: number) => void;
  /** Puces simples : nouvelle valeur restante. */
  onSetCurrent: (id: string, current: number) => void;
  /** Puces avec valeur : bascule utilisée / disponible. */
  onToggleBullet: (id: string, index: number) => void;
  /** Puces avec valeur : nouvelles valeurs (crayon à côté des puces) ; absent = non modifiable ici. */
  onSetBulletValues?: (id: string, values: string[]) => void;
  /** Ouvre la modification de la ressource (seul bouton affiché tant qu'elle n'est pas renseignée). */
  onEdit?: (resource: Resource) => void;
}

/**
 * Affichage d'une ressource selon son type :
 * compteur −/+ (par défaut), puces cochées quand elles sont utilisées, ou puces portant chacune une valeur.
 */
export function ResourceTracker({ resource: res, onDelta, onSetCurrent, onToggleBullet, onSetBulletValues, onEdit }: Props) {
  const t = useThemeClasses();
  /** Valeurs en cours de modification (null = affichage normal). */
  const [draft, setDraft] = useState<string[] | null>(null);
  const smallBtn = `w-6 h-6 flex items-center justify-center rounded-lg border shrink-0 ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textMuted} active:scale-90 transition-all`;
  const stepBtn = `w-6 h-6 flex items-center justify-center rounded-lg ${t.btnSecondaryBg} border ${t.btnSecondaryBorder} ${t.textSecondary} text-sm font-bold hover:brightness-90 active:scale-90 transition-all`;
  const bulletBase = 'flex items-center justify-center rounded-full border transition-all active:scale-90';

  // Pas encore renseignée (puces avec valeur sans valeur, ou aucune puce) : seulement le bouton d'édition.
  const empty = res.display === 'valued' ? !res.bullets?.length : res.display === 'bullets' && res.max <= 0;
  if (empty) {
    return onEdit ? (
      <button type="button" aria-label={`Renseigner ${res.name}`} onClick={() => onEdit(res)} className={smallBtn}>
        <Pencil size={11} />
      </button>
    ) : null;
  }

  if (res.display === 'valued' && res.bullets) {
    if (draft && onSetBulletValues) {
      const save = () => { onSetBulletValues(res.id, draft); setDraft(null); };
      return (
        <form className="flex flex-wrap items-center justify-end gap-1" onSubmit={e => { e.preventDefault(); save(); }}>
          {draft.map((v, i) => (
            <input
              key={i}
              value={v}
              maxLength={20}
              autoFocus={i === 0}
              aria-label={`Valeur de la puce ${i + 1}`}
              onChange={e => setDraft(draft.map((x, j) => (j === i ? e.target.value : x)))}
              className={`w-11 h-7 rounded-lg border text-center text-[10px] font-mono font-bold focus:outline-none ${t.inputBg} ${t.inputBorder} ${t.inputText}`}
            />
          ))}
          <button type="submit" aria-label="Valider les valeurs" className={`${smallBtn} ${t.accent}`}><Check size={13} /></button>
        </form>
      );
    }
    return (
      <div className="flex flex-wrap items-center justify-end gap-1">
        {res.bullets.map((b, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onToggleBullet(res.id, i)}
            aria-label={`${b.value || 'Puce'} ${b.used ? 'utilisée' : 'disponible'}`}
            className={`${bulletBase} min-w-7 h-7 px-1 text-[10px] font-mono font-bold ${b.used ? `${t.inputBg} ${t.inputBorder} ${t.textMuted} line-through opacity-60` : `${t.accentBg} ${t.accentBorder} ${t.accent}`}`}
          >
            {b.value || '•'}
          </button>
        ))}
        {onSetBulletValues && (
          <button type="button" aria-label={`Modifier les valeurs de ${res.name}`} onClick={() => setDraft(res.bullets!.map(b => b.value))} className={smallBtn}>
            <Pencil size={11} />
          </button>
        )}
      </div>
    );
  }

  if (res.display === 'bullets') {
    const used = Math.max(0, res.max - res.current);
    return (
      <div className="flex flex-wrap justify-end gap-1">
        {Array.from({ length: res.max }).map((_, i) => {
          const isUsed = i < used;
          return (
            <button
              key={i}
              type="button"
              // Cocher une puce = utiliser jusqu'à elle ; cliquer une puce cochée la rend (ainsi que les suivantes).
              onClick={() => onSetCurrent(res.id, res.max - (isUsed ? i : i + 1))}
              aria-label={`Utilisation ${i + 1} ${isUsed ? 'utilisée' : 'disponible'}`}
              className={`${bulletBase} w-4 h-4 ${isUsed ? `${t.accent} bg-current border-current` : `bg-transparent ${t.inputBorder}`}`}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => onDelta(res.id, -1)} className={stepBtn}>−</button>
      <span className={`text-xs font-mono font-bold ${t.textPrimary} min-w-8 text-center`}>{res.current}<span className={`${t.textMuted} font-normal`}>/{res.max}</span></span>
      <button type="button" onClick={() => onDelta(res.id, +1)} className={stepBtn}>+</button>
    </div>
  );
}
