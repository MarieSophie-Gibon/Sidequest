import { useState } from 'react';
import { Minus, Pencil, Plus, RotateCcw, Sparkles, Trash2, Zap } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { newId } from '../../systems/homebrew/presets';
import {
  backlashDice, newPower, powersConfigOf, powersOf, recoverPowers, relaunchPower, setPowers, spendReserve,
  type HbPower, type HomebrewData,
} from '../../systems/homebrew/sheet';
import { HbSelect, MiniNum } from './ui';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
}

/** Bloc de capacités notées de l'accueil : valeur, réserve de dés, relance et utilisations maîtrisées. */
export function HomebrewPowers({ data, onChange }: Props) {
  const t = useThemeClasses();
  const cfg = powersConfigOf(data.structure);
  const powers = powersOf(data);
  // Capacité en cours d'édition (brouillon local : les textes ne sont enregistrés qu'au clic).
  const [draft, setDraft] = useState<HbPower | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const kinds = cfg.kinds.filter(Boolean);
  const card = `${t.cardBg} border border-violet-400/22 bg-violet-500/4 rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const heading = `flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`;
  const input = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1 text-xs w-full focus:outline-none`;
  const smallBtn = 'flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-all active:scale-95 disabled:opacity-40';

  const saveDraft = () => {
    if (!draft) return;
    const cleaned = { ...draft, name: draft.name.trim() || 'Sans nom', masteries: draft.masteries.map(m => m.trim()).filter(Boolean) };
    const exists = powers.some(p => p.id === cleaned.id);
    onChange(setPowers(data, exists ? powers.map(p => (p.id === cleaned.id ? cleaned : p)) : [...powers, cleaned]));
    setDraft(null);
  };

  const editor = (p: HbPower) => (
    <div key={p.id} className={`${t.inputBg} border ${t.accentBorder} rounded-xl p-2.5 space-y-2`}>
      <div className="flex gap-2">
        <input value={p.name} maxLength={60} placeholder="Nom" autoFocus onChange={e => setDraft({ ...p, name: e.target.value })} className={input} />
        {kinds.length > 0 && (
          <HbSelect value={p.kind} onChange={e => setDraft({ ...p, kind: e.target.value })} aria-label="Type" className="shrink-0 max-w-[45%]">
            {kinds.map(k => <option key={k} value={k}>{k}</option>)}
          </HbSelect>
        )}
      </div>
      <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
        {cfg.ratingLabel} maximale
        <MiniNum
          label={`${cfg.ratingLabel} maximale`}
          min={cfg.ratingMin}
          max={cfg.ratingMax}
          value={p.rating}
          // Changer le maximum remet la valeur actuelle et la réserve au plein (nouvelle valeur de départ).
          onChange={v => setDraft({ ...p, rating: v, current: v, reserve: v })}
        />
        <span>({cfg.ratingMin}–{cfg.ratingMax})</span>
      </label>
      <textarea value={p.description} maxLength={2000} placeholder="Description, manifestation, usages…" onChange={e => setDraft({ ...p, description: e.target.value })} className={`${input} h-16 resize-none`} />
      {cfg.masteryLabel && (
        <div className="space-y-1">
          <span className={`text-[10px] ${t.textMuted} uppercase font-semibold`}>{cfg.masteryLabel} {cfg.masteryBonus && `(${cfg.masteryBonus})`}</span>
          {p.masteries.map((m, i) => (
            <div key={i} className="flex gap-1.5">
              <input value={m} maxLength={80} placeholder="Ex. Bouclier cinétique" onChange={e => setDraft({ ...p, masteries: p.masteries.map((x, j) => (j === i ? e.target.value : x)) })} className={input} />
              <button type="button" aria-label="Retirer" onClick={() => setDraft({ ...p, masteries: p.masteries.filter((_, j) => j !== i) })} className="text-rose-300 px-1"><Trash2 size={12} /></button>
            </div>
          ))}
          <button type="button" onClick={() => setDraft({ ...p, masteries: [...p.masteries, ''] })} className={`w-full py-1 rounded-lg border border-dashed ${t.cardBorder} text-[10px] font-semibold ${t.textSecondary}`}>
            + Ajouter
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={() => setDraft(null)} className={`flex-1 py-1.5 rounded-lg border text-[10px] font-semibold ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}>Annuler</button>
        <button type="button" onClick={saveDraft} className={`flex-1 py-1.5 rounded-lg border text-[10px] font-bold ${t.accentBg} ${t.accentBorder} ${t.accent}`}>Enregistrer</button>
      </div>
    </div>
  );

  return (
    <section className={card}>
      <h4 className={heading}><Zap size={12} /> {cfg.title || 'Capacités spéciales'}</h4>
      <div className="space-y-2">
        {powers.length === 0 && !draft && <p className={`text-[11px] ${t.textMuted} italic`}>Aucun pour l’instant.</p>}
        {powers.map(p => {
          if (draft?.id === p.id) return editor(draft);
          const backlash = backlashDice(p);
          const weakened = p.current < p.rating;
          return (
            <div key={p.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl p-2.5 space-y-1.5`}>
              <div className="flex items-center gap-2">
                <span className="flex-1 min-w-0">
                  <span className={`text-xs font-bold ${t.textPrimary} truncate`}>{p.name}</span>
                  {p.kind && <span className={`ml-1.5 text-[9px] uppercase font-bold ${t.textMuted}`}>{p.kind}</span>}
                </span>
                <span className={`text-[10px] ${t.textMuted}`}>{cfg.ratingLabel}</span>
                <span className={`text-sm font-extrabold font-mono ${weakened ? 'text-amber-400' : 'text-emerald-500'}`}>
                  {p.current}{weakened && <span className={`text-[10px] ${t.textMuted}`}>/{p.rating}</span>}
                </span>
                <button type="button" aria-label="Modifier" onClick={() => setDraft(p)} className={`p-1 ${t.textMuted}`}><Pencil size={12} /></button>
              </div>

              {cfg.reserveDie && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-[10px] ${t.textMuted}`}>Réserve</span>
                  <span className="flex gap-0.5" aria-label={`Réserve : ${p.reserve} sur ${p.current}`}>
                    {Array.from({ length: p.current }, (_, i) => (
                      <span key={i} className={`w-2.5 h-2.5 rounded-full border ${i < p.reserve ? 'bg-violet-400 border-violet-300' : `${t.cardBorder} bg-transparent`}`} />
                    ))}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-violet-300">{p.reserve}{cfg.reserveDie}</span>
                  <span className="flex-1" />
                  <button type="button" disabled={p.reserve <= 0} onClick={() => onChange(spendReserve(data, p.id, 1))} aria-label="Dépenser un dé" className={`${smallBtn} ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}><Minus size={11} /></button>
                  <button type="button" disabled={p.reserve >= p.current} onClick={() => onChange(spendReserve(data, p.id, -1))} aria-label="Rendre un dé" className={`${smallBtn} ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}><Plus size={11} /></button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {cfg.relaunchLabel && p.reserve === 0 && p.current > 0 && (
                  <button type="button" onClick={() => onChange(relaunchPower(data, p.id))} className={`${smallBtn} border-amber-400/40 bg-amber-500/15 text-amber-200`}>
                    <Sparkles size={11} /> {cfg.relaunchLabel} ({cfg.ratingLabel} {p.current} → {p.current - 1})
                  </button>
                )}
                {cfg.backlashLabel && backlash > 0 && (
                  <span className="text-[10px] font-semibold text-rose-300">{cfg.backlashLabel} : {backlash}{cfg.reserveDie || 'd6'}</span>
                )}
                {(weakened || p.reserve < p.current) && (
                  <button type="button" onClick={() => onChange(recoverPowers(data, p.id))} className={`${smallBtn} ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}>
                    <RotateCcw size={11} /> Récupérer
                  </button>
                )}
              </div>

              {p.description && <p className={`text-[11px] ${t.textSecondary} whitespace-pre-line`}>{p.description}</p>}
              {cfg.masteryLabel && p.masteries.length > 0 && (
                <div>
                  <span className={`text-[9px] uppercase font-bold ${t.textMuted}`}>{cfg.masteryLabel} {cfg.masteryBonus && `(${cfg.masteryBonus})`}</span>
                  <ul className={`text-[11px] ${t.textSecondary} list-disc pl-4`}>
                    {p.masteries.map((m, i) => <li key={i}>{m}</li>)}
                  </ul>
                </div>
              )}

              <div className="flex justify-end">
                {confirmDelete === p.id ? (
                  <span className="flex gap-3 text-[10px] font-semibold">
                    <button type="button" onClick={() => setConfirmDelete(null)} className={t.textMuted}>Annuler</button>
                    <button type="button" onClick={() => { onChange(setPowers(data, powers.filter(x => x.id !== p.id))); setConfirmDelete(null); }} className="text-rose-300">Supprimer</button>
                  </span>
                ) : (
                  <button type="button" aria-label="Supprimer" onClick={() => setConfirmDelete(p.id)} className="text-rose-300/70 p-0.5"><Trash2 size={11} /></button>
                )}
              </div>
            </div>
          );
        })}
        {draft && !powers.some(p => p.id === draft.id) && editor(draft)}
        {!draft && (
          <button type="button" onClick={() => setDraft(newPower(data, newId()))} className={`w-full py-1.5 rounded-xl border border-dashed ${t.cardBorder} text-[11px] font-semibold ${t.textSecondary}`}>
            + Ajouter {kinds.length ? kinds.join(' / ').toLowerCase() : 'une capacité'}
          </button>
        )}
      </div>
    </section>
  );
}
