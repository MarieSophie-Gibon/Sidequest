import { useState } from 'react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { AlertTriangle, Plus } from 'lucide-react';
import { ModalActions, ModalHeader } from './ModalControls';
import { conditionInfo, CUSTOM_CONDITION_MAX, customConditionKey, DND_CONDITIONS, HOMEBREW_CONDITIONS, isCustomCondition } from '../../utils/conditions';

interface Props {
  activeConditions: string[];
  setActiveConditions: (conditions: string[]) => void;
  onClose: () => void;
  /** Système homebrew : Avantage / Désavantage, plus des états libres saisis par le joueur. */
  homebrew?: boolean;
}

export function EditConditionsModal({ activeConditions, setActiveConditions, onClose, homebrew = false }: Props) {
  const t = useThemeClasses();
  const [other, setOther] = useState('');
  const presets = homebrew ? HOMEBREW_CONDITIONS : DND_CONDITIONS;
  // États libres actifs, plus les états prédéfinis d'un autre système restés actifs (ex. fiche passée en homebrew).
  const extras = activeConditions.filter(key => !presets.some(p => p.key === key)).map(conditionInfo).filter(c => c !== null);

  const addOther = () => {
    const key = customConditionKey(other);
    if (!key) return;
    if (!activeConditions.includes(key)) setActiveConditions([...activeConditions, key]);
    setOther('');
  };

  const toggleCondition = (key: string) => {
    if (activeConditions.includes(key)) {
      setActiveConditions(activeConditions.filter(c => c !== key));
    } else {
      setActiveConditions([...activeConditions, key]);
    }
  };

  return (
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`}>
      <div className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp max-h-[80vh] flex flex-col`}>
        <div className="shrink-0">
          <ModalHeader title={<span className="flex items-center gap-1.5"><AlertTriangle size={16} /> États</span>} onClose={onClose} />
        </div>

        <div className="overflow-y-auto flex-1 space-y-1.5 pr-1">
          {[...presets, ...extras].map(cond => {
            const isActive = activeConditions.includes(cond.key);
            return (
              <button
                key={cond.key}
                type="button"
                onClick={() => toggleCondition(cond.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-all active:scale-95 ${
                  isActive
                    ? 'bg-rose-500/20 border-rose-500/40 shadow-sm'
                    : `${t.inputBg} ${t.cardBorder} hover:${t.accentBorder}`
                }`}
              >
                <span className="text-base">{cond.icon}</span>
                <span className={`text-xs font-bold ${isActive ? 'text-rose-400' : t.textPrimary}`}>{cond.label}</span>
                {isActive && <span className="ml-auto text-[9px] font-bold text-rose-400 uppercase">{isCustomCondition(cond.key) ? 'Retirer' : 'Actif'}</span>}
              </button>
            );
          })}
          {homebrew && (
            <form className="flex items-center gap-1.5 pt-1" onSubmit={e => { e.preventDefault(); addOther(); }}>
              <input
                value={other}
                maxLength={CUSTOM_CONDITION_MAX}
                placeholder="Autre : Brûlé, Saignement…"
                aria-label="Autre état"
                onChange={e => setOther(e.target.value)}
                className={`flex-1 min-w-0 ${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl px-3 py-2 text-xs focus:outline-none`}
              />
              <button
                type="submit"
                disabled={!other.trim()}
                aria-label="Ajouter l’état"
                className={`shrink-0 p-2 rounded-xl border ${t.accentBg} ${t.accentBorder} ${t.accent} active:scale-90 disabled:opacity-40`}
              >
                <Plus size={14} />
              </button>
            </form>
          )}
        </div>

        <div className="shrink-0">
          <ModalActions onCancel={onClose} onSave={onClose} saveLabel="Sauvegarder" />
        </div>
      </div>
    </div>
  );
}
