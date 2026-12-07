import { useState } from 'react';
import { AlertTriangle, Anchor, BookOpen, Heart, NotebookText, Sparkles, User, Zap, type LucideIcon } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import type { Biography } from '../../types/rpg.types';
import { bioFieldsOf } from '../../systems/homebrew/presets';
import { setBioText, type HomebrewData } from '../../systems/homebrew/sheet';
import type { HbBioColumn, HbBioField } from '../../systems/homebrew/types';
import { ModalActions, ModalHeader } from '../modals/ModalControls';

interface Props {
  data: HomebrewData;
  biography: Biography | null;
  /** Champ prédéfini : enregistré dans character_biography. */
  onSaveBiography: (fields: Partial<Record<HbBioColumn, string>>) => Promise<void>;
  /** Champ libre : enregistré dans la fiche (system_data). */
  onChange: (next: HomebrewData) => void;
  /** Fiche consultée par le MJ : lecture seule. */
  readOnly?: boolean;
}

const COLUMN_STYLE: Record<HbBioColumn, { icon: LucideIcon; color: string; placeholder: string }> = {
  backstory: { icon: BookOpen, color: 'text-indigo-400', placeholder: 'Le passé de ton personnage…' },
  traits_principaux: { icon: User, color: 'text-cyan-400', placeholder: 'Comment ton personnage se comporte-t-il ?' },
  defauts: { icon: AlertTriangle, color: 'text-rose-400', placeholder: 'Quelle est sa faiblesse ?' },
  description_physique: { icon: Heart, color: 'text-fuchsia-400', placeholder: 'Apparence, cicatrices, particularités…' },
  alignement: { icon: Zap, color: 'text-violet-400', placeholder: 'Ses valeurs morales…' },
  ideaux: { icon: Sparkles, color: 'text-amber-400', placeholder: 'En quoi croit-il ?' },
  liens: { icon: Anchor, color: 'text-emerald-400', placeholder: 'Qu’est-ce qui le retient ?' },
};
const CUSTOM_STYLE = { icon: NotebookText, color: 'text-sky-400', placeholder: 'À compléter…' };

/** Onglet Personnage d'une fiche homebrew : les champs choisis par le MJ, dans son ordre. */
export function HomebrewBiography({ data, biography, onSaveBiography, onChange, readOnly = false }: Props) {
  const t = useThemeClasses();
  const fields = bioFieldsOf(data.structure);
  const [editing, setEditing] = useState<HbBioField | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const valueOf = (f: HbBioField) => (f.column ? biography?.[f.column] : data.values.bio?.[f.id]) ?? '';
  const open = (f: HbBioField) => { if (readOnly) return; setEditing(f); setDraft(valueOf(f)); };
  const save = async () => {
    if (!editing) return;
    setSaving(true);
    if (editing.column) await onSaveBiography({ [editing.column]: draft });
    else onChange(setBioText(data, editing.id, draft));
    setSaving(false);
    setEditing(null);
  };

  if (fields.length === 0) {
    return <p className={`text-xs ${t.textMuted} italic text-center py-6`}>Ce système n’a pas de champ de personnage.</p>;
  }

  const card = `${t.cardBg} border ${t.cardBorder} rounded-2xl p-4 ${t.cardShadow} ${readOnly ? '' : 'cursor-pointer active:scale-[0.98]'} transition-transform`;

  return (
    <div className="space-y-3 pt-2">
      <div className="grid grid-cols-1 tablet:grid-cols-2 gap-2">
        {fields.map(f => {
          const style = f.column ? COLUMN_STYLE[f.column] : CUSTOM_STYLE;
          const Icon = style.icon;
          const value = valueOf(f);
          // Un long texte (histoire…) prend toute la largeur sur tablette.
          const wide = f.column === 'backstory' || value.length > 280;
          return (
            <div key={f.id} className={`${card} ${wide ? 'tablet:col-span-2' : ''}`} onClick={() => open(f)}>
              <div className="flex items-center gap-2 mb-2">
                <Icon size={14} className={style.color} />
                <span className={`text-xs font-semibold uppercase tracking-wide ${t.textMuted}`}>{f.name || 'Sans titre'}</span>
              </div>
              {value
                ? <p className={`text-sm ${t.textSecondary} leading-relaxed whitespace-pre-wrap`}>{value}</p>
                : <p className={`text-sm italic ${t.textMuted} opacity-50`}>{style.placeholder}</p>}
            </div>
          );
        })}
      </div>

      {editing && (
        <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`}>
          <form
            onSubmit={e => { e.preventDefault(); void save(); }}
            className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl animate-scaleUp h-[70dvh] max-h-[90vh] flex flex-col`}
          >
            <ModalHeader title={editing.name || 'Personnage'} onClose={() => setEditing(null)} />
            <textarea
              autoFocus
              value={draft}
              onChange={e => setDraft(e.target.value)}
              placeholder={(editing.column ? COLUMN_STYLE[editing.column] : CUSTOM_STYLE).placeholder}
              aria-label={editing.name}
              className={`flex-1 min-h-0 mt-4 ${t.inputBg} border ${t.inputBorder} ${t.inputText} rounded-xl p-2.5 w-full text-xs focus:outline-none resize-none`}
            />
            <ModalActions onCancel={() => setEditing(null)} saveType="submit" saveLabel={saving ? 'Sauvegarde…' : 'Sauvegarder'} />
          </form>
        </div>
      )}
    </div>
  );
}
