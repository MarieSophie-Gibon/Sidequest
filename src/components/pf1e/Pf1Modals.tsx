import { Fragment, useState } from 'react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { Plus, Trash2 } from 'lucide-react';
import type { CharacterStatKey, Item } from '../../types/rpg.types';
import { formatPf1Crit } from '../../systems/pf1e/equipment';
import type { Pf1Armor, Pf1Attack, Pf1Data, Pf1SaveKey, Pf1Size } from '../../systems/pf1e/types';
import { findPf1Class } from '../../systems/pf1e/data/classes';
import { abilityMod, baseAttackBonus, baseSave, SAVE_STAT, signed, STAT_KEYS, STAT_SHORT } from '../../systems/pf1e/rules';
import { PF1_HELP } from '../../systems/pf1e/help';
import { FieldLabel, NumField, Pf1Modal, TextField, Toggle } from './ui';
import { ConfirmDeleteModal, DeleteTriggerButton } from '../modals/ConfirmDeleteModal';
import { useInputClass } from './useInputClass';

const STAT_LABELS: Record<CharacterStatKey, string> = { str: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme' };
const SAVE_LABELS: Record<Pf1SaveKey, string> = { fort: 'Vigueur', ref: 'Réflexes', will: 'Volonté' };
const SAVE_KEYS: Pf1SaveKey[] = ['fort', 'ref', 'will'];

function SectionTitle({ children }: { children: string }) {
  const t = useThemeClasses();
  return <p className={`text-[10px] font-semibold ${t.textSecondary} uppercase tracking-wider pt-1`}>{children}</p>;
}

function StatSelect({ label, value, onChange, allowNone }: { label: string; value: CharacterStatKey | null; onChange: (v: CharacterStatKey | null) => void; allowNone?: boolean }) {
  const cls = useInputClass();
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <select value={value ?? ''} onChange={e => onChange((e.target.value || null) as CharacterStatKey | null)} className={cls}>
        {allowNone && <option value="">Aucune</option>}
        {STAT_KEYS.map(k => <option key={k} value={k}>{STAT_LABELS[k]}</option>)}
      </select>
    </div>
  );
}

/* ───────────────────────── Caractéristiques (ex-« Construction ») ───────────────────────── */

/** Fenêtre Caractéristiques : valeurs de base, ajustements raciaux, modificateur. */
export function Pf1StatsModal({ data, onSave, onClose }: {
  data: Pf1Data;
  onSave: (next: Pf1Data) => void;
  onClose: () => void;
}) {
  const t = useThemeClasses();
  const [draft, setDraft] = useState(data);
  const setScore = (field: 'baseScores' | 'racialMods', key: CharacterStatKey, v: number) =>
    setDraft(d => ({ ...d, [field]: { ...d[field], [key]: v } }));

  return (
    <Pf1Modal title="Caractéristiques" onClose={onClose} onSave={() => onSave(draft)}>
      <div className={`grid grid-cols-[1fr_4rem_4rem_2.5rem] gap-x-2 gap-y-1.5 items-center text-[10px] ${t.textMuted} uppercase font-semibold`}>
        <span />
        <span className="text-center">Base</span>
        <span className="text-center">Race</span>
        <span className="text-right">Mod</span>
        {STAT_KEYS.map(k => {
          const total = (draft.baseScores[k] ?? 10) + (draft.racialMods[k] ?? 0);
          return (
            <StatRow key={k} label={STAT_LABELS[k]} base={draft.baseScores[k] ?? 10} racial={draft.racialMods[k] ?? 0} total={total}
              onBase={v => setScore('baseScores', k, v)} onRacial={v => setScore('racialMods', k, v)} />
          );
        })}
      </div>
      <p className={`text-[10px] ${t.textMuted}`}>La classe, le niveau et la taille se règlent dans Identité.</p>
    </Pf1Modal>
  );
}

/**
 * Archétypes, dé de vie, rangs et taille Pathfinder, affichés dans la fenêtre Identité
 * (la classe elle-même est saisie au-dessus, avec le multiclassage).
 * BBA et sauvegardes de base se saisissent dans la fenêtre Défense.
 * Les changements sont enregistrés aussitôt (comme le reste de la fenêtre Identité).
 */
