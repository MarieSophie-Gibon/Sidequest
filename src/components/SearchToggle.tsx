import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useThemeClasses } from '../contexts/AppSettingsContext';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Libellé du bouton (accessibilité), ex. « Rechercher une compétence ». */
  label?: string;
  /** Champ déplié d'emblée (sans prendre le focus, pour ne pas ouvrir le clavier sur mobile) ; la croix le vide sans le replier. */
  defaultOpen?: boolean;
}

/**
 * Bouton loupe qui se déplie en champ de recherche (en-tête d'une liste).
 * La croix vide la recherche et replie le champ.
 */
export function SearchToggle({ value, onChange, placeholder = 'Rechercher…', label = 'Rechercher', defaultOpen = false }: Props) {
  const t = useThemeClasses();
  const [open, setOpen] = useState(defaultOpen || value !== '');
  // Focus seulement quand la personne vient de déplier le champ.
  const [focusOnOpen, setFocusOnOpen] = useState(false);

  /** Vide la recherche ; replie le champ, sauf s'il est déplié par défaut. */
  const close = () => {
    onChange('');
    if (!defaultOpen) { setOpen(false); setFocusOnOpen(false); }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => { setOpen(true); setFocusOnOpen(true); }}
        aria-label={label}
        title={label}
        className={`w-7 h-7 shrink-0 flex items-center justify-center rounded-xl border ${t.cardBg} ${t.cardBorder} ${t.accent} shadow-sm hover:brightness-110 active:scale-90 transition-all`}
      >
        <Search size={14} />
      </button>
    );
  }

  return (
    <div className={`flex items-center gap-1.5 flex-1 min-w-0 max-w-64 ml-auto rounded-xl border px-2 py-1 ${t.inputBg} ${t.accentBorder} shadow-sm ${focusOnOpen ? 'animate-dropdown origin-right' : ''}`}>
      <Search size={13} className={`${t.accent} shrink-0`} />
      <input
        autoFocus={focusOnOpen}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
        placeholder={placeholder}
        aria-label={label}
        className={`flex-1 min-w-0 bg-transparent text-xs normal-case tracking-normal font-medium ${t.inputText} placeholder:opacity-60 focus:outline-none [&::-webkit-search-cancel-button]:hidden`}
      />
      {(!defaultOpen || value !== '') && (
        <button
          type="button"
          onClick={close}
          aria-label={defaultOpen ? 'Effacer la recherche' : 'Fermer la recherche'}
          className={`${t.textMuted} hover:brightness-125 shrink-0`}
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
