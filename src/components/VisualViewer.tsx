import { useEffect, useState } from 'react';
import { Maximize2, Minimize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getVisualUrl } from '../services/bankLoader';

interface VisualViewerProps {
  recursoVisual: string | null | undefined;
  tipoVisual?: string | null;
  textoAlternativo?: string | null;
  compact?: boolean;
}

const VISUAL_TYPE_LABELS: Record<string, string> = {
  figura_geometrica: 'Figura geométrica',
  grafica: 'Gráfica',
  diagrama: 'Diagrama',
  esquema: 'Esquema',
  estructura_quimica: 'Estructura química',
  mapa: 'Mapa',
  circuito: 'Circuito',
  tabla: 'Tabla',
};

export function VisualViewer({
  recursoVisual,
  tipoVisual,
  textoAlternativo,
  compact = false,
}: VisualViewerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [loadError, setLoadError] = useState(false);

  const url = getVisualUrl(recursoVisual);

  useEffect(() => {
    setLoadError(false);
    setZoom(1);
  }, [recursoVisual]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, +(z + 0.35).toFixed(2)));
      if (e.key === '-') setZoom((z) => Math.max(0.75, +(z - 0.35).toFixed(2)));
      if (e.key === '0') setZoom(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!url) return null;

  const altText =
    textoAlternativo || `Recurso visual del reactivo (${recursoVisual ?? 'SVG'})`;
  const typeLabel = tipoVisual
    ? VISUAL_TYPE_LABELS[tipoVisual] || tipoVisual.replace(/_/g, ' ')
    : 'Recurso visual';

  return (
    <>
      <div className={`visual-card ${compact ? 'visual-card--compact' : ''}`}>
        <div className="visual-card__header">
          <span className="visual-badge">{typeLabel}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              setZoom(1);
              setIsOpen(true);
            }}
            aria-label="Ampliar recurso visual"
          >
            <Maximize2 size={15} />
            <span>Ampliar</span>
          </button>
        </div>

        {loadError ? (
          <div className="visual-fallback" role="img" aria-label={altText}>
            <p className="visual-fallback__title">
              No se pudo mostrar la imagen ({recursoVisual}).
            </p>
            <p className="visual-fallback__alt">{altText}</p>
          </div>
        ) : (
          <button
            type="button"
            className="visual-card__trigger"
            onClick={() => {
              setZoom(1);
              setIsOpen(true);
            }}
            aria-label={`Toca para ampliar: ${altText}`}
          >
            <img
              src={url}
              alt={altText}
              className="visual-card__img"
              loading="eager"
              onError={() => setLoadError(true)}
            />
            <span className="visual-card__hint">Toca la figura para ampliar</span>
          </button>
        )}
      </div>

      {isOpen && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada del recurso visual"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div className="lightbox-panel">
            <div className="lightbox-toolbar">
              <div className="lightbox-toolbar__title">
                <span className="visual-badge">{typeLabel}</span>
                <span className="lightbox-zoom-pct">{Math.round(zoom * 100)}%</span>
              </div>
              <div className="lightbox-toolbar__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--icon"
                  onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.35).toFixed(2)))}
                  aria-label="Alejar"
                  title="Alejar (-)"
                >
                  <ZoomOut size={18} />
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--icon"
                  onClick={() => setZoom(1)}
                  aria-label="Restablecer zoom"
                  title="Restablecer (0)"
                >
                  <RotateCcw size={16} />
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--icon"
                  onClick={() => setZoom((z) => Math.min(3, +(z + 0.35).toFixed(2)))}
                  aria-label="Acercar"
                  title="Acercar (+)"
                >
                  <ZoomIn size={18} />
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--icon"
                  onClick={() => setIsOpen(false)}
                  aria-label="Cerrar vista ampliada"
                  title="Cerrar (Esc)"
                >
                  {zoom > 1 ? <Minimize2 size={18} /> : <X size={18} />}
                </button>
              </div>
            </div>

            <div className="lightbox-stage">
              <img
                src={url}
                alt={altText}
                className="lightbox-img"
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'center center',
                }}
              />
            </div>

            {textoAlternativo && (
              <p className="lightbox-caption">
                <strong>Descripción accesible:</strong> {textoAlternativo}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