export function Pf1ClassAndSizeFields({ data, onChange }: {
  data: Pf1Data;
  onChange: (next: Pf1Data) => void;
}) {
  const t = useThemeClasses();
  const cls = useInputClass();
  const archetypes = data.archetypes ?? [];
  const setArchetypes = (next: string[]) => onChange({ ...data, archetypes: next });
  return (
    <div className="space-y-2">
      <div>
        <FieldLabel>Archétypes</FieldLabel>
        <div className="space-y-1.5">
          {archetypes.map((a, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                type="text"
                value={a}
                onChange={e => setArchetypes(archetypes.map((x, j) => (j === i ? e.target.value : x)))}
                className={cls}
              />
              <button
                type="button"
                onClick={() => setArchetypes(archetypes.filter((_, j) => j !== i))}
                className={`shrink-0 px-2.5 rounded-xl border ${t.inputBg} ${t.inputBorder} ${t.textMuted}`}
                aria-label="Retirer l'archétype"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setArchetypes([...archetypes, ''])}
            className={`w-full py-2 rounded-xl border border-dashed text-[10px] font-bold uppercase tracking-wider ${t.inputBorder} ${t.textMuted}`}
          >
            <Plus size={12} className="inline -mt-0.5 mr-1" />Ajouter un archétype
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Dé de vie (d…)" value={data.hitDie} min={4} max={12} onChange={v => onChange({ ...data, hitDie: v })} />
        <NumField label="Rangs / niveau" value={data.skillRanksPerLevel} min={0} max={10} onChange={v => onChange({ ...data, skillRanksPerLevel: v })} />
      </div>
      <div>
        <FieldLabel>Taille</FieldLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {([['P', 'Petite'], ['M', 'Moyenne'], ['G', 'Grande']] as [Pf1Size, string][]).map(([sz, l]) => (
            <Toggle key={sz} active={data.size === sz} onClick={() => onChange({ ...data, size: sz })}>{l}</Toggle>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, base, racial, total, onBase, onRacial }: { label: string; base: number; racial: number; total: number; onBase: (v: number) => void; onRacial: (v: number) => void }) {
  const t = useThemeClasses();
  return (
    <>
      <span className={`text-xs font-bold normal-case ${t.textPrimary}`}>{label}</span>
      <NumField value={base} min={1} max={40} onChange={onBase} />
      <NumField value={racial} min={-10} max={10} onChange={onRacial} />
      <span className={`text-xs font-mono font-bold text-right ${t.accent}`}>{signed(abilityMod(total))}</span>
    </>
  );
}

/* ───────────────────────── Défense : armure, bouclier, bonus divers ───────────────────────── */

function ArmorFields({ title, value, onChange, defaultName }: { title: string; value: Pf1Armor | null; onChange: (v: Pf1Armor | null) => void; defaultName: string }) {
  const cls = useInputClass();
  return (
    <>
      <div className="flex items-center justify-between">
        <SectionTitle>{title}</SectionTitle>
        <Toggle active={!!value} onClick={() => onChange(value ? null : { name: defaultName, bonus: 0, maxDex: null, checkPenalty: 0, spellFailure: 0 })}>
          {value ? 'Équipé' : 'Aucun'}
        </Toggle>
      </div>
      {value && (
        <>
          <TextField label="Nom" value={value.name} onChange={name => onChange({ ...value, name })} />
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Bonus CA" value={value.bonus} min={0} max={20} onChange={bonus => onChange({ ...value, bonus })} />
            <div>
              <FieldLabel>Dex max (vide = aucun)</FieldLabel>
              <input
                type="number"
                value={value.maxDex ?? ''}
                onChange={e => onChange({ ...value, maxDex: e.target.value === '' ? null : Math.trunc(Number(e.target.value)) })}
                className={`${cls} font-mono`}
              />
            </div>
            <NumField label="Malus d’armure" value={value.checkPenalty} min={-10} max={0} onChange={checkPenalty => onChange({ ...value, checkPenalty })} />
            <NumField label="Échec profane %" value={value.spellFailure} min={0} max={100} onChange={spellFailure => onChange({ ...value, spellFailure })} />
          </div>
        </>
      )}
    </>
  );
}

/** Armure ou bouclier équipé dans l'inventaire : il remplace la saisie manuelle. */
function InventoryArmorNote({ title, armor }: { title: string; armor: Pf1Armor }) {
  const t = useThemeClasses();
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <p className={`text-[11px] ${t.textSecondary}`}>
        <span className="font-bold">{armor.name}</span> · CA +{armor.bonus}
        {armor.maxDex !== null && ` · Dex max +${armor.maxDex}`}
        {armor.checkPenalty !== 0 && ` · malus ${armor.checkPenalty}`}
        {armor.spellFailure > 0 && ` · échec ${armor.spellFailure} %`}
      </p>
      <p className={`text-[10px] ${t.textMuted}`}>Équipé dans l’inventaire : modifie-le depuis l’inventaire.</p>
    </>
  );
}

export function Pf1DefenseModal({ data, level, fromInventory, onSave, onClose }: {
  data: Pf1Data; level: number; fromInventory?: { armor: Pf1Armor | null; shield: Pf1Armor | null };
  onSave: (next: Pf1Data) => void; onClose: () => void;
}) {
  // Sauvegardes de base saisies à la main ; pré-remplies avec l'ancien calcul si jamais saisies.
  // (Le BBA se règle depuis l'en-tête, fenêtre « BBA, initiative et vitesse ».)
  const [draft, setDraft] = useState<Pf1Data>(() => ({
    ...data,
    saveBase: data.saveBase ?? {
      fort: baseSave(data.goodSaves.includes('fort'), level),
      ref: baseSave(data.goodSaves.includes('ref'), level),
      will: baseSave(data.goodSaves.includes('will'), level),
    },
  }));
  const t = useThemeClasses();
  const setAc = (k: keyof Pf1Data['acMisc'], v: number) => setDraft(d => ({ ...d, acMisc: { ...d.acMisc, [k]: v } }));
  const setSave = (k: Pf1SaveKey, v: number) => setDraft(d => ({ ...d, saveMisc: { ...d.saveMisc, [k]: v } }));
  const setSaveBase = (k: Pf1SaveKey, v: number) => setDraft(d => ({ ...d, saveBase: { ...d.saveBase!, [k]: v } }));

  return (
    <Pf1Modal title="Défense" onClose={onClose} onSave={() => onSave(draft)}>
      {/* <SectionTitle>Jets de sauvegarde</SectionTitle> */}
      {/* Une ligne par sauvegarde : base (classes) + modificateur (calculé) + divers = total. */}
      <div className={`grid grid-cols-[4.5rem_1fr_2.5rem_1fr_2.5rem] gap-x-2 gap-y-1.5 items-center text-[9px] ${t.textMuted} uppercase font-semibold`}>
        <span />
        <span className="text-center">Base</span>
        <span className="text-center">Mod</span>
        <span className="text-center">Divers</span>
        <span className="text-right">Total</span>
        {SAVE_KEYS.map(k => {
          const stat = SAVE_STAT[k];
          const mod = abilityMod((draft.baseScores[stat] ?? 10) + (draft.racialMods[stat] ?? 0));
          const base = draft.saveBase?.[k] ?? 0;
          const misc = draft.saveMisc[k] ?? 0;
          return (
            <Fragment key={k}>
              <span className={`text-xs font-bold normal-case ${t.textPrimary} truncate`}>{SAVE_LABELS[k]}</span>
              <NumField value={base} min={0} max={30} onChange={v => setSaveBase(k, v)} />
              <span className={`text-xs font-mono font-bold text-center normal-case ${t.textSecondary}`} title={`Modificateur de ${STAT_SHORT[stat]}`}>
                {signed(mod)}
                <span className={`block text-[8px] font-semibold ${t.textMuted}`}>{STAT_SHORT[stat]}</span>
              </span>
              <NumField value={misc} onChange={v => setSave(k, v)} />
              <span className={`text-xs font-mono font-bold text-right ${t.accent}`}>{signed(base + mod + misc)}</span>
            </Fragment>
          );
        })}
      </div>
      {fromInventory?.armor
        ? <InventoryArmorNote title="Armure" armor={fromInventory.armor} />
        : <ArmorFields title="Armure" value={draft.armor} defaultName="Armure" onChange={armor => setDraft(d => ({ ...d, armor }))} />}
      {fromInventory?.shield
        ? <InventoryArmorNote title="Bouclier" armor={fromInventory.shield} />
        : <ArmorFields title="Bouclier" value={draft.shield} defaultName="Bouclier" onChange={shield => setDraft(d => ({ ...d, shield }))} />}
      <SectionTitle>Bonus à la CA</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Armure naturelle" value={draft.acMisc.natural} onChange={v => setAc('natural', v)} />
        <NumField label="Parade" value={draft.acMisc.deflection} onChange={v => setAc('deflection', v)} />
        <NumField label="Esquive" value={draft.acMisc.dodge} onChange={v => setAc('dodge', v)} />
        <NumField label="Divers" value={draft.acMisc.other} onChange={v => setAc('other', v)} />
      </div>
    </Pf1Modal>
  );
}

/** BBA, initiative et vitesse : caractéristiques principales, ouvertes depuis l'en-tête de la fiche. */
export function Pf1InitSpeedModal({ data, speed, dexMod, level, onSave, onClose }: {
  data: Pf1Data; speed: number; dexMod: number; level: number; onSave: (next: Pf1Data, speed: number) => void; onClose: () => void;
}) {
  const t = useThemeClasses();
  // BBA saisi à la main (toutes classes) ; pré-rempli avec l'ancien calcul s'il n'a jamais été saisi.
  const [bab, setBab] = useState(data.babBase ?? baseAttackBonus(data.bab, level));
  const [initMisc, setInitMisc] = useState(data.initiativeMisc);
  const [spd, setSpd] = useState(speed);
  return (
    <Pf1Modal title="BBA, initiative et vitesse" onClose={onClose} onSave={() => onSave({ ...data, babBase: bab, initiativeMisc: initMisc }, spd)}>
      <div className="grid grid-cols-3 gap-2">
        <NumField label="BBA" value={bab} min={0} max={30} onChange={setBab} />
        <NumField label="Init. (divers)" value={initMisc} onChange={setInitMisc} />
        <NumField label="Vitesse (m)" value={spd} min={0} max={60} onChange={setSpd} />
      </div>
      <p className={`text-[10px] ${t.textMuted}`}>BBA : total de toutes tes classes (tables de classe).</p>
      <p className={`text-[10px] ${t.textMuted}`}>
        Initiative = Dex <span className="font-mono">{signed(dexMod)}</span> + divers (Science de l’initiative +4…) = <span className={`font-mono font-bold ${t.accent}`}>{signed(dexMod + initMisc)}</span>
      </p>
    </Pf1Modal>
  );
}

/* ───────────────────────── Attaque ───────────────────────── */

export function Pf1AttackModal({ attack, weapons = [], onSave, onDelete, onClose }: {
  attack: Pf1Attack | null; weapons?: Item[]; onSave: (a: Pf1Attack) => void; onDelete: (id: string) => void; onClose: () => void;
}) {
  const t = useThemeClasses();
  const cls = useInputClass();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<Pf1Attack>(attack ?? {
    id: crypto.randomUUID(), name: '', attackStat: 'str', damageStat: 'str', damageDice: '1d8',
    enhancement: 0, attackMisc: 0, damageMisc: 0, critRange: '20', critMultiplier: 2, notes: '',
  });
  const set = <K extends keyof Pf1Attack>(k: K, v: Pf1Attack[K]) => setDraft(d => ({ ...d, [k]: v }));
  const linked = weapons.find(w => w.id === draft.itemId);
  const linkedStats = linked?.pf1?.kind === 'weapon' ? linked.pf1 : null;

  // Relier une arme : on reprend son nom, ses dégâts et son critique ; à distance, Dex au toucher et pas de Force aux dégâts.
  const link = (itemId: string) => {
    const item = weapons.find(w => w.id === itemId);
    const w = item?.pf1?.kind === 'weapon' ? item.pf1 : null;
    if (!item || !w) { setDraft(d => ({ ...d, itemId: undefined })); return; }
    setDraft(d => ({
      ...d,
      itemId,
      name: d.name.trim() && d.name !== linked?.name ? d.name : item.name,
      damageDice: w.damage || d.damageDice,
      critRange: w.critRange || '20',
      critMultiplier: w.critMultiplier,
      ...(w.weaponType === 'distance' ? { attackStat: 'dex' as const, damageStat: null } : {}),
    }));
  };

  return (
    <Pf1Modal title={attack ? 'Modifier l’attaque' : 'Nouvelle attaque'} onClose={onClose} onSave={() => {
      const stored: Pf1Attack = { ...draft };
      delete stored.weaponInfo;
      onSave({ ...stored, name: draft.name.trim() || 'Attaque' });
    }}>
      {weapons.length > 0 && (
        <div>
          <FieldLabel>Arme de l’inventaire</FieldLabel>
          <select value={draft.itemId ?? ''} onChange={e => link(e.target.value)} className={cls}>
            <option value="">Aucune (saisie libre)</option>
            {weapons.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
      )}
      <TextField label="Nom" value={draft.name} placeholder="Cimeterre" onChange={v => set('name', v)} />
      <div className="grid grid-cols-2 gap-2">
        <StatSelect label="Carac. au toucher" value={draft.attackStat} onChange={v => set('attackStat', v ?? 'str')} />
        <StatSelect label="Carac. aux dégâts" value={draft.damageStat} allowNone onChange={v => set('damageStat', v)} />
        {!linkedStats && <TextField label="Dés de dégâts" value={draft.damageDice} placeholder="1d6" onChange={v => set('damageDice', v)} />}
        <NumField label="Altération (+X)" value={draft.enhancement} min={0} max={10} onChange={v => set('enhancement', v)} />
        <NumField label="Toucher (divers)" value={draft.attackMisc} onChange={v => set('attackMisc', v)} />
        <NumField label="Dégâts (divers)" value={draft.damageMisc} onChange={v => set('damageMisc', v)} />
        {!linkedStats && <TextField label="Zone de critique" value={draft.critRange} placeholder="19-20" onChange={v => set('critRange', v)} />}
        {!linkedStats && <NumField label="Multiplicateur" value={draft.critMultiplier} min={2} max={5} onChange={v => set('critMultiplier', v)} />}
      </div>
      {linkedStats && (
        <p className={`text-[10px] ${t.textMuted}`}>
          Dégâts <span className="font-mono">{linkedStats.damage}</span> · critique <span className="font-mono">{formatPf1Crit(linkedStats.critRange, linkedStats.critMultiplier)}</span>
          {linkedStats.damageType && ` · ${linkedStats.damageType}`} : repris de l’arme, modifiables dans l’inventaire.
        </p>
      )}
      <div>
        <FieldLabel>Notes</FieldLabel>
        <textarea value={draft.notes ?? ''} onChange={e => set('notes', e.target.value)} rows={2} className={cls} placeholder="Ex. Danse du derviche : Dex au toucher et aux dégâts" />
      </div>
      <p className={`text-[10px] ${t.textMuted}`}>Attaque en finesse : choisis Dex au toucher. Danse du derviche : Dex aussi aux dégâts.</p>
      {attack && <DeleteTriggerButton onClick={() => setConfirmDelete(true)} />}
      {attack && confirmDelete && (
        <ConfirmDeleteModal
          title={`Supprimer l’attaque « ${attack.name || 'sans nom'} » ?`}
          onConfirm={() => onDelete(attack.id)}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </Pf1Modal>
  );
}

/* ───────────────────────── Réglages de magie ───────────────────────── */

export function Pf1MagicModal({ data, onSave, onClose }: { data: Pf1Data; onSave: (next: Pf1Data) => void; onClose: () => void }) {
  const t = useThemeClasses();
  const cls = useInputClass();
  const [draft, setDraft] = useState(data);
  const hasTable = !!findPf1Class(draft.classId)?.spellsPerDay;
  const [perDayText, setPerDayText] = useState(draft.spellsPerDayBase.map(v => (v === null ? '-' : String(v))).join(', '));

  const perDayPreview = perDayText.split(',').map(s => s.trim()).filter(Boolean)
    .map((s, lvl) => `Niv. ${lvl} : ${/^\d+$/.test(s) ? s : '—'}`).join(' · ');

  const save = () => {
    const spellsPerDayBase = hasTable ? draft.spellsPerDayBase : perDayText.split(',').map(s => s.trim()).filter(Boolean)
      .map(s => (/^\d+$/.test(s) ? Number(s) : null));
    onSave({ ...draft, spellsPerDayBase });
  };

  return (
    <Pf1Modal title="Magie" onClose={onClose} onSave={save}>
      <StatSelect label="Caractéristique d’incantation" value={draft.castingStat} allowNone onChange={v => setDraft(d => ({ ...d, castingStat: v }))} />
      {draft.castingStat && (
        <>
          <div>
            <FieldLabel>Type de lanceur</FieldLabel>
            <div className="grid grid-cols-2 gap-1">
              {([['prepared', 'Prépare ses sorts'], ['spontaneous', 'Spontané']] as const).map(([mode, label]) => {
                const active = (draft.castingMode ?? 'prepared') === mode;
                return (
                  <button key={mode} type="button" onClick={() => setDraft(d => ({ ...d, castingMode: mode }))}
                    className={`py-1.5 text-[11px] font-bold rounded-lg border transition-all ${active ? `${t.accentBg} ${t.accentBorder} ${t.accent}` : `${t.textMuted} ${t.cardBorder} hover:brightness-95`}`}>
                    {label}
                  </button>
                );
              })}
            </div>
            <p className={`text-[10px] ${t.textMuted} mt-1`}>
              {(draft.castingMode ?? 'prepared') === 'spontaneous'
                ? 'Barde, ensorceleur, oracle… : tu lances n’importe quel sort que tu connais, tant qu’il te reste un emplacement de son niveau.'
                : 'Magicien, prêtre, druide… : chaque jour, tu choisis dans ton grimoire les sorts que tu pourras lancer.'}
            </p>
          </div>
          {hasTable ? (
            <p className={`text-[10px] ${t.textMuted}`}>Sorts par jour calculés avec la table de classe et les sorts en bonus ({STAT_SHORT[draft.castingStat]}).</p>
          ) : (
            <div>
              <FieldLabel>Nombre de sorts / jour (niv. 0, 1, 2…)</FieldLabel>
              <input value={perDayText} onChange={e => setPerDayText(e.target.value)} placeholder="3, 1, -" className={`${cls} font-mono`} />
              {perDayPreview && <p className={`text-[10px] font-mono ${t.textSecondary} mt-1`}>{perDayPreview}</p>}
              {draft.castingMode === 'spontaneous' && (
                <p className={`text-[10px] ${t.textMuted} mt-1`}>
                  Si le niveau 0 est à volonté, mets « - » en premier (ex. « -, 3 »).
                </p>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Bonus de concentration" value={draft.concentrationMisc} onChange={v => setDraft(d => ({ ...d, concentrationMisc: v }))} />
            <NumField label="Bonus sur la défensive" value={draft.defensiveCastingBonus} onChange={v => setDraft(d => ({ ...d, defensiveCastingBonus: v }))} />
          </div>
          <p className={`text-[10px] ${t.textMuted}`}>
            La concentration est déjà calculée (niveau de lanceur + caractéristique).
          </p>
        </>
      )}
    </Pf1Modal>
  );
}

/* ───────────────────────── Aide-mémoire ───────────────────────── */

export function Pf1HelpModal({ onClose }: { onClose: () => void }) {
  const t = useThemeClasses();
  const sections = PF1_HELP;
  const [active, setActive] = useState(sections[0].id);
  const section = sections.find(s => s.id === active) ?? sections[0];

  return (
    <Pf1Modal title="Aide-mémoire" onClose={onClose}>
      <div className="flex flex-wrap gap-1.5">
        {sections.map(s => <Toggle key={s.id} active={s.id === active} onClick={() => setActive(s.id)}>{s.label}</Toggle>)}
      </div>
      <div className="space-y-2">
        {section.entries.map(entry => (
          <div key={entry.title} className={`${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-2`}>
            <p className={`text-xs font-bold ${t.accent}`}>{entry.title}</p>
            <p className={`text-[11px] ${t.textSecondary} mt-0.5 leading-snug`}>{entry.text}</p>
          </div>
        ))}
      </div>
    </Pf1Modal>
  );
}
