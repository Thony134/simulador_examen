import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  Flag,
  Grid3X3,
  Home,
  Milestone,
  Pause,
  Play,
  Send,
  XCircle,
} from 'lucide-react';
import { QuestionMap } from '../components/QuestionMap';
import { ReportQuestionButton } from '../components/ReportQuestionButton';
import { VisualViewer } from '../components/VisualViewer';
import { formatDuration } from '../services/analyticsEngine';
import { getQuarterCheckpoint, syncStrictClock } from '../services/examEngine';
import type { Question } from '../types/bank';
import type { ActiveSession, QuestionResponse } from '../types/exam';

const LETTERS = ['A', 'B', 'C', 'D'] as const;

interface ExamPageProps {
  session: ActiveSession;
  bankById: Map<string, Question>;
  onUpdateSession: (session: ActiveSession) => void;
  onQuestionViewed?: (questionId: string) => void;
  onFinishSession: (finalSession: ActiveSession) => void;
  onExitToHome: () => void;
}

export function ExamPage({
  session,
  bankById,
  onUpdateSession,
  onQuestionViewed,
  onFinishSession,
  onExitToHome,
}: ExamPageProps) {
  const [showMap, setShowMap] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [savePulse, setSavePulse] = useState(false);

  const sessionRef = useRef(session);
  sessionRef.current = session;

  const isStrictClock = Boolean(session.config.strictClock);
  const currentItem = session.items[session.currentIndex];
  const currentQuestion = currentItem ? bankById.get(currentItem.questionId) : undefined;
  const currentResp: QuestionResponse | undefined = currentQuestion
    ? session.responses[currentQuestion.id]
    : undefined;

  const currentSection = useMemo(() => {
    for (let i = session.sections.length - 1; i >= 0; i--) {
      if (session.currentIndex >= session.sections[i].startIndex) {
        return session.sections[i];
      }
    }
    return null;
  }, [session.sections, session.currentIndex]);

  // Registrar la pregunta como vista solo cuando se abre en pantalla.
  useEffect(() => {
    if (currentQuestion) onQuestionViewed?.(currentQuestion.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id]);

  const checkpoint = useMemo(
    () => getQuarterCheckpoint(session.currentIndex, session.items.length),
    [session.currentIndex, session.items.length],
  );

  const persistUpdate = useCallback(
    (updater: (prev: ActiveSession) => ActiveSession) => {
      const next = updater(sessionRef.current);
      sessionRef.current = next;
      onUpdateSession(next);
      setSavePulse(true);
      window.setTimeout(() => setSavePulse(false), 600);
    },
    [onUpdateSession],
  );

  // Sincronización del reloj real continuo al montar o volver a la app
  useEffect(() => {
    const resyncIfStrict = () => {
      const prev = sessionRef.current;
      if (!prev.config.strictClock || prev.endsAt === null) return;
      const synced = syncStrictClock(prev, Date.now());
      const updated: ActiveSession = {
        ...prev,
        elapsedSeconds: synced.elapsedSeconds,
        remainingSeconds: synced.remainingSeconds,
        isPaused: false,
        lastSavedAt: Date.now(),
      };
      sessionRef.current = updated;
      onUpdateSession(updated);
      if (synced.expired) {
        onFinishSession(updated);
      }
    };

    resyncIfStrict();

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        onUpdateSession({ ...sessionRef.current, lastSavedAt: Date.now() });
      } else {
        resyncIfStrict();
      }
    };
    const onPageHide = () => {
      onUpdateSession({ ...sessionRef.current, lastSavedAt: Date.now() });
    };

    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [onUpdateSession, onFinishSession]);

  // Tick de 1 segundo
  useEffect(() => {
    if (!isStrictClock && (session.isPaused || showReview)) {
      return;
    }

    const timer = window.setInterval(() => {
      const prev = sessionRef.current;
      if (!prev.config.strictClock && prev.isPaused) return;

      const qItem = prev.items[prev.currentIndex];
      const qId = qItem?.questionId;
      const existingResp = qId ? prev.responses[qId] : undefined;

      let nextElapsed = prev.elapsedSeconds + 1;
      const hasLimit = prev.config.timeLimitSeconds > 0;
      let nextRemaining = hasLimit ? Math.max(0, prev.remainingSeconds - 1) : 0;

      if (prev.config.strictClock && prev.endsAt !== null) {
        const synced = syncStrictClock(prev, Date.now());
        nextElapsed = synced.elapsedSeconds;
        nextRemaining = synced.remainingSeconds;
      }

      const nextResponses =
        qId && !showReview
          ? {
              ...prev.responses,
              [qId]: {
                selectedDisplayIndex: existingResp?.selectedDisplayIndex ?? null,
                selectedOriginalIndex: existingResp?.selectedOriginalIndex ?? null,
                flagged: existingResp?.flagged ?? false,
                timeSpentSeconds: (existingResp?.timeSpentSeconds ?? 0) + 1,
                updatedAt: existingResp?.updatedAt ?? Date.now(),
              },
            }
          : prev.responses;

      const updated: ActiveSession = {
        ...prev,
        elapsedSeconds: nextElapsed,
        remainingSeconds: nextRemaining,
        responses: nextResponses,
        lastSavedAt: Date.now(),
      };

      sessionRef.current = updated;
      onUpdateSession(updated);

      if (hasLimit && nextRemaining === 0) {
        onFinishSession(updated);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isStrictClock, session.isPaused, showReview, onUpdateSession, onFinishSession]);

  const selectOption = useCallback(
    (displayIndex: number) => {
      if (!currentItem || !currentQuestion) return;
      const originalIndex = currentItem.optionOrder[displayIndex];
      persistUpdate((prev) => {
        const prevResp = prev.responses[currentQuestion.id];
        return {
          ...prev,
          responses: {
            ...prev.responses,
            [currentQuestion.id]: {
              selectedDisplayIndex: displayIndex,
              selectedOriginalIndex: originalIndex,
              flagged: prevResp?.flagged ?? false,
              timeSpentSeconds: prevResp?.timeSpentSeconds ?? 0,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    [currentItem, currentQuestion, persistUpdate],
  );

  const clearOption = useCallback(() => {
    if (!currentQuestion) return;
    persistUpdate((prev) => {
      const prevResp = prev.responses[currentQuestion.id];
      if (!prevResp) return prev;
      return {
        ...prev,
        responses: {
          ...prev.responses,
          [currentQuestion.id]: {
            ...prevResp,
            selectedDisplayIndex: null,
            selectedOriginalIndex: null,
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, [currentQuestion, persistUpdate]);

  const toggleFlag = useCallback(() => {
    if (!currentQuestion) return;
    persistUpdate((prev) => {
      const prevResp = prev.responses[currentQuestion.id];
      return {
        ...prev,
        responses: {
          ...prev.responses,
          [currentQuestion.id]: {
            selectedDisplayIndex: prevResp?.selectedDisplayIndex ?? null,
            selectedOriginalIndex: prevResp?.selectedOriginalIndex ?? null,
            flagged: !(prevResp?.flagged ?? false),
            timeSpentSeconds: prevResp?.timeSpentSeconds ?? 0,
            updatedAt: Date.now(),
          },
        },
      };
    });
  }, [currentQuestion, persistUpdate]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      persistUpdate((prev) => ({
        ...prev,
        currentIndex: Math.max(0, Math.min(prev.items.length - 1, nextIndex)),
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [persistUpdate],
  );

  const handleNext = useCallback(() => {
    if (session.currentIndex >= session.items.length - 1) {
      setShowReview(true);
      return;
    }
    goToIndex(session.currentIndex + 1);
  }, [session.currentIndex, session.items.length, goToIndex]);

  const handlePrev = useCallback(() => {
    if (session.currentIndex > 0) {
      goToIndex(session.currentIndex - 1);
    }
  }, [session.currentIndex, goToIndex]);

  // Atajos de teclado (escritorio)
  useEffect(() => {
    if (showMap || showReview || session.isPaused) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      const key = e.key.toLowerCase();
      if (key === '1' || key === 'a') selectOption(0);
      else if (key === '2' || key === 'b') selectOption(1);
      else if (key === '3' || key === 'c') selectOption(2);
      else if (key === '4' || key === 'd') selectOption(3);
      else if (key === 'f' || key === 'm') toggleFlag();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showMap, showReview, session.isPaused, selectOption, toggleFlag, handleNext, handlePrev]);

  const summaryStats = useMemo(() => {
    let totalAnswered = 0;
    let totalFlagged = 0;
    const unansweredIndices: number[] = [];
    const flaggedIndices: number[] = [];

    session.items.forEach((item, idx) => {
      const r = session.responses[item.questionId];
      if (r && r.selectedOriginalIndex !== null) {
        totalAnswered += 1;
      } else {
        unansweredIndices.push(idx);
      }
      if (r?.flagged) {
        totalFlagged += 1;
        flaggedIndices.push(idx);
      }
    });

    return {
      totalAnswered,
      totalUnanswered: session.items.length - totalAnswered,
      totalFlagged,
      unansweredIndices,
      flaggedIndices,
    };
  }, [session.items, session.responses]);

  if (!currentItem || !currentQuestion) {
    return (
      <div className="page-container">
        <div className="setup-card">
          <h2>No se pudo cargar el reactivo actual</h2>
          <button type="button" className="btn btn--primary" onClick={onExitToHome}>
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  // Decisión cerrada: reloj sobrio, solo cambia a ámbar bajo 10 min (600 s) y rojo bajo 2 min (120 s), sin parpadeos
  const hasTimeLimit = session.config.timeLimitSeconds > 0;
  const timeText = hasTimeLimit
    ? formatDuration(session.remainingSeconds)
    : formatDuration(session.elapsedSeconds);
  const timerStateClass =
    hasTimeLimit && session.remainingSeconds <= 120
      ? 'timer-pill--danger'
      : hasTimeLimit && session.remainingSeconds <= 600
        ? 'timer-pill--warning'
        : '';

  // Pantalla de revisión previa a la entrega
  if (showReview) {
    return (
      <div className="page-container page-container--narrow">
        <div className="setup-card">
          <span className="badge badge--accent">Revisión antes de entregar</span>
          <h1>{session.config.title}</h1>
          <p className="muted">
            Revisa tus reactivos en blanco o marcados con duda antes de entregar.
            {isStrictClock ? ' El reloj continuo sigue corriendo.' : ''}
          </p>

          <div className="stats-strip">
            <div className="stat-chip stat-chip--ok">
              <strong>{summaryStats.totalAnswered}</strong>
              <span>Respondidas</span>
            </div>
            <div className="stat-chip stat-chip--warn">
              <strong>{summaryStats.totalUnanswered}</strong>
              <span>En blanco</span>
            </div>
            <div className="stat-chip stat-chip--flag">
              <strong>{summaryStats.totalFlagged}</strong>
              <span>Con duda</span>
            </div>
            <div className="stat-chip">
              <strong>{timeText}</strong>
              <span>{hasTimeLimit ? 'Restante' : 'Transcurrido'}</span>
            </div>
          </div>

          {summaryStats.unansweredIndices.length > 0 && (
            <div className="review-jump-section">
              <h3>Reactivos en blanco ({summaryStats.unansweredIndices.length})</h3>
              <div className="chip-row chip-row--scroll">
                {summaryStats.unansweredIndices.slice(0, 60).map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="chip chip--sm"
                    onClick={() => {
                      goToIndex(idx);
                      setShowReview(false);
                    }}
                  >
                    #{idx + 1}
                  </button>
                ))}
                {summaryStats.unansweredIndices.length > 60 && (
                  <span className="muted">
                    +{summaryStats.unansweredIndices.length - 60} más
                  </span>
                )}
              </div>
            </div>
          )}

          {summaryStats.flaggedIndices.length > 0 && (
            <div className="review-jump-section">
              <h3>Reactivos marcados con duda ({summaryStats.flaggedIndices.length})</h3>
              <div className="chip-row chip-row--scroll">
                {summaryStats.flaggedIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="chip chip--sm chip--flag"
                    onClick={() => {
                      goToIndex(idx);
                      setShowReview(false);
                    }}
                  >
                    <Flag size={12} /> #{idx + 1}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="action-stack">
            <button
              type="button"
              className="btn btn--primary btn--lg btn--full"
              onClick={() => onFinishSession(sessionRef.current)}
            >
              <Send size={18} />
              <span>Entregar examen</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--full"
              onClick={() => setShowReview(false)}
            >
              Volver a revisar preguntas
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isTimedNoFeedbackMode =
    session.config.mode === 'oficial' ||
    session.config.mode === 'inicial' ||
    session.config.mode === 'intermedio' ||
    session.config.mode === 'extenso';

  const showImmediate =
    !isTimedNoFeedbackMode &&
    Boolean(session.config.immediateFeedback) &&
    currentResp !== undefined &&
    currentResp.selectedOriginalIndex !== null;

  const progressPct = Math.round(
    (summaryStats.totalAnswered / Math.max(1, session.items.length)) * 100,
  );

  return (
    <div className="exam-shell">
      <header className="exam-header">
        <div className="exam-header__row">
          <div className="exam-header__left">
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={onExitToHome}
              title={
                isStrictClock
                  ? 'Volver al inicio (el reloj continuo sigue corriendo)'
                  : 'Guardar y volver al inicio'
              }
              aria-label="Volver al inicio"
            >
              <Home size={18} />
            </button>
            <div className="exam-header__meta">
              <strong className="exam-header__title">{session.config.title}</strong>
              <span className="exam-header__sub">
                Pregunta {session.currentIndex + 1} de {session.items.length}
                {currentSection ? ` · ${currentSection.materia}` : ''}
                {savePulse ? ' · Guardado' : ''}
              </span>
            </div>
          </div>

          <div className="exam-header__right">
            <span className={`timer-pill ${timerStateClass}`} aria-live="off">
              <Clock size={15} />
              <span>{timeText}</span>
            </span>

            {!isStrictClock && (
              <button
                type="button"
                className="btn btn--ghost btn--icon"
                onClick={() =>
                  persistUpdate((prev) => ({ ...prev, isPaused: !prev.isPaused }))
                }
                title={session.isPaused ? 'Reanudar reloj' : 'Pausar reloj'}
                aria-label={session.isPaused ? 'Reanudar reloj' : 'Pausar reloj'}
              >
                {session.isPaused ? <Play size={17} /> : <Pause size={17} />}
              </button>
            )}

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setShowMap(true)}
            >
              <Grid3X3 size={15} />
              <span>
                Mapa ({summaryStats.totalAnswered}/{session.items.length})
              </span>
            </button>

            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setShowReview(true)}
            >
              Entregar
            </button>
          </div>
        </div>

        {/* Barra de progreso sobria con marcas visuales de cuartos (25%, 50%, 75%) */}
        <div className="progress-track" aria-hidden="true">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          {session.items.length >= 16 && (
            <>
              <span className="progress-tick" style={{ left: '25%' }} />
              <span className="progress-tick" style={{ left: '50%' }} />
              <span className="progress-tick" style={{ left: '75%' }} />
            </>
          )}
        </div>

        {session.config.warningLabel && (
          <div className="exam-speed-banner">
            <AlertTriangle size={14} />
            <span>{session.config.warningLabel}</span>
          </div>
        )}
      </header>

      {!isStrictClock && session.isPaused && (
        <div className="pause-overlay">
          <div className="pause-card">
            <h2>Examen en pausa</h2>
            <p className="muted">
              El reloj está detenido y tu avance quedó guardado en este dispositivo.
            </p>
            <button
              type="button"
              className="btn btn--primary btn--lg"
              onClick={() => persistUpdate((prev) => ({ ...prev, isPaused: false }))}
            >
              <Play size={18} />
              <span>Reanudar examen</span>
            </button>
          </div>
        </div>
      )}

      <main className="exam-main">
        {/* Punto de control visual cada cuarto del examen, sin detener el reloj */}
        {checkpoint.milestoneHit !== null && (
          <div className="checkpoint-pill" role="status">
            <Milestone size={16} />
            <span>
              Punto de control {checkpoint.milestoneHit}/4 ({checkpoint.milestoneHit * 25}%
              del recorrido) · Respondidas: {summaryStats.totalAnswered}/{session.items.length} ·
              El reloj sigue corriendo.
            </span>
          </div>
        )}

        <article className="question-card">
          <div className="question-meta">
            <div className="question-meta__tags">
              <span className="tag tag--materia">{currentQuestion.materia}</span>
              <span className="tag">{currentQuestion.tema}</span>
              {session.items.length >= 16 && (
                <span className="tag">Tramo {checkpoint.quarter}/4</span>
              )}
            </div>
            <span className="question-id">{currentQuestion.id}</span>
          </div>

          <h1 className="question-stem">{currentQuestion.enunciado}</h1>

          {currentQuestion.recurso_visual && (
            <VisualViewer
              recursoVisual={currentQuestion.recurso_visual}
              tipoVisual={currentQuestion.tipo_visual}
              textoAlternativo={currentQuestion.texto_alternativo}
            />
          )}

          <div className="options-list" role="radiogroup" aria-label="Opciones de respuesta">
            {currentItem.optionOrder.map((originalIdx, displayIdx) => {
              const optionText = currentQuestion.opciones[originalIdx];
              const isSelected = currentResp?.selectedDisplayIndex === displayIdx;
              const isCorrectOption = originalIdx === currentQuestion.respuesta;

              let stateClass = '';
              let stateLabel = '';
              if (showImmediate) {
                if (isCorrectOption) {
                  stateClass = 'option-btn--correct';
                  stateLabel = 'Correcta';
                } else if (isSelected) {
                  stateClass = 'option-btn--wrong';
                  stateLabel = 'Tu elección';
                }
              } else if (isSelected) {
                stateClass = 'option-btn--selected';
                stateLabel = 'Elegida';
              }

              return (
                <button
                  key={`${currentQuestion.id}-${displayIdx}`}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`option-btn ${stateClass}`}
                  onClick={() => selectOption(displayIdx)}
                >
                  <span className="option-letter">{LETTERS[displayIdx]}</span>
                  <span className="option-text">{optionText}</span>
                  {stateLabel && (
                    <span className="option-state-tag">
                      {isSelected && !showImmediate && <Check size={13} />}
                      {showImmediate && isCorrectOption && <CheckCircle2 size={13} />}
                      {showImmediate && isSelected && !isCorrectOption && <XCircle size={13} />}
                      <span>{stateLabel}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {showImmediate && (
            <div
              className={`immediate-feedback ${
                currentResp?.selectedOriginalIndex === currentQuestion.respuesta
                  ? 'immediate-feedback--ok'
                  : 'immediate-feedback--wrong'
              }`}
            >
              <div className="immediate-feedback__head">
                {currentResp?.selectedOriginalIndex === currentQuestion.respuesta ? (
                  <>
                    <CheckCircle2 size={18} />
                    <strong>Respuesta correcta</strong>
                  </>
                ) : (
                  <>
                    <XCircle size={18} />
                    <strong>Respuesta incorrecta</strong>
                  </>
                )}
              </div>
              <p>{currentQuestion.explicacion}</p>
            </div>
          )}

          <div className="question-tools">
            <button
              type="button"
              className={`btn btn--sm ${currentResp?.flagged ? 'btn--flag-active' : 'btn--ghost'}`}
              onClick={toggleFlag}
            >
              <Flag size={15} />
              <span>{currentResp?.flagged ? 'Quitar marca de duda' : 'Marcar duda'}</span>
            </button>

            {currentQuestion && (
              <ReportQuestionButton questionId={currentQuestion.id} />
            )}

            {currentResp && currentResp.selectedOriginalIndex !== null && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={clearOption}
              >
                <Eraser size={15} />
                <span>Borrar respuesta</span>
              </button>
            )}
          </div>
        </article>
      </main>

      <footer className="exam-footer">
        <div className="exam-footer__inner">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={session.currentIndex <= 0}
            onClick={handlePrev}
          >
            <ChevronLeft size={18} />
            <span>Anterior</span>
          </button>

          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setShowMap(true)}
          >
            {session.currentIndex + 1} / {session.items.length}
          </button>

          <button type="button" className="btn btn--primary" onClick={handleNext}>
            <span>
              {session.currentIndex >= session.items.length - 1
                ? 'Revisar respuestas'
                : 'Siguiente'}
            </span>
            <ChevronRight size={18} />
          </button>
        </div>
      </footer>

      {showMap && (
        <QuestionMap
          session={session}
          onSelectIndex={goToIndex}
          onClose={() => setShowMap(false)}
          onGoToReview={() => setShowReview(true)}
        />
      )}
    </div>
  );
}
