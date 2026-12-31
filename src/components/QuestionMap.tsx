import { useState } from 'react';
import { Check, Circle, Flag, X } from 'lucide-react';
import type { ActiveSession } from '../types/exam';

interface QuestionMapProps {
  session: ActiveSession;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
  onGoToReview: () => void;
}

type MapFilter = 'all' | 'unanswered' | 'flagged';

export function QuestionMap({
  session,
  onSelectIndex,
  onClose,
  onGoToReview,
}: QuestionMapProps) {
  const [filter, setFilter] = useState<MapFilter>('all');

  const indices = session.items.map((_, i) => i);

  let answeredCount = 0;
  let flaggedCount = 0;
  for (const idx of indices) {
    const qId = session.items[idx].questionId;
    const r = session.responses[qId];
    if (r && r.selectedOriginalIndex !== null) answeredCount += 1;
    if (r?.flagged) flaggedCount += 1;
  }
  const unansweredCount = indices.length - answeredCount;

  const visibleIndices = indices.filter((idx) => {
    const qId = session.items[idx].questionId;
    const r = session.responses[qId];
    if (filter === 'unanswered') return !r || r.selectedOriginalIndex === null;
    if (filter === 'flagged') return Boolean(r?.flagged);
    return true;
  });

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Mapa de preguntas"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="drawer-header">
          <div>
            <h2 className="drawer-title">Mapa de preguntas</h2>
            <p className="drawer-subtitle">
              {answeredCount} respondidas · {unansweredCount} en blanco · {flaggedCount} con duda
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--icon"
            onClick={onClose}
            aria-label="Cerrar mapa"
          >
            <X size={20} />
          </button>
        </div>

        <div className="chip-row" role="tablist" aria-label="Filtrar preguntas">
          <button
            type="button"
            className={`chip ${filter === 'all' ? 'chip--active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Todas ({indices.length})
          </button>
          <button
            type="button"
            className={`chip ${filter === 'unanswered' ? 'chip--active' : ''}`}
            onClick={() => setFilter('unanswered')}
          >
            En blanco ({unansweredCount})
          </button>
          <button
            type="button"
            className={`chip ${filter === 'flagged' ? 'chip--active' : ''}`}
            onClick={() => setFilter('flagged')}
          >
            Con duda ({flaggedCount})
          </button>
        </div>

        {/* Leyenda con forma, icono y texto (nunca solo color) */}
        <div className="qmap-legend">
          <span className="qmap-legend__item">
            <span className="qmap-dot qmap-dot--current" aria-hidden="true">•</span> Actual
          </span>
          <span className="qmap-legend__item">
            <span className="qmap-dot qmap-dot--answered" aria-hidden="true">
              <Check size={9} />
            </span>{' '}
            Respondida
          </span>
          <span className="qmap-legend__item">
            <span className="qmap-dot qmap-dot--flagged" aria-hidden="true">
              <Flag size={9} />
            </span>{' '}
            Duda
          </span>
          <span className="qmap-legend__item">
            <span className="qmap-dot" aria-hidden="true">
              <Circle size={8} />
            </span>{' '}
            En blanco
          </span>
        </div>

        {session.sections.length > 1 && (
          <div className="qmap-sections">
            {session.sections.map((sec) => (
              <button
                key={`${sec.materia}-${sec.startIndex}`}
                type="button"
                className="chip chip--sm"
                onClick={() => {
                  onSelectIndex(sec.startIndex);
                  onClose();
                }}
              >
                {sec.materia} (#{sec.startIndex + 1})
              </button>
            ))}
          </div>
        )}

        <div className="qmap-grid">
          {visibleIndices.length === 0 ? (
            <p className="empty-inline">No hay preguntas en este filtro.</p>
          ) : (
            visibleIndices.map((idx) => {
              const qId = session.items[idx].questionId;
              const r = session.responses[qId];
              const isCurrent = idx === session.currentIndex;
              const isAnswered = r && r.selectedOriginalIndex !== null;
              const isFlagged = Boolean(r?.flagged);
              const classes = [
                'qmap-cell',
                isCurrent ? 'qmap-cell--current' : '',
                isAnswered ? 'qmap-cell--answered' : '',
                isFlagged ? 'qmap-cell--flagged' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={qId}
                  type="button"
                  className={classes}
                  onClick={() => {
                    onSelectIndex(idx);
                    onClose();
                  }}
                  aria-label={`Pregunta ${idx + 1}${isAnswered ? ', respondida' : ', en blanco'}${isFlagged ? ', marcada con duda' : ''}`}
                >
                  <span>{idx + 1}</span>
                  {isFlagged ? (
                    <Flag size={10} className="qmap-cell__icon" />
                  ) : isAnswered ? (
                    <Check size={10} className="qmap-cell__icon" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="drawer-footer">
          <button
            type="button"
            className="btn btn--primary btn--full"
            onClick={() => {
              onClose();
              onGoToReview();
            }}
          >
            Ir a revisión antes de entregar
          </button>
        </div>
      </div>
    </div>
  );
}
