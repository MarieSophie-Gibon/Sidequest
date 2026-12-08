import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useThemeClasses } from '../contexts/AppSettingsContext';
import { Collapse } from './Collapse';
import {
  CONCENTRATION_MAX_DC,
  concentrationDc,
  concentrationDcUncapped,
  concentrationMinRoll,
  concentrationSuccessChance,
  type DndConcentration,
} from '../utils/concentration';

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

/**
 * Encart D&D 5e, sur une ligne comme « Incantation » : dégâts subis → DD du jet de concentration,
 * et total du JS (CON + bonus). DD = max(10, dégâts ÷ 2 arrondi à l'inférieur), plafonné à 30 (règles 2024).
 * Toucher le total déplie le réglage du bonus et de l'avantage.
 */
export function ConcentrationCheck({ conSave, settings, onChange }: {
  /** Bonus de JS de Constitution (mod. CON + maîtrise éventuelle). */
  conSave: number;
  settings: DndConcentration;
  onChange: (next: DndConcentration) => void;
}) {
  const t = useThemeClasses();
  const [damageText, setDamageText] = useState('');
  const [editing, setEditing] = useState(false);
  const damage = Number.parseInt(damageText, 10);
  const hasDamage = Number.isFinite(damage) && damage > 0;

  const total = conSave + settings.bonus;
  const dc = concentrationDc(hasDamage ? damage : 0);
  const capped = concentrationDcUncapped(hasDamage ? damage : 0) > CONCENTRATION_MAX_DC;
  const need = concentrationMinRoll(dc, total);
  const chance = Math.round(concentrationSuccessChance(dc, total, settings.advantage) * 100);
  const chanceColor = chance >= 65 ? 'text-emerald-500' : chance >= 35 ? 'text-amber-500' : 'text-rose-500';
  const rollLabel = need <= 1 ? 'réussite assurée' : need > 20 ? 'réussite impossible' : `d20 ≥ ${need}`;
  const stepBtn = `w-5 h-5 flex items-center justify-center rounded-md border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.btnSecondaryText} active:scale-90 transition-all`;

  return (
    <section className={`${t.cardBg} border ${t.cardBorder} rounded-2xl px-3 py-2 shadow-sm ${t.cardShadow}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className={`text-[10px] font-semibold ${t.textPrimary} uppercase tracking-wider shrink-0`}>Concentration</h4>
        <div className="flex items-center gap-3 min-w-0">
          <label className={`flex items-center gap-1 text-[11px] ${t.textMuted} font-semibold`}>
            Dégâts
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={damageText}
              onChange={e => setDamageText(e.target.value)}
              placeholder="0"
              aria-label="Dégâts subis"
              className={`w-10 ${t.inputBg} border ${t.inputBorder} rounded-md px-1 py-0.5 text-right font-mono font-bold ${t.textPrimary} focus:outline-none`}
            />
          </label>
          <span className={`text-[11px] ${t.textMuted} font-semibold`}>DD <span className={`font-mono font-bold ${t.textPrimary}`}>{dc}</span></span>
          <button
            type="button"
            onClick={() => setEditing(v => !v)}
            aria-expanded={editing}
            aria-label="Régler le bonus de concentration"
            className={`text-[11px] ${t.textMuted} font-semibold hover:brightness-110`}
          >
            JS <span className="font-mono font-bold text-emerald-500">{signed(total)}</span>{settings.advantage && <span className="text-cyan-400"> av.</span>}
          </button>
        </div>
      </div>

      {hasDamage && (
        <p className={`text-[10px] ${t.textMuted} text-right mt-1`}>
          {rollLabel}{settings.advantage && ' (avantage)'} · <span className={`font-mono font-bold ${chanceColor}`}>{chance} %</span>
          {capped && ' · plafond 30 (2024)'}
        </p>
      )}

      <Collapse open={editing}>
        <div className={`flex items-center justify-end flex-wrap gap-x-3 gap-y-1 pt-2 text-[10px] ${t.textMuted} font-semibold`}>
          <span>CON <span className={`font-mono font-bold ${t.textPrimary}`}>{signed(conSave)}</span></span>
          <span className="flex items-center gap-1">
            Bonus
            <button type="button" aria-label="Diminuer le bonus de concentration" className={stepBtn} onClick={() => onChange({ ...settings, bonus: settings.bonus - 1 })}><Minus size={10} /></button>
            <span className={`font-mono font-bold ${t.textPrimary} w-5 text-center`}>{signed(settings.bonus)}</span>
            <button type="button" aria-label="Augmenter le bonus de concentration" className={stepBtn} onClick={() => onChange({ ...settings, bonus: settings.bonus + 1 })}><Plus size={10} /></button>
          </span>
          <label className="flex items-center gap-1.5 cursor-pointer" title="Ex. don Mage de guerre">
            <input type="checkbox" checked={settings.advantage} onChange={e => onChange({ ...settings, advantage: e.target.checked })} className="w-3.5 h-3.5 rounded accent-cyan-500" />
            Avantage
          </label>
        </div>
      </Collapse>
    </section>
  );
}
