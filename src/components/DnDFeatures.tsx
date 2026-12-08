import { useState, type ReactNode } from 'react';
import type { Feature, Resource, Familiar } from '../types/rpg.types';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import { ResourceTracker } from './ResourceTracker';
import { Sword, Dna, Zap, CirclePlus, Star, PawPrint, Heart, ChevronDown } from 'lucide-react';
import { Collapse } from './Collapse';

interface DnDFeaturesProps {
  features: Feature[];
  resources: Resource[];
  familiars: Familiar[];
  onShortRest: () => void;
  onLongRest: () => void;
  onOpenEditFeature: (feature: Feature) => void;
  onOpenCreateFeature: (type: Feature['type']) => void;
  /** Absent = pas d'ajout (homebrew : ressources prévues par le MJ). */
  onOpenAddResource?: () => void;
  onOpenEditResource: (resource: Resource) => void;
  onUpdateResourceCurrent: (id: string, delta: number) => void;
  /** Ressources en puces (homebrew). */
  onSetResourceCurrent: (id: string, current: number) => void;
  onToggleResourceBullet: (id: string, index: number) => void;
  /** Puces avec valeur : modifier les valeurs depuis la fiche. */
  onSetResourceBulletValues?: (id: string, values: string[]) => void;
  onOpenAddFamiliar: () => void;
  onOpenEditFamiliar: (familiar: Familiar) => void;
  onUpdateFamiliarHp: (id: string, delta: number) => void;
  /** Homebrew : groupes de capacités définis par le MJ (sinon Classe / Espèce / Dons). */
  featureGroups?: FeatureGroup[];
  /** Homebrew : familiers sans CA ni caractéristiques D&D. */
  simpleFamiliars?: boolean;
  showFeatures?: boolean;
  showResources?: boolean;
  /** Contenu affiché en haut de l'onglet (homebrew : valeurs de combat placées ici par le MJ). */
  top?: ReactNode;
  /** Homebrew : familiers activés par le MJ. */
  showFamiliars?: boolean;
}

/** Groupe de capacités ; homebrew : définition du MJ (description, calcul, ressource). */
export interface FeatureGroup {
  id: string;
  name: string;
  description?: string;
  roll?: { formula: string; result: string } | null;
  resourceName?: string;
}

const DEFAULT_GROUPS: FeatureGroup[] = [
  { id: 'classe', name: 'Aptitudes de Classe' },
  { id: 'espece', name: "Traits d'Espèce" },
  { id: 'don', name: 'Dons & Talents' },
];
const OTHER_GROUP = '__autres';

