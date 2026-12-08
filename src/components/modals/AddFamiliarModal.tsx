import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { PawPrint } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NewFamiliarState } from '../../hooks/useCharacterData';
import { ModalActions, ModalHeader } from './ModalControls';
import { ConfirmDeleteModal, DeleteTriggerButton } from './ConfirmDeleteModal';

interface Props {
  newFamiliar: NewFamiliarState;
  setNewFamiliar: React.Dispatch<React.SetStateAction<NewFamiliarState>>;
  onSubmit: (e: React.FormEvent) => void;
  onDelete?: (id: string, name: string) => void;
  onAvatarUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
  /**
   * Homebrew : nom, description, image et PV seulement ;
   * abilities = le MJ a coché « Capacités / attaque ». Absent = fiche D&D complète.
   */
  homebrew?: { abilities: boolean };
}

const statusOptions: { key: NewFamiliarState['status']; label: string }[] = [
  { key: 'present', label: 'Présent' },
  { key: 'distant', label: 'Éloigné' },
  { key: 'unconscious', label: 'Inconscient' },
  { key: 'dead', label: 'Mort' },
];

export function AddFamiliarModal({ newFamiliar, setNewFamiliar, onSubmit, onDelete, onAvatarUpload, onClose, homebrew }: Props) {
  const t = useThemeClasses();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isEditing = !!newFamiliar.id;
  const [numberInputs, setNumberInputs] = useState({
    hp_max: String(newFamiliar.hp_max),
    hp_current: String(newFamiliar.hp_current),
    ac: String(newFamiliar.ac),
    str: String(newFamiliar.str),
    dex: String(newFamiliar.dex),
    con: String(newFamiliar.con),
    int: String(newFamiliar.int),
    wis: String(newFamiliar.wis),
    cha: String(newFamiliar.cha),
    passive_perception: String(newFamiliar.passive_perception),
  });

  useEffect(() => {
    setNumberInputs({
      hp_max: String(newFamiliar.hp_max),
      hp_current: String(newFamiliar.hp_current),
      ac: String(newFamiliar.ac),
      str: String(newFamiliar.str),
      dex: String(newFamiliar.dex),
      con: String(newFamiliar.con),
      int: String(newFamiliar.int),
      wis: String(newFamiliar.wis),
      cha: String(newFamiliar.cha),
      passive_perception: String(newFamiliar.passive_perception),
    });
  }, [newFamiliar.hp_max, newFamiliar.hp_current, newFamiliar.ac, newFamiliar.str, newFamiliar.dex, newFamiliar.con, newFamiliar.int, newFamiliar.wis, newFamiliar.cha, newFamiliar.passive_perception]);

  const stats: { key: keyof NewFamiliarState; label: string }[] = [
    { key: 'str', label: 'FOR' }, { key: 'dex', label: 'DEX' }, { key: 'con', label: 'CON' },
    { key: 'int', label: 'INT' }, { key: 'wis', label: 'SAG' }, { key: 'cha', label: 'CHA' },
  ];

  return (
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`}>
      <form onSubmit={onSubmit} className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp max-h-[90vh] overflow-y-auto`}>
        <ModalHeader title={isEditing ? 'Modifier le Familier' : 'Ajouter un Familier'} onClose={onClose} />
        <div className="space-y-3">

          {/* Avatar */}
          <div className="flex items-center gap-3">
            <div className={`relative w-16 h-16 rounded-xl border ${t.cardBorder} ${t.inputBg} overflow-hidden shrink-0 flex items-center justify-center`}>
              {newFamiliar.avatar_url
                ? <img src={newFamiliar.avatar_url} alt="avatar" className="absolute inset-0 w-full h-full object-cover" />
                : <PawPrint size={22} className={t.textMuted} />}
              <input
                type="file" accept="image/*"
                onChange={onAvatarUpload}
                className="absolute inset-0 opacity-0 cursor-pointer z-10"
              />
            </div>
            <div className="flex-1">
              <p className={`text-[10px] ${t.textMuted} uppercase font-bold mb-1`}>Portrait</p>
              <p className={`text-[10px] ${t.textMuted}`}>Cliquez sur l'image pour importer (max 3 Mo)</p>
              {newFamiliar.avatar_url && (
                <button
                  type="button"
                  onClick={() => setNewFamiliar(prev => ({ ...prev, avatar_url: '' }))}
                  className="mt-1 text-[10px] text-rose-400 hover:text-rose-300 transition-colors"
                >
                  Supprimer l'image
                </button>
              )}
            </div>
          </div>

          <div className={`grid ${homebrew ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Nom</label>
              <input type="text" placeholder="ex: Ombre" value={newFamiliar.name} onChange={e => setNewFamiliar(prev => ({ ...prev, name: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} required />
            </div>
            {!homebrew && <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Espèce</label>
              <input type="text" placeholder="ex: Chouette" value={newFamiliar.species} onChange={e => setNewFamiliar(prev => ({ ...prev, species: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
            </div>}
          </div>

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Description</label>
            <textarea placeholder="Apparence, histoire..." value={newFamiliar.description} onChange={e => setNewFamiliar(prev => ({ ...prev, description: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs h-14 focus:outline-none`} />
          </div>

          <div className={`grid ${homebrew ? 'grid-cols-2' : 'grid-cols-3'} gap-2`}>
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>PV max</label>
              <input
                type="number"
                min="1"
                value={numberInputs.hp_max}
                onChange={e => {
                  const nextValue = e.target.value;
                  setNumberInputs(prev => ({ ...prev, hp_max: nextValue }));
                  if (nextValue === '') return;
                  const nextMax = Math.max(1, Number(nextValue));
                  setNewFamiliar(prev => ({ ...prev, hp_max: nextMax, hp_current: Math.min(prev.hp_current, nextMax) }));
                }}
                onBlur={() => {
                  if (numberInputs.hp_max === '') setNumberInputs(prev => ({ ...prev, hp_max: String(newFamiliar.hp_max) }));
                }}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
              />
            </div>
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>PV act.</label>
              <input
                type="number"
                min="0"
                max={newFamiliar.hp_max}
                value={numberInputs.hp_current}
                onChange={e => {
                  const nextValue = e.target.value;
                  setNumberInputs(prev => ({ ...prev, hp_current: nextValue }));
                  if (nextValue === '') return;
                  setNewFamiliar(prev => ({ ...prev, hp_current: Math.max(0, Math.min(prev.hp_max, Number(nextValue))) }));
                }}
                onBlur={() => {
                  if (numberInputs.hp_current === '') setNumberInputs(prev => ({ ...prev, hp_current: String(newFamiliar.hp_current) }));
                }}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
              />
            </div>
            {!homebrew && <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>CA</label>
              <input
                type="number"
                min="0"
                value={numberInputs.ac}
                onChange={e => {
                  const nextValue = e.target.value;
                  setNumberInputs(prev => ({ ...prev, ac: nextValue }));
                  if (nextValue === '') return;
                  setNewFamiliar(prev => ({ ...prev, ac: Math.max(0, Number(nextValue)) }));
                }}
                onBlur={() => {
                  if (numberInputs.ac === '') setNumberInputs(prev => ({ ...prev, ac: String(newFamiliar.ac) }));
                }}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
              />
            </div>}
          </div>

          {/* Champs propres à D&D : masqués en homebrew. */}
          {!homebrew && <>
          {/* Caractéristiques */}
          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1.5`}>Caractéristiques</label>
            <div className="grid grid-cols-6 gap-1">
              {stats.map(({ key, label }) => (
                <div key={key} className="flex flex-col items-center gap-1">
                  <span className={`text-[9px] font-bold ${t.textMuted} uppercase`}>{label}</span>
                  <input
                    type="number" min="1" max="30"
                    value={numberInputs[key as keyof typeof numberInputs] ?? String(newFamiliar[key] as number)}
                    onChange={e => {
                      const nextValue = e.target.value;
                      setNumberInputs(prev => ({ ...prev, [key]: nextValue }));
                      if (nextValue === '') return;
                      setNewFamiliar(prev => ({ ...prev, [key]: Math.max(1, Math.min(30, Number(nextValue))) }));
                    }}
                    onBlur={() => {
                      if ((numberInputs[key as keyof typeof numberInputs] ?? '') === '') {
                        setNumberInputs(prev => ({ ...prev, [key]: String(newFamiliar[key] as number) }));
                      }
                    }}
                    className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg p-1.5 w-full text-xs text-center focus:outline-none font-mono`}
                  />
                  <span className={`text-[9px] font-mono ${t.textSecondary}`}>
                    {(() => { const mod = Math.floor(((newFamiliar[key] as number) - 10) / 2); return mod >= 0 ? `+${mod}` : `${mod}`; })()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>VIT</label>
              <input type="text" placeholder="9m, vol 18m" value={newFamiliar.speed} onChange={e => setNewFamiliar(prev => ({ ...prev, speed: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
            </div>
            <div>
              <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>PP</label>
              <input
                type="number"
                min="0"
                value={numberInputs.passive_perception}
                onChange={e => {
                  const nextValue = e.target.value;
                  setNumberInputs(prev => ({ ...prev, passive_perception: nextValue }));
                  if (nextValue === '') return;
                  setNewFamiliar(prev => ({ ...prev, passive_perception: Math.max(0, Number(nextValue)) }));
                }}
                onBlur={() => {
                  if (numberInputs.passive_perception === '') {
                    setNumberInputs(prev => ({ ...prev, passive_perception: String(newFamiliar.passive_perception) }));
                  }
                }}
                className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Compétences</label>
            <input type="text" placeholder="Discrétion +5, Perception +3..." value={newFamiliar.senses} onChange={e => setNewFamiliar(prev => ({ ...prev, senses: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
          </div>

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Vision dans le noir</label>
            <input type="text" placeholder="18m, 36m..." value={newFamiliar.darkvision} onChange={e => setNewFamiliar(prev => ({ ...prev, darkvision: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none`} />
          </div>

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Immunités / Résistances</label>
            <textarea placeholder="Immunisé au feu, résistance aux dégâts perforants..." value={newFamiliar.resistances} onChange={e => setNewFamiliar(prev => ({ ...prev, resistances: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs h-14 focus:outline-none`} />
          </div>

          </>}

          {(!homebrew || homebrew.abilities) && <>
          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Capacités</label>
            <textarea placeholder="Capacités passives, traits spéciaux..." value={newFamiliar.abilities} onChange={e => setNewFamiliar(prev => ({ ...prev, abilities: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs h-16 focus:outline-none`} />
          </div>

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>{homebrew ? 'Attaque / actions' : 'Actions'}</label>
            <textarea placeholder="Morsure, Griffe, Attaque multijet..." value={newFamiliar.actions} onChange={e => setNewFamiliar(prev => ({ ...prev, actions: e.target.value }))} className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs h-16 focus:outline-none`} />
          </div>
          </>}

          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Statut</label>
            <div className={`flex ${t.inputBg} border ${t.inputBorder} rounded-xl overflow-hidden`}>
              {statusOptions.map(opt => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setNewFamiliar(prev => ({ ...prev, status: opt.key }))}
                  className={`flex-1 py-2 text-[9px] font-bold uppercase tracking-wider transition-all ${
                    newFamiliar.status === opt.key
                      ? `${t.accentBg} ${t.accentBorder} ${t.btnPrimaryText} shadow-sm`
                      : `${t.textMuted} hover:brightness-95`
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

        </div>

        {isEditing && onDelete && <DeleteTriggerButton label="Retirer le familier" onClick={() => setConfirmDelete(true)} />}
        {confirmDelete && (
          <ConfirmDeleteModal
            title={`Retirer « ${newFamiliar.name || 'ce familier'} » ?`}
            confirmLabel="Retirer"
            onConfirm={() => { onDelete?.(newFamiliar.id!, newFamiliar.name); onClose(); }}
            onCancel={() => setConfirmDelete(false)}
          >
            <p>Le familier et sa fiche sont supprimés.</p>
          </ConfirmDeleteModal>
        )}


        <ModalActions onCancel={onClose} saveType="submit" saveLabel="Sauvegarder" />
      </form>
    </div>
  );
}
