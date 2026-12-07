import { useState } from 'react';
import { BookOpen, ChevronDown, Coins, FileText, Gauge, Shield, ShieldHalf, Star } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { combatTotal, rollTotal, saveIsComputed, saveTrack, setSaveTrack, setValue, signed, type HomebrewData } from '../../systems/homebrew/sheet';
import { GaugeTrack, HbBreakdownText, MiniNum } from './ui';
import { HelpPdfViewer } from './HelpPdfViewer';
import { HomebrewGauge } from './HomebrewGauge';
import type { HbSpecial } from '../../systems/homebrew/types';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
  /** PDF d'aide-mémoire du système (fiche de son propriétaire uniquement). */
  helpPdf?: { path: string; name: string };
}

/**
 * Valeurs de défense et combat : celles de l'accueil, ou celles que le MJ place en haut de l'onglet
 * Capacités (ex. une puissance). Rien n'est affiché s'il n'y en a aucune à cet endroit.
 */
export function HomebrewCombatValues({ data, onChange, placement }: Omit<Props, 'helpPdf'> & { placement: 'home' | 'features' }) {
  const t = useThemeClasses();
  const [openCombat, setOpenCombat] = useState<string | null>(null);
  const { values } = data;
  const items = data.structure.combat.filter(c => (c.placement === 'features') === (placement === 'features'));
  // En haut de l'onglet Capacités : aussi les valeurs spéciales que le MJ y a placées.
  const specials = placement === 'features' ? data.structure.specials.filter(sp => sp.placement === 'features') : [];
  if (items.length === 0 && specials.length === 0) return null;
  const title = placement === 'features'
    ? [...items, ...specials].map(c => c.name).filter(Boolean).join(' · ') || 'Combat'
    : 'Défense et combat';

  return (
    <section className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow} border-sky-400/22 bg-sky-500/4`}>
      <h4 className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`}>
        <Shield size={12} /> {title}
      </h4>
      <div className="grid grid-cols-3 gap-1.5">
        {items.map(c => {
          const bd = combatTotal(data, c);
          const open = openCombat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setOpenCombat(open ? null : c.id)}
              className={`rounded-xl border py-1.5 text-center transition-all ${open ? `${t.accentBg} ${t.accentBorder}` : `${t.inputBg} ${t.cardBorder}`}`}
            >
              <span className={`text-[9px] ${t.textMuted} font-extrabold block uppercase leading-none truncate px-1`}>{c.name}</span>
              <span className="text-sm font-extrabold font-mono text-emerald-500 block mt-1 leading-none">{bd.total}</span>
            </button>
          );
        })}
        {specials.map(sp => (
          <label key={sp.id} title={sp.description || undefined} className={`rounded-xl border py-1.5 px-1 flex flex-col items-center gap-1 ${t.inputBg} ${t.cardBorder}`}>
            <span className={`text-[9px] ${t.textMuted} font-extrabold block uppercase leading-none truncate max-w-full`}>{sp.name}</span>
            {sp.type === 'checkbox'
              ? <input type="checkbox" checked={!!values.specials[sp.id]} onChange={e => onChange(setValue(data, 'specials', sp.id, e.target.checked))} />
              : <MiniNum label={sp.name} value={Number(values.specials[sp.id] ?? 0)} onChange={v => onChange(setValue(data, 'specials', sp.id, v))} />}
          </label>
        ))}
      </div>
      {openCombat && (() => {
        const c = items.find(x => x.id === openCombat);
        if (!c) return null;
        return (
          <div className="mt-2 flex items-center justify-between gap-2">
            <HbBreakdownText breakdown={combatTotal(data, c)} />
            <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted} shrink-0`}>
              Base
              <MiniNum label={`Base ${c.name}`} value={values.combat[c.id] ?? 0} onChange={v => onChange(setValue(data, 'combat', c.id, v))} />
            </label>
          </div>
        );
      })()}
    </section>
  );
}

/** Accueil d'une fiche homebrew : défense et combat, valeurs spéciales, sauvegardes, bourse. */
export function HomebrewHomeSections({ data, onChange, helpPdf }: Props) {
  const t = useThemeClasses();
  const [editingSave, setEditingSave] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [openArticle, setOpenArticle] = useState<string | null>(null);
  const { structure, values } = data;
  const articles = structure.helpArticles ?? [];
  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const heading = `flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`;
  // Valeurs placées en haut de l'onglet Capacités : pas sur l'accueil.
  const numberSpecials = structure.specials.filter(sp => sp.type === 'number' && sp.placement !== 'features');
  const checkSpecials = structure.specials.filter(sp => sp.type === 'checkbox').slice(1) // la 1re est dans l'en-tête
    .filter(sp => sp.placement !== 'features');

  /** Nom d'une valeur spéciale, avec sa description en dessous si le système en donne une. */
  const specialName = (sp: HbSpecial) => (
    <span className="flex-1 min-w-0">
      <span className={`block text-xs font-bold ${t.textPrimary} truncate`}>{sp.name}</span>
      {sp.description?.trim() && <span className={`block text-[10px] ${t.textMuted} leading-snug`}>{sp.description}</span>}
    </span>
  );

  // Jauges placées sur l'accueil (les autres sont dans l'en-tête).
  const homeGauges = structure.gauges.filter(g => g.placement === 'home');


  return (
    <>
      {homeGauges.length > 0 && (
        <section className={`${card} border-sky-400/22 bg-sky-500/4`}>
          <h4 className={heading}><Gauge size={12} /> Jauges</h4>
          <div className="space-y-1.5">
            {homeGauges.map(g => <HomebrewGauge key={g.id} data={data} gauge={g} onChange={onChange} />)}
          </div>
        </section>
      )}

      {(helpPdf || articles.length > 0) && (
        <section className={`${card} border-rose-400/25 bg-rose-500/5`}>
          <h4 className={heading}><BookOpen size={12} /> Aide-mémoire</h4>
          <div className="space-y-1.5">
            {helpPdf && (
              <button
                type="button"
                onClick={() => setShowHelp(true)}
                className={`w-full flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-1.5 text-left active:scale-[0.99] transition-all`}
              >
                <FileText size={13} className="text-rose-300 shrink-0" />
                <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{helpPdf.name}</span>
                <span className="text-[10px] font-semibold text-rose-300 shrink-0">PDF</span>
              </button>
            )}
            {articles.map(a => {
              const open = openArticle === a.id;
              return (
                <div key={a.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl`}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenArticle(open ? null : a.id)}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-left"
                  >
                    <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{a.name || 'Sans titre'}</span>
                    <ChevronDown size={13} className={`${t.textMuted} shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && <p className={`px-3 pb-2 text-[11px] ${t.textSecondary} whitespace-pre-line`}>{a.body || '—'}</p>}
                </div>
              );
            })}
          </div>
        </section>
      )}
      {showHelp && helpPdf && <HelpPdfViewer path={helpPdf.path} name={helpPdf.name} onClose={() => setShowHelp(false)} />}

      <HomebrewCombatValues data={data} onChange={onChange} placement="home" />

      {(numberSpecials.length > 0 || checkSpecials.length > 0) && (
        <section className={`${card} border-amber-400/22 bg-amber-500/4`}>
          <h4 className={heading}><Star size={12} /> Valeurs spéciales</h4>
          <div className="space-y-1.5">
            {numberSpecials.map(sp => (
              <div key={sp.id} className={`flex items-center justify-between gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-1.5`}>
                {specialName(sp)}
                <MiniNum label={sp.name} value={Number(values.specials[sp.id] ?? 0)} onChange={v => onChange(setValue(data, 'specials', sp.id, v))} />
              </div>
            ))}
            {checkSpecials.map(sp => (
              <label key={sp.id} className={`flex items-center justify-between gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-1.5 cursor-pointer`}>
                {specialName(sp)}
                <input type="checkbox" checked={!!values.specials[sp.id]} onChange={e => onChange(setValue(data, 'specials', sp.id, e.target.checked))} />
              </label>
            ))}
          </div>
        </section>
      )}

      {structure.saves.length > 0 && (
        <section className={`${card} border-emerald-400/22 bg-emerald-500/4`}>
          <h4 className={heading}><ShieldHalf size={12} /> Sauvegardes</h4>
          <div className="space-y-1.5">
            {structure.saves.map(sv => {
              const v = values.saves[sv.id] ?? { bonus: 0, prof: false };
              const bd = rollTotal(data, sv, 'saves');
              const display = sv.display ?? 'roll';
              if (display !== 'roll') {
                const track = saveTrack(data, sv);
                const editing = editingSave === sv.id;
                return (
                  <div key={sv.id} className="space-y-1">
                    <GaugeTrack
                      label={sv.name}
                      current={track.current}
                      max={track.max}
                      display={display}
                      onSetCurrent={current => onChange(setSaveTrack(data, sv, { current }))}
                      onLabelClick={saveIsComputed(structure, sv) ? undefined : () => setEditingSave(editing ? null : sv.id)}
                    />
                    {/* Sauvegarde reliée : détail du total, qui donne aussi le maximum. */}
                    {bd.parts.length > 0 && (
                      <p className="px-3 flex items-center justify-between gap-2">
                        <HbBreakdownText breakdown={bd} />
                        <span className="text-[11px] font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                      </p>
                    )}
                    {editing && (
                      <div className={`flex items-center justify-between gap-2 px-3 text-[10px] ${t.textMuted}`}>
                        <span>Maximum de {sv.name}</span>
                        <span className="flex items-center gap-2">
                          <MiniNum label={`Maximum ${sv.name}`} min={0} max={30} value={track.max} onChange={max => onChange(setSaveTrack(data, sv, { max }))} />
                          <button type="button" onClick={() => setEditingSave(null)} className={`font-semibold ${t.accent}`}>OK</button>
                        </span>
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <div key={sv.id} className={`flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-1.5`}>
                  {structure.proficiency && (
                    <input type="checkbox" aria-label={`Maîtrise ${sv.name}`} checked={v.prof} onChange={e => onChange(setValue(data, 'saves', sv.id, { ...v, prof: e.target.checked }))} />
                  )}
                  <span className="flex-1 min-w-0">
                    <span className={`block text-xs font-bold ${t.textPrimary} truncate`}>{sv.name}</span>
                    <HbBreakdownText breakdown={bd} />
                  </span>
                  <MiniNum label={`Divers ${sv.name}`} value={v.bonus} onChange={b => onChange(setValue(data, 'saves', sv.id, { ...v, bonus: b }))} className="w-12" />
                  <span className="w-8 text-right text-xs font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {structure.currencies.length > 0 && (
        <section className={`${card} border-yellow-400/22 bg-yellow-500/4`}>
          <h4 className={heading}><Coins size={12} /> Bourse</h4>
          <div className="flex flex-wrap gap-2">
            {structure.currencies.map(cur => (
              <label key={cur.id} className={`flex items-center gap-1.5 ${t.inputBg} border ${t.cardBorder} rounded-xl px-2.5 py-1.5`}>
                <MiniNum label={cur.name} min={0} value={values.currencies[cur.id] ?? 0} onChange={v => onChange(setValue(data, 'currencies', cur.id, v))} className="w-16" />
                <span className={`text-xs font-bold ${t.textSecondary}`}>{cur.name}</span>
              </label>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
