import { useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronDown, Coins, FileText, Gauge, Shield, ShieldHalf, Star } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { addCurrency, combatTotal, rollTotal, saveIsComputed, saveTrack, setSaveTrack, setValue, signed, type HomebrewData } from '../../systems/homebrew/sheet';
import { GaugeTrack, MiniNum } from './ui';
import { DetailRow, HomebrewDetailModal } from './HomebrewDetailModal';
import { HelpPdfViewer } from './HelpPdfViewer';
import { Collapse } from '../Collapse';
import { HomebrewGauge } from './HomebrewGauge';
import { ModalHeader } from '../modals/ModalControls';
import type { HbSpecial, HelpPdf } from '../../systems/homebrew/types';
import { homeBlocksOf, purseCoinsOf, purseTitleOf } from '../../systems/homebrew/presets';

interface Props {
  data: HomebrewData;
  onChange: (next: HomebrewData) => void;
  /** PDF d'aide-mémoire du système (fiche de son propriétaire uniquement). */
  helpPdfs?: HelpPdf[];
}

/**
 * Argent de la fiche (en haut de l'onglet Inventaire, et sur l'accueil si le MJ l'a choisi) :
 * une seule devise sur une ligne, ou plusieurs pièces sous le nom de la bourse. Les montants se
 * modifient directement, ou par le bouton ± (ajouter / dépenser). Rien sans monnaie.
 */
export function HomebrewPurse({ data, onChange }: Omit<Props, 'helpPdfs'>) {
  const t = useThemeClasses();
  const [moving, setMoving] = useState(false);
  const { structure, values } = data;
  const coins = purseCoinsOf(structure);
  if (coins.length === 0) return null;
  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow} border-yellow-400/22 bg-yellow-500/4`;
  const amount = (id: string, label: string) => (
    <MiniNum label={label} min={0} value={values.currencies[id] ?? 0} onChange={v => onChange(setValue(data, 'currencies', id, v))} className="w-16" />
  );
  const moveButton = (
    <button
      type="button"
      onClick={() => setMoving(true)}
      className={`shrink-0 px-2 py-1 rounded-lg border text-[10px] font-bold uppercase transition-all active:scale-95 ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}
    >
      ± Ajouter / Dépenser
    </button>
  );
  const modal = moving && <PurseMoveModal data={data} onChange={onChange} onClose={() => setMoving(false)} />;

  if (structure.currencyMode === 'simple') {
    const cur = coins[0];
    return (
      <section className={`${card} flex items-center gap-2`}>
        <Coins size={13} className="text-yellow-400 shrink-0" />
        <span className={`flex-1 min-w-0 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} truncate`}>{cur.name || 'Argent'}</span>
        {amount(cur.id, cur.name || 'Argent')}
        {moveButton}
        {modal}
      </section>
    );
  }

  return (
    <section className={card}>
      <div className="flex items-center gap-2 mb-2.5">
        <h4 className={`flex-1 min-w-0 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary}`}><Coins size={12} /> {purseTitleOf(structure)}</h4>
        {moveButton}
      </div>
      <div className="flex flex-wrap gap-2">
        {coins.map(cur => (
          <label key={cur.id} className={`flex items-center gap-1.5 ${t.inputBg} border ${t.cardBorder} rounded-xl px-2.5 py-1.5`}>
            {amount(cur.id, cur.name)}
            <span className={`text-xs font-bold ${t.textSecondary}`}>{cur.name}</span>
          </label>
        ))}
      </div>
      {modal}
    </section>
  );
}