export function DnDFeatures({
  features,
  resources,
  familiars,
  onOpenEditFeature,
  onOpenCreateFeature,
  onOpenAddResource,
  onOpenEditResource,
  onUpdateResourceCurrent,
  onSetResourceCurrent,
  onToggleResourceBullet,
  onSetResourceBulletValues,
  onOpenAddFamiliar,
  onOpenEditFamiliar,
  onUpdateFamiliarHp,
  featureGroups,
  simpleFamiliars = false,
  showFeatures = true,
  showResources = true,
  top,
  showFamiliars = true,
}: DnDFeaturesProps) {
  const t = useThemeClasses();
  const [expandedFamiliar, setExpandedFamiliar] = useState<string | null>(null);
  const [editingFamiliarHp, setEditingFamiliarHp] = useState<{ id: string; value: string } | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setCollapsed(prev => ({ ...prev, [key]: !prev[key] }));

  const baseGroups = featureGroups ?? DEFAULT_GROUPS;
  const knownIds = new Set(baseGroups.map(g => g.id));
  // Capacités dont le type n'existe plus (type supprimé par le MJ) : regroupées à part.
  const orphans = features.filter(f => !knownIds.has(f.type));
  const groups = orphans.length > 0 ? [...baseGroups, { id: OTHER_GROUP, name: 'Autres capacités' }] : baseGroups;
  const groupIcon = (id: string) => (id === 'classe' ? <Sword size={14} /> : id === 'espece' ? <Dna size={14} /> : <Star size={14} />);

  /** Titre d'un bloc : repliable seulement s'il a du contenu (sinon pas de flèche). */
  const sectionTitle = (key: string, hasContent: boolean, title: ReactNode) => {
    const h4 = <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider flex items-center gap-1.5 truncate`}>{title}</h4>;
    if (!hasContent) return <div className="flex items-center gap-1.5 flex-1 min-w-0">{h4}</div>;
    return (
      <button type="button" onClick={() => toggle(key)} aria-expanded={!collapsed[key]} className="flex items-center gap-1.5 flex-1 min-w-0">
        <ChevronDown size={12} className={`${t.textMuted} transition-transform duration-250 shrink-0 ${collapsed[key] ? '-rotate-90' : 'rotate-0'}`} />
        {h4}
      </button>
    );
  };

  const renderGroup = (group: FeatureGroup) => {
    const list = group.id === OTHER_GROUP ? orphans : features.filter(f => f.type === group.id);
    const open = list.length > 0 && !collapsed[group.id];
    const hasInfo = !!(group.description?.trim() || group.roll || group.resourceName);
    return (
      <div key={group.id} className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`}>
        <div className={`flex justify-between items-center ${open || hasInfo ? 'mb-2' : ''}`}>
          {sectionTitle(group.id, list.length > 0, <>{groupIcon(group.id)} {group.name || 'Sans nom'}</>)}
          {group.id !== OTHER_GROUP && <button onClick={() => onOpenCreateFeature(group.id)} className={`w-6 h-6 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md backdrop-blur-xl hover:brightness-110 active:scale-90 transition-all`}><CirclePlus size={16} /></button>}
        </div>
        {/* Homebrew : définition du MJ (description, calcul, ressource), commune aux capacités du groupe. */}
        {hasInfo && (
          <div className={`mb-2 space-y-0.5 text-[10px] ${t.textMuted} opacity-80`}>
            {group.description?.trim() && <p className="leading-snug whitespace-pre-line italic">{group.description}</p>}
            {(group.roll || group.resourceName) && (
              <p className="flex flex-wrap items-center gap-x-1.5">
                {group.roll && (
                  <span title={group.roll.formula}>
                    <span className="font-mono">{group.roll.result}</span>
                    {group.roll.formula !== group.roll.result && <span className="opacity-60"> ({group.roll.formula})</span>}
                  </span>
                )}
                {group.roll && group.resourceName && <span aria-hidden>·</span>}
                {group.resourceName && <span className="inline-flex items-center gap-0.5"><Zap size={9} />{group.resourceName}</span>}
              </p>
            )}
          </div>
        )}
        <Collapse open={open}><div className="space-y-3">
          {list.map((feat) => {
            const linkedResource = feat.resource_id ? resources.find(r => r.id === feat.resource_id) : null;
            return (
              <div key={feat.id} onClick={() => onOpenEditFeature(feat)} className={`${t.inputBg} rounded-xl p-3.5 border ${t.cardBorder} hover:${t.accentBorder} cursor-pointer transition-all`}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold ${t.textPrimary} truncate min-w-0`}>{feat.name}</span>
                  {linkedResource && feat.resource_cost ? (
                    <span className="text-[11px] font-mono font-bold text-violet-100 bg-violet-500/45 border border-violet-200/70 rounded-md px-2 py-0.5 shadow-[0_0_12px_rgba(167,139,250,0.35)]">
                      <Zap size={10} className="inline mr-0.5" />{feat.resource_cost}
                    </span>
                  ) : null}
                </div>
                {feat.description && <p className={`text-[11px] ${t.textSecondary} leading-normal`}>{feat.description}</p>}
              </div>
            );
          })}
        </div></Collapse>
      </div>
    );
  };

  const familiarSection = (
    <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`}>
      <div className={`flex justify-between items-center ${familiars.length === 0 || !collapsed['familiers'] ? 'mb-3' : ''}`}>
        {sectionTitle('familiers', familiars.length > 0, <><PawPrint size={14} /> Familiers & Compagnons</>)}
        <button onClick={onOpenAddFamiliar} className={`w-6 h-6 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md backdrop-blur-xl hover:brightness-110 active:scale-90 transition-all`}><CirclePlus size={16} /></button>
      </div>
      {(familiars.length === 0 || !collapsed['familiers']) && (familiars.length === 0 ? (
        <p className={`text-[10px] ${t.textMuted} italic text-center py-2`}>Aucun compagnon pour l'instant.</p>
      ) : (
        <div className="space-y-2">
          {familiars.map(fam => {
            const hpPct = fam.hp_max > 0 ? Math.round((fam.hp_current / fam.hp_max) * 100) : 0;
            const hpColor = hpPct > 60 ? 'bg-emerald-500' : hpPct > 30 ? 'bg-amber-500' : 'bg-rose-500';
            const statusColor: Record<Familiar['status'], string> = {
              present: 'text-emerald-400',
              distant: 'text-amber-400',
              unconscious: 'text-slate-400',
              dead: 'text-rose-500',
            };
            const statusLabel: Record<Familiar['status'], string> = {
              present: 'Présent',
              distant: 'Éloigné',
              unconscious: 'Inconscient',
              dead: 'Mort',
            };
            const statKeys: { key: keyof Familiar; label: string }[] = [
              { key: 'str', label: 'FOR' }, { key: 'dex', label: 'DEX' }, { key: 'con', label: 'CON' },
              { key: 'int', label: 'INT' }, { key: 'wis', label: 'SAG' }, { key: 'cha', label: 'CHA' },
            ];
            // Rien à déplier (familier simple sans texte) : pas de flèche.
            const hasDetails = !!(fam.senses || fam.resistances || fam.description || fam.abilities || fam.actions)
              || (!simpleFamiliars && (statKeys.some(s => fam[s.key] != null) || !!fam.speed || (fam.passive_perception ?? 0) > 0 || !!fam.darkvision));
            const isExpanded = hasDetails && expandedFamiliar === fam.id;
            return (
              <div
                key={fam.id}
                onClick={() => onOpenEditFamiliar(fam)}
                className={`${t.inputBg} rounded-xl border ${t.cardBorder} overflow-hidden cursor-pointer hover:brightness-105 active:scale-[0.99] transition-all`}
              >
                <div className="p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {hasDetails && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setExpandedFamiliar(isExpanded ? null : fam.id); }}
                          className="focus:outline-none"
                          aria-label={isExpanded ? 'Replier' : 'Déplier'}
                        >
                          <ChevronDown size={12} className={`${t.textMuted} transition-transform ${isExpanded ? 'rotate-0' : '-rotate-90'}`} />
                        </button>
                      )}
                      {/* Avatar */}
                      <div className={`w-14 h-14 rounded-xl overflow-hidden border ${t.cardBorder} bg-emerald-500/15 flex items-center justify-center shrink-0`}>
                        {fam.avatar_url
                          ? <img src={fam.avatar_url} alt={fam.name} className="w-full h-full object-cover" />
                          : <PawPrint size={18} className="text-emerald-400" />}
                      </div>
                      <span className={`text-xs font-bold ${t.textPrimary}`}>{fam.name}</span>
                      {fam.species && <span className={`text-[9px] ${t.textMuted} font-mono`}>{fam.species}</span>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!simpleFamiliars && fam.ac != null && fam.ac > 0 && (
                        <span className="text-[9px] font-mono font-bold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-1.5 py-0.5 rounded-md">CA {fam.ac}</span>
                      )}
                      <span className={`text-[9px] font-bold uppercase ${statusColor[fam.status]}`}>{statusLabel[fam.status]}</span>
                    </div>
                  </div>
                  {editingFamiliarHp?.id === fam.id ? (
                    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                      <Heart size={10} className="text-rose-400 shrink-0" />
                      <input
                        type="number"
                        min={0}
                        max={fam.hp_max}
                        autoFocus
                        value={editingFamiliarHp.value}
                        onChange={e => setEditingFamiliarHp({ id: fam.id, value: e.target.value })}
                        onBlur={() => {
                          const next = Math.max(0, Math.min(fam.hp_max, Number(editingFamiliarHp.value) || 0));
                          onUpdateFamiliarHp(fam.id, next - fam.hp_current);
                          setEditingFamiliarHp(null);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                          if (e.key === 'Escape') setEditingFamiliarHp(null);
                        }}
                        className={`w-full ${t.inputBg} border ${t.accentBorder} ${t.inputText} rounded-lg px-2 py-1 text-xs font-mono font-bold focus:outline-none text-center`}
                      />
                      <span className={`text-[9px] ${t.textMuted} shrink-0`}>/{fam.hp_max}</span>
                    </div>
                  ) : (
                    <button type="button" onClick={e => { e.stopPropagation(); setEditingFamiliarHp({ id: fam.id, value: String(fam.hp_current) }); }} className="w-full group">
                      <div className="flex items-center justify-between mb-1">
                        <span className="flex items-center gap-1">
                          <Heart size={10} className="text-rose-400" />
                          <span className={`text-[10px] font-mono font-bold ${t.textPrimary}`}>{fam.hp_current}<span className={`${t.textMuted} font-normal`}>/{fam.hp_max}</span></span>
                        </span>
                        <span className={`text-[8px] ${t.textMuted} opacity-0 group-hover:opacity-100 transition-opacity`}>modifier</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-700/40 overflow-hidden border border-slate-600/20">
                        <div className={`h-full rounded-full transition-all ${hpColor}`} style={{ width: `${hpPct}%` }} />
                      </div>
                    </button>
                  )}
                </div>
                <Collapse open={isExpanded}>
                  <div className={`px-3 pb-3 space-y-2 border-t ${t.cardBorder} pt-2`}>
                    {!simpleFamiliars && statKeys.some(s => fam[s.key] != null) && (
                      <div className="grid grid-cols-6 gap-1 text-center">
                        {statKeys.map(({ key, label }) => {
                          const val = (fam[key] as number | undefined) ?? 10;
                          const mod = Math.floor((val - 10) / 2);
                          return (
                            <div key={key} className={`${t.cardBg} rounded-lg py-1 border ${t.cardBorder}`}>
                              <div className={`text-[8px] font-bold ${t.textMuted} uppercase`}>{label}</div>
                              <div className={`text-[10px] font-mono font-bold ${t.textPrimary}`}>{val}</div>
                              <div className={`text-[9px] font-mono ${t.textSecondary}`}>{mod >= 0 ? `+${mod}` : mod}</div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {/* Badges VIT / PP / vision */}
                    {!simpleFamiliars && (fam.speed || (fam.passive_perception != null && fam.passive_perception > 0) || fam.darkvision) && (
                      <div className="flex flex-wrap gap-1.5">
                        {fam.speed && <span className={`text-[9px] font-mono ${t.textMuted} ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>VIT {fam.speed}</span>}
                        {fam.passive_perception != null && fam.passive_perception > 0 && <span className={`text-[9px] font-mono ${t.textMuted} ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>PP {fam.passive_perception}</span>}
                        {fam.darkvision && <span className={`text-[9px] font-mono ${t.textMuted} ${t.cardBg} px-1.5 py-0.5 rounded-md border ${t.cardBorder}`}>🌑 {fam.darkvision}</span>}
                      </div>
                    )}
                    {fam.senses && (
                      <div>
                        <p className={`text-[9px] font-bold uppercase ${t.textMuted} mb-0.5`}>Compétences</p>
                        <p className={`text-[10px] ${t.textSecondary} ${t.cardBg} p-2 rounded-lg border ${t.cardBorder}`}>{fam.senses}</p>
                      </div>
                    )}
                    {fam.resistances && (
                      <div>
                        <p className={`text-[9px] font-bold uppercase ${t.textMuted} mb-0.5`}>Immunités / Résistances</p>
                        <p className={`text-[10px] ${t.textSecondary} ${t.cardBg} p-2 rounded-lg border ${t.cardBorder}`}>{fam.resistances}</p>
                      </div>
                    )}
                    {fam.description && (
                      <p className={`text-[10px] ${t.textSecondary} leading-relaxed ${t.cardBg} p-2 rounded-lg border ${t.cardBorder} italic`}>{fam.description}</p>
                    )}
                    {fam.abilities && (
                      <div>
                        <p className={`text-[9px] font-bold uppercase ${t.textMuted} mb-0.5`}>Capacités</p>
                        <p className={`text-[10px] ${t.textSecondary} leading-relaxed ${t.cardBg} p-2 rounded-lg border ${t.cardBorder}`}>{fam.abilities}</p>
                      </div>
                    )}
                    {fam.actions && (
                      <div>
                        <p className={`text-[9px] font-bold uppercase ${t.textMuted} mb-0.5`}>Actions</p>
                        <p className={`text-[10px] ${t.textSecondary} leading-relaxed ${t.cardBg} p-2 rounded-lg border ${t.cardBorder}`}>{fam.actions}</p>
                      </div>
                    )}
                  </div>
                </Collapse>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-2 tab-grid">
      {top}

      {showFamiliars && familiars.length > 0 && familiarSection}

      {/* Une seule ressource : un seul encart à son nom (nom cliquable pour la modifier), sans titre « Ressources ». */}
      {showResources && resources.length === 1 && (() => {
        const res = resources[0];
        return (
          <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl px-3 py-2.5 shadow-sm ${t.cardShadow} flex items-center gap-2`}>
            <button type="button" onClick={() => onOpenEditResource(res)} className={`flex-1 min-w-0 flex items-center gap-1.5 text-left text-xs font-semibold ${t.textPrimary} uppercase tracking-wider`}>
              <Zap size={14} className="shrink-0" /><span className="truncate">{res.name}</span>
            </button>
            <ResourceTracker resource={res} onDelta={onUpdateResourceCurrent} onSetCurrent={onSetResourceCurrent} onToggleBullet={onToggleResourceBullet} onSetBulletValues={onSetResourceBulletValues} />
            {onOpenAddResource && <button onClick={onOpenAddResource} aria-label="Ajouter une ressource" className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md hover:brightness-110 active:scale-90 transition-all`}><CirclePlus size={16} /></button>}
          </div>
        );
      })()}

      {showResources && resources.length !== 1 && <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`}>
        <div className={`flex justify-between items-center ${resources.length > 0 && !collapsed['ressources'] ? 'mb-3' : ''}`}>
          {sectionTitle('ressources', resources.length > 0, <><Zap size={14} /> Ressources</>)}
          {onOpenAddResource && <button onClick={onOpenAddResource} className={`w-6 h-6 flex items-center justify-center rounded-xl ${t.cardBg} border ${t.cardBorder} ${t.accent} shadow-md backdrop-blur-xl hover:brightness-110 active:scale-90 transition-all`}><CirclePlus size={16} /></button>}
        </div>
        {!collapsed['ressources'] && resources.length > 0 && (
          <div className="space-y-2">
            {resources.map(res => (
              <div key={res.id} className={`${t.inputBg} rounded-xl px-3 py-2 border ${t.cardBorder} flex items-center justify-between gap-2`}>
                <span onClick={() => onOpenEditResource(res)} className={`text-xs font-bold ${t.textPrimary} cursor-pointer`}>{res.name}</span>
                <ResourceTracker resource={res} onDelta={onUpdateResourceCurrent} onSetCurrent={onSetResourceCurrent} onToggleBullet={onToggleResourceBullet} onSetBulletValues={onSetResourceBulletValues} />
              </div>
            ))}
          </div>
        )}
      </div>}

      {showFeatures && groups.map(renderGroup)}

      {showFamiliars && familiars.length === 0 && familiarSection}

    </div>
  );
}
