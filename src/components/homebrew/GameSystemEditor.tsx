import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, BookMarked, Camera, Check, Copy, Crop, Download, Eye, FileText, LogOut, RefreshCw, Save, Share2, Trash2, Upload, UserRoundCog, UsersRound, X } from 'lucide-react';
import { HELP_PDF_MAX_BYTES, HELP_PDF_MAX_COUNT, helpPdfsOf } from '../../systems/homebrew/helpPdf';
import { HelpPdfViewer } from './HelpPdfViewer';
import { AvatarFrameEditor } from '../modals/AvatarFrameEditor';
import { ConfirmDeleteModal } from '../modals/ConfirmDeleteModal';
import { avatarImageStyle, isDefaultAvatarFrame, type AvatarFrame } from '../../utils/avatarFrame';
import { prepareIllustration } from '../../utils/illustration';
import { exportSystem, systemFileName } from '../../systems/homebrew/exchange';
import { DEFAULT_SAVE_MAX, saveIsComputed } from '../../systems/homebrew/sheet';
import { formatShareCode } from '../../utils/shareCode';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import type { GameSystemRecord, SystemEditor, SystemRole, HelpPdf, HbAttackType, HbBioField, HbFeatureTerm, HbFeatureType, HbGaugeDisplay, HbGaugePlacement, HbHelpArticle, HbHpConfig, HbSaveDisplay, HbItemCategory, HbRest, HbRestGain, HbCategoryKey, HbModifierRule, HbSections, HbSpecial, HomebrewStructure } from '../../systems/homebrew/types';
import { BIO_COLUMN_FIELDS, bioFieldsOf, categoriesOf, hpConfigOf, newId, removeSpecial, removeStat, SPECIAL_CATALOG, toggleCategory, prefillDnd, setBaseBonus, BASE_BONUS_FREE, identityFieldsOf, setIdentityFields, DEFAULT_IDENTITY_FIELDS, featureTypesOf, featuresTabShown, HOME_BLOCK_KEYS, HOME_BLOCK_LABELS, homeBlocksOf, migrateLegacyPowers, resourcesEnabled, restsOf, restsEnabled, SPELL_FIELD_KEYS, SPELL_FIELD_LABELS, spellFieldsOf, spellModeOf, itemCategoriesOf, purseModeOf, setPurseMode } from '../../systems/homebrew/presets';
import { CollapsibleCard } from '../CollapsibleCard';
import { SystemReadView } from './SystemReadView';
import { ModalHeader } from '../modals/ModalControls';
import { ListEditor } from './ListEditor';
import { HbSelect, MiniNum } from './ui';

interface Props {
  system: GameSystemRecord;
  /** owner = créateur ; editor = co-MJ (modifie l'original) ; reader = copie reçue, en lecture seule. */
  role: SystemRole;
  /** Noms des personnages de l'utilisateur rattachés à ce système (supprimés avec la copie d'un joueur). */
  attachedCharacters?: string[];
  onSave: (fields: { name: string; description: string | null; structure: HomebrewStructure }) => Promise<boolean>;
  /** Créateur / joueur : supprime le système (sa copie et ses personnages pour un joueur) ; co-MJ : ne plus le modifier. */
  onDelete: () => Promise<boolean>;
  /** Créateur : co-MJ du système, et retrait de l'un d'eux. */
  onFetchEditors: () => Promise<SystemEditor[]>;
  onRemoveEditor: (userId: string) => Promise<boolean>;
  /** Nouveau code de partage (l'ancien cesse de fonctionner). */
  onRegenerateCode: () => Promise<GameSystemRecord | null>;
  /** Joint ou remplace le PDF d'aide-mémoire (enregistré tout de suite). */
  onAddHelpPdfs: (files: File[]) => Promise<boolean>;
  onRemoveHelpPdf: (path: string) => Promise<boolean>;
  /** Illustration du système (enregistrée aussitôt) ; url null = la retirer. */
  onSetIllustration: (illustration: { url: string | null; frame: AvatarFrame | null }) => Promise<boolean>;
  /** Message d'erreur (fichier refusé…). */
  onError: (title: string, text: string) => void;
  /** Copie reçue dont l'original a changé depuis. */
  updateAvailable: boolean;
  /** Reprend la dernière version de l'original (fiches mises à jour) ; false si refusé. */
  onPullUpdate: () => Promise<boolean>;
  /** Créateur : code d'édition (la personne devient co-MJ) ou de transfert (elle devient propriétaire). */
  onCreateAccessCode: (kind: 'editor' | 'transfer') => Promise<string | null>;
  onClose: () => void;
  /** Augmente à chaque « précédent » du téléphone : même effet que le bouton retour de l'éditeur. */
  backSignal?: number;
  /** Création d'un héros en cours : nom du héros et création une fois le modèle configuré. */
  heroName?: string;
  onCreateHero?: (structure: HomebrewStructure) => Promise<void>;
}

const CATEGORY_LABELS: Record<HbCategoryKey, string> = {
  stats: 'Caractéristiques',
  skills: 'Compétences',
  saves: 'Sauvegardes',
  gauges: 'Jauges (Mana…)',
  combat: 'Défense et combat',
  specials: 'Valeurs spéciales',
  attacks: 'Attaques',
  currencies: 'Bourse',
};

/** Choix spécial du menu « Bonus de base au toucher ». */
const ADD_SPECIAL = '__add_special__';

const ATTACK_TYPES: { id: HbAttackType; label: string }[] = [
  { id: 'contact', label: 'Contact' },
  { id: 'distance', label: 'Distance' },
  { id: 'sort', label: 'Sort' },
];

/** Onglets et sections à cocher (le bloc-notes est toujours sur la fiche). */
const SECTION_LABELS: Record<Exclude<keyof HbSections, 'powers' | 'notes'>, string> = {
  features: 'Capacités',
  resources: 'Ressources',
  rests: 'Repos',
  spells: 'Sorts',
  inventory: 'Inventaire',
  familiars: 'Familiers',
  biography: 'Personnage',
};

