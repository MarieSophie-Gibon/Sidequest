import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import type { Spell, SpellSlot } from '../types/rpg.types';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import { CirclePlus, ChevronDown, Sword, Sparkles, Shield, Funnel } from 'lucide-react';
import { Collapse } from './Collapse';
import { ConcentrationCheck } from './ConcentrationCheck';

/** Emplacement de sort en losange : plein s'il est disponible, vide s'il est utilisé. */
export function SpellSlotGem({ available }: { available: boolean }) {
  const t = useThemeClasses();
  const accentHex = t.accent.includes('violet') ? '#a78bfa' : '#3b82f6';
  const accentDimHex = t.accent.includes('violet') ? '#7c3aed' : '#2563eb';
  return (
    <svg className="w-5 h-5 transform rotate-45" viewBox="0 0 24 24">
      <rect
        x="4"
        y="4"
        width="15"
        height="15"
        fill={available ? `${accentHex}40` : 'transparent'}
        stroke={available ? accentDimHex : '#64748b'}
        strokeWidth="2"
      />
      {available && <rect x="8" y="8" width="8" height="8" fill={`${accentHex}60`} />}
    </svg>
  );
}

interface DnDSpellcastingProps {
  spellSlots: SpellSlot[];
  spells: Spell[];
  spellDc: number;
  spellAttack: number;
  onOpenEditSpellSlot: (slot: SpellSlot) => void;
  onToggleSpellSlot: (level: number, slotIndex: number) => void;
  onOpenAddSpell: () => void;
  onEditSpell: (spell: Spell) => void;
  onEditSpellcasting: () => void;
  /** Remplace l'en-tête « Incantation » (utilisé par Pathfinder 1e). */
  header?: ReactNode;
  /** Remplace le titre et l'indication du bloc d'emplacements. */
  slotsTitle?: string;
  slotsHint?: string;
  /** Bouton supplémentaire sur chaque ligne de sort (ex. « Préparer » en Pathfinder). */
  renderSpellAction?: (spell: Spell) => ReactNode;
  /** Pathfinder 1e : temps d'incantation, cible / effet et RM à la place du type d'action D&D. */
  pf1?: boolean;
  /** D&D 5e : JS de Constitution et réglages de concentration ; affiche l'encart sous « Incantation ». */
  concentration?: ComponentProps<typeof ConcentrationCheck>;
}

/** Une teinte par niveau de sort, assez différente de ses voisines pour les repérer d'un coup d'œil. */
const LEVEL_STYLES = [
  { badge: 'text-emerald-300 bg-emerald-500/12 border-emerald-400/40', bar: 'border-l-emerald-400', title: 'text-emerald-400' },
  { badge: 'text-sky-300 bg-sky-500/12 border-sky-400/40', bar: 'border-l-sky-400', title: 'text-sky-400' },
  { badge: 'text-violet-300 bg-violet-500/12 border-violet-400/40', bar: 'border-l-violet-400', title: 'text-violet-400' },
  { badge: 'text-amber-300 bg-amber-500/12 border-amber-400/40', bar: 'border-l-amber-400', title: 'text-amber-400' },
  { badge: 'text-rose-300 bg-rose-500/12 border-rose-400/40', bar: 'border-l-rose-400', title: 'text-rose-400' },
  { badge: 'text-lime-300 bg-lime-500/12 border-lime-400/40', bar: 'border-l-lime-400', title: 'text-lime-400' },
  { badge: 'text-fuchsia-300 bg-fuchsia-500/12 border-fuchsia-400/40', bar: 'border-l-fuchsia-400', title: 'text-fuchsia-400' },
  { badge: 'text-orange-300 bg-orange-500/12 border-orange-400/40', bar: 'border-l-orange-400', title: 'text-orange-400' },
  { badge: 'text-teal-300 bg-teal-500/12 border-teal-400/40', bar: 'border-l-teal-400', title: 'text-teal-400' },
  { badge: 'text-red-300 bg-red-500/12 border-red-400/40', bar: 'border-l-red-400', title: 'text-red-400' },
];
const levelStyle = (level: number) => LEVEL_STYLES[Math.max(0, Math.min(9, level))];

