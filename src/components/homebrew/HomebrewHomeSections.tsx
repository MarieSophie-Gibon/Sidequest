import { useState } from 'react';
import { BookOpen, ChevronDown, Coins, FileText, Gauge, Shield, ShieldHalf, Star } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { combatTotal, rollTotal, saveIsComputed, saveTrack, setSaveTrack, setValue, signed, type HomebrewData } from '../../systems/homebrew/sheet';
import { GaugeTrack, HbBreakdownText, MiniNum } from './ui';
import { HelpPdfViewer } from './HelpPdfViewer';
import { HomebrewGauge } from './HomebrewGauge';
import type { HbSpecial } from '../../systems/homebrew/types';
import { homeBlocksOf } from '../../systems/homebrew/presets';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
  /** PDF d'aide-mémoire du système (fiche de son propriétaire uniquement). */
  helpPdf?: { path: string; name: string };
}

/**
 * Valeurs de défense et combat : en haut de l'onglet Capacités, et sur l'accueil si le MJ l'a choisi.
 * Rien n'est affiché si le système n'en a pas.
 */
export function HomebrewCombatValues({ data, onChange }: Omit<Props, 'helpPdf'>) {
  const t = useThemeClasses();
  const [openCombat, setOpenCombat] = useState<string | null>(null);
  const { values } = data;
  const items = data.structure.combat;
  if (items.length === 0) return null;

  return (
    <section className={`${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow} border-sky-400/22 bg-sky-500/4`}>
      <h4 className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`}>
        <Shield size={12} /> Défense et combat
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
  // Blocs de l'accueil choisis par le MJ dans l'éditeur du système.
  const show = homeBlocksOf(structure);
  const numberSpecials = show.specials ? structure.specials.filter(sp => sp.type === 'number') : [];
  const checkSpecials = show.specials ? structure.specials.filter(sp => sp.type === 'checkbox').slice(1) : []; // la 1re est dans l'en-tête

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

      {show.help && (helpPdf || articles.length > 0) && (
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

      {show.combat && <HomebrewCombatValues data={data} onChange={onChange} />}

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

      {show.saves && structure.saves.length > 0 && (
        <section className={`${card} border-emerald-400/22 bg-emerald-500/4`}>
          <h4 className={heading}><ShieldHalf size={12} /> Sauvegardes</h4>
          <div className="space-y-1.5">
            {structure.saves.map(sv => {
              const v = values.saves[sv.id] ?? { bonus: 0, prof: false };
              const bd = rollTotal(data, sv, 'saves');
              const display = sv.display ?? 'roll';
              const open = editingSave === sv.id;
              const toggle = () => setEditingSave(open ? null : sv.id);
              // Détail ouvert en touchant la sauvegarde : calcul du total et bonus ajouté par le joueur.
              const details = open && (
                <div className={`px-3 py-1.5 space-y-1.5 text-[10px] ${t.textMuted}`}>
                  {bd.parts.length > 0 && (
                    <p className="flex items-center justify-between gap-2">
                      <HbBreakdownText breakdown={bd} />
                      <span className="text-[11px] font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span>Bonus</span>
                    <MiniNum label={`Bonus ${sv.name}`} value={v.bonus} onChange={b => onChange(setValue(data, 'saves', sv.id, { ...v, bonus: b }))} />
                  </div>
                  {display !== 'roll' && !saveIsComputed(structure, sv) && (
                    <div className="flex items-center justify-between gap-2">
                      <span>Maximum</span>
                      <MiniNum label={`Maximum ${sv.name}`} min={0} max={30} value={saveTrack(data, sv).max} onChange={max => onChange(setSaveTrack(data, sv, { max }))} />
                    </div>
                  )}
                </div>
              );
              if (display !== 'roll') {
                const track = saveTrack(data, sv);
                return (
                  <div key={sv.id}>
                    <GaugeTrack
                      label={sv.name}
                      current={track.current}
                      max={track.max}
                      display={display}
                      onSetCurrent={current => onChange(setSaveTrack(data, sv, { current }))}
                      onLabelClick={toggle}
                    />
                    {details}
                  </div>
                );
              }
              return (
                <div key={sv.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl`}>
                  <div className="flex items-center gap-2 px-3 py-1.5">
                    {structure.proficiency && (
                      <input type="checkbox" aria-label={`Maîtrise ${sv.name}`} checked={v.prof} onChange={e => onChange(setValue(data, 'saves', sv.id, { ...v, prof: e.target.checked }))} />
                    )}
                    <button type="button" aria-expanded={open} onClick={toggle} className="flex-1 min-w-0 flex items-center gap-2 text-left">
                      <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{sv.name}</span>
                      <span className="text-xs font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                      <ChevronDown size={12} className={`${t.textMuted} shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  {details}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {show.currencies && structure.currencies.length > 0 && (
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
