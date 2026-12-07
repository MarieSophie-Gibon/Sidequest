import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { setValue, signed, statModifier, statValue, type HomebrewData } from '../../systems/homebrew/sheet';
import { ModalActions, ModalHeader } from '../modals/ModalControls';
import { MiniNum } from './ui';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
  onClose: () => void;
}

/** Valeurs des caractéristiques d'une fiche homebrew, ouvertes depuis l'en-tête (elles y sont affichées). */
export function HomebrewStatsModal({ data, onChange, onClose }: Props) {
  const t = useThemeClasses();
  const { structure, values } = data;

  return (
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`}>
      <div className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp max-h-[85vh] flex flex-col`}>
        <div className="shrink-0">
          <ModalHeader title="Caractéristiques" onClose={onClose} />
          {structure.modifierRule === 'score' && (
            <p className={`text-[10px] ${t.textMuted} mt-1`}>
              Total : <span className="font-mono font-bold">{structure.stats.reduce((sum, s) => sum + statValue(data, s.id), 0)}</span>
            </p>
          )}
        </div>
        <div className="overflow-y-auto flex-1 grid grid-cols-3 gap-2 content-start">
          {structure.stats.map(s => (
            <div key={s.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl p-2 text-center space-y-1`}>
              <span className={`block text-[10px] font-bold ${t.textMuted} uppercase truncate`}>{s.name}</span>
              <MiniNum label={s.name} value={statValue(data, s.id)} onChange={v => onChange(setValue(data, 'stats', s.id, v))} className="w-full" />
              {structure.modifierRule === 'libre' ? (
                <label className={`flex items-center justify-center gap-1 text-[9px] ${t.textMuted}`}>
                  Mod.
                  <MiniNum label={`Modificateur ${s.name}`} value={values.statMods[s.id] ?? 0} onChange={v => onChange(setValue(data, 'statMods', s.id, v))} className="w-11" />
                </label>
              ) : s.showMod && structure.modifierRule !== 'score' && <span className="block text-xs font-bold font-mono text-emerald-500">{signed(statModifier(data, s.id))}</span>}
            </div>
          ))}
        </div>
        <div className="shrink-0">
          <ModalActions onCancel={onClose} onSave={onClose} saveLabel="Fermer" />
        </div>
      </div>
    </div>
  );
}