/**
 * Détail d'un sort tel qu'affiché dans le grimoire (badges + description).
 * `withCasting` : ajoute les composantes et le temps d'incantation, quand l'en-tête ne les montre pas.
 */
export function SpellDetailsBody({ spell, withCasting = false }: { spell: Spell; withCasting?: boolean }) {
  const t = useThemeClasses();
  const chip = `text-[9px] ${t.textMuted} font-mono ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`;
  return (
    <>
    {withCasting && (spell.casting_time || (spell.components?.length ?? 0) > 0) && (
      <div className="flex items-center flex-wrap gap-1">
        {spell.casting_time && <span className={chip}>{spell.casting_time}</span>}
        {spell.components && spell.components.length > 0 && <span className={chip}>{spell.components.map(c => (c === 'S' ? 'G' : c)).join('·')}</span>}
      </div>
    )}
    <div className="flex items-center flex-wrap gap-1">
      {spell.damage && (
        <span className="text-[9px] font-mono font-bold text-rose-300 bg-rose-500/10 px-1.5 py-0.5 rounded-md border border-rose-400/50 shadow-[0_0_6px_rgba(251,113,133,0.5)]">⚔ {spell.damage}</span>
      )}
      {spell.upcast_damage && (
        <span className="text-[9px] font-mono font-bold text-violet-300 bg-violet-500/10 px-1.5 py-0.5 rounded-md border border-violet-400/50">Niv.sup {spell.upcast_damage}</span>
      )}
      {spell.is_aoe && spell.save_type && (
        <span className={`text-[9px] font-mono font-bold text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded-md border border-amber-500/20`}>🛡 JS {spell.save_type}{spell.save_effect ? ` · ${spell.save_effect}` : ''}</span>
      )}
      {(spell.range || spell.duration) && (
        <span className={`text-[9px] ${t.textMuted} font-mono ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>
          {[spell.range, spell.duration ? `⏱ ${spell.duration}` : null].filter(Boolean).join(' · ')}
        </span>
      )}
      {/* Pathfinder 1e : cible / effet, résistance à la magie */}
      {[spell.target && `🎯 ${spell.target}`, spell.spell_resistance && `RM ${spell.spell_resistance.toLowerCase()}`].filter(Boolean).map(label => (
        <span key={label as string} className={`text-[9px] ${t.textMuted} font-mono ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>{label}</span>
      ))}
      {/* Homebrew : école, coût, condition */}
      {[spell.school, spell.cost && `Coût ${spell.cost}`, spell.condition && `Si ${spell.condition}`].filter(Boolean).map(label => (
        <span key={label as string} className={`text-[9px] ${t.textMuted} font-mono ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>{label}</span>
      ))}
      {spell.material_components && (
        <span className={`text-[9px] ${t.textMuted} font-mono ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>
          M: {spell.material_components}
        </span>
      )}
    </div>
    {spell.desc && (
      <p className={`text-[10px] ${t.textSecondary} leading-relaxed ${t.cardBg} p-2 rounded-lg border ${t.cardBorder}`}>
        {spell.desc}
      </p>
    )}
    </>
  );
}

export function DnDSpellcasting({
  spellSlots,
  spells,
  spellDc,
  spellAttack,
  onOpenEditSpellSlot,
  onToggleSpellSlot,
  onOpenAddSpell,
  onEditSpell,
  onEditSpellcasting,
  header,
  slotsTitle = 'Emplacements de Sorts',
  slotsHint = 'Cliquer un niveau pour ajuster',
  renderSpellAction,
  pf1 = false,
  concentration,
}: DnDSpellcastingProps) {
  const t = useThemeClasses();
  const [expandedSpell, setExpandedSpell] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [filterLevel, setFilterLevel] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const hasActiveFilter = filterLevel !== null || filterType !== null;

  const castingTypeMeta: Record<NonNullable<Spell['casting_type']>, { label: string; icon: typeof Sword }> = {
    action: { label: 'Action', icon: Sword },
    bonus: { label: 'Bonus', icon: Sparkles },
    reaction: { label: 'Réaction', icon: Shield },
  };

  const getLevelBadgeClass = (level: number) => LEVEL_STYLES[Math.max(0, Math.min(9, level))].badge;
  const levelTitle = (level: number) => (level === 0 ? (pf1 ? 'Niveau 0' : 'Sorts mineurs') : `Niveau ${level}`);

  return (
    <div className="space-y-2">
      {header ?? <div onClick={onEditSpellcasting} className={`${t.cardBg} border ${t.cardBorder} rounded-2xl px-3 py-2 shadow-sm ${t.cardShadow} cursor-pointer hover:brightness-95 active:scale-[0.98] transition-all flex items-center justify-between`}>
        <h4 className={`text-[10px] font-semibold ${t.textPrimary} uppercase tracking-wider`}>Incantation</h4>
        <div className="flex items-center gap-3">
          <span className={`text-[11px] ${t.textMuted} font-semibold`}>DD <span className={`font-mono font-bold ${t.textPrimary}`}>{spellDc}</span></span>
          <span className={`text-[11px] ${t.textMuted} font-semibold`}>Mod.Sort <span className="font-mono font-bold text-emerald-500">{spellAttack >= 0 ? `+${spellAttack}` : spellAttack}</span></span>
        </div>
      </div>}

      {concentration && <ConcentrationCheck {...concentration} />}

      {spellSlots.length > 0 && (
      <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`}>
        <div className="flex justify-between items-center mb-3">
          <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider`}>{slotsTitle}</h4>
          <span className={`text-[9px] ${t.textMuted} uppercase`}>{slotsHint}</span>
        </div>
        <div className="grid grid-cols-2 tablet:grid-cols-3 gap-2.5">
            {spellSlots.map((slot) => (
              <div
                key={slot.level}
                onClick={() => onOpenEditSpellSlot(slot)}
                className={`${t.inputBg} p-3 rounded-xl border ${t.cardBorder} hover:${t.accentBorder} cursor-pointer transition-all`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-xs font-bold ${t.textPrimary} font-mono shrink-0`}>Niv.{slot.level}</span>
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {Array.from({ length: slot.max }).map((_, i) => {
                      const isUsed = i >= slot.current;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSpellSlot(slot.level, i);
                          }}
                          className="focus:outline-none"
                        >
                          <SpellSlotGem available={!isUsed} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
        </div>
      </div>
      )}

      <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`}>
        <div className="flex justify-between items-center mb-3">
          <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider`}>Votre Grimoire</h4>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFilters(prev => !prev)}
              className={`w-6 h-6 flex items-center justify-center rounded-xl border transition-all ${
                showFilters || hasActiveFilter
                  ? `${t.accentBg} ${t.accentBorder} ${t.accent}`
                  : `${t.cardBg} ${t.cardBorder} ${t.textMuted}`
              } hover:brightness-110 active:scale-90`}
              aria-label="Filtrer"
            >
              <Funnel size={14} />
            </button>
            <button
              onClick={onOpenAddSpell}
              className={`w-6 h-6 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md backdrop-blur-xl hover:brightness-110 active:scale-90 transition-all`}
            >
              <CirclePlus size={16} />
            </button>
          </div>
        </div>

        <Collapse open={showFilters || hasActiveFilter}>
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {Array.from(new Set(spells.map(s => Number(s.level)))).sort((a, b) => a - b).map(lvl => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilterLevel(prev => prev === lvl ? null : lvl)}
                className={`text-[9px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg border transition-all ${
                  filterLevel === lvl
                    ? `${t.accentBg} ${t.accentBorder} ${t.accent}`
                    : `${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.btnSecondaryText}`
                }`}
              >
                {lvl === 0 ? 'Mineur' : `Niv ${lvl}`}
              </button>
            ))}
            {!pf1 && <span className={`w-px self-stretch ${t.cardBorder} border-l mx-0.5`} />}
            {!pf1 && ([{ key: 'action', label: 'Action' }, { key: 'bonus', label: 'Bonus' }, { key: 'reaction', label: 'Réaction' }] as const).map(opt => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setFilterType(prev => prev === opt.key ? null : opt.key)}
                className={`text-[9px] font-bold uppercase tracking-wide px-2 py-1 rounded-lg border transition-all ${
                  filterType === opt.key
                    ? `${t.accentBg} ${t.accentBorder} ${t.accent}`
                    : `${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.btnSecondaryText}`
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </Collapse>

        {(() => {
          const visible = [...spells]
            .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'fr'))
            .filter(s => filterLevel === null || Number(s.level) === filterLevel)
            .filter(s => filterType === null || s.casting_type === filterType);
          const levels = [...new Set(visible.map(s => Number(s.level)))];
          return levels.map(level => {
            const group = visible.filter(s => Number(s.level) === level);
            return (
        <div key={level} className="space-y-1.5 not-first:mt-3">
          <div className="flex items-center gap-2 px-1 pt-1">
            <span className={`text-[10px] font-extrabold uppercase tracking-wider ${levelStyle(level).title}`}>{levelTitle(level)}</span>
            <span className={`flex-1 border-t ${t.cardBorder}`} />
            <span className={`text-[9px] ${t.textMuted}`}>{group.length} sort{group.length > 1 ? 's' : ''}</span>
          </div>
        <div className="space-y-2 tablet:space-y-0 tablet:grid tablet:grid-cols-2 tablet:gap-2 tablet:items-start">
          {group.map((spell) => {
            const isExpanded = expandedSpell === spell.id;
            return (
              <div key={spell.id} className={`${t.inputBg} rounded-xl border ${t.cardBorder} border-l-4 ${levelStyle(level).bar} overflow-hidden transition-all`}>
                <div
                  className="flex justify-between items-center p-3 cursor-pointer hover:brightness-95 active:scale-[0.99] transition-all"
                  onClick={() => setExpandedSpell(isExpanded ? null : spell.id)}
                >
                  <div className="flex items-center gap-2">
                    <ChevronDown size={12} className={`${t.textMuted} transition-transform ${isExpanded ? 'rotate-0' : '-rotate-90'}`} />
                    <span className={`text-xs font-bold ${t.textPrimary}`}>{spell.name}</span>
                    {spell.concentration && (
                      <span className="text-[8px] font-bold text-cyan-300 bg-cyan-400/10 px-1.5 py-0.5 rounded border border-cyan-400/50 uppercase leading-none tracking-wide shadow-[0_0_6px_rgba(34,211,238,0.5)]">Conc.</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {spell.components && spell.components.length > 0 && (
                      <span className="text-[9px] font-mono font-semibold text-slate-400 bg-slate-500/15 px-1.5 py-0.5 rounded-lg border border-slate-500/30">{(pf1 ? spell.components.map(c => (c === 'S' ? 'G' : c)) : spell.components).join('·')}</span>
                    )}
                    {pf1 && spell.casting_time && (
                      <span className={`text-[9px] font-mono ${t.textSecondary} uppercase ${t.btnSecondaryBg} px-1.5 py-0.5 rounded-lg border ${t.btnSecondaryBorder} flex items-center gap-1`}>
                        <Sword size={10} />
                        {spell.casting_time.replace(/^1 action /i, '')}
                      </span>
                    )}
                    {!pf1 && spell.casting_type && (() => {
                      const meta = castingTypeMeta[spell.casting_type];
                      const CastIcon = meta.icon;
                      return (
                        <span className={`text-[9px] font-mono ${t.textSecondary} uppercase ${t.btnSecondaryBg} px-1.5 py-0.5 rounded-lg border ${t.btnSecondaryBorder} flex items-center gap-1`}>
                          <CastIcon size={10} />
                          {meta.label}
                        </span>
                      );
                    })()}
                    <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-lg border ${getLevelBadgeClass(spell.level)}`}>
                      {spell.level === 0 ? 'Mineur' : `Niv ${spell.level}`}
                    </span>
                    {renderSpellAction && <span onClick={(e) => e.stopPropagation()}>{renderSpellAction(spell)}</span>}
                  </div>
                </div>
                <Collapse open={isExpanded}>
                  <div className="px-3 pb-3 space-y-2" onClick={() => onEditSpell(spell)}>
                    <SpellDetailsBody spell={spell} />
                  </div>
                </Collapse>
              </div>
            );
          })}
        </div>
        </div>
            );
          });
        })()}
      </div>
    </div>
  );
}
