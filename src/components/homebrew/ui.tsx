import { Children, Fragment, isValidElement, useEffect, useRef, useState, type ChangeEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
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

interface HbOption { value: string; label: string; disabled?: boolean; group?: string }

function textOf(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Lit les <option> et <optgroup> passés en enfants, comme pour un <select> natif. */
function readOptions(children: ReactNode, group?: string): HbOption[] {
  const out: HbOption[] = [];
  Children.toArray(children).forEach(child => {
    if (!isValidElement<{ children?: ReactNode; value?: string | number; label?: string; disabled?: boolean }>(child)) return;
    if (child.type === 'optgroup') out.push(...readOptions(child.props.children, child.props.label));
    else if (child.type === 'option') {
      const label = textOf(child.props.children);
      out.push({ value: String(child.props.value ?? label), label, disabled: child.props.disabled, group });
    } else if (child.type === Fragment) out.push(...readOptions(child.props.children, group));
  });
  return out;
}

/**
 * Menu déroulant des écrans homebrew, à la DA de l'appli (même rendu que les menus de la fabrication) :
 * s'utilise comme un <select> (enfants <option>/<optgroup>, onChange lisant e.target.value).
 * La liste s'ouvre dans un portail, au-dessus du déclencheur s'il manque de place en dessous.
 * `className` règle la largeur du bloc (ex. « max-w-32 », « w-full », « flex-1 »).
 */
export function HbSelect({ className = '', children, value, onChange, disabled, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  const t = useThemeClasses();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const options = readOptions(children);
  const current = String(value ?? '');
  const selected = options.find(o => o.value === current);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onScroll = (e: Event) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    const onResize = () => setOpen(false);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const toggle = () => {
    if (open) { setOpen(false); return; }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.max(rect.width, 180);
    const left = Math.min(rect.left, window.innerWidth - width - 8);
    const below = window.innerHeight - rect.bottom;
    setPos(below < 240 && rect.top > below
      ? { left, width, bottom: window.innerHeight - rect.top + 4 }
      : { left, width, top: rect.bottom + 4 });
    setOpen(true);
  };

  const choose = (v: string) => {
    setOpen(false);
    if (v !== current) onChange?.({ target: { value: v }, currentTarget: { value: v } } as unknown as ChangeEvent<HTMLSelectElement>);
  };

  return (
    <span className={`relative inline-flex min-w-0 ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={toggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={props['aria-label']}
        className={`w-full min-w-0 flex items-center justify-between gap-2 ${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl px-2.5 py-1.5 text-[11px] font-semibold leading-tight shadow-sm transition-all hover:brightness-105 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40 disabled:opacity-40 disabled:cursor-default`}
      >
        <span className={`truncate ${selected && selected.value !== '' ? '' : t.textMuted}`}>{selected?.label ?? 'Choisir…'}</span>
        <ChevronDown size={12} aria-hidden className={`shrink-0 ${t.textMuted} transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && pos && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          style={{ position: 'fixed', left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
          className={`${t.modalBg} border ${t.cardBorder} rounded-xl p-1 shadow-2xl max-h-60 overflow-y-auto z-80 backdrop-blur-xl ${pos.top !== undefined ? 'animate-dropdown origin-top' : 'animate-dropup origin-bottom'}`}
        >
          {options.length === 0 && <div className={`px-2 py-1.5 text-xs ${t.textMuted}`}>Aucune option</div>}
          {options.map((o, i) => {
            const header = o.group && o.group !== options[i - 1]?.group ? o.group : null;
            const active = o.value === current;
            return (
              <Fragment key={`${o.group ?? ''}:${o.value}`}>
                {header && <div className={`px-2 pt-2 pb-1 text-[9px] uppercase font-bold tracking-wide ${t.textMuted}`}>{header}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={o.disabled}
                  onClick={() => choose(o.value)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition-all border border-transparent ${
                    o.disabled ? `${t.textMuted} opacity-45 cursor-not-allowed`
                      : active ? `${t.accentBg} ${t.accent} font-semibold ${t.accentBorder}`
                        : `${o.value === '' ? t.textMuted : t.textPrimary} hover:brightness-110 hover:bg-white/5`
                  }`}
                >
                  {o.label}
                </button>
              </Fragment>
            );
          })}
        </div>,
        document.body,
      )}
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
