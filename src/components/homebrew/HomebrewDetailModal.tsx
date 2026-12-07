import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { signed, type HbBreakdown } from '../../systems/homebrew/sheet';
import { ModalActions, ModalHeader } from '../modals/ModalControls';
import { HbBreakdownText } from './ui';

interface Props {
  title: string;
  /** Total et détail du calcul. */
  breakdown: HbBreakdown;
  /** Total affiché sans signe (ex. CA) ou signé (jet). */
  signedTotal?: boolean;
  onClose: () => void;
  /** Champs modifiables (bonus, base, maximum…). */
  children: ReactNode;
}

/** Fenêtre ouverte en touchant une valeur de la fiche homebrew : calcul détaillé et champs du joueur. */
export function HomebrewDetailModal({ title, breakdown, signedTotal = false, onClose, children }: Props) {
  const t = useThemeClasses();
  // Portail : la fiche est animée (transform), une fenêtre fixe à l'intérieur serait mal placée.
  return createPortal(
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-4`} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className={`${t.modalBg} border rounded-2xl p-5 w-full max-w-sm shadow-2xl space-y-4 animate-scaleUp`}>
        <ModalHeader title={title} onClose={onClose} />
        <div className={`${t.inputBg} border ${t.cardBorder} rounded-xl px-3 py-2 flex items-center justify-between gap-2`}>
          {breakdown.parts.length > 0 ? <HbBreakdownText breakdown={breakdown} /> : <span className={`text-[10px] ${t.textMuted}`}>Total</span>}
          <span className="text-lg font-extrabold font-mono text-emerald-500">{signedTotal ? signed(breakdown.total) : breakdown.total}</span>
        </div>
        <div className="space-y-2">{children}</div>
        <ModalActions onCancel={onClose} onSave={onClose} saveLabel="Fermer" />
      </div>
    </div>,
    document.body,
  );
}

/** Ligne « libellé — champ » d'une fenêtre de détail. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  const t = useThemeClasses();
  return (
    <label className={`flex items-center justify-between gap-2 text-xs font-semibold ${t.textSecondary}`}>
      {label}
      {children}
    </label>
  );
}
