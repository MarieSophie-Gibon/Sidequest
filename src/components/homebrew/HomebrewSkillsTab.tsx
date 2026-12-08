import { useState } from 'react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { SearchToggle } from '../SearchToggle';
import { matchesSearch } from '../../utils/search';
import { rollTotal, setValue, signed, statModifier, statValue, type HomebrewData } from '../../systems/homebrew/sheet';
import { MiniNum } from './ui';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
}

/**
 * Onglet Compétences d'une fiche homebrew, rangées par caractéristique (les valeurs des
 * caractéristiques se modifient depuis l'en-tête).
 */
export function HomebrewSkillsTab({ data, onChange }: Props) {
  const t = useThemeClasses();
  const [query, setQuery] = useState('');
  const { structure, values } = data;
  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const title = `text-xs font-semibold ${t.textPrimary} uppercase tracking-wider mb-3`;

  if (structure.skills.length === 0) {
    return <p className={`text-xs ${t.textMuted} italic text-center py-6`}>Ce système n’a pas de compétences.</p>;
  }

  // Une carte par caractéristique (dans l'ordre du système), puis les compétences sans caractéristique.
  const groups = [
    ...structure.stats.map(st => ({ id: st.id, stat: st, skills: structure.skills.filter(sk => sk.statId === st.id) })),
    { id: '__none__', stat: null, skills: structure.skills.filter(sk => !sk.statId || !structure.stats.some(st => st.id === sk.statId)) },
  ]
    // Recherche : nom de la compétence ou de sa caractéristique.
    .map(g => ({ ...g, skills: g.skills.filter(sk => matchesSearch(query, sk.name, g.stat?.name)) }))
    .filter(g => g.skills.length > 0);

  return (
    <div className="space-y-2 tab-grid">
      <div className="tab-full flex items-center justify-between gap-2 px-1 min-h-7">
        <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider truncate`}>Compétences</h4>
        <SearchToggle value={query} onChange={setQuery} label="Rechercher une compétence" defaultOpen />
      </div>
      {structure.proficiency && (
        <p className={`tab-full text-[10px] ${t.textMuted} px-1`}>Coche une compétence maîtrisée : le bonus de maîtrise s’ajoute.</p>
      )}
      {groups.length === 0 && <div className="tab-full"><p className={`text-[11px] ${t.textMuted} italic text-center py-3`}>Aucune compétence ne correspond à « {query.trim()} ».</p></div>}
      {groups.map(g => (
        <div key={g.id} className={card}>
          <h4 className={`${title} flex items-center justify-between gap-2`}>
            <span className="truncate">{g.stat ? g.stat.name : 'Autres compétences'}</span>
            {g.stat && (
              <span className="shrink-0 font-mono font-bold text-emerald-500">
                {g.stat.showMod && structure.modifierRule !== 'score' ? signed(statModifier(data, g.stat.id)) : statValue(data, g.stat.id)}
              </span>
            )}
          </h4>
          <div className="space-y-1.5">
            {g.skills.map(sk => {
              const v = values.skills[sk.id] ?? { bonus: 0, prof: false };
              const bd = rollTotal(data, sk, 'skills');
              return (
                <div key={sk.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${v.prof ? `${t.accentBg} ${t.accentBorder}` : `${t.inputBg} ${t.cardBorder}`}`}>
                  {structure.proficiency && (
                    <input type="checkbox" aria-label={`Maîtrise ${sk.name}`} checked={v.prof} onChange={e => onChange(setValue(data, 'skills', sk.id, { ...v, prof: e.target.checked }))} />
                  )}
                  <span className={`flex-1 min-w-0 text-xs font-bold ${v.prof ? t.accent : t.textPrimary} truncate`}>{sk.name}</span>
                  <MiniNum label={`Bonus ${sk.name}`} value={v.bonus} onChange={b => onChange(setValue(data, 'skills', sk.id, { ...v, bonus: b }))} className="w-12" />
                  <span className="w-8 text-right text-xs font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