/** Éditeur d'un système homebrew (lot 1) : général + structure de la fiche. */
export function GameSystemEditor({ system, role, attachedCharacters = [], onSave, onDelete, onFetchEditors, onRemoveEditor, onRegenerateCode, onAddHelpPdfs, onRemoveHelpPdf, onSetIllustration, onError, updateAvailable, onPullUpdate, onCreateAccessCode, onClose, backSignal = 0, heroName, onCreateHero }: Props) {
  const t = useThemeClasses();
  const [name, setName] = useState(system.name);
  const [description, setDescription] = useState(system.description ?? '');
  const [s, setS] = useState<HomebrewStructure>(() => migrateLegacyPowers(system.structure));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingHero, setSavingHero] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [illustrationBusy, setIllustrationBusy] = useState(false);
  const [framing, setFraming] = useState(false);
  const [confirmPull, setConfirmPull] = useState(false);
  const [pulling, setPulling] = useState(false);
  const readOnly = role === 'reader';
  const [shareOpen, setShareOpen] = useState(false);
  /** Co-MJ du système (créateur seulement) ; null = en chargement. */
  const [editors, setEditors] = useState<SystemEditor[] | null>(null);
  const [confirmRemoveEditor, setConfirmRemoveEditor] = useState<SystemEditor | null>(null);
  useEffect(() => {
    if (role !== 'owner') return;
    let cancelled = false;
    onFetchEditors().then(list => { if (!cancelled) setEditors(list); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, system.id]);
  const [viewPdf, setViewPdf] = useState<HelpPdf | null>(null);
  /** Chemin du PDF dont on confirme le retrait. */
  const [confirmRemovePdf, setConfirmRemovePdf] = useState<string | null>(null);

  // Absent tant que la migration des codes de partage n'est pas appliquée en base.
  const shareCode = system.share_code ? formatShareCode(system.share_code) : null;

  const copyCode = async () => {
    if (!shareCode) return;
    try {
      await navigator.clipboard.writeText(shareCode);
      setCodeCopied(true);
      window.setTimeout(() => setCodeCopied(false), 2000);
    } catch { /* presse-papiers indisponible : le code reste affiché */ }
  };

  /** Télécharge le système tel qu'il est dans l'éditeur (modifications non enregistrées comprises). */
  const downloadFile = () => {
    const file = exportSystem({ name: name.trim() || system.name, description: description.trim() || null, base: system.base, structure: s });
    const url = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = systemFileName(file.name);
    a.click();
    URL.revokeObjectURL(url);
  };

  const input = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2.5 py-1.5 text-xs w-full focus:outline-none`;
  const smallInput = `${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-lg px-2 py-1 text-[11px] focus:outline-none`;
  const label = `text-[10px] ${t.textMuted} uppercase font-semibold block mb-1`;
  const hint = `text-[10px] ${t.textMuted}`;

  const edit = (next: HomebrewStructure) => { if (readOnly) return; setS(next); setDirty(true); };
  const set = <K extends keyof HomebrewStructure>(key: K, value: HomebrewStructure[K]) => edit({ ...s, [key]: value });
  const cat = categoriesOf(s);
  const homeBlocks = homeBlocksOf(s);
  const purseMode = purseModeOf(s);
  const rests = restsOf(s);
  const hp = hpConfigOf(s);
  const gaugeDisplayOptions = (
    <>
      <option value="counter">Compteur (− / +)</option>
      <option value="boxes">Cases à cocher</option>
    </>
  );

  /** Ligne « PV : + [n] × niveau » d'un repos non automatique. */
  const gainRow = (labelText: string, gain: HbRestGain | undefined, onChange: (g: HbRestGain) => void, key: string) => (
    <div key={key} className={`flex items-center gap-2 text-[10px] ${t.textMuted}`}>
      <span className="w-20 truncate">{labelText}</span>
      <span>+</span>
      <input
        type="number"
        min={0}
        value={gain?.amount ?? 0}
        onChange={e => onChange({ amount: Math.max(0, Math.trunc(Number(e.target.value) || 0)), perLevel: gain?.perLevel ?? false })}
        className={`${smallInput} w-14 font-mono`}
      />
      <label className="flex items-center gap-1 cursor-pointer">
        <input type="checkbox" checked={gain?.perLevel ?? false} onChange={e => onChange({ amount: gain?.amount ?? 0, perLevel: e.target.checked })} />
        × niveau
      </label>
    </div>
  );
  const [specialsSignal, setSpecialsSignal] = useState(0);

  /** Bonus de base au toucher ; « Ajouter une valeur spéciale… » coche la catégorie et y fait défiler la page. */
  const chooseBaseBonus = (value: string) => {
    if (value === ADD_SPECIAL) {
      if (!cat.specials) edit(toggleCategory(s, 'specials', true));
      setSpecialsSignal(n => n + 1);
      window.setTimeout(() => document.getElementById('hb-specials')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      return;
    }
    edit(setBaseBonus(s, value || null));
  };
  const articleCount = s.helpArticles?.length ?? 0;
  const helpPdfs = helpPdfsOf(system);
  const helpSummary = [helpPdfs.length ? `${helpPdfs.length} PDF` : '', articleCount ? `${articleCount} article${articleCount > 1 ? 's' : ''}` : ''].filter(Boolean).join(' + ') || 'vide';
  const identityFields = identityFieldsOf(s);
  const bioFields = bioFieldsOf(s);
  const missingBio = BIO_COLUMN_FIELDS.filter(d => !bioFields.some(f => f.column === d.column));
  const missingIdentity = DEFAULT_IDENTITY_FIELDS.filter(d => !identityFields.some(f => f.column === d.column));
  const setCat = (key: HbCategoryKey, on: boolean) => edit(toggleCategory(s, key, on));
  /** Cases de la liste « Éléments de la fiche » : catégorie de valeurs, ou onglet / section. */
  const catCheck = (key: HbCategoryKey) => check(cat[key], v => setCat(key, v), CATEGORY_LABELS[key], key);
  const sectionCheck = (key: keyof typeof SECTION_LABELS) => check(
    key === 'resources' ? resourcesEnabled(s) : key === 'rests' ? restsEnabled(s) : !!s.sections[key],
    v => set('sections', { ...s.sections, [key]: v }), SECTION_LABELS[key], key,
  );

  /** Création d'un héros : enregistre le modèle, puis crée la fiche avec cette structure. */
  const createHero = async () => {
    if (!onCreateHero || !name.trim()) return;
    setSaving(true); setSavingHero(true);
    const ok = dirty ? await onSave({ name, description: description || null, structure: s }) : true;
    if (ok) { setDirty(false); await onCreateHero(s); }
    setSaving(false); setSavingHero(false);
  };

  const statSelect = (value: string | null, onChange: (v: string | null) => void) => (
    <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
      Reliée à
      <HbSelect value={value ?? ''} onChange={e => onChange(e.target.value || null)}>
        <option value="">Aucune</option>
        {s.stats.map(st => <option key={st.id} value={st.id}>{st.short || st.name}</option>)}
      </HbSelect>
    </label>
  );

  /** Description d'une valeur spéciale, affichée sous son nom sur la fiche. */
  const specialDescription = (sp: HbSpecial, onChange: (description: string) => void) => (
    <input
      value={sp.description ?? ''}
      maxLength={200}
      placeholder="Description (facultatif) : à quoi sert cette valeur…"
      aria-label={`Description de ${sp.name || 'la valeur'}`}
      onChange={e => onChange(e.target.value)}
      className={`${input} basis-full text-[11px]`}
    />
  );

  const check = (checked: boolean, onChange: (v: boolean) => void, text: ReactNode, key?: string) => (
    <label key={key} className={`flex items-center gap-2 text-[11px] ${t.textSecondary} cursor-pointer`}>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      {text}
    </label>
  );

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const ok = await onSave({ name, description: description || null, structure: s });
    setSaving(false);
    if (ok) {
      // Enregistré : retour à l'accueil (le message de réussite est affiché par l'appelant).
      setDirty(false);
      onClose();
    }
  };

  const leave = () => (dirty ? setConfirmLeave(true) : onClose());
  // « Précédent » du téléphone : comme le bouton retour (confirmation si modifications non enregistrées).
  const leaveRef = useRef(leave);
  useEffect(() => { leaveRef.current = leave; });
  useEffect(() => { if (backSignal > 0) leaveRef.current(); }, [backSignal]);

  const numberSpecials = s.specials.filter(sp => sp.type === 'number');
  const toggleCatalog = (kind: (typeof SPECIAL_CATALOG)[number]['kind'], on: boolean) => {
    if (on) {
      const def = SPECIAL_CATALOG.find(c => c.kind === kind)!;
      edit({ ...s, specials: [...s.specials, { id: kind, kind, name: def.name, type: def.type }] });
    } else {
      edit(removeSpecial(s, kind));
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Barre du haut */}
      <div className="flex items-center gap-2 pb-2 shrink-0">
        <button type="button" onClick={leave} className={`p-2 rounded-xl border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`} aria-label="Retour aux systèmes">
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className={`text-sm font-bold ${t.textPrimary} truncate`}>{name || 'Système sans nom'}</h2>
          {dirty && <p className={hint}>Modifications non enregistrées</p>}
        </div>
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className={`shrink-0 flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-[10px] font-bold uppercase tracking-wider ${t.accentBg} ${t.accentBorder} ${t.accent} active:scale-95 transition-all`}
        >
          <Share2 size={13} /> Partage
        </button>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          aria-label={role === 'editor' ? 'Ne plus être co-MJ' : 'Supprimer ce système'}
          title={role === 'editor' ? 'Ne plus être co-MJ' : 'Supprimer ce système'}
          className="shrink-0 p-2 rounded-xl border border-rose-400/40 bg-rose-500/12 text-rose-300 active:scale-95 transition-all"
        >
          {role === 'editor' ? <LogOut size={14} /> : <Trash2 size={14} />}
        </button>
      </div>

      {saving && (
        // Écran de chargement pendant l'enregistrement (modèle + fiches rattachées).
        <div role="status" aria-live="polite" className={`fixed inset-0 z-60 ${t.pageBg} flex flex-col items-center justify-center gap-4`}>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 rounded-full blur-3xl pointer-events-none" style={{ background: t.glow }} />
          <img src="/sidequest.svg" alt="" className="relative w-40 h-40 object-contain animate-loaderBlink" />
          <p className={`relative text-xs font-semibold ${t.textSecondary}`}>{savingHero ? 'Création du héros…' : 'Enregistrement du système…'}</p>
        </div>
      )}

      {onCreateHero && (
        <div className={`mb-2 rounded-xl border ${t.accentBorder} ${t.accentBg} px-3 py-2.5 space-y-2 shrink-0`}>
          <p className={`text-[11px] ${t.textPrimary}`}>
            <span className={`font-bold ${t.accent}`}>Étape 2 / 2</span> · Configure le modèle de « {heroName} » : coche les éléments de ton jeu, puis crée le héros.
          </p>
          <button
            type="button"
            onClick={createHero}
            disabled={saving || !name.trim()}
            className={`w-full py-2 rounded-xl border text-[11px] font-bold uppercase tracking-wider transition-all active:scale-95 disabled:opacity-40 bg-linear-to-b ${t.btnPrimaryFrom} ${t.btnPrimaryTo} ${t.btnPrimaryText} ${t.btnPrimaryBorder}`}
          >
            {saving ? 'Création…' : `Créer le héros avec ce modèle`}
          </button>
        </div>
      )}

      {confirmLeave && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100 shrink-0">
          <span>Quitter sans enregistrer ?</span>
          <span className="flex gap-3 font-semibold">
            <button type="button" onClick={() => setConfirmLeave(false)}>Rester</button>
            <button type="button" onClick={onClose} className="text-rose-300">Quitter</button>
          </span>
        </div>
      )}

      {updateAvailable && (
        <div className="mb-2 rounded-xl border border-sky-400/40 bg-sky-500/12 px-3 py-2.5 space-y-2 shrink-0">
          <p className="text-[11px] text-sky-100">
            <span className="font-bold text-sky-300">Nouvelle version disponible.</span> La personne qui t’a partagé ce système l’a modifié depuis.
          </p>
          {confirmPull ? (
            <div className="space-y-2">
              <p className="text-[11px] text-sky-100">
                Le système reprend la version de son créateur. Tes fiches sont mises à jour en gardant leurs valeurs.
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmPull(false)} disabled={pulling} className={`flex-1 py-1.5 rounded-lg border text-[11px] font-semibold ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}>Annuler</button>
                <button
                  type="button"
                  disabled={pulling}
                  onClick={async () => { setPulling(true); const ok = await onPullUpdate(); setPulling(false); if (ok) setConfirmPull(false); }}
                  className="flex-1 py-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 text-sky-200 text-[11px] font-bold disabled:opacity-40"
                >
                  {pulling ? 'Mise à jour…' : 'Mettre à jour'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={dirty}
              onClick={() => setConfirmPull(true)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-sky-400/50 bg-sky-500/20 text-sky-200 text-[11px] font-bold disabled:opacity-40"
            >
              <RefreshCw size={11} /> Mettre à jour
            </button>
          )}
          {dirty && !confirmPull && <p className="text-[10px] text-sky-200/80">Enregistre ou annule d’abord tes modifications en cours.</p>}
        </div>
      )}

      {readOnly && (
        <div className={`mb-2 flex items-start gap-2 rounded-xl border ${t.cardBorder} ${t.inputBg} px-3 py-2 text-[11px] ${t.textSecondary} shrink-0`}>
          <Eye size={13} className="shrink-0 mt-0.5" />
          <span>
            <span className={`font-bold ${t.textPrimary}`}>Lecture seule.</span> Ce système t’a été partagé : seuls son créateur et ses
            co-MJ le modifient, et tu reprends leurs changements avec « Mettre à jour ».
          </span>
        </div>
      )}

      {/* Joueur : consultation en texte, sans champs ni réglages de l’éditeur. */}
      {readOnly ? <SystemReadView system={system} structure={s} /> : (
      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pb-6 tab-grid">
        <CollapsibleCard title="Général" defaultOpen>
          <div className="space-y-2">
            <div>
              <span className={label}>Illustration</span>
              <div className="flex gap-3 items-center">
                <div className={`relative w-28 h-20 shrink-0 rounded-2xl border ${t.cardBorder} ${t.inputBg} overflow-hidden flex items-center justify-center cursor-pointer ${illustrationBusy ? 'opacity-50' : ''}`}>
                  {system.illustration_url ? (
                    <img src={system.illustration_url} alt="Illustration du système" className="w-full h-full object-cover" style={avatarImageStyle(system.illustration_frame)} />
                  ) : (
                    <BookMarked size={26} className="text-emerald-300/70" />
                  )}
                  <span className="absolute bottom-1 right-1 bg-black/55 text-white rounded-lg p-1"><Camera size={12} /></span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={illustrationBusy}
                    aria-label={system.illustration_url ? 'Changer l’illustration' : 'Ajouter une illustration'}
                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setIllustrationBusy(true);
                      const prepared = await prepareIllustration(file);
                      if ('error' in prepared) onError('Illustration', prepared.error);
                      // Nouvelle image : l'ancien cadrage ne s'applique plus.
                      else if (await onSetIllustration({ url: prepared.dataUrl, frame: null })) setFraming(false);
                      setIllustrationBusy(false);
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className={hint}>Affichée sur la carte du système, à l’accueil. Les personnes qui reçoivent le système la reçoivent aussi.</p>
                  {system.illustration_url && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                      <button type="button" onClick={() => setFraming(f => !f)} className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${t.accent} hover:opacity-80`}>
                        <Crop size={11} /> Cadrer
                      </button>
                      <button
                        type="button"
                        disabled={illustrationBusy}
                        onClick={async () => { setFraming(false); setIllustrationBusy(true); await onSetIllustration({ url: null, frame: null }); setIllustrationBusy(false); }}
                        className="text-[10px] font-bold uppercase tracking-wider text-rose-400 hover:text-rose-300 disabled:opacity-40"
                      >
                        Retirer
                      </button>
                    </div>
                  )}
                </div>
              </div>
              {framing && system.illustration_url && (
                <div className="mt-2">
                  <AvatarFrameEditor
                    src={system.illustration_url}
                    frame={system.illustration_frame}
                    onCancel={() => setFraming(false)}
                    onSave={async frame => {
                      if (await onSetIllustration({ url: system.illustration_url ?? null, frame: isDefaultAvatarFrame(frame) ? null : frame })) setFraming(false);
                    }}
                  />
                </div>
              )}
            </div>
            <div><span className={label}>Nom</span><input value={name} maxLength={80} onChange={e => { setName(e.target.value); setDirty(true); }} className={input} /></div>
            <div>
              <span className={label}>Description</span>
              <textarea value={description} maxLength={2000} onChange={e => { setDescription(e.target.value); setDirty(true); }} className={`${input} h-20 resize-none`} placeholder="Univers, ton, inspirations…" />
            </div>
          </div>
        </CollapsibleCard>

        <CollapsibleCard title={`Aide-mémoire (${helpSummary})`}>
          <div className="space-y-2">
            <span className={label}>PDF des règles</span>
            <p className={hint}>
              Joins les règles ou des annexes (PDF, {HELP_PDF_MAX_BYTES / 1024 / 1024} Mo au plus chacun, {HELP_PDF_MAX_COUNT} au plus) :
              ils s’ouvrent depuis l’aide-mémoire de chaque fiche de ce système. Les fichiers restent privés : seuls les co-MJ et les
              personnes qui ont reçu le système (par code) y ont accès. Ils ne sont pas inclus dans l’export JSON.
            </p>
            {helpPdfs.length === 0 ? (
              <p className={`text-[11px] ${t.textMuted} italic`}>Aucun PDF joint.</p>
            ) : (
              <div className="space-y-1.5">
                {helpPdfs.map(pdf => (
                  <div key={pdf.path} className={`flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-2.5 py-2`}>
                    <FileText size={14} className="text-rose-300 shrink-0" />
                    <span className={`flex-1 min-w-0 text-[11px] ${t.textPrimary} truncate`}>{pdf.name || 'aide-memoire.pdf'}</span>
                    <span className="flex items-center gap-3 text-[10px] font-semibold shrink-0">
                        <button type="button" onClick={() => setViewPdf(pdf)} className={t.accent}>Voir</button>
                        <button type="button" disabled={pdfBusy} onClick={() => setConfirmRemovePdf(pdf.path)} className="text-rose-300 disabled:opacity-40" aria-label={`Retirer ${pdf.name}`}>
                          <Trash2 size={12} />
                        </button>
                    </span>
                  </div>
                ))}
              </div>
            )}
            {helpPdfs.length < HELP_PDF_MAX_COUNT && (
              <label className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${pdfBusy ? 'opacity-40 pointer-events-none' : ''} ${t.accentBg} ${t.accentBorder} ${t.accent}`}>
                <Upload size={11} /> {pdfBusy ? 'Envoi…' : helpPdfs.length ? 'Ajouter des PDF' : 'Joindre des PDF'}
                <input
                  type="file"
                  // Pas de filtre « PDF » : sur Android (appli installée), il fait ouvrir Google Drive comme une appli à part,
                  // et SideQuest est relancée au retour (fichier perdu). Le type est vérifié après le choix (checkHelpPdf).
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    setPdfBusy(true);
                    try { await onAddHelpPdfs(files); } finally { setPdfBusy(false); }
                  }}
                />
              </label>
            )}
            <span className={`${label} pt-1`}>Articles</span>
            <p className={hint}>
              Fiches de règles courtes (un titre et un texte) consultables depuis chaque fiche, dans l’aide-mémoire.
              Contrairement au PDF, elles font partie du système : elles sont incluses dans l’export JSON et se mettent à jour
              sur tes fiches à l’enregistrement.
            </p>
            <ListEditor<HbHelpArticle>
              items={s.helpArticles ?? []}
              onChange={v => set('helpArticles', v)}
              createItem={() => ({ id: newId(), name: '', body: '' })}
              addLabel="Ajouter un article"
              placeholder="Titre (ex. Combat, Repos…)"
              emptyText="Aucun article."
              renderExtra={(item, update) => (
                <textarea
                  value={item.body}
                  maxLength={4000}
                  placeholder="Texte de l’article…"
                  aria-label={`Texte de ${item.name || 'l’article'}`}
                  onChange={e => update({ body: e.target.value })}
                  className={`${input} basis-full h-24 resize-y`}
                />
              )}
            />
          </div>
        </CollapsibleCard>
        {viewPdf && (
          <HelpPdfViewer path={viewPdf.path} name={viewPdf.name || 'Aide-mémoire'} onClose={() => setViewPdf(null)} />
        )}

        <CollapsibleCard title="Éléments de la fiche" defaultOpen>
          <div className="space-y-3">
            <p className={hint}>
              Coche ce qui existe dans ton jeu : chaque élément coché se règle dans sa section ci-dessous. Décoché, il disparaît
              de la fiche (son contenu est gardé si tu le recoches).
            </p>
            {([
              ['Caractéristiques et règles', [catCheck('stats'), catCheck('skills'), catCheck('saves'), catCheck('specials')]],
              ['Santé et combat', [check(hp.show, v => set('hp', { ...hp, show: v }), 'Points de vie', 'hp'), catCheck('gauges'), catCheck('combat'), catCheck('attacks')]],
              ['Capacités et magie', [sectionCheck('features'), sectionCheck('resources'), sectionCheck('rests'), sectionCheck('spells'), sectionCheck('familiars')]],
              ['Possessions', [sectionCheck('inventory'), check(purseMode !== 'none', v => edit(setPurseMode(s, v ? (s.currencyMode ?? 'coins') : 'none')), 'Bourse', 'purse')]],
              ['Récit', [sectionCheck('biography')]],
            ] as const).map(([title, items]) => (
              <div key={title}>
                <span className={label}>{title}</span>
                <div className="grid grid-cols-2 gap-1.5">{items}</div>
              </div>
            ))}
          </div>
        </CollapsibleCard>

        <CollapsibleCard nested title={`Identité (${identityFields.length})`}>
          <div className="space-y-2">
            <p className={hint}>Par défaut Race et Classe (style D&D) : renomme-les, supprime-les (jeu sans races…) ou ajoute tes propres champs.</p>
            <ListEditor
              items={identityFields}
              onChange={v => edit(setIdentityFields(s, v))}
              createItem={() => ({ id: newId(), name: '' })}
              addLabel="Ajouter un champ d’identité"
              placeholder="Divinité, Âge, Faction…"
              emptyText="Aucun champ d’identité : seul le nom du personnage est affiché."
            />
            {missingIdentity.length > 0 && (
              <button
                type="button"
                onClick={() => edit(setIdentityFields(s, [...missingIdentity, ...identityFields]))}
                className={`w-full py-1.5 rounded-xl border border-dashed ${t.cardBorder} text-[11px] font-semibold ${t.textSecondary}`}
              >
                Remettre {missingIdentity.map(f => f.name).join(' et ')} (style D&D)
              </button>
            )}
            {check(s.identity.showLevel, v => set('identity', { ...s.identity, showLevel: v }), 'Afficher le niveau')}
          </div>
        </CollapsibleCard>

        {cat.stats && <CollapsibleCard nested title={`Caractéristiques (${s.stats.length})`}>
          <div className="space-y-2.5">
          <label className={`flex items-center justify-between gap-2 text-[11px] ${t.textSecondary}`}>
            Modificateurs
            <HbSelect value={s.modifierRule ?? 'dnd'} onChange={e => set('modifierRule', e.target.value as HbModifierRule)}>
              <option value="dnd">D&D (10 = 0, 12 = +1, 8 = −1…)</option>
              <option value="libre">Libre (saisi par le joueur)</option>
              <option value="score">Score (la valeur s’ajoute telle quelle)</option>
            </HbSelect>
          </label>
          {s.stats.length === 0 && (
            <button type="button" onClick={() => edit(prefillDnd(s, 'stats'))} className={`w-full py-2 rounded-xl border ${t.accentBorder} ${t.accentBg} ${t.accent} text-[11px] font-bold`}>
              Ajouter les caractéristiques de D&D (FOR, DEX, CON, INT, SAG, CHA)
            </button>
          )}
          <ListEditor
            items={s.stats}
            onChange={v => set('stats', v)}
            onRemove={item => edit(removeStat(s, item.id))}
            createItem={() => ({ id: newId(), name: '', short: '', showMod: true })}
            addLabel="Ajouter une caractéristique"
            renderExtra={(item, update) => (
              <>
                <input value={item.short} maxLength={4} placeholder="ABR" onChange={e => update({ short: e.target.value.toUpperCase() })} className={`${smallInput} w-16 font-mono`} aria-label="Abréviation" />
                {check(item.showMod, v => update({ showMod: v }), 'Afficher le modificateur')}
              </>
            )}
          />
          </div>
        </CollapsibleCard>}

        {cat.skills && <CollapsibleCard nested title={`Compétences (${s.skills.length})`}>
          <div className="space-y-2">
            {check(s.proficiency, v => set('proficiency', v), 'Case de maîtrise sur les compétences et sauvegardes')}
            {s.skills.length === 0 && (
              <button type="button" onClick={() => edit(prefillDnd(s, 'skills'))} className={`w-full py-2 rounded-xl border ${t.accentBorder} ${t.accentBg} ${t.accent} text-[11px] font-bold`}>
                Ajouter les 18 compétences de D&D
              </button>
            )}
            <ListEditor
              items={s.skills}
              onChange={v => set('skills', v)}
              createItem={() => ({ id: newId(), name: '', statId: null })}
              addLabel="Ajouter une compétence"
              renderExtra={(item, update) => statSelect(item.statId, v => update({ statId: v }))}
            />
          </div>
        </CollapsibleCard>}

        {cat.saves && <CollapsibleCard nested title={`Sauvegardes (${s.saves.length})`}>
          <div className="space-y-2">
          {s.saves.length === 0 && (
            <button type="button" onClick={() => edit(prefillDnd(s, 'saves'))} className={`w-full py-2 rounded-xl border ${t.accentBorder} ${t.accentBg} ${t.accent} text-[11px] font-bold`}>
              Ajouter une sauvegarde par caractéristique
            </button>
          )}
          <ListEditor
            items={s.saves}
            onChange={v => set('saves', v)}
            createItem={() => ({ id: newId(), name: '', statId: null })}
            addLabel="Ajouter une sauvegarde"
            renderExtra={(item, update) => (
              <>
                {statSelect(item.statId, v => update({ statId: v }))}
                {cat.skills && s.skills.length > 0 && (
                  <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                    + bonus de
                    <HbSelect value={item.skillId ?? ''} onChange={e => update({ skillId: e.target.value || null })} className="max-w-32">
                      <option value="">Aucune</option>
                      {s.skills.map(sk => <option key={sk.id} value={sk.id}>{sk.name || 'Sans nom'}</option>)}
                    </HbSelect>
                  </label>
                )}
                <HbSelect
                  value={item.display ?? 'roll'}
                  onChange={e => {
                    const display = e.target.value as HbSaveDisplay;
                    update(display === 'roll' ? { display } : { display, defaultMax: item.defaultMax ?? DEFAULT_SAVE_MAX });
                  }}
                  aria-label="Affichage"
                >
                  <option value="roll">Jet (bonus calculé)</option>
                  {gaugeDisplayOptions}
                </HbSelect>
                {(item.display ?? 'roll') !== 'roll' && (saveIsComputed(s, item)
                  ? <span className={hint}>Max = total du jet</span>
                  : (
                  <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                    Max par défaut
                    <input type="number" min={0} max={30} value={item.defaultMax ?? DEFAULT_SAVE_MAX} onChange={e => update({ defaultMax: Math.max(0, Math.min(30, Math.trunc(Number(e.target.value) || 0))) })} className={`${smallInput} w-14 font-mono`} />
                  </label>
                ))}
              </>
            )}
          />
          <p className={hint}>« Compteur » ou « Cases » : la sauvegarde devient une valeur à suivre (actuel / max). Reliée à une caractéristique ou une compétence, son maximum est le total du jet ; sinon, c’est le « Max par défaut », que le joueur peut changer en touchant son nom. Pour une valeur à suivre comme l’état physique ou le mana, utilise plutôt une jauge (encart « Jauges »).</p>
          </div>
        </CollapsibleCard>}

        {cat.specials && <CollapsibleCard nested id="hb-specials" openSignal={specialsSignal} title={`Valeurs spéciales (${s.specials.length})`}>
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 gap-1.5">
              {SPECIAL_CATALOG.map(c => {
                const sp = s.specials.find(x => x.kind === c.kind);
                return (
                  <div key={c.kind} className="space-y-1">
                    {check(
                      !!sp,
                      v => toggleCatalog(c.kind, v),
                      <span>{c.name} <span className={hint}>({c.type === 'checkbox' ? 'case à cocher' : 'nombre'})</span></span>,
                    )}
                    {sp && <div className="pl-5">{specialDescription(sp, description => set('specials', s.specials.map(x => (x.id === sp.id ? { ...x, description } : x))))}</div>}
                  </div>
                );
              })}
            </div>
            <span className={label}>Valeurs personnalisées</span>
            <ListEditor<HbSpecial>
              items={s.specials.filter(sp => sp.kind === 'custom')}
              onChange={custom => set('specials', [...s.specials.filter(sp => sp.kind !== 'custom'), ...custom])}
              onRemove={item => edit(removeSpecial(s, item.id))}
              createItem={() => ({ id: newId(), kind: 'custom', name: '', type: 'number' })}
              addLabel="Ajouter une valeur personnalisée"
              emptyText="Aucune valeur personnalisée."
              renderExtra={(item, update) => (
                <>
                  <HbSelect value={item.type} onChange={e => update({ type: e.target.value as HbSpecial['type'] })}>
                    <option value="number">Nombre</option>
                    <option value="checkbox">Case à cocher</option>
                  </HbSelect>
                  {specialDescription(item, description => update({ description }))}
                </>
              )}
            />
          </div>
        </CollapsibleCard>}

        {hp.show && <CollapsibleCard nested title={`Points de vie : ${hp.name || 'PV'}`}>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                Nom
                <input value={hp.name} maxLength={20} placeholder="PV" onChange={e => set('hp', { ...hp, name: e.target.value })} className={`${smallInput} w-28`} />
              </label>
              <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                Affichage
                <HbSelect value={hp.display} onChange={e => set('hp', { ...hp, display: e.target.value as HbHpConfig['display'] })}>
                  <option value="bar">Barre (style D&D)</option>
                  {gaugeDisplayOptions}
                </HbSelect>
              </label>
            </div>
          </div>
        </CollapsibleCard>}

        {cat.gauges && <CollapsibleCard nested title={`Jauges (${s.gauges.length})`}>
          <div className="space-y-2">
            <p className={hint}>Valeurs en plus des PV (Mana, Stress, État mental…), dans l’en-tête de la fiche ou sur l’accueil juste en dessous, en compteur ou en cases (losanges, comme les emplacements de sorts). Le joueur peut changer le maximum en touchant le nom de la jauge.</p>
            <ListEditor
              items={s.gauges}
              onChange={v => set('gauges', v)}
              createItem={() => ({ id: newId(), name: '', defaultMax: 10, display: 'counter' as const })}
              addLabel="Ajouter une jauge"
              renderExtra={(item, update) => (
                <>
                  <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                    Max par défaut
                    <input type="number" min={0} value={item.defaultMax} onChange={e => update({ defaultMax: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })} className={`${smallInput} w-16 font-mono`} />
                  </label>
                  <HbSelect value={item.display ?? 'counter'} onChange={e => update({ display: e.target.value as HbGaugeDisplay })} aria-label="Affichage">
                    {gaugeDisplayOptions}
                  </HbSelect>
                  <HbSelect value={item.placement ?? 'header'} onChange={e => update({ placement: e.target.value as HbGaugePlacement })} aria-label="Emplacement">
                    <option value="header">Dans l’en-tête</option>
                    <option value="home">Sur l’accueil</option>
                  </HbSelect>
                </>
              )}
            />
          </div>
        </CollapsibleCard>}

        {cat.combat && <CollapsibleCard nested title={`Défense et combat (${s.combat.length})`}>
          <div className="space-y-2">
            <p className={hint}>Affichées en haut de l’onglet Capacités. Reliée à une caractéristique : la fiche affiche base + modificateur (ex. CA = 10 + mod. DEX).</p>
            <ListEditor
              items={s.combat}
              onChange={v => set('combat', v)}
              createItem={() => ({ id: newId(), name: '', statId: null })}
              addLabel="Ajouter une valeur"
              renderExtra={(item, update) => statSelect(item.statId, v => update({ statId: v }))}
            />
          </div>
        </CollapsibleCard>}

        {cat.attacks && <CollapsibleCard nested title="Attaques">
          <div className="space-y-2.5">


                <div className="flex flex-wrap gap-3">
                  {ATTACK_TYPES.map(at => check(
                    s.attacks.types.includes(at.id),
                    v => set('attacks', { ...s.attacks, types: v ? [...s.attacks.types, at.id] : s.attacks.types.filter(x => x !== at.id) }),
                    at.label,
                    at.id,
                  ))}
                </div>
                {s.sections.spells && s.attacks.types.includes('sort') && (
                  <p className={hint}>La section Sorts est activée : les attaques de sort seront dans l’onglet Sorts, pas dans les capacités.</p>
                )}
                <label className={`flex items-center gap-1.5 text-[11px] ${t.textSecondary}`}>
                  Bonus de base au toucher
                  <HbSelect value={s.attacks.baseBonusId ?? ''} onChange={e => chooseBaseBonus(e.target.value)} className="max-w-[60%]">
                    <option value="">Aucun</option>
                    <option value={BASE_BONUS_FREE}>Libre (saisi par le joueur)</option>
                    {cat.specials && numberSpecials.length > 0
                      ? <optgroup label="Valeurs spéciales">{numberSpecials.map(sp => <option key={sp.id} value={sp.id}>{sp.name || 'Sans nom'}</option>)}</optgroup>
                      : <option value={ADD_SPECIAL}>Ajouter une valeur spéciale…</option>}
                  </HbSelect>
                </label>
                <p className={hint}>
                  {s.attacks.baseBonusId === BASE_BONUS_FREE
                    ? 'Le joueur saisit lui-même son bonus de base sur sa fiche.'
                    : 'Une valeur spéciale (nombre) dont le joueur saisit la valeur sur sa fiche ; elle s’ajoute au toucher des attaques cochées « bonus de base ».'}
                </p>
                <p className={hint}>Chaque attaque a aussi ses DM (dés + caractéristique + divers).</p>


          </div>
        </CollapsibleCard>}

        {s.sections.features && <CollapsibleCard nested title="Capacités">
          <div className="space-y-3">
            <p className={hint}>
              Chaque capacité devient un groupe de l’onglet Capacités, où le joueur ajoute les siennes (nom et description).
              Ex. « Utilisation maîtrisée » : calcul 2 × Puissance + 1d8 ; le joueur y ajoute « Court-circuit ».
            </p>
            <ListEditor<HbFeatureType>
              items={featureTypesOf(s)}
              onChange={v => set('featureTypes', v)}
              createItem={(): HbFeatureType => ({ id: newId(), name: '' })}
              addLabel="Ajouter une capacité"
              placeholder="Nom de la capacité"
              emptyText="Aucune capacité : l’onglet Capacités n’aura pas de groupe."
              renderExtra={(item, update) => {
                const terms = item.terms ?? [];
                const sources = [
                  ...s.stats.map(st => ({ id: st.id, name: st.name || st.short || 'Caractéristique' })),
                  ...s.combat.map(c => ({ id: c.id, name: c.name || 'Valeur de combat' })),
                  ...(cat.skills ? s.skills.map(sk => ({ id: sk.id, name: sk.name || 'Compétence' })) : []),
                ];
                const setTerms = (next: HbFeatureTerm[]) => update({ terms: next.length > 0 ? next : undefined });
                const sourceName = (ref: string) => sources.find(src => src.id === ref)?.name ?? '?';
                // Aperçu lisible du jet : « 2 × Puissance + 1d8 ».
                const preview = [
                  ...terms.map(term => (term.factor === 1 ? sourceName(term.ref) : `${term.factor} × ${sourceName(term.ref)}`)),
                  ...(item.bonus?.trim() ? [item.bonus.trim().replace(/^\+\s*/, '')] : []),
                ].join(' + ');
                const showResources = resourcesEnabled(s) && (s.resources ?? []).length > 0;
                return (
                  <div className="w-full space-y-3 pt-1">
                    <div>
                      <span className={label}>Description</span>
                      <textarea
                        value={item.description ?? ''}
                        placeholder="Facultative : ce que fait la capacité, affiché en tête du groupe."
                        rows={2}
                        onChange={e => update({ description: e.target.value || undefined })}
                        className={`${input} resize-y`}
                      />
                    </div>

                    <div>
                      <span className={label}>Jet de la capacité</span>
                      <div className={`rounded-lg border ${t.cardBorder} p-2 space-y-1.5`}>
                        {terms.map((term, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <span className={`w-3 text-center text-xs ${t.textMuted}`}>{i > 0 ? '+' : ''}</span>
                            <MiniNum
                              value={term.factor}
                              label="Multiplicateur"
                              className="w-12"
                              onChange={v => setTerms(terms.map((x, j) => (j === i ? { ...x, factor: v } : x)))}
                            />
                            <span className={`text-xs ${t.textMuted}`}>×</span>
                            <HbSelect className="flex-1" value={term.ref} onChange={e => setTerms(terms.map((x, j) => (j === i ? { ...x, ref: e.target.value } : x)))} aria-label="Valeur reliée">
                              {sources.map(src => <option key={src.id} value={src.id}>{src.name}</option>)}
                            </HbSelect>
                            <button type="button" onClick={() => setTerms(terms.filter((_, j) => j !== i))} className={`p-1 ${t.textMuted} hover:text-rose-300`} aria-label="Retirer cette valeur"><Trash2 size={12} /></button>
                          </div>
                        ))}
                        {sources.length > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <span className={`w-3 text-center text-xs ${t.textMuted}`}>{terms.length > 0 ? '+' : ''}</span>
                            <HbSelect className="flex-1" value="" onChange={e => { if (e.target.value) setTerms([...terms, { ref: e.target.value, factor: 1 }]); }} aria-label="Ajouter une valeur au jet">
                              <option value="">{terms.length > 0 ? 'Ajouter une autre valeur…' : 'Ajouter une caractéristique, une compétence ou une valeur de combat…'}</option>
                              {s.stats.length > 0 && (
                                <optgroup label="Caractéristiques">
                                  {s.stats.map(st => <option key={st.id} value={st.id}>{st.name || st.short || 'Caractéristique'}</option>)}
                                </optgroup>
                              )}
                              {cat.skills && s.skills.length > 0 && (
                                <optgroup label="Compétences (total)">
                                  {s.skills.map(sk => <option key={sk.id} value={sk.id}>{sk.name || 'Compétence'}</option>)}
                                </optgroup>
                              )}
                              {s.combat.length > 0 && (
                                <optgroup label="Défense et combat">
                                  {s.combat.map(c => <option key={c.id} value={c.id}>{c.name || 'Valeur de combat'}</option>)}
                                </optgroup>
                              )}
                            </HbSelect>
                          </div>
                        ) : (
                          <p className={hint}>Crée d’abord des caractéristiques, des compétences ou des valeurs de combat pour les utiliser ici.</p>
                        )}
                        <div className="flex items-center gap-1.5">
                          <span className={`w-3 text-center text-xs ${t.textMuted}`}>+</span>
                          <input
                            value={item.bonus ?? ''}
                            placeholder="Bonus fixe ou dés (ex. 1d8)"
                            maxLength={30}
                            aria-label="Bonus"
                            onChange={e => update({ bonus: e.target.value || undefined })}
                            className={`${smallInput} flex-1 font-mono`}
                          />
                        </div>
                        <p className={`${hint} pt-1 border-t ${t.cardBorder}`}>
                          {preview ? <>Sur la fiche : <span className="font-mono font-semibold text-emerald-300">{preview}</span>, calculé avec les valeurs du personnage.</> : 'Facultatif : sans valeur ni bonus, aucun jet n’est affiché.'}
                        </p>
                      </div>
                    </div>

                    {showResources && (
                      <div>
                        <span className={label}>Ressource dépensée</span>
                        <HbSelect className="w-full" value={item.resourceId ?? ''} onChange={e => update({ resourceId: e.target.value || undefined })}>
                          <option value="">Aucune</option>
                          {(s.resources ?? []).map(r => <option key={r.id} value={r.id}>{r.name || 'Ressource'}</option>)}
                        </HbSelect>
                      </div>
                    )}
                  </div>
                );
              }}
            />
          </div>
        </CollapsibleCard>}

        {resourcesEnabled(s) && <CollapsibleCard nested title={`Ressources (${(s.resources ?? []).length})`}>
          <div className="space-y-2">
            <p className={hint}>Ressources présentes d’office sur chaque nouvelle fiche (Ki, Rage…). Le joueur coche une puce quand il l’utilise, et peut ajouter ses propres ressources.</p>
            <ListEditor
              items={s.resources ?? []}
              onChange={v => set('resources', v)}
              createItem={() => ({ id: newId(), name: '', defaultMax: 3, display: 'bullets' as const, restId: rests[0]?.id ?? null })}
              addLabel="Ajouter une ressource"
              emptyText="Aucune ressource prévue."
              renderExtra={(item, update) => {
                const display = item.display ?? 'bullets';
                const rest = rests.find(r => r.id === item.restId);
                return (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <HbSelect value={display} onChange={e => update({ display: e.target.value as 'bullets' | 'valued' })} aria-label="Affichage">
                        <option value="bullets">Puces</option>
                        <option value="valued">Puces avec valeur</option>
                      </HbSelect>
                      {display === 'bullets' && (
                        <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                          Nombre
                          <input type="number" min={1} max={30} value={item.defaultMax} onChange={e => update({ defaultMax: Math.max(1, Math.min(30, Math.trunc(Number(e.target.value) || 1))) })} className={`${smallInput} w-14 font-mono`} />
                        </label>
                      )}
                    </div>
                    {display === 'valued' && (
                      <label className={`block text-[10px] ${t.textMuted}`}>
                        Valeur de chaque puce, séparées par des virgules
                        <input
                          type="text"
                          value={(item.values ?? []).join(', ')}
                          placeholder="d8, d8, d10"
                          onChange={e => {
                            const values = e.target.value.split(',').map(v => v.trim());
                            update({ values, defaultMax: values.filter(Boolean).length });
                          }}
                          className={`${input} mt-0.5 font-mono`}
                        />
                      </label>
                    )}
                    {restsEnabled(s) && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                          Rechargée par
                          <HbSelect value={item.restId ?? ''} onChange={e => update({ restId: e.target.value || null })}>
                            <option value="">Aucun repos</option>
                            {rests.map(r => <option key={r.id} value={r.id}>{r.name || 'Repos'}</option>)}
                          </HbSelect>
                        </label>
                        {rest && !rest.auto && (
                          <label className={`flex items-center gap-1.5 text-[10px] ${t.textMuted}`}>
                            Récupère
                            <input
                              type="number"
                              min={0}
                              value={item.restAmount ?? ''}
                              placeholder="tout"
                              onChange={e => update({ restAmount: e.target.value === '' ? null : Math.max(0, Math.trunc(Number(e.target.value))) })}
                              className={`${smallInput} w-14 font-mono`}
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              }}
            />
          </div>
        </CollapsibleCard>}

        {restsEnabled(s) && <CollapsibleCard nested title={`Repos (${rests.length})`}>
          <div className="space-y-2">
            <p className={hint}>Un bouton par repos sur la fiche. « Recharge automatique » : PV et jauges reviennent au maximum. Sinon, indique ce que le repos rend (ex. 1 PV × niveau).</p>
            <ListEditor
              items={rests}
              onChange={v => set('rests', v)}
              createItem={(): HbRest => ({ id: newId(), name: '', auto: true })}
              addLabel="Ajouter un repos"
              emptyText="Aucun repos : décoche « Repos » dans les éléments de la fiche."
              renderExtra={(item, update) => (
                <div className="space-y-1.5">
                  {check(item.auto, v => update({ auto: v }), 'Recharge automatique (PV et jauges au max)')}
                  {!item.auto && (
                    <div className="space-y-1">
                      {hp.show && gainRow(hp.name || 'PV', item.hp, g => update({ hp: g }), 'hp')}
                      {s.gauges.map(gauge => gainRow(
                        gauge.name || 'Jauge',
                        item.gauges?.[gauge.id],
                        g => update({ gauges: { ...(item.gauges ?? {}), [gauge.id]: g } }),
                        gauge.id,
                      ))}
                    </div>
                  )}
                </div>
              )}
            />
          </div>
        </CollapsibleCard>}

        {s.sections.spells && <CollapsibleCard nested title="Sorts">
          <div className="space-y-2">
            <div>
              <span className={label}>Gestion des sorts</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([['slots', 'Emplacements', 'style D&D'], ['prepared', 'Préparés', 'style Pathfinder'], ['free', 'Libre', 'liste simple']] as const).map(([mode, title, sub]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => edit({ ...s, spellMode: mode, spellSlots: mode !== 'free' })}
                    className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold leading-tight transition-all ${spellModeOf(s) === mode ? `${t.accentBg} ${t.accentBorder} ${t.accent}` : `${t.inputBg} ${t.inputBorder} ${t.textMuted}`}`}
                  >
                    {title}<span className="block text-[8px] font-normal opacity-80">{sub}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className={label}>Champs d’un sort</span>
              <p className={`${hint} mb-1`}>Nom, niveau, portée et description sont toujours présents.</p>
              <div className="grid grid-cols-2 gap-1.5">
                {SPELL_FIELD_KEYS.map(f => check(
                  spellFieldsOf(s).includes(f),
                  v => set('spellFields', v ? [...spellFieldsOf(s), f] : spellFieldsOf(s).filter(x => x !== f)),
                  SPELL_FIELD_LABELS[f],
                  f,
                ))}
              </div>
            </div>
          </div>
        </CollapsibleCard>}

        {s.sections.familiars && <CollapsibleCard nested title="Familiers">
          {check(!!s.familiarAbilities, v => set('familiarAbilities', v), 'Capacités / attaque (en plus de nom, description, image, PV)')}
        </CollapsibleCard>}

        {s.sections.inventory && <CollapsibleCard nested title={`Catégories d’inventaire (${itemCategoriesOf(s).length})`}>
          <div className="space-y-2">
            <p className={hint}>Chaque objet a toujours nom, description, quantité et « équipé ». Coche les champs en plus pour chaque catégorie.</p>
            <ListEditor
              items={itemCategoriesOf(s)}
              onChange={v => set('itemCategories', v)}
              createItem={(): HbItemCategory => ({ id: newId(), name: '', fields: [] })}
              addLabel="Ajouter une catégorie"
              emptyText="Aucune catégorie."
              renderExtra={(item, update) => (
                <div className="flex gap-3">
                  {([['bonus', 'Bonus'], ['dm', 'DM (dégâts)']] as const).map(([f, l]) => check(
                    item.fields.includes(f),
                    v => update({ fields: v ? [...item.fields, f] : item.fields.filter(x => x !== f) }),
                    l,
                    f,
                  ))}
                </div>
              )}
            />
          </div>
        </CollapsibleCard>}

        {purseMode !== 'none' && <CollapsibleCard nested title={`Bourse : ${purseMode === 'simple' ? (s.currencies[0]?.name || 'devise unique') : `${s.currencies.length} pièce${s.currencies.length > 1 ? 's' : ''}`}`}>
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              {([['simple', 'Devise unique', 'ex. crédits'], ['coins', 'Plusieurs pièces', 'ex. po, pa, pc']] as const).map(([mode, title, sub]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => edit(setPurseMode(s, mode))}
                  className={`py-1.5 px-1 rounded-lg border text-[10px] font-semibold leading-tight transition-all ${purseMode === mode ? `${t.accentBg} ${t.accentBorder} ${t.accent}` : `${t.inputBg} ${t.inputBorder} ${t.textMuted}`}`}
                >
                  {title}<span className="block text-[8px] font-normal opacity-80">{sub}</span>
                </button>
              ))}
            </div>
            {purseMode === 'simple' && (
              <div>
                <span className={label}>Nom de la devise</span>
                <input
                  value={s.currencies[0]?.name ?? ''}
                  placeholder="Crédits, pièces d’or…"
                  maxLength={60}
                  onChange={e => set('currencies', [{ ...(s.currencies[0] ?? { id: newId() }), name: e.target.value }, ...s.currencies.slice(1)])}
                  className={input}
                />
              </div>
            )}
            {purseMode === 'coins' && (
              <>
                <div>
                  <span className={label}>Nom de la bourse</span>
                  <input value={s.currencyName ?? ''} placeholder="Bourse" maxLength={60} onChange={e => set('currencyName', e.target.value)} className={input} />
                </div>
                <div>
                  <span className={label}>Pièces</span>
                  <ListEditor
                    items={s.currencies}
                    onChange={v => set('currencies', v)}
                    createItem={() => ({ id: newId(), name: '' })}
                    addLabel="Ajouter une pièce"
                    placeholder="po, pa, pc…"
                    emptyText="Aucune pièce."
                  />
                </div>
              </>
            )}
            <p className={hint}>
              {s.sections.inventory
                ? 'Affiché en haut de l’onglet Inventaire (et sur l’accueil si tu coches « Bourse » dans Mise en page).'
                : 'Sans onglet Inventaire, l’argent est affiché sur l’accueil de la fiche.'}
            </p>
          </div>
        </CollapsibleCard>}

        {s.sections.biography && <CollapsibleCard nested title={`Personnage (${bioFields.length})`}>
          <div className="space-y-2">
            <p className={hint}>
              Champs de l’onglet Personnage, dans cet ordre. Par défaut : histoire, traits et défauts. Renomme-les,
              retire-les, remets un champ prédéfini ou crée tes propres champs (texte libre).
            </p>
            <ListEditor<HbBioField>
              items={bioFields}
              onChange={v => set('biographyFields', v)}
              createItem={() => ({ id: newId(), name: '' })}
              addLabel="Ajouter un champ libre"
              placeholder="Motivation, Secret, Contacts…"
              emptyText="Aucun champ : l’onglet Personnage est vide."
              renderExtra={item => (
                <span className={hint}>
                  {item.column ? `Champ prédéfini (${BIO_COLUMN_FIELDS.find(f => f.column === item.column)?.name})` : 'Champ libre'}
                </span>
              )}
            />
            {missingBio.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {missingBio.map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => set('biographyFields', [...bioFields, f])}
                    className={`px-2.5 py-1 rounded-lg border border-dashed ${t.cardBorder} text-[10px] font-semibold ${t.textSecondary}`}
                  >
                    + {f.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </CollapsibleCard>}

        <CollapsibleCard title="Mise en page">
          <div className="space-y-3">
            <div>
              <span className={label}>Page d’accueil de la fiche</span>
              <div className="grid grid-cols-2 gap-1.5">
                {HOME_BLOCK_KEYS.filter(key => key === 'help' || cat[key]).map(key => {
                  // Sans onglet Capacités, Défense et combat reste sur l'accueil (sinon il n'apparaîtrait nulle part).
                  // Sans onglet Inventaire, la bourse reste aussi sur l'accueil.
                  const forced = (key === 'combat' && !featuresTabShown(s)) || (key === 'currencies' && !s.sections.inventory);
                  return (
                    <label key={`home-${key}`} className={`flex items-center gap-2 text-[11px] ${t.textSecondary} ${forced ? 'opacity-60' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        checked={homeBlocks[key]}
                        disabled={forced}
                        onChange={e => set('homeBlocks', { ...(s.homeBlocks ?? {}), [key]: e.target.checked })}
                      />
                      {HOME_BLOCK_LABELS[key]}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </CollapsibleCard>

      </div>
      )}

      {confirmDelete && (
        <ConfirmDeleteModal
          title={role === 'editor' ? `Ne plus modifier « ${system.name} » ?` : `Supprimer le système « ${system.name} » ?`}
          confirmLabel={role === 'editor' ? 'Quitter' : undefined}
          onConfirm={async () => { const ok = await onDelete(); if (ok) onClose(); return ok; }}
          onCancel={() => setConfirmDelete(false)}
        >
          {role === 'owner' && <p>Ses PDF d’aide-mémoire sont supprimés, et ses co-MJ n’y ont plus accès. Les fiches créées avec ce système sont gardées, mais ne suivent plus ses modifications. Les joueurs qui l’ont reçu gardent leur version, qui ne se met plus à jour.</p>}
          {role === 'editor' && <p>Le système disparaît de ta liste. Tes fiches sont gardées, mais ne suivent plus ses modifications. Son créateur pourra te redonner un code d’édition.</p>}
          {role === 'reader' && (<>
            <p>Le système disparaît de ta liste (par exemple si tu quittes la table). Tu pourras le recevoir à nouveau avec son code.</p>
            {attachedCharacters.length > 0 && (
              <p className="font-semibold text-rose-300">
                {attachedCharacters.length > 1 ? 'Tes personnages rattachés sont aussi supprimés' : 'Ton personnage rattaché est aussi supprimé'} : {attachedCharacters.join(', ')}.
              </p>
            )}
          </>)}
        </ConfirmDeleteModal>
      )}
      {confirmRemoveEditor && (
        <ConfirmDeleteModal
          title={`Retirer ${confirmRemoveEditor.user_name || 'ce co-MJ'} ?`}
          confirmLabel="Retirer"
          onConfirm={async () => {
            const ok = await onRemoveEditor(confirmRemoveEditor.user_id);
            if (ok) setEditors(prev => (prev ?? []).filter(e => e.user_id !== confirmRemoveEditor.user_id));
            return ok;
          }}
          onCancel={() => setConfirmRemoveEditor(null)}
        >
          <p>Il ne pourra plus modifier ce système, qui disparaît de sa liste. Ses fiches sont gardées, mais ne suivent plus ses modifications.</p>
        </ConfirmDeleteModal>
      )}
      {(() => {
        const pdf = helpPdfs.find(p => p.path === confirmRemovePdf);
        return pdf && (
          <ConfirmDeleteModal
            title={`Retirer « ${pdf.name || 'ce PDF'} » ?`}
            confirmLabel="Retirer"
            onConfirm={async () => { setPdfBusy(true); const ok = await onRemoveHelpPdf(pdf.path); setPdfBusy(false); return ok; }}
            onCancel={() => setConfirmRemovePdf(null)}
          >
            <p>Le PDF disparaît de l’aide-mémoire de ce système et de ses fiches.</p>
          </ConfirmDeleteModal>
        );
      })()}


      {/* Barre du bas, toujours visible : enregistrer le système (absente en lecture seule). */}
      {!readOnly && <div className={`shrink-0 pt-2 border-t ${t.cardBorder}`} style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving || !name.trim()}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl border text-xs font-bold uppercase tracking-wider transition-all active:scale-95 disabled:opacity-40 bg-linear-to-b ${t.btnPrimaryFrom} ${t.btnPrimaryTo} ${t.btnPrimaryText} ${t.btnPrimaryBorder}`}
        >
          <Save size={14} /> {!name.trim() ? 'Nom du système requis' : dirty ? 'Enregistrer' : 'Aucune modification'}
        </button>
      </div>}

      {shareOpen && (
        // Partage et export : modale à part, ouverte depuis la barre du haut.
        <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`} onClick={() => setShareOpen(false)}>
          <div onClick={e => e.stopPropagation()} className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm max-h-[90dvh] flex flex-col gap-3 shadow-2xl animate-scaleUp`}>
            <ModalHeader title="Partage et export" onClose={() => setShareOpen(false)} />
            <div className="space-y-2.5 overflow-y-auto min-h-0 -mx-1 px-1">
              {readOnly ? (
                <p className={hint}>
                  {updateAvailable ? 'Une nouvelle version est disponible (bandeau en haut de l’éditeur).' : 'À jour avec la version de son créateur.'}{' '}
                  Pour en faire ta propre version modifiable, exporte-le en fichier puis importe-le (création d’un héros → Homebrew → Importer) :
                  elle ne suivra plus les changements du créateur.
                </p>
              ) : (<>
              <span className={`${label} flex items-center gap-1`}><Eye size={11} /> Joueurs (lecture seule)</span>
              <p className={hint}>
                Donne ce code aux joueurs : en le saisissant dans SideQuest (accueil → « J’ai un code »), chacun reçoit le système
                en lecture seule. Quand il est modifié, ils le mettent à jour d’un bouton (leurs fiches gardent leurs valeurs).
              </p>
              {shareCode ? (<>
              <div className="flex gap-2">
                <span className={`${t.inputBg} border ${t.inputBorder} ${t.textPrimary} rounded-lg px-2.5 py-1.5 flex-1 text-center text-base font-mono font-bold tracking-[0.2em] select-all`} aria-label="Code de partage du système">{shareCode}</span>
                <button type="button" onClick={copyCode} className={`shrink-0 flex items-center gap-1 px-2.5 rounded-lg border text-[10px] font-semibold ${t.accentBg} ${t.accentBorder} ${t.accent}`}>
                  {codeCopied ? <><Check size={11} /> Copié</> : <><Copy size={11} /> Copier</>}
                </button>
              </div>
              {role === 'owner' && (confirmRegenerate ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
                  <span>L’ancien code ne fonctionnera plus (les joueurs qui ont déjà le système le gardent).</span>
                  <span className="flex gap-3 font-semibold shrink-0">
                    <button type="button" onClick={() => setConfirmRegenerate(false)}>Annuler</button>
                    <button type="button" onClick={async () => { await onRegenerateCode(); setConfirmRegenerate(false); }} className="text-amber-300">Régénérer</button>
                  </span>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmRegenerate(true)} className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} text-[11px] font-semibold ${t.textSecondary}`}>
                  <RefreshCw size={11} /> Régénérer le code (révoquer l’ancien)
                </button>
              ))}
              </>) : (
                <p className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
                  Code de partage indisponible pour l’instant (mise à jour de la base en attente).
                </p>
              )}
              {role === 'editor' && (
                <p className={hint}>Tu es co-MJ de ce système : tes modifications sont proposées à tous les joueurs qui l’ont reçu.</p>
              )}
              {role === 'owner' && (
                <div className={`pt-2 border-t ${t.cardBorder} space-y-2`}>
                  <span className={`${label} flex items-center gap-1`}><UsersRound size={11} /> Co-MJ (modification)</span>
                  <p className={hint}>
                    Un autre MJ doit pouvoir modifier ce système ? Donne-lui un code d’édition : il modifie alors ce système
                    directement, et ses changements sont proposés aux joueurs comme les tiens. Seul toi peux le supprimer,
                    gérer les co-MJ ou le transférer.
                  </p>
                  {editors && editors.length > 0 && (
                    <div className="space-y-1.5">
                      {editors.map(ed => (
                        <div key={ed.user_id} className={`flex items-center gap-2 ${t.inputBg} border ${t.cardBorder} rounded-xl px-2.5 py-1.5`}>
                          <UserRoundCog size={13} className={`${t.textMuted} shrink-0`} />
                          <span className={`flex-1 min-w-0 text-[11px] ${t.textPrimary} truncate`}>{ed.user_name || 'Co-MJ'}</span>
                          <button type="button" onClick={() => setConfirmRemoveEditor(ed)} aria-label={`Retirer ${ed.user_name || 'ce co-MJ'}`} className="text-rose-300 shrink-0">
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <AccessCodeButton
                    label="Créer un code d’édition"
                    note="Valable 7 jours, une seule fois. Ne le donne qu’au MJ qui doit modifier le système."
                    onCreate={async () => {
                      const code = await onCreateAccessCode('editor');
                      // Le nouveau co-MJ apparaîtra à la prochaine ouverture ; on rafraîchit déjà la liste.
                      if (code) onFetchEditors().then(setEditors);
                      return code;
                    }}
                  />
                </div>
              )}
              {role === 'owner' && (
                <div className={`pt-2 border-t ${t.cardBorder} space-y-2`}>
                  <span className={`${label} flex items-center gap-1`}><UserRoundCog size={11} /> Transférer ce système</span>
                  <p className={hint}>
                    Avec un code de transfert, la personne qui le saisit devient créatrice du système et tu en deviens co-MJ :
                    tu peux toujours le modifier, et tes fiches restent rattachées. Les joueurs qui l’ont reçu restent reliés.
                    Si elle en avait une copie, celle-ci est fusionnée (ses fiches passent sur le système).
                  </p>
                  <AccessCodeButton
                    label="Créer un code de transfert"
                    note="Valable 7 jours, une seule fois. Ne le donne qu’à la personne qui doit reprendre le système."
                    onCreate={() => onCreateAccessCode('transfer')}
                  />
                </div>
              )}
              </>)}
              <button type="button" onClick={downloadFile} className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} text-[11px] font-semibold ${t.textSecondary}`}>
                <Download size={11} /> Exporter en fichier (.json)
              </button>
              <p className={hint}>Le fichier se réimporte depuis « Créer un nouvel aventurier » → Homebrew → Importer.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Bouton qui crée un code à usage unique (co-MJ, transfert), puis l'affiche avec « Copier ». */
function AccessCodeButton({ label, note, onCreate }: { label: string; note: string; onCreate: () => Promise<string | null> }) {
  const t = useThemeClasses();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  if (code) {
    return (
      <>
        <div className="flex gap-2">
          <span className={`${t.inputBg} border ${t.inputBorder} ${t.textPrimary} rounded-lg px-2.5 py-1.5 flex-1 text-center text-base font-mono font-bold tracking-[0.2em] select-all`} aria-label={label}>{code}</span>
          <button
            type="button"
            onClick={async () => { try { await navigator.clipboard.writeText(code); setCopied(true); } catch { /* copie manuelle */ } }}
            className={`shrink-0 flex items-center gap-1 px-2.5 rounded-lg border text-[10px] font-semibold ${t.btnSecondaryBg} ${t.btnSecondaryBorder} ${t.textSecondary}`}
          >
            {copied ? <><Check size={11} /> Copié</> : <><Copy size={11} /> Copier</>}
          </button>
        </div>
        <p className="text-[10px] text-amber-200/90">{note}</p>
      </>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const created = await onCreate();
        setBusy(false);
        if (created) { setCode(formatShareCode(created)); setCopied(false); }
      }}
      className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border ${t.btnSecondaryBg} ${t.btnSecondaryBorder} text-[11px] font-semibold ${t.textSecondary} disabled:opacity-40`}
    >
      <UserRoundCog size={11} /> {busy ? 'Création…' : label}
    </button>
  );
}
