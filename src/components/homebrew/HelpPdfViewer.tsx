import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useThemeClasses } from '../../contexts/AppSettingsContext';
import { helpPdfUrl } from '../../hooks/useGameSystems';
import { PdfReader } from '../PdfReader';

interface Props {
  path: string;
  name: string;
  onClose: () => void;
}

/**
 * Aide-mémoire (PDF privé du système) : affiché dans la page, avec un lien pour l'ouvrir dans un
 * nouvel onglet (plus confortable sur téléphone, où l'aperçu intégré est limité).
 */
export function HelpPdfViewer({ path, name, onClose }: Props) {
  const t = useThemeClasses();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    helpPdfUrl(path).then(u => {
      if (cancelled) return;
      if (u) setUrl(u); else setFailed(true);
    });
    return () => { cancelled = true; };
  }, [path]);

  return (
    <div className={`fixed inset-0 ${t.modalOverlay} z-50 flex items-center justify-center p-3`} onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`${t.cardBg} border ${t.cardBorder} rounded-2xl w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl ${t.cardShadow} overflow-hidden animate-scaleUp`}
      >
        <div className={`flex items-center gap-2 px-3 py-2 border-b ${t.cardBorder} shrink-0`}>
          <h3 className={`flex-1 min-w-0 text-xs font-bold ${t.textPrimary} truncate`}>{name}</h3>
          {url && (
            <a href={url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold ${t.accentBg} ${t.accentBorder} ${t.accent}`}>
              <ExternalLink size={11} /> Ouvrir dans un onglet
            </a>
          )}
          <button type="button" onClick={onClose} aria-label="Fermer" className={`p-1.5 ${t.textMuted}`}><X size={16} /></button>
        </div>
        <div className="flex-1 min-h-0 bg-black/20">
          {failed && <p className={`p-6 text-center text-xs ${t.textMuted}`}>Impossible d’ouvrir l’aide-mémoire (fichier retiré ou accès refusé).</p>}
          {!failed && !url && <p className={`p-6 text-center text-xs ${t.textMuted}`}>Chargement…</p>}
          {url && <PdfReader url={url} dark={false} />}
        </div>
      </div>
    </div>
  );
}
