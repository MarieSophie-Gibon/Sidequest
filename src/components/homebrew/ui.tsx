import { useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAppSettings, useThemeClasses } from '../../contexts/AppSettingsContext';
import { boxValue, signed, type HbBreakdown } from '../../systems/homebrew/sheet';
import type { HbGaugeDisplay } from '../../systems/homebrew/types';
import { SpellSlotGem } from '../DnDSpellcasting';

/** Au-delà, les cases deviennent illisibles : on repasse en compteur. */
const MAX_BOXES = 30;

/**
 * Jauge de la fiche (PV, jauge ou sauvegarde suivie) : compteur « actuel/max » avec − et +, ou cases à cocher
 * au style des emplacements de sorts D&D (losange plein = disponible).
 * Toucher le nom appelle onLabelClick (ex. modifier le maximum).
 */
export function GaugeTrack({ label, icon, current, max, display, onSetCurrent, onLabelClick, extra, valueClass = 'text-sky-300' }: {
  label: string;
  icon?: ReactNode;
  current: number;
  max: number;
  display: HbGaugeDisplay;
  onSetCurrent: (v: number) => void;
  onLabelClick?: () => void;
  /** Ajout après la valeur (ex. PV temporaires). */
  extra?: ReactNode;
  valueClass?: string;
}) {
  const t = useThemeClasses();
  const stepBtn = `w-5 h-5 flex items-center justify-center rounded-md ${t.btnSecondaryBg} border ${t.btnSecondaryBorder} ${t.textSecondary} text-xs font-bold active:scale-90`;
  const set = (v: number) => onSetCurrent(Math.max(0, Math.min(max, v)));
  const name = (
    <button type="button" onClick={onLabelClick} disabled={!onLabelClick} className={`flex items-center gap-1 min-w-0 text-[10px] ${t.textMuted} font-extrabold uppercase tracking-wide`}>
      {icon}<span className="truncate">{label}</span>
    </button>
  );

  if (display === 'boxes' && max <= MAX_BOXES) {
    return (
      <div className={`${t.inputBg} border ${t.cardBorder} px-3 py-1.5 rounded-xl space-y-1`}>
        <div className="flex items-center justify-between gap-2">
          {name}
          <span className="text-[10px] font-mono font-bold text-sky-300 shrink-0">{current}<span className={`${t.textMuted} font-normal`}>/{max}</span>{extra}</span>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label} : ${current} sur ${max}`}>
          {Array.from({ length: max }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`${label} ${i + 1}`}
              aria-pressed={i < current}
              onClick={() => set(boxValue(current, i))}
              className="focus:outline-none active:scale-90 transition-transform"
            >
              <SpellSlotGem available={i < current} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${t.inputBg} border ${t.cardBorder} px-3 py-1.5 rounded-xl flex items-center justify-between gap-2`}>
      {name}
      <div className="flex items-center gap-1.5 shrink-0">
        <button type="button" className={stepBtn} aria-label={`${label} −1`} onClick={() => set(current - 1)}>−</button>
        <span className={`text-xs font-mono font-bold ${valueClass}`}>{current}{extra}<span className={`${t.textMuted} font-normal`}>/{max}</span></span>
        <button type="button" className={stepBtn} aria-label={`${label} +1`} onClick={() => set(current + 1)}>+</button>
      </div>
    </div>
  );
}

/**
 * Menu déroulant homogène des écrans homebrew : même hauteur que les champs, flèche du thème
 * et liste d'options opaque (le fond translucide des champs rendait la liste native illisible).
 * `className` règle la largeur du bloc (ex. « max-w-32 », « w-full »).
 */
export function HbSelect({ className = '', children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const t = useThemeClasses();
  const { isDark } = useAppSettings();
  const options = isDark ? '[color-scheme:dark] [&_option]:bg-slate-900 [&_option]:text-slate-100' : '[color-scheme:light] [&_option]:bg-white [&_option]:text-slate-800';
  return (
    <span className={`relative inline-flex items-center min-w-0 ${className}`}>
      <select
        {...props}
        className={`appearance-none w-full min-w-0 truncate cursor-pointer ${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg pl-2.5 pr-7 py-1.5 text-[11px] font-semibold leading-tight focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 disabled:opacity-40 disabled:cursor-default ${options}`}
      >
        {children}
      </select>
      <ChevronDown size={12} aria-hidden className={`pointer-events-none absolute right-2 ${t.textMuted}`} />
    </span>
  );
}

/** Petit champ numérique (entiers) tolérant la saisie vide ou « - » en cours de frappe. */
export function MiniNum({ value, onChange, min, max, label, className = 'w-14' }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; label?: string; className?: string;
}) {
  const t = useThemeClasses();
  const [draft, setDraft] = useState(String(value));
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setDraft(String(value)); }
  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={label}
      value={draft}
      min={min}
      max={max}
      onClick={e => e.stopPropagation()}
      onChange={e => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value === '' || e.target.value === '-' || Number.isNaN(n)) return;
        const clamped = Math.max(min ?? -Infinity, Math.min(max ?? Infinity, Math.trunc(n)));
        setLast(clamped);
        onChange(clamped);
      }}
      onBlur={() => setDraft(String(value))}
      className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-1.5 py-1 text-xs font-mono text-center focus:outline-none ${className}`}
    />
  );
}

/** Détail d'un calcul : « DEX +3 · Maîtrise +2 ». */
export function HbBreakdownText({ breakdown }: { breakdown: HbBreakdown }) {
  const t = useThemeClasses();
  if (breakdown.parts.length === 0) return null;
  return (
    <span className={`text-[10px] ${t.textMuted}`}>
      {breakdown.parts.map(([label, value]) => `${label} ${signed(value)}`).join(' · ')}
    </span>
  );
}