/** Ajouter ou dépenser un montant dans une monnaie de la bourse (refusé si la bourse ne suffit pas). */
function PurseMoveModal({ data, onChange, onClose }: Omit<Props, 'helpPdfs'> & { onClose: () => void }) {
  const t = useThemeClasses();
  const coins = purseCoinsOf(data.structure);
  const [amountInput, setAmountInput] = useState('');
  const [coinId, setCoinId] = useState(coins[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const amount = Math.max(0, Math.floor(Number(amountInput) || 0));
  const coin = coins.find(c => c.id === coinId);
  const have = data.values.currencies[coinId] ?? 0;

  const apply = (sign: 1 | -1) => {
    if (!coin || amount <= 0) return;
    const next = addCurrency(data, coin.id, sign * amount);
    if (!next) {
      setError(`Pas assez : il reste ${have} ${coin.name}.`);
      return;
    }
    onChange(next);
    onClose();
  };
  const btn = 'rounded-xl py-2.5 text-xs font-bold uppercase tracking-wide transition-all active:scale-95 disabled:opacity-50';

  return createPortal(
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`} onClick={onClose}>
      <div className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp`} onClick={e => e.stopPropagation()}>
        <ModalHeader title={purseTitleOf(data.structure)} onClose={onClose} />
        <div>
          <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Montant</label>
          <input
            type="number"
            min="1"
            inputMode="numeric"
            autoFocus
            value={amountInput}
            onChange={e => { setAmountInput(e.target.value); setError(null); }}
            className={`${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none font-mono`}
            placeholder="Ex : 12"
          />
        </div>
        {coins.length > 1 && (
          <div>
            <label className={`text-[10px] ${t.textMuted} uppercase block mb-1`}>Pièce</label>
            <div className="grid grid-cols-3 gap-1.5">
              {coins.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { setCoinId(c.id); setError(null); }}
                  className={`rounded-lg border py-2 px-1 text-[10px] font-bold uppercase truncate transition-all ${coinId === c.id ? `${t.accentBg} ${t.accentBorder} ${t.accent}` : `${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.btnSecondaryText}`}`}
                >
                  {c.name || '?'}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className={`text-[10px] ${t.textMuted}`}>Dans la bourse : {have} {coin?.name}</p>
        {error && <p className="text-[11px] text-rose-400">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={amount <= 0} onClick={() => apply(-1)} className={`${btn} ${t.btnSecondaryBg} ${t.btnSecondaryText} border ${t.btnSecondaryBorder}`}>
            − Dépenser
          </button>
          <button type="button" disabled={amount <= 0} onClick={() => apply(1)} className={`${btn} bg-linear-to-b ${t.btnPrimaryFrom} ${t.btnPrimaryTo} ${t.btnPrimaryText} border ${t.btnPrimaryBorder}`}>
            + Ajouter
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Valeurs de défense et combat : en haut de l'onglet Capacités, et sur l'accueil si le MJ l'a choisi.
 * Rien n'est affiché si le système n'en a pas.
 */
export function HomebrewCombatValues({ data, onChange }: Omit<Props, 'helpPdfs'>) {
  const t = useThemeClasses();
  const [openCombat, setOpenCombat] = useState<string | null>(null);
  const { values } = data;
  const items = data.structure.combat;
  if (items.length === 0) return null;
  const open = items.find(c => c.id === openCombat);
  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl shadow-sm ${t.cardShadow} border-sky-400/22 bg-sky-500/4`;

  // 1 à 3 valeurs : affichage minimal, sans titre ; une seule valeur tient sur une ligne.
  const compact = items.length <= 3;
  const content = items.length === 1 ? (
    <button type="button" onClick={() => setOpenCombat(items[0].id)} className="w-full flex items-center gap-2 px-3 py-2.5 text-left active:scale-[0.99] transition-all">
      <Shield size={13} className="text-sky-400 shrink-0" />
      <span className={`flex-1 min-w-0 text-xs font-bold uppercase tracking-wider ${t.textPrimary} truncate`}>{items[0].name}</span>
      <span className="text-base font-extrabold font-mono text-emerald-500 leading-none">{combatTotal(data, items[0]).total}</span>
    </button>
  ) : (
    <div className={compact ? 'flex items-stretch divide-x divide-sky-400/20' : 'grid grid-cols-3 gap-1.5'}>
      {items.map(c => (
        <button
          key={c.id}
          type="button"
          onClick={() => setOpenCombat(c.id)}
          className={compact
            ? 'flex-1 min-w-0 flex items-center justify-center gap-2 px-2 py-2.5 active:scale-95 transition-all'
            : `rounded-xl border py-1.5 text-center transition-all active:scale-95 ${t.inputBg} ${t.cardBorder}`}
        >
          <span className={`text-[9px] ${t.textMuted} font-extrabold uppercase leading-none truncate ${compact ? '' : 'block px-1'}`}>{c.name}</span>
          <span className={`font-extrabold font-mono text-emerald-500 leading-none ${compact ? 'text-sm' : 'text-sm block mt-1'}`}>{combatTotal(data, c).total}</span>
        </button>
      ))}
    </div>
  );

  return (
    <section className={`${card} ${compact ? '' : 'p-3'}`}>
      {!compact && (
        <h4 className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`}>
          <Shield size={12} /> Défense et combat
        </h4>
      )}
      {content}
      {open && (
        <HomebrewDetailModal title={open.name || 'Valeur'} breakdown={combatTotal(data, open)} onClose={() => setOpenCombat(null)}>
          <DetailRow label="Base">
            <MiniNum label={`Base ${open.name}`} value={values.combat[open.id] ?? 0} onChange={v => onChange(setValue(data, 'combat', open.id, v))} />
          </DetailRow>
        </HomebrewDetailModal>
      )}
    </section>
  );
}

/**
 * Aide-mémoire du système : tout en bas de l'accueil de la fiche, si le MJ l'affiche.
 * Les documents PDF et les articles sont présentés dans deux blocs séparés.
 */
export function HomebrewHelpSection({ data, helpPdfs = [] }: Pick<Props, 'data' | 'helpPdfs'>) {
  const t = useThemeClasses();
  const [viewPdf, setViewPdf] = useState<HelpPdf | null>(null);
  const [openArticle, setOpenArticle] = useState<string | null>(null);
  const articles = data.structure.helpArticles ?? [];
  const show = homeBlocksOf(data.structure);
  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-3 shadow-sm ${t.cardShadow}`;
  const heading = `flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${t.textPrimary} mb-2.5`;
  const subheading = `flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider ${t.textMuted} mb-1.5`;

  if (!show.help || (helpPdfs.length === 0 && articles.length === 0)) return null;

  return (
    <>
      <section className={`${card} border-rose-400/25 bg-rose-500/5 space-y-3`}>
        <h4 className={`${heading} mb-0`}><BookOpen size={12} /> Aide-mémoire</h4>

        {helpPdfs.length > 0 && (
          <div>
            <h5 className={subheading}><FileText size={10} /> Documents</h5>
            <div className="grid grid-cols-1 tablet:grid-cols-2 gap-1.5">
              {helpPdfs.map(pdf => (
                <button
                  key={pdf.path}
                  type="button"
                  onClick={() => setViewPdf(pdf)}
                  className="w-full flex items-center gap-2 bg-rose-500/10 border border-rose-400/30 rounded-xl px-3 py-1.5 text-left active:scale-[0.99] transition-all"
                >
                  <FileText size={13} className="text-rose-300 shrink-0" />
                  <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{pdf.name || 'Aide-mémoire'}</span>
                  <span className="text-[10px] font-semibold text-rose-300 shrink-0">PDF</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {articles.length > 0 && (
          <div className={helpPdfs.length > 0 ? `pt-3 border-t ${t.cardBorder}` : ''}>
            <h5 className={subheading}><BookOpen size={10} /> Articles</h5>
            <div className="space-y-1.5">
              {articles.map(a => {
                const open = openArticle === a.id;
                const title = <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{a.name || 'Sans titre'}</span>;
                // Article sans texte : simple titre, rien à déplier.
                if (!a.body?.trim()) {
                  return <div key={a.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl flex px-3 py-1.5`}>{title}</div>;
                }
                return (
                  <div key={a.id} className={`${t.inputBg} border ${t.cardBorder} rounded-xl`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenArticle(open ? null : a.id)}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-left"
                    >
                      {title}
                      <ChevronDown size={13} className={`${t.textMuted} shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <Collapse open={open}><p className={`px-3 pb-2 text-[11px] ${t.textSecondary} whitespace-pre-line`}>{a.body}</p></Collapse>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      {viewPdf && <HelpPdfViewer path={viewPdf.path} name={viewPdf.name || 'Aide-mémoire'} onClose={() => setViewPdf(null)} />}
    </>
  );
}

/** Accueil d'une fiche homebrew : défense et combat, valeurs spéciales, sauvegardes, bourse. */
export function HomebrewHomeSections({ data, onChange }: Omit<Props, 'helpPdfs'>) {
  const t = useThemeClasses();
  const [editingSave, setEditingSave] = useState<string | null>(null);
  const { structure, values } = data;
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
              const openModal = () => setEditingSave(sv.id);
              if (display !== 'roll') {
                const track = saveTrack(data, sv);
                return (
                  <GaugeTrack
                    key={sv.id}
                    label={sv.name}
                    current={track.current}
                    max={track.max}
                    display={display}
                    onSetCurrent={current => onChange(setSaveTrack(data, sv, { current }))}
                    onLabelClick={openModal}
                  />
                );
              }
              return (
                <div key={sv.id} className={`flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-1.5`}>
                  {structure.proficiency && (
                    <input type="checkbox" aria-label={`Maîtrise ${sv.name}`} checked={v.prof} onChange={e => onChange(setValue(data, 'saves', sv.id, { ...v, prof: e.target.checked }))} />
                  )}
                  <button type="button" onClick={openModal} className="flex-1 min-w-0 flex items-center gap-2 text-left">
                    <span className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{sv.name}</span>
                    <span className="text-xs font-bold font-mono text-emerald-500">{signed(bd.total)}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {/* Fenêtre de la sauvegarde touchée : calcul, bonus du joueur, maximum si non calculé. */}
          {(() => {
            const sv = structure.saves.find(x => x.id === editingSave);
            if (!sv) return null;
            const v = values.saves[sv.id] ?? { bonus: 0, prof: false };
            const tracked = (sv.display ?? 'roll') !== 'roll';
            // Cases / compteur non reliés : seul le maximum se règle (pas de calcul).
            const fixedMax = tracked && !saveIsComputed(structure, sv);
            const max = saveTrack(data, sv).max;
            return (
              <HomebrewDetailModal
                title={sv.name || 'Sauvegarde'}
                breakdown={fixedMax ? { total: max, parts: [] } : rollTotal(data, sv, 'saves')}
                signedTotal={!tracked}
                onClose={() => setEditingSave(null)}
              >
                {fixedMax ? (
                  <DetailRow label="Maximum">
                    <MiniNum label={`Maximum ${sv.name}`} min={0} max={30} value={max} onChange={m => onChange(setSaveTrack(data, sv, { max: m }))} />
                  </DetailRow>
                ) : (
                  <DetailRow label="Bonus">
                    <MiniNum label={`Bonus ${sv.name}`} value={v.bonus} onChange={b => onChange(setValue(data, 'saves', sv.id, { ...v, bonus: b }))} />
                  </DetailRow>
                )}
              </HomebrewDetailModal>
            );
          })()}
        </section>
      )}

      {show.currencies && <HomebrewPurse data={data} onChange={onChange} />}
    </>
  );
}
