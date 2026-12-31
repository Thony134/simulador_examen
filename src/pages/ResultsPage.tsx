import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  Play,
  RefreshCw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react';
import { VisualViewer } from '../components/VisualViewer';
import { ReportQuestionButton } from '../components/ReportQuestionButton';
import { BRAND_CONFIG } from '../config/brand';
import {
  ERROR_TYPE_LABELS,
  formatDuration,
} from '../services/analyticsEngine';
import type { AttemptRecord, ProbableErrorType } from '../types/exam';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

type ReviewFilter = 'errors' | 'flagged' | 'correct' | 'all';

interface ResultsPageProps {
  attempt: AttemptRecord;
  onBackHome: () => void;
  onPracticeTopicTen: (materia: string, tema: string) => void;
  onConfigureTopic: (materia: string, tema: string) => void;
  onStartRevanchaNow: (questionIds: string[]) => void;
  onOpenRevanchaPanel: () => void;
}

export function ResultsPage({
  attempt,
  onBackHome,
  onPracticeTopicTen,
  onConfigureTopic,
  onStartRevanchaNow,
  onOpenRevanchaPanel,
}: ResultsPageProps) {
  const { analysis, config } = attempt;
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>(
    analysis.incorrect + analysis.omitted > 0 ? 'errors' : 'all',
  );
  const [showAllTopics, setShowAllTopics] = useState(false);

  const failedIds = useMemo(
    () =>
      analysis.evaluatedQuestions
        .filter((q) => !q.isCorrect || q.flagged)
        .map((q) => q.questionId),
    [analysis.evaluatedQuestions],
  );

  const filteredQuestions = useMemo(() => {
    return analysis.evaluatedQuestions.filter((q) => {
      if (reviewFilter === 'errors') return !q.isCorrect;
      if (reviewFilter === 'flagged') return q.flagged;
      if (reviewFilter === 'correct') return q.isCorrect;
      return true;
    });
  }, [analysis.evaluatedQuestions, reviewFilter]);

  const activeErrorTypes = (
    Object.entries(analysis.errorTypeBreakdown) as [ProbableErrorType, number][]
  ).filter(([, count]) => count > 0);

  const scoreTone =
    analysis.percentage >= 80
      ? 'score-ring--good'
      : analysis.percentage >= 60
        ? 'score-ring--mid'
        : 'score-ring--low';

  return (
    <div className="page-container">
      <div className="page-top-bar">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onBackHome}>
          <ArrowLeft size={16} />
          <span>Volver al inicio</span>
        </button>
        <span className="muted">
          {new Date(attempt.completedAt).toLocaleString('es-MX', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })}{' '}
          · Semilla #{attempt.seed}
        </span>
      </div>

      {/* Decisión cerrada: aciertos y porcentaje primero + punto fuerte + aviso no oficial/no predicción */}
      <section className="result-hero">
        <div className="result-hero__score">
          <div className={`score-ring ${scoreTone}`}>
            <span className="score-ring__hits">
              {analysis.correct}/{analysis.totalQuestions}
            </span>
            <strong>{analysis.percentage}%</strong>
            <span>Aciertos</span>
          </div>
        </div>

        <div className="result-hero__details">
          <span className="badge badge--accent">Resultado guardado (solo lectura)</span>
          <h1>{config.title}</h1>
          <p className="disclaimer-pill">{BRAND_CONFIG.scoreDisclaimer}</p>
          {config.coverageNotice && (
            <p className="disclaimer-pill">{config.coverageNotice}</p>
          )}
          {config.warningLabel && (
            <p className="result-warning-note">{config.warningLabel}</p>
          )}

          <div className="stats-strip">
            <div className="stat-chip stat-chip--ok">
              <strong>{analysis.correct}</strong>
              <span>Aciertos</span>
            </div>
            <div className="stat-chip stat-chip--danger">
              <strong>{analysis.incorrect}</strong>
              <span>Errores</span>
            </div>
            <div className="stat-chip stat-chip--warn">
              <strong>{analysis.omitted}</strong>
              <span>Omisiones</span>
            </div>
            <div className="stat-chip">
              <strong>{formatDuration(analysis.totalTimeSeconds)}</strong>
              <span>Tiempo ({analysis.avgTimeSeconds} s/preg)</span>
            </div>
          </div>

          {analysis.strongestArea && (
            <div className="strong-card">
              <Sparkles size={18} />
              <div>
                <strong>Tu punto fuerte: {analysis.strongestArea.materia}</strong>
                <span>
                  {' '}
                  — {analysis.strongestArea.correct} de {analysis.strongestArea.total} aciertos (
                  {analysis.strongestArea.percentage}%).
                </span>
              </div>
            </div>
          )}

          <div className="result-hero__actions">
            {failedIds.length > 0 && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onStartRevanchaNow(failedIds)}
              >
                <RefreshCw size={16} />
                <span>Repasar estos {failedIds.length} errores y dudas</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onOpenRevanchaPanel}
            >
              Abrir Revancha (1 · 3 · 7 · 14 días)
            </button>
          </div>
        </div>
      </section>

      {/* Tus 3 temas para avanzar (práctica directa de 10) + Ruta recomendada */}
      <section className="result-grid-2">
        <div className="card">
          <div className="card-head">
            <h2>
              <Target size={18} /> Tus 3 temas para avanzar
            </h2>
            <p className="muted">
              Practica de inmediato una sesión corta de 10 reactivos en cada tema prioritario.
            </p>
          </div>

          {analysis.priorityTopics.length === 0 ? (
            <p className="empty-inline">
              No tuviste errores en este intento. Puedes subir ritmo o probar otra materia.
            </p>
          ) : (
            <ol className="priority-list">
              {analysis.priorityTopics.map((topic, i) => (
                <li key={`${topic.materia}::${topic.tema}`} className="priority-item">
                  <span className="priority-rank">{i + 1}</span>
                  <div className="priority-item__body">
                    <strong>{topic.tema}</strong>
                    <span className="priority-item__materia">{topic.materia}</span>
                    <p>{topic.reason}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => onPracticeTopicTen(topic.materia, topic.tema)}
                  >
                    <Play size={14} />
                    <span>Practicar 10</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Tu siguiente paso</h2>
            <p className="muted">Guía práctica según tu precisión, omisiones y tiempos.</p>
          </div>
          <ul className="route-list">
            {analysis.recommendedStudyRoute.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>

          {activeErrorTypes.length > 0 && (
            <div className="error-types-box">
              <h3>Tipo probable de error (orientativo)</h3>
              <div className="chip-row">
                {activeErrorTypes.map(([type, count]) => (
                  <span key={type} className="tag">
                    {ERROR_TYPE_LABELS[type]}: <strong>{count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Desglose por materia */}
      <section className="card">
        <div className="card-head">
          <h2>Resultado por materia</h2>
          <p className="muted">Ordenado de menor a mayor porcentaje para enfocar tu estudio.</p>
        </div>

        <div className="bars-list">
          {analysis.byMateria.map((m) => (
            <div key={m.materia} className="bar-row">
              <div className="bar-row__top">
                <strong>{m.materia}</strong>
                <span>
                  {m.correct}/{m.total} ({m.percentage}%) · {m.avgTimeSeconds} s/preg
                </span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill bar-fill--primary"
                  style={{ width: `${m.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Desglose por tema + Preguntas con más tiempo */}
      <section className="result-grid-2">
        <div className="card">
          <div className="card-head card-head--row">
            <div>
              <h2>Resultado por tema ({analysis.byTema.length})</h2>
              <p className="muted">Aciertos y práctica rápida por tema evaluado.</p>
            </div>
            {analysis.byTema.length > 8 && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowAllTopics((v) => !v)}
              >
                {showAllTopics ? 'Ver menos' : 'Ver todos'}
              </button>
            )}
          </div>

          <div className="topic-table">
            {(showAllTopics ? analysis.byTema : analysis.byTema.slice(0, 8)).map((t) => (
              <div key={`${t.materia}::${t.tema}`} className="topic-row">
                <div>
                  <strong>{t.tema}</strong>
                  <small>{t.materia}</small>
                </div>
                <div className="topic-row__metrics">
                  <span>
                    {t.correct}/{t.total} ({t.percentage}%)
                  </span>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => onConfigureTopic(t.materia, t.tema)}
                  >
                    Practicar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>
              <Clock size={18} /> Donde invertiste más tiempo
            </h2>
            <p className="muted">Comparación contra el tiempo estimado de cada reactivo.</p>
          </div>
          {analysis.slowestQuestions.length === 0 ? (
            <p className="empty-inline">Sin tiempos registrados por reactivo.</p>
          ) : (
            <ul className="slow-list">
              {analysis.slowestQuestions.map((q) => (
                <li key={q.questionId} className="slow-item">
                  <div>
                    <span className="tag tag--materia">{q.materia}</span>{' '}
                    <strong>{q.tema}</strong>
                    <p className="slow-item__stem">
                      {q.enunciado.length > 105
                        ? `${q.enunciado.slice(0, 105)}…`
                        : q.enunciado}
                    </p>
                  </div>
                  <div className="slow-item__time">
                    <strong>{formatDuration(q.timeSpentSeconds)}</strong>
                    <small>Est. {q.estimatedSeconds} s</small>
                    <span
                      className={`mini-status ${q.isCorrect ? 'mini-status--ok' : 'mini-status--bad'}`}
                    >
                      {q.isCorrect ? 'Acierto' : q.isOmitted ? 'Omitida' : 'Error'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Revisión y explicación de cada error con SVG ampliable */}
      <section className="card">
        <div className="card-head">
          <h2>Revisión y explicación de reactivos</h2>
          <p className="muted">
            Revisa cada error con su explicación y su recurso visual SVG ampliable.
          </p>
        </div>

        <div className="chip-row" role="tablist" aria-label="Filtrar revisión">
          <button
            type="button"
            className={`chip ${reviewFilter === 'errors' ? 'chip--active' : ''}`}
            onClick={() => setReviewFilter('errors')}
          >
            Errores y omisiones ({analysis.incorrect + analysis.omitted})
          </button>
          <button
            type="button"
            className={`chip ${reviewFilter === 'flagged' ? 'chip--active' : ''}`}
            onClick={() => setReviewFilter('flagged')}
          >
            Con duda ({analysis.flaggedCount})
          </button>
          <button
            type="button"
            className={`chip ${reviewFilter === 'correct' ? 'chip--active' : ''}`}
            onClick={() => setReviewFilter('correct')}
          >
            Aciertos ({analysis.correct})
          </button>
          <button
            type="button"
            className={`chip ${reviewFilter === 'all' ? 'chip--active' : ''}`}
            onClick={() => setReviewFilter('all')}
          >
            Todos ({analysis.totalQuestions})
          </button>
        </div>

        <div className="review-list">
          {filteredQuestions.length === 0 ? (
            <p className="empty-inline">No hay reactivos en esta categoría.</p>
          ) : (
            filteredQuestions.map((ev, idx) => (
              <article
                key={`${ev.questionId}-${idx}`}
                className={`review-item ${
                  ev.isCorrect
                    ? 'review-item--ok'
                    : ev.isOmitted
                      ? 'review-item--omitted'
                      : 'review-item--wrong'
                }`}
              >
                <div className="review-item__head">
                  <div className="question-meta__tags">
                    {ev.isCorrect ? (
                      <span className="status-chip status-chip--ok">
                        <CheckCircle2 size={14} /> Acierto
                      </span>
                    ) : ev.isOmitted ? (
                      <span className="status-chip status-chip--warn">
                        <HelpCircle size={14} /> Omitida
                      </span>
                    ) : (
                      <span className="status-chip status-chip--bad">
                        <XCircle size={14} /> Error
                      </span>
                    )}
                    <span className="tag tag--materia">{ev.materia}</span>
                    <span className="tag">{ev.tema}</span>
                    {ev.flagged && (
                      <span className="tag tag--flag">
                        <Flag size={11} /> Duda
                      </span>
                    )}
                  </div>
                  <span className="question-id">
                    {ev.questionId} · {ev.timeSpentSeconds} s
                  </span>
                </div>

                <p className="review-item__stem">{ev.enunciado}</p>

                {ev.recurso_visual && (
                  <VisualViewer
                    recursoVisual={ev.recurso_visual}
                    tipoVisual={ev.tipo_visual}
                    textoAlternativo={ev.texto_alternativo}
                    compact
                  />
                )}

                <div className="review-options">
                  {ev.optionOrder.map((origIdx, dispIdx) => {
                    const isCorrectOpt = origIdx === ev.correctOriginalIndex;
                    const isUserPick = origIdx === ev.selectedOriginalIndex;
                    const cls = [
                      'review-opt',
                      isCorrectOpt ? 'review-opt--correct' : '',
                      isUserPick && !isCorrectOpt ? 'review-opt--picked-wrong' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <div key={dispIdx} className={cls}>
                        <strong>{LETTERS[dispIdx]})</strong>{' '}
                        <span>{ev.opciones[origIdx]}</span>
                        {isCorrectOpt && <em className="opt-note"> · Correcta</em>}
                        {isUserPick && !isCorrectOpt && (
                          <em className="opt-note"> · Tu respuesta</em>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="review-explanation">
                  <strong>Explicación:</strong> {ev.explicacion}
                  {ev.probableErrorType && (
                    <span className="review-error-tag">
                      {' '}
                      · Tipo probable: {ERROR_TYPE_LABELS[ev.probableErrorType]}
                    </span>
                  )}
                </div>
                <ReportQuestionButton questionId={ev.questionId} />
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
