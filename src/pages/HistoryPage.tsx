import { useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  History,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { formatDuration } from '../services/analyticsEngine';
import type { AttemptRecord, ExamMode } from '../types/exam';

interface HistoryPageProps {
  attempts: AttemptRecord[];
  onViewAttempt: (attempt: AttemptRecord) => void;
  onDeleteAttempt: (attemptId: string) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
  onResetAll: () => Promise<void>;
  onGoHome: () => void;
}

const MODE_LABELS: Record<ExamMode, string> = {
  diagnostico: 'Diagnóstico',
  inicial: 'Nivel Inicial (130)',
  intermedio: 'Nivel Intermedio (250)',
  extenso: 'Reto Extenso (420)',
  oficial: 'Oficial exacto',
  materia_tema: 'Materia / tema',
  revancha: 'Revancha',
};

export function HistoryPage({
  attempts,
  onViewAttempt,
  onDeleteAttempt,
  onExportBackup,
  onImportBackup,
  onResetAll,
  onGoHome,
}: HistoryPageProps) {
  const [modeFilter, setModeFilter] = useState<'all' | ExamMode>('all');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    if (modeFilter === 'all') return attempts;
    return attempts.filter((a) => a.config.mode === modeFilter);
  }, [attempts, modeFilter]);

  const aggregate = useMemo(() => {
    if (attempts.length === 0) {
      return { avgPct: 0, bestPct: 0, totalAnswered: 0 };
    }
    const sumPct = attempts.reduce((acc, a) => acc + a.analysis.percentage, 0);
    const bestPct = Math.max(...attempts.map((a) => a.analysis.percentage));
    const totalAnswered = attempts.reduce(
      (acc, a) => acc + a.analysis.totalQuestions,
      0,
    );
    return {
      avgPct: Math.round((sumPct / attempts.length) * 10) / 10,
      bestPct,
      totalAnswered,
    };
  }, [attempts]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await onImportBackup(file);
      setStatusMessage('Respaldo local importado correctamente.');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'No se pudo importar el respaldo.',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="page-container">
      <section className="hero-card hero-card--compact">
        <span className="eyebrow">
          <History size={14} /> Historial local en este dispositivo (sin cuentas)
        </span>
        <h1>Tu evolución y respaldos</h1>
        <p className="hero-subtitle">
          Consulta todos tus simulacros anteriores, reabre el análisis por materia y exporta
          un respaldo JSON si cambias de dispositivo.
        </p>

        <div className="stats-strip">
          <div className="stat-chip">
            <strong>{attempts.length}</strong>
            <span>Simulacros terminados</span>
          </div>
          <div className="stat-chip stat-chip--ok">
            <strong>{aggregate.avgPct}%</strong>
            <span>Promedio histórico</span>
          </div>
          <div className="stat-chip">
            <strong>{aggregate.bestPct}%</strong>
            <span>Mejor puntaje</span>
          </div>
          <div className="stat-chip">
            <strong>{aggregate.totalAnswered.toLocaleString('es-MX')}</strong>
            <span>Reactivos practicados</span>
          </div>
        </div>

        <div className="backup-toolbar">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={async () => {
              await onExportBackup();
              setStatusMessage('Respaldo JSON descargado en tu dispositivo.');
            }}
          >
            <Download size={15} />
            <span>Exportar respaldo JSON</span>
          </button>

          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            <span>Importar respaldo</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          {attempts.length > 0 && (
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--danger-text"
              onClick={async () => {
                if (
                  window.confirm(
                    '¿Seguro que deseas borrar todo el historial local y la cola de revancha de este dispositivo?',
                  )
                ) {
                  await onResetAll();
                  setStatusMessage('Datos locales borrados.');
                }
              }}
            >
              <Trash2 size={15} />
              <span>Borrar datos locales</span>
            </button>
          )}
        </div>

        {statusMessage && <p className="info-box">{statusMessage}</p>}
      </section>

      {attempts.length === 0 ? (
        <section className="card empty-state-card">
          <TrendingUp size={36} className="empty-state-icon" />
          <h2>Aún no hay simulacros guardados</h2>
          <p className="muted">
            Cuando termines tu primer diagnóstico o práctica, quedará guardado aquí con todas
            sus métricas.
          </p>
          <button type="button" className="btn btn--primary" onClick={onGoHome}>
            Iniciar primer examen
          </button>
        </section>
      ) : (
        <section className="card">
          <div className="chip-row" role="tablist" aria-label="Filtrar historial por modo">
            <button
              type="button"
              className={`chip ${modeFilter === 'all' ? 'chip--active' : ''}`}
              onClick={() => setModeFilter('all')}
            >
              Todos ({attempts.length})
            </button>
            {(Object.keys(MODE_LABELS) as ExamMode[]).map((m) => {
              const count = attempts.filter((a) => a.config.mode === m).length;
              if (count === 0) return null;
              return (
                <button
                  key={m}
                  type="button"
                  className={`chip ${modeFilter === m ? 'chip--active' : ''}`}
                  onClick={() => setModeFilter(m)}
                >
                  {MODE_LABELS[m]} ({count})
                </button>
              );
            })}
          </div>

          <div className="history-list">
            {filtered.map((att) => (
              <article key={att.id} className="history-item">
                <div className="history-item__score">
                  <strong>{att.analysis.percentage}%</strong>
                  <small>
                    {att.analysis.correct}/{att.analysis.totalQuestions}
                  </small>
                </div>

                <div className="history-item__body">
                  <div className="question-meta__tags">
                    <span className="tag tag--materia">
                      {MODE_LABELS[att.config.mode]}
                    </span>
                    <span className="muted">
                      {new Date(att.completedAt).toLocaleString('es-MX', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <h3>{att.config.title}</h3>
                  <p className="muted">
                    Aciertos: {att.analysis.correct} · Errores: {att.analysis.incorrect} ·
                    Omisiones: {att.analysis.omitted} · Tiempo:{' '}
                    {formatDuration(att.analysis.totalTimeSeconds)} · Semilla #{att.seed}
                  </p>
                </div>

                <div className="history-item__actions">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    onClick={() => onViewAttempt(att)}
                  >
                    <Eye size={15} />
                    <span>Ver detalle</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--icon btn--danger-text"
                    aria-label="Eliminar intento"
                    onClick={() => onDeleteAttempt(att.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
