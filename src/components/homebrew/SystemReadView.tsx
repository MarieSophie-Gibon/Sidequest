import { useState, type ReactNode } from 'react';
import { BookMarked, FileText } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { CollapsibleCard } from '../CollapsibleCard';
import { HelpPdfViewer } from './HelpPdfViewer';
import { avatarImageStyle } from '../../utils/avatarFrame';
import { helpPdfsOf } from '../../systems/homebrew/helpPdf';
import {
  bioFieldsOf, categoriesOf, featureTypesOf, hpConfigOf, identityFieldsOf, itemCategoriesOf, purseCoinsOf, purseModeOf,
  purseTitleOf, resourcesEnabled, restsEnabled, restsOf, SPELL_FIELD_LABELS, spellFieldsOf, spellModeOf,
} from '../../systems/homebrew/presets';
import type { GameSystemRecord, HelpPdf, HomebrewStructure } from '../../systems/homebrew/types';

const SPELL_MODE_LABELS = { slots: 'Emplacements (style D&D)', prepared: 'Sorts préparés (style Pathfinder)', free: 'Liste libre' } as const;
const DISPLAY_LABELS = { bar: 'barre', counter: 'compteur', boxes: 'cases' } as const;
const ATTACK_LABELS = { contact: 'Contact', distance: 'Distance', sort: 'Sort' } as const;

/**
 * Consultation d'un système reçu en lecture seule (joueur) : son contenu en texte, sans champs.
 * Les réglages de l'éditeur (éléments cochés, mise en page) ne sont pas montrés.
 */
