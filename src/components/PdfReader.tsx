import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

interface Props {
  url: string;
  /** Texte clair sur fond sombre (visionneuse) ou couleurs du thème. */
  dark?: boolean;
}

const ZOOMS = [1, 1.5, 2, 3];

/** pdf.js n'est chargé qu'à la première ouverture d'un PDF. */
async function openPdf(url: string) {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  return pdfjs.getDocument({ url });
}

/**
 * Lecteur PDF dans la page (pdf.js) : les pages défilent les unes sous les autres, à la largeur de
 * l'écran, avec un zoom. Fonctionne aussi sur téléphone, où un PDF en iframe n'est pas affiché.
 */
export function PdfReader({ url, dark = true }: Props) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let task: Awaited<ReturnType<typeof openPdf>> | null = null;
    openPdf(url)
      .then(t => {
        if (cancelled) { void t.destroy(); return null; }
        task = t;
        return t.promise;
      })
      .then(
        d => { if (d && !cancelled) setDoc(d); },
        err => { if (!cancelled) { console.error('PDF :', err); setFailed(true); } },
      );
    return () => { cancelled = true; void task?.destroy(); };
  }, [url]);

  // Largeur disponible : les pages s'y ajustent (puis × zoom).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const muted = dark ? 'text-white/60' : 'opacity-60';
  const btn = `w-9 h-9 flex items-center justify-center rounded-full ${dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-black/10 hover:bg-black/20'} active:scale-90 transition-all disabled:opacity-30`;
  const pageWidth = Math.max(0, width - 16) * ZOOMS[zoom];

  return (
    // Le défilement et le zoom ne doivent pas déclencher le glissement d'un élément à l'autre.
    <div className="relative w-full h-full" onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
      <div ref={scrollRef} className="w-full h-full overflow-auto overscroll-contain">
        {failed && <p className={`p-6 text-center text-sm ${muted}`}>Impossible d’afficher ce PDF.</p>}
        {!failed && (!doc || width === 0) && <p className={`p-6 text-center text-sm ${muted}`}>Chargement du PDF…</p>}
        {doc && width > 0 && (
          <div className="flex flex-col items-center gap-2 p-2" style={{ width: zoom > 0 ? pageWidth + 16 : undefined }}>
            {Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage key={i} doc={doc} pageNumber={i + 1} width={pageWidth} root={scrollRef} />
            ))}
          </div>
        )}
      </div>
      {doc && (
        <div className="absolute bottom-3 right-3 flex gap-2">
          <button type="button" aria-label="Dézoomer" disabled={zoom === 0} onClick={() => setZoom(z => Math.max(0, z - 1))} className={btn}><ZoomOut size={16} /></button>
          <button type="button" aria-label="Zoomer" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(z => Math.min(ZOOMS.length - 1, z + 1))} className={btn}><ZoomIn size={16} /></button>
        </div>
      )}
    </div>
  );
}

interface PageProps {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  root: React.RefObject<HTMLDivElement | null>;
}

/** Une page : dessinée seulement quand elle approche de l'écran, redessinée si la largeur change. */
function PdfPage({ doc, pageNumber, width, root }: PageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setVisible(true); }, { root: root.current, rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (!visible || width <= 0) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    doc.getPage(pageNumber).then(page => {
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const viewport = page.getViewport({ scale: (width / base.width) * dpr });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const render = page.render({ canvas, viewport });
      task = render;
      render.promise.catch(() => { /* rendu annulé (page quittée ou largeur changée) */ });
    });
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, pageNumber, width, visible]);

  return (
    <div ref={boxRef} className="bg-white shadow-lg shrink-0" style={{ width, height: width * ratio }}>
      <canvas ref={canvasRef} aria-label={`Page ${pageNumber}`} className="block w-full h-full" />
    </div>
  );
}
