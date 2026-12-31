import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Image as ImageIcon,
  Play,
  RefreshCw,
} from 'lucide-react';
import { VisualViewer } from '../components/VisualViewer';
import {
  formatRelativeDue,
  getRevanchaSummary,
  STAGE_LABELS,
} from '../services/revanchaEngine';
import type { Question } from '../types/bank';
import type { RevanchaItem } from '../types/exam';

interface RevanchaPageProps {
  queue: RevanchaItem[];
  bankById: Map<string, Question>;
  onStartRevancha: (questionIds: string[], immediateFeedback: boolean) => void;
  onGoHome: () => void;
}

type QueueTab = 'due' | 'upcoming' | 'mastered';

export function RevanchaPage({
  queue,
  bankById,
  onStartRevancha,
  onGoHome,
}: RevanchaPageProps) {
  const [tab, setTab] = useState<QueueTab>('due');
  const [immediateFeedback, setImmediateFeedback] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const summary = useMemo(() => getRevanchaSummary(queue), [queue]);

  const displayedItems = useMemo(() => {
    if (tab === 'due') return summary.dueNow;
    if (tab === 'upcoming') return summary.upcoming;
    return summary.mastered;
  }, [tab, summary]);

  const handleStartDue = () => {
    const ids = summary.dueNow.map((i) => i.questionId).slice(0, 40);
    if (ids.length > 0) onStartRevancha(ids, immediateFeedback);
  };

  const handleStartAllActive = () => {
    const ids = [...summary.dueNow, ...summary.upcoming]
      .map((i) => i.questionId)
      .slice(0, 40);
    if (ids.length > 0) onStartRevancha(ids, immediateFeedback);
  };

  return (
    <div className="page-container">
      <section className="hero-card hero-card--compact">
        <span className="eyebrow">
          <RefreshCw size={14} /> Repetición espaciada · 1 / 3 / 7 / 14 días
        </span>
        <h1>Revancha Espaciada</h1>
        <p className="hero-subtitle">
          Cada reactivo fallado, omitido o marcado con duda se programa a <strong>1 día</strong>,{' '}
          <strong>3 días</strong>, <strong>7 días</strong> y <strong>14 días</strong>. Se
          gradúa como dominado al completar el ciclo con al menos{' '}
          <strong>2 aciertos en días distintos</strong>. Todos los visuales SVG se conservan
          con ampliación.
        </p>

        <div className="stats-strip stats-strip--5">
          <div className="stat-chip stat-chip--danger">
            <strong>{summary.dueNow.length}</strong>
            <span>Listos hoy</span>
          </div>
          <div className="stat-chip">
            <strong>{summary.byStage.stage0}</strong>
            <span>1 día</span>
          </div>
          <div className="stat-chip">
            <strong>{summary.byStage.stage1}</strong>
            <span>3 días</span>
          </div>
          <div className="stat-chip">
            <strong>{summary.byStage.stage2 + summary.byStage.stage3}</strong>
            <span>7 y 14 días</span>
          </div>
          <div className="stat-chip stat-chip--ok">
            <strong>{summary.byStage.mastered}</strong>
            <span>Dominados</span>
          </div>
        </div>

        {summary.activeCount > 0 && (
          <div className="revancha-cta-bar">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={immediateFeedback}
                onChange={(e) => setImmediateFeedback(e.target.checked)}
              />
              <span>Ver explicación al momento después de responder</span>
            </label>

            <div className="revancha-cta-buttons">
              <button
                type="button"
                className="btn btn--primary"
                disabled={summary.dueNow.length === 0}
                onClick={handleStartDue}
              >
                <Play size={16} />
                <span>
                  Practicar pendientes de hoy ({Math.min(40, summary.dueNow.length)})
                </span>
              </button>

              {summary.upcoming.length > 0 && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleStartAllActive}
                >
                  <Flame size={16} />
                  <span>
                    Adelantar repaso ({Math.min(40, summary.activeCount)} activos)
                  </span>
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {queue.length === 0 ? (
        <section className="card empty-state-card">
          <CheckCircle2 size={36} className="empty-state-icon" />
          <h2>Tu cola de revancha está vacía</h2>
          <p className="muted">
            Completa tu diagnóstico o cualquier práctica. Los reactivos que falles, omitas o
            marques con duda aparecerán aquí con su calendario de repaso 1 / 3 / 7 / 14 días.
          </p>
          <button type="button" className="btn btn--primary" onClick={onGoHome}>
            Elegir un modo de práctica
          </button>
        </section>
      ) : (
        <section className="card">
          <div className="chip-row" role="tablist" aria-label="Filtrar cola de revancha">
            <button
              type="button"
              className={`chip ${tab === 'due' ? 'chip--active' : ''}`}
              onClick={() => setTab('due')}
            >
              Listos hoy ({summary.dueNow.length})
            </button>
            <button
              type="button"
              className={`chip ${tab === 'upcoming' ? 'chip--active' : ''}`}
              onClick={() => setTab('upcoming')}
            >
              Programados ({summary.upcoming.length})
            </button>
            <button
              type="button"
              className={`chip ${tab === 'mastered' ? 'chip--active' : ''}`}
              onClick={() => setTab('mastered')}
            >
              Dominados ({summary.mastered.length})
            </button>
          </div>

          <div className="revancha-list">
            {displayedItems.length === 0 ? (
              <p className="empty-inline">
                {tab === 'due'
                  ? 'No tienes repasos vencidos hoy. Puedes adelantar los programados o hacer una nueva práctica.'
                  : 'Todavía no hay reactivos en esta pestaña.'}
              </p>
            ) : (
              displayedItems.map((item) => {
                const q = bankById.get(item.questionId);
                const isExpanded = expandedId === item.questionId;
                const distinctDaysCount = item.correctDayKeys?.length ?? 0;
                return (
                  <article key={item.questionId} className="revancha-item">
                    <div className="revancha-item__top">
                      <div className="question-meta__tags">
                        <span className="tag tag--materia">{item.materia}</span>
                        <span className="tag">{item.tema}</span>
                        <span className="tag tag--stage">{STAGE_LABELS[item.stage]}</span>
                        {item.hasVisual && (
                          <span className="tag">
                            <ImageIcon size={11} /> SVG
                          </span>
                        )}
                      </div>
                      <span className="revancha-item__due">
                        <Clock size={13} />{' '}
                        {item.stage === 4 ? 'Dominado' : formatRelativeDue(item.nextDueAt)}
                      </span>
                    </div>

                    {q && (
                      <p className="revancha-item__stem">
                        {isExpanded
                          ? q.enunciado
                          : q.enunciado.length > 130
                            ? `${q.enunciado.slice(0, 130)}…`
                            : q.enunciado}
                      </p>
                    )}

                    {isExpanded && q && (
                      <div className="revancha-item__preview">
                        {q.recurso_visual && (
                          <VisualViewer
                            recursoVisual={q.recurso_visual}
                            tipoVisual={q.tipo_visual}
                            textoAlternativo={q.texto_alternativo}
                            compact
                          />
                        )}
                        <p className="review-explanation">
                          <strong>Explicación de repaso:</strong> {q.explicacion}
                        </p>
                      </div>
                    )}

                    <div className="revancha-item__foot">
                      <small className="muted">
                        ID {item.questionId} · Motivo:{' '}
                        {item.lastReason === 'error'
                          ? 'Error'
                          : item.lastReason === 'omision'
                            ? 'Omisión'
                            : 'Marcado con duda'}{' '}
                        · Aciertos en días distintos: {distinctDaysCount}/2
                      </small>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : item.questionId)
                        }
                      >
                        <Eye size={14} />
                        <span>{isExpanded ? 'Ocultar vista' : 'Ver detalle'}</span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
