import type { Character, Skill, CharacterStatKey } from '../types/rpg.types';
import { useState } from 'react';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import { SearchToggle } from './SearchToggle';
import { matchesSearch } from '../utils/search';

interface DnDSkillsAndSavesProps {
  activeChar: Character;
  skills: Skill[];
  getModValue: (score: number) => number;
  onToggleSkill: (skillName: string) => void;
  saveThrows: { attr: CharacterStatKey; proficient: boolean }[];
  onToggleSave: (attr: CharacterStatKey) => void;
}

const ATTR_LABELS: Record<CharacterStatKey, string> = {
  str: 'Force',
  dex: 'Dextérité',
  con: 'Constitution',
  int: 'Intelligence',
  wis: 'Sagesse',
  cha: 'Charisme',
};

const ATTR_SHORT: Record<CharacterStatKey, string> = {
  str: 'FOR',
  dex: 'DEX',
  con: 'CON',
  int: 'INT',
  wis: 'SAG',
  cha: 'CHA',
};

const ATTR_ORDER: CharacterStatKey[] = ['str', 'dex', 'int', 'wis', 'cha'];

export function DnDSkillsAndSaves({
  activeChar,
  skills,
  getModValue,
  onToggleSkill,
  saveThrows,
  onToggleSave,
}: DnDSkillsAndSavesProps) {
  const t = useThemeClasses();

  const [query, setQuery] = useState('');
  // Recherche : nom de la compétence ou de sa caractéristique.
  const skillsByAttr = ATTR_ORDER.reduce((acc, attr) => {
    const group = skills.filter((s) => s.attr === attr && matchesSearch(query, s.name, ATTR_LABELS[attr]));
    if (group.length > 0) acc.push({ attr, skills: group });
    return acc;
  }, [] as { attr: CharacterStatKey; skills: Skill[] }[]);

  const SAVE_ORDER: CharacterStatKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

  return (
    <div className="space-y-2">
      {/* Saving Throws */}
      {saveThrows.length > 0 && (
        <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-4 shadow-sm ${t.cardShadow}`}>
          <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider mb-3`}>Jets de Sauvegarde</h4>
          <div className="grid grid-cols-2 tablet:grid-cols-3 gap-1.5">
            {SAVE_ORDER.map(attr => {
              const save = saveThrows.find(s => s.attr === attr);
              const score = activeChar[attr] || 10;
              const mod = getModValue(score);
              const profBonus = activeChar.proficiency_bonus || 2;
              const finalBonus = mod + (save?.proficient ? profBonus : 0);
              const finalBonusSign = finalBonus >= 0 ? `+${finalBonus}` : `${finalBonus}`;
              return (
                <div key={attr} className={`flex justify-between items-center px-3 py-2 rounded-xl border transition-all ${
                  save?.proficient
                    ? `${t.accentBg} ${t.accentBorder}`
                    : `${t.inputBg} ${t.cardBorder}`
                }`}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSave(attr)}
                      className={`w-3.5 h-3.5 rounded-sm rotate-45 border transition-colors ${
                        save?.proficient
                          ? `${t.accentBg} ${t.accentBorder} shadow-sm`
                          : `${t.cardBg} ${t.inputBorder}`
                      }`}
                    />
                    <span className={`text-xs font-bold ml-1.5 ${save?.proficient ? t.accent : t.textPrimary}`}>
                      {ATTR_LABELS[attr]}
                    </span>
                    <span className={`text-[9px] font-mono ${t.textMuted}`}>{ATTR_SHORT[attr]}</span>
                  </div>
                  <span className={`text-xs font-bold font-mono ${save?.proficient ? t.accent : 'text-emerald-500'}`}>{finalBonusSign}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-4 shadow-sm ${t.cardShadow}`}>
        <div className="flex items-center justify-between gap-2 mb-3 min-h-7">
          <h4 className={`text-xs font-semibold ${t.textPrimary} uppercase tracking-wider truncate`}>Compétences & Maîtrises</h4>
          <SearchToggle value={query} onChange={setQuery} label="Rechercher une compétence" defaultOpen />
        </div>
        {skillsByAttr.length === 0 && <p className={`text-[11px] ${t.textMuted} italic text-center py-3`}>Aucune compétence ne correspond à « {query.trim()} ».</p>}
        <div className="space-y-3 tablet:space-y-0 tablet:grid tablet:grid-cols-2 tablet:gap-x-3 tablet:gap-y-3 tablet:items-start">
          {skillsByAttr.map(({ attr, skills: groupSkills }) => (
            <div key={attr}>
              <p className={`text-[10px] font-semibold ${t.textSecondary} uppercase tracking-wider mb-1.5 pl-1`}>
                {ATTR_LABELS[attr]}
              </p>
              <div className="space-y-1.5">
                {groupSkills.map((skill) => {
                  const scoreAttr = activeChar[skill.attr] || 10;
                  const finalBonus = getModValue(scoreAttr) + (skill.proficient ? (activeChar.proficiency_bonus || 2) : 0);
                  const finalBonusSign = finalBonus >= 0 ? `+${finalBonus}` : `${finalBonus}`;

                  return (
                    <div key={skill.name} className={`flex justify-between items-center px-3 py-2 rounded-xl border transition-all ${
                      skill.proficient
                        ? `${t.accentBg} ${t.accentBorder}`
                        : `${t.inputBg} ${t.cardBorder}`
                    }`}>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleSkill(skill.name)}
                          className={`w-3.5 h-3.5 rounded-sm rotate-45 border transition-colors ${
                            skill.proficient
                              ? `${t.accentBg} ${t.accentBorder} shadow-sm`
                              : `${t.cardBg} ${t.inputBorder}`
                          }`}
                        />
                        <span className={`text-xs font-bold ml-1.5 ${skill.proficient ? t.accent : t.textPrimary}`}>{skill.name}</span>
                      </div>
                      <span className={`text-xs font-bold font-mono ${skill.proficient ? t.accent : 'text-emerald-500'}`}>{finalBonusSign}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
