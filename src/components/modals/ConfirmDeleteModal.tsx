import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';

interface Props {
  /** Ce qui est supprimé, ex. « Supprimer Arwen ? ». */
  title: string;
  /** Conséquences de la suppression (ce qui disparaît avec). */
  children?: ReactNode;
  /** Libellé du bouton de confirmation. */
  confirmLabel?: string;
  /** Rappel « Cette action est irréversible. » (à masquer pour un simple retrait). */
  irreversible?: boolean;
  /** Suppression ; renvoyer false garde la fenêtre ouverte (échec). */
  onConfirm: () => unknown | Promise<unknown>;
  onCancel: () => void;
}

/**
 * Confirmation de suppression, commune à toute l'app : même fenêtre, mêmes boutons.
 * Affichée par-dessus tout (portail), y compris au-dessus d'une autre fenêtre ou de la visionneuse.
 */
export function ConfirmDeleteModal({ title, children, confirmLabel = 'Supprimer', irreversible = true, onConfirm, onCancel }: Props) {
  const t = useThemeClasses();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    const result = await onConfirm();
    setBusy(false);
    if (result !== false) onCancel();
  };

  return createPortal(
    <div
      className={`fixed inset-0 ${t.modalOverlay} z-110 flex items-center justify-center p-4`}
      // Les événements d'un portail remontent quand même dans l'arbre React (carte, visionneuse…) : on les arrête ici.
      onClick={(e) => { e.stopPropagation(); if (!busy) onCancel(); }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`${t.modalBg} border border-rose-400/45 rounded-2xl p-5 w-full max-w-sm shadow-2xl ${t.cardShadow} space-y-3 animate-scaleUp`}
      >
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 shrink-0 rounded-xl bg-rose-500/15 border border-rose-400/45 flex items-center justify-center">
            <Trash2 size={16} className="text-rose-300" />
          </span>
          <h3 className={`text-sm font-bold ${t.textPrimary} leading-snug`}>{title}</h3>
        </div>
        {children && <div className={`text-xs ${t.textSecondary} space-y-1.5`}>{children}</div>}
        {irreversible && (
          <p className="text-[11px] text-rose-200 flex items-center gap-1.5">
            <AlertTriangle size={12} className="shrink-0" /> Cette action est irréversible.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`${t.btnSecondaryBg} ${t.btnSecondaryText} border ${t.btnSecondaryBorder} py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all hover:brightness-105 active:scale-95 disabled:opacity-50`}
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={confirm}
            className="bg-rose-600/85 border border-rose-300/65 text-white py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            {busy ? '…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Bouton qui ouvre la confirmation de suppression (bas d'une fenêtre ou d'un réglage) : même style partout. */
export function DeleteTriggerButton({ label = 'Supprimer', onClick }: { label?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/55 text-rose-300 text-xs font-bold uppercase tracking-wider transition-all hover:bg-rose-500/30 active:scale-95 flex items-center justify-center gap-1.5"
    >
      <Trash2 size={14} /> {label}
    </button>
  );
}
