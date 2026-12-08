import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { useState } from 'react';
import type { NewSpellState } from '../../hooks/useCharacterData';
import { ModalActions, ModalHeader } from './ModalControls';
import { ConfirmDeleteModal, DeleteTriggerButton } from './ConfirmDeleteModal';
import type { HbSpellField } from '../../systems/homebrew/types';

interface Props {
  newSpell: NewSpellState;
  setNewSpell: React.Dispatch<React.SetStateAction<NewSpellState>>;
  onSubmit: (e: React.FormEvent) => void;
  onDelete?: (id: string, name: string) => void;
  onClose: () => void;
  /** Homebrew : champs cochés par le MJ (nom, niveau, portée et description toujours présents). */
  hbFields?: HbSpellField[];
  /** Pathfinder 1e : champs du bloc de sort PF1 à la place de ceux de D&D. */
  pf1?: boolean;
}

export function AddSpellModal({ newSpell, setNewSpell, onSubmit, onDelete, onClose, hbFields, pf1 }: Props) {
  const t = useThemeClasses();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isEditing = !!newSpell.id;
  const [levelInput, setLevelInput] = useState(String(newSpell.level));
  const showUpcastDamageInput = Number(levelInput) > 0;
  // Sans liste (D&D) : tous les champs habituels.
  const show = (f: HbSpellField) => !hbFields || hbFields.includes(f);
  const inputCls = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`;
  const extraField = (f: 'school' | 'cost' | 'condition', label: string, placeholder: string) => hbFields?.includes(f) && (
    <div key={f}>
      <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>{label}</label>
      <input type="text" placeholder={placeholder} value={newSpell[f] ?? ''} onChange={(e) => setNewSpell(prev => ({ ...prev, [f]: e.target.value }))} className={inputCls} />
    </div>
  );

  return (
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`}>
      <form onSubmit={onSubmit} className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp max-h-[90vh] overflow-y-auto`}>
        <ModalHeader title={isEditing ? 'Modifier le Sort' : 'Inscrire un Sort'} onClose={onClose} />
        <div className="space-y-3">
          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Nom</label>
            <input type="text" placeholder="ex: Éclair de feu" value={newSpell.name} onChange={(e) => setNewSpell(prev => ({ ...prev, name: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} required />
          </div>
          {pf1 ? (
            <Pf1SpellFields newSpell={newSpell} setNewSpell={setNewSpell} levelInput={levelInput} setLevelInput={setLevelInput} />
          ) : <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Niveau</label>
              <input
                type="number"
                min="0"
                max="9"
                value={levelInput}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setLevelInput(nextValue);
                  if (nextValue === '') return;
                  setNewSpell(prev => ({ ...prev, level: Math.max(0, Math.min(9, Number(nextValue))) }));
                }}
                onBlur={() => {
                  if (levelInput === '') setLevelInput(String(newSpell.level));
                }}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
              />
            </div>
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Portée</label>
              <input type="text" placeholder="18m / Contact" value={newSpell.range} onChange={(e) => setNewSpell(prev => ({ ...prev, range: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
            </div>
          </div>
          {(show('duration') || show('components')) && <div className="grid grid-cols-2 gap-2">
            {show('duration') && <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Durée</label>
              <input type="text" placeholder="1 min / 1h / Instantané" value={newSpell.duration} onChange={(e) => setNewSpell(prev => ({ ...prev, duration: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
            </div>}
            {show('components') && <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Composantes</label>
              <div className={`flex gap-1 ${t.inputBg} border ${t.inputBorder} rounded-xl px-2.5 py-2`}>
                {(['V', 'S', 'M'] as const).map((comp) => {
                  const active = newSpell.components.includes(comp);
                  return (
                    <button
                      key={comp}
                      type="button"
                      onClick={() => setNewSpell(prev => {
                        const nextComponents = active
                          ? prev.components.filter(c => c !== comp)
                          : [...prev.components, comp];

                        return {
                          ...prev,
                          components: nextComponents,
                          material_components: nextComponents.includes('M') ? prev.material_components : '',
                        };
                      })}
                      className={`flex-1 py-1 text-[11px] font-bold uppercase rounded-lg border transition-all ${
                        active
                          ? `${t.accentBg} ${t.accentBorder} ${t.btnPrimaryText}`
                          : `${t.textMuted} ${t.cardBorder} hover:brightness-95`
                      }`}
                    >
                      {comp}
                    </button>
                  );
                })}
              </div>
            </div>}
          </div>}
          {(hbFields?.includes('school') || hbFields?.includes('cost')) && (
            <div className="grid grid-cols-2 gap-2">
              {extraField('school', 'École', 'Évocation, Nécromancie…')}
              {extraField('cost', 'Coût', '2 PM, 1 point de Ki…')}
            </div>
          )}
          {show('components') && newSpell.components.includes('M') && (
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Composants materiels</label>
              <input
                type="text"
                placeholder="ex: Une perle de 100 po"
                value={newSpell.material_components}
                onChange={(e) => setNewSpell(prev => ({ ...prev, material_components: e.target.value }))}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`}
              />
            </div>
          )}
          {(show('damage') || (show('upcast') && showUpcastDamageInput)) && <div className="grid grid-cols-2 gap-2">
            {show('damage') && <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Dégâts</label>
              <input type="text" placeholder="1d10 Feu" value={newSpell.damage} onChange={(e) => setNewSpell(prev => ({ ...prev, damage: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`} />
            </div>}
            {show('upcast') && showUpcastDamageInput && (
              <div>
                <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>{hbFields ? 'Amélioration' : 'Dégâts niv. sup'}</label>
                <input
                  type="text"
                  placeholder="+1d8 / niveau"
                  value={newSpell.upcast_damage}
                  onChange={(e) => setNewSpell(prev => ({ ...prev, upcast_damage: e.target.value }))}
                  className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
                />
              </div>
            )}
          </div>}
          {/* Action / Bonus / Réaction : propre à D&D. */}
          {!hbFields && <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Type</label>
              <div className={`flex ${t.inputBg} border ${t.inputBorder} rounded-xl overflow-hidden`}>
                {([['action', 'Action'], ['bonus', 'Bonus'], ['reaction', 'Réaction']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setNewSpell(prev => ({ ...prev, casting_type: value }))}
                    className={`flex-1 py-2 text-[10px] font-bold uppercase tracking-wider transition-all ${
                      newSpell.casting_type === value
                        ? `${t.accentBg} ${t.accentBorder} ${t.btnPrimaryText} shadow-sm`
                        : `${t.textMuted} hover:brightness-95`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>}
          {show('concentration') && <div className={`flex items-center gap-4 ${t.inputBg} border ${t.inputBorder} rounded-xl p-2.5`}>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newSpell.concentration} onChange={(e) => setNewSpell(prev => ({ ...prev, concentration: e.target.checked }))} className="w-3.5 h-3.5 rounded accent-violet-500" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>Concentration</span>
            </label>
          </div>}
          {show('save') && <div className={`flex flex-col gap-2 ${t.inputBg} border ${t.inputBorder} rounded-xl p-2.5`}>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={newSpell.is_aoe} onChange={(e) => setNewSpell(prev => ({ ...prev, is_aoe: e.target.checked, save_type: e.target.checked ? prev.save_type : '', save_effect: e.target.checked ? prev.save_effect : '' }))} className="w-3.5 h-3.5 rounded accent-violet-500" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>Jet de sauvegarde</span>
            </label>
            {newSpell.is_aoe && (
              <div className="flex flex-col gap-2 pl-5">
                <input type="text" placeholder="JS: DEX, CON..." value={newSpell.save_type} onChange={(e) => setNewSpell(prev => ({ ...prev, save_type: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1.5 text-xs focus:outline-none font-mono`} />
                <input type="text" placeholder="Réussite : dégâts ÷2, aucun effet..." value={newSpell.save_effect} onChange={(e) => setNewSpell(prev => ({ ...prev, save_effect: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1.5 text-xs focus:outline-none`} />
              </div>
            )}
          </div>}
          {extraField('condition', 'Condition', 'Cible consentante, de nuit…')}
          </>}
          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Description</label>
            <textarea placeholder="Effets..." value={newSpell.desc} onChange={(e) => setNewSpell(prev => ({ ...prev, desc: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs h-16 focus:outline-none`} />
          </div>
        </div>
        {isEditing && onDelete && <DeleteTriggerButton onClick={() => setConfirmDelete(true)} />}
        {confirmDelete && (
          <ConfirmDeleteModal
            title={`Supprimer « ${newSpell.name || 'ce sort'} » ?`}
            onConfirm={() => { onDelete?.(newSpell.id!, newSpell.name); onClose(); }}
            onCancel={() => setConfirmDelete(false)}
          ></ConfirmDeleteModal>
        )}

        <ModalActions onCancel={onClose} saveType="submit" saveLabel="Sauvegarder" />
      </form>
    </div>
  );
}

const PF1_CASTING_TIMES = ['1 action simple', '1 action complexe', '1 action rapide', '1 action immédiate', '1 round'] as const;
const PF1_COMPONENTS = [
  { key: 'V', title: 'Verbale' },
  { key: 'G', title: 'Gestuelle' },
  { key: 'M', title: 'Matérielle' },
  { key: 'F', title: 'Focaliseur' },
  { key: 'FD', title: 'Focaliseur divin' },
] as const;
const PF1_SPELL_RESISTANCE = ['Oui', 'Non'] as const;

/** « Oui (inoffensif, objet) » → { base: 'Oui', detail: 'inoffensif, objet' }. */
function parseSpellResistance(value: string | undefined) {
  const m = /^(Oui|Non)\s*(?:\((.*)\))?$/i.exec((value ?? '').trim());
  if (!m) return { base: null, detail: '' };
  return { base: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), detail: m[2] ?? '' };
}

/** Champs d'un sort Pathfinder 1e, dans l'ordre du bloc de sort. */
function Pf1SpellFields({ newSpell, setNewSpell, levelInput, setLevelInput }: {
  newSpell: NewSpellState;
  setNewSpell: React.Dispatch<React.SetStateAction<NewSpellState>>;
  levelInput: string;
  setLevelInput: (v: string) => void;
}) {
  const t = useThemeClasses();
  const labelCls = `text-[10px] ${t.textMuted} uppercase block mb-1`;
  const inputCls = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`;
  const chipCls = (active: boolean) => `px-2 py-1 text-[10px] font-bold rounded-lg border transition-all ${
    active ? `${t.accentBg} ${t.accentBorder} ${t.btnPrimaryText}` : `${t.textMuted} ${t.cardBorder} hover:brightness-95`
  }`;
  const set = <K extends keyof NewSpellState>(key: K, value: NewSpellState[K]) => setNewSpell(prev => ({ ...prev, [key]: value }));
  // Anciennes fiches : « S » (somatique, D&D) correspond à « G » (gestuelle).
  const components = newSpell.components.map(c => (c === 'S' ? 'G' : c));
  const sr = parseSpellResistance(newSpell.spell_resistance);
  const needsMaterial = components.some(c => c === 'M' || c === 'F' || c === 'FD');

  return <>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className={labelCls}>École</label>
        <input type="text" placeholder="Évocation [feu]" value={newSpell.school ?? ''} onChange={(e) => set('school', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Niveau</label>
        <input
          type="number"
          min="0"
          max="9"
          value={levelInput}
          onChange={(e) => {
            const nextValue = e.target.value;
            setLevelInput(nextValue);
            if (nextValue === '') return;
            set('level', Math.max(0, Math.min(9, Number(nextValue))));
          }}
          onBlur={() => { if (levelInput === '') setLevelInput(String(newSpell.level)); }}
          className={`${inputCls} font-mono`}
        />
      </div>
    </div>
    <div>
      <label className={labelCls}>Temps d’incantation</label>
      <div className="flex flex-wrap gap-1 mb-1.5">
        {PF1_CASTING_TIMES.map(value => (
          <button key={value} type="button" onClick={() => set('casting_time', newSpell.casting_time === value ? '' : value)} className={chipCls(newSpell.casting_time === value)}>
            {value.replace(/^1 action /, '').replace(/^\w/, c => c.toUpperCase())}
          </button>
        ))}
      </div>
      <input type="text" placeholder="Ou autre : 1 minute, 10 minutes…" value={newSpell.casting_time ?? ''} onChange={(e) => set('casting_time', e.target.value)} className={inputCls} />
    </div>
    <div>
      <label className={labelCls}>Composantes</label>
      <div className={`flex gap-1 ${t.inputBg} border ${t.inputBorder} rounded-xl px-2.5 py-2`}>
        {PF1_COMPONENTS.map(({ key, title }) => {
          const active = components.includes(key);
          return (
            <button
              key={key}
              type="button"
              title={title}
              onClick={() => {
                const next = active ? components.filter(c => c !== key) : [...components, key];
                setNewSpell(prev => ({
                  ...prev,
                  components: next,
                  material_components: next.some(c => c === 'M' || c === 'F' || c === 'FD') ? prev.material_components : '',
                }));
              }}
              className={`flex-1 py-1 text-[11px] font-bold uppercase rounded-lg border transition-all ${
                active ? `${t.accentBg} ${t.accentBorder} ${t.btnPrimaryText}` : `${t.textMuted} ${t.cardBorder} hover:brightness-95`
              }`}
            >
              {key}
            </button>
          );
        })}
      </div>
      {needsMaterial && (
        <input type="text" placeholder="Matériel / focaliseur : une pincée de soufre…" value={newSpell.material_components} onChange={(e) => set('material_components', e.target.value)} className={`${inputCls} mt-1.5`} />
      )}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className={labelCls}>Portée</label>
        <input type="text" placeholder="Courte (7,50 m + 1,50 m/2 niv.)" value={newSpell.range} onChange={(e) => set('range', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Effet / cible</label>
        <input type="text" placeholder="1 créature, rayon de 6 m…" value={newSpell.target ?? ''} onChange={(e) => set('target', e.target.value)} className={inputCls} />
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div>
        <label className={labelCls}>Durée</label>
        <input type="text" placeholder="Instantanée, 1 round/niveau…" value={newSpell.duration} onChange={(e) => set('duration', e.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Dégâts</label>
        <input type="text" placeholder="1d6/niveau (max 5d6) feu" value={newSpell.damage} onChange={(e) => set('damage', e.target.value)} className={`${inputCls} font-mono`} />
      </div>
    </div>
    <div className={`flex items-center gap-4 ${t.inputBg} border ${t.inputBorder} rounded-xl p-2.5`}>
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={newSpell.concentration} onChange={(e) => set('concentration', e.target.checked)} className="w-3.5 h-3.5 rounded accent-violet-500" />
        <span className={`text-xs font-bold ${t.textPrimary}`}>Concentration</span>
      </label>
    </div>
    <div className={`flex flex-col gap-2 ${t.inputBg} border ${t.inputBorder} rounded-xl p-2.5`}>
      <label className="flex items-center gap-2 cursor-pointer">
        <input type="checkbox" checked={newSpell.is_aoe} onChange={(e) => setNewSpell(prev => ({ ...prev, is_aoe: e.target.checked, save_type: e.target.checked ? prev.save_type : '', save_effect: e.target.checked ? prev.save_effect : '' }))} className="w-3.5 h-3.5 rounded accent-violet-500" />
        <span className={`text-xs font-bold ${t.textPrimary}`}>Jet de sauvegarde</span>
      </label>
      {newSpell.is_aoe && (
        <div className="flex flex-col gap-2 pl-5">
          <div className="flex gap-1">
            {(['Vigueur', 'Réflexes', 'Volonté'] as const).map(value => (
              <button key={value} type="button" onClick={() => set('save_type', newSpell.save_type === value ? '' : value)} className={`flex-1 ${chipCls(newSpell.save_type === value)}`}>
                {value}
              </button>
            ))}
          </div>
          <input type="text" placeholder="Effet : annule, 1/2 dégâts, partiel…" value={newSpell.save_effect} onChange={(e) => set('save_effect', e.target.value)} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1.5 text-xs focus:outline-none`} />
        </div>
      )}
    </div>
    <div>
      <label className={labelCls}>Résistance à la magie</label>
      <div className="space-y-1">
        {PF1_SPELL_RESISTANCE.map(base => {
          const active = sr.base === base;
          // Enregistré sous la forme « Oui » ou « Oui (inoffensif, objet) ».
          const save = (detail: string) => set('spell_resistance', detail.trim() ? `${base} (${detail})` : base);
          return (
            <div key={base} className="flex items-center gap-1.5">
              <button type="button" onClick={() => set('spell_resistance', active ? '' : base)} className={`w-12 shrink-0 ${chipCls(active)}`}>
                {base}
              </button>
              <input
                type="text"
                placeholder={base === 'Oui' ? 'inoffensif, objet…' : 'objet…'}
                value={active ? sr.detail : ''}
                onChange={(e) => save(e.target.value)}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1 w-full text-xs focus:outline-none`}
              />
            </div>
          );
        })}
      </div>
    </div>
  </>;
}