export function SystemReadView({ system, structure: s }: { system: GameSystemRecord; structure: HomebrewStructure }) {
  const t = useThemeClasses();
  const [viewPdf, setViewPdf] = useState<HelpPdf | null>(null);
  const hint = `text-[10px] ${t.textMuted}`;
  const cat = categoriesOf(s);
  const hp = hpConfigOf(s);
  const purseMode = purseModeOf(s);
  const rests = restsOf(s);
  const statShort = (id: string | null | undefined) => {
    const stat = s.stats.find(x => x.id === id);
    return stat ? stat.short || stat.name : null;
  };
  const pdfs = helpPdfsOf(system);
  const articles = (s.helpArticles ?? []).filter(a => a.name.trim() || a.body.trim());

  /** Liste de pastilles (nom + précision facultative). */
  const chips = (items: { key: string; label: string; detail?: string | null }[], empty = 'Aucun élément.') => (
    items.length === 0 ? <p className={`${hint} italic`}>{empty}</p> : (
      <div className="flex flex-wrap gap-1.5">
        {items.map(i => (
          <span key={i.key} className={`${t.inputBg} border ${t.cardBorder} rounded-lg px-2 py-1 text-[11px] ${t.textPrimary}`}>
            {i.label || 'Sans nom'}{i.detail && <span className={`${t.textMuted} ml-1`}>· {i.detail}</span>}
          </span>
        ))}
      </div>
    )
  );
  /** Liste d'éléments avec une description sous le nom. */
  const described = (items: { key: string; label: string; detail?: string | null; text?: string | null }[]) => (
    <div className="space-y-1.5">
      {items.map(i => (
        <div key={i.key} className={`${t.inputBg} border ${t.cardBorder} rounded-lg px-2.5 py-1.5`}>
          <p className={`text-[11px] font-semibold ${t.textPrimary}`}>
            {i.label || 'Sans nom'}{i.detail && <span className={`font-normal ${t.textMuted} ml-1`}>· {i.detail}</span>}
          </p>
          {i.text?.trim() && <p className={`text-[11px] ${t.textSecondary} whitespace-pre-line mt-0.5`}>{i.text}</p>}
        </div>
      ))}
    </div>
  );
  const section = (title: string, body: ReactNode) => <CollapsibleCard nested title={title}>{body}</CollapsibleCard>;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pb-6 tab-grid">
      <CollapsibleCard title="Général" defaultOpen>
        <div className="flex gap-3 items-start">
          <div className={`w-28 h-20 shrink-0 rounded-2xl border ${t.cardBorder} ${t.inputBg} overflow-hidden flex items-center justify-center`}>
            {system.illustration_url
              ? <img src={system.illustration_url} alt="Illustration du système" className="w-full h-full object-cover" style={avatarImageStyle(system.illustration_frame)} />
              : <BookMarked size={26} className="text-emerald-300/70" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-sm font-bold ${t.textPrimary}`}>{system.name}</p>
            {system.description?.trim()
              ? <p className={`text-[11px] ${t.textSecondary} whitespace-pre-line mt-1`}>{system.description}</p>
              : <p className={`${hint} italic mt-1`}>Pas de description.</p>}
          </div>
        </div>
      </CollapsibleCard>

      {(pdfs.length > 0 || articles.length > 0) && (
        <CollapsibleCard title="Aide-mémoire">
          <div className="space-y-2">
            {pdfs.map(pdf => (
              <button key={pdf.path} type="button" onClick={() => setViewPdf(pdf)} className={`w-full flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-2.5 py-2 text-left`}>
                <FileText size={14} className="text-rose-300 shrink-0" />
                <span className={`flex-1 min-w-0 text-[11px] ${t.textPrimary} truncate`}>{pdf.name || 'aide-memoire.pdf'}</span>
                <span className={`text-[10px] font-semibold ${t.accent}`}>Voir</span>
              </button>
            ))}
            {articles.length > 0 && described(articles.map(a => ({ key: a.id, label: a.name, text: a.body })))}
          </div>
        </CollapsibleCard>
      )}
      {viewPdf && <HelpPdfViewer path={viewPdf.path} name={viewPdf.name || 'Aide-mémoire'} onClose={() => setViewPdf(null)} />}

      <h3 className={`tab-full pt-2 text-[10px] font-bold uppercase tracking-wider ${t.textMuted}`}>Contenu de la fiche</h3>

      {section('Identité', chips(identityFieldsOf(s).map(f => ({ key: f.id, label: f.name })), 'Aucun champ d’identité.'))}
      {cat.stats && section('Caractéristiques', chips(s.stats.map(x => ({ key: x.id, label: x.name, detail: x.short && x.short !== x.name ? x.short : null }))))}
      {cat.skills && section('Compétences', chips(s.skills.map(x => ({ key: x.id, label: x.name, detail: statShort(x.statId) }))))}
      {cat.saves && section('Sauvegardes', chips(s.saves.map(x => ({ key: x.id, label: x.name, detail: statShort(x.statId) }))))}
      {cat.specials && section('Valeurs spéciales', described(s.specials.map(x => ({ key: x.id, label: x.name, detail: x.type === 'checkbox' ? 'case à cocher' : null, text: x.description }))))}
      {hp.show && section('Points de vie', chips([{ key: 'hp', label: hp.name || 'PV', detail: DISPLAY_LABELS[hp.display] }]))}
      {cat.gauges && section('Jauges', chips(s.gauges.map(g => ({ key: g.id, label: g.name, detail: `max ${g.defaultMax}` }))))}
      {cat.combat && section('Défense et combat', chips(s.combat.map(x => ({ key: x.id, label: x.name, detail: statShort(x.statId) }))))}
      {cat.attacks && section('Attaques', chips(s.attacks.types.map(type => ({ key: type, label: ATTACK_LABELS[type] }))))}
      {s.sections.features && section('Capacités', described(featureTypesOf(s).map(f => ({ key: f.id, label: f.name, text: f.description }))))}
      {resourcesEnabled(s) && section('Ressources', chips((s.resources ?? []).filter(r => r.name.trim()).map(r => ({
        key: r.id,
        label: r.name,
        detail: [
          r.display === 'valued' ? (r.values ?? []).filter(Boolean).join(', ') || null : `${r.defaultMax} puces`,
          restsEnabled(s) ? rests.find(x => x.id === r.restId)?.name : null,
        ].filter(Boolean).join(' · ') || null,
      })), 'Aucune ressource prévue : chaque joueur ajoute les siennes.'))}
      {restsEnabled(s) && section('Repos', chips(rests.map(r => ({ key: r.id, label: r.name, detail: r.auto ? 'tout revient' : null }))))}
      {s.sections.spells && section('Sorts', (
        <div className="space-y-1.5">
          <p className={`text-[11px] ${t.textPrimary}`}>{SPELL_MODE_LABELS[spellModeOf(s)]}</p>
          {chips(spellFieldsOf(s).map(f => ({ key: f, label: SPELL_FIELD_LABELS[f] })), 'Nom, niveau, portée et description seulement.')}
        </div>
      ))}
      {s.sections.familiars && section('Familiers', (
        <p className={`text-[11px] ${t.textSecondary}`}>Nom, description, image et PV{s.familiarAbilities ? ', capacités / attaque' : ''}.</p>
      ))}
      {s.sections.inventory && section('Inventaire', chips(itemCategoriesOf(s).map(c => ({ key: c.id, label: c.name }))))}
      {purseMode !== 'none' && section(purseMode === 'simple' ? 'Bourse' : purseTitleOf(s), chips(purseCoinsOf(s).map(c => ({ key: c.id, label: c.name }))))}
      {s.sections.biography && section('Personnage', chips(bioFieldsOf(s).map(f => ({ key: f.id, label: f.name }))))}
    </div>
  );
}
