import {
  AlertTriangle,
  Award,
  BookOpen,
  Clock,
  Compass,
  Gauge,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import { InstallBanner } from '../components/InstallBanner';
import { formatDuration } from '../services/analyticsEngine';
import { syncStrictClock, TRAINING_LEVEL_META } from '../services/examEngine';
import type { BankStats } from '../types/bank';
import type { ActiveSession, ExamMode } from '../types/exam';

interface HomePageProps {
  bankStats: BankStats;
  bankSource: 'network' | 'cache';
  activeSession: ActiveSession | null;
  dueRevanchaCount: number;
  activeRevanchaCount: number;
  totalAttempts: number;
  seenQuestionsCount: number;
  onResumeSession: () => void;
  onDiscardSession: () => void;
  onQuickStartDiagnostico: () => void;
  onOpenModeSetup: (mode: ExamMode) => void;
  onOpenRevancha: () => void;
}

export function HomePage({
  bankStats,
  bankSource,
  activeSession,
  dueRevanchaCount,
  activeRevanchaCount,
  totalAttempts,
  seenQuestionsCount,
  onResumeSession,
  onDiscardSession,
  onQuickStartDiagnostico,
  onOpenModeSetup,
  onOpenRevancha,
}: HomePageProps) {
  const answeredInActive = activeSession
    ? Object.values(activeSession.responses).filter(
        (r) => r.selectedOriginalIndex !== null,
      ).length
    : 0;

  const syncedClock = activeSession ? syncStrictClock(activeSession) : null;

  return (
    <div className="page-container">
      <InstallBanner />

      <section className="hero-card">
        <div className="hero-card__top">
          <span className="eyebrow">
            <ShieldCheck size={14} /> Modo invitado · Sin registro · Funciona sin internet
          </span>
          <h1 className="hero-title">Entrena a ritmo real de examen</h1>
          <p className="hero-subtitle">
            Práctica independiente y no oficial para admisión UNAM e IPN. Tres niveles de 3
            horas, referencia oficial exacta, rotación anti-memorización y revancha espaciada.
          </p>
        </div>

        <div className="stats-strip">
          <div className="stat-chip">
            <strong>{bankStats.totalQuestions.toLocaleString('es-MX')}</strong>
            <span>Reactivos originales</span>
          </div>
          <div className="stat-chip">
            <strong>{bankStats.totalVisuals}</strong>
            <span>Visuales SVG</span>
          </div>
          <div className="stat-chip">
            <strong>
              {seenQuestionsCount}/{bankStats.totalQuestions}
            </strong>
            <span>Vistos (rotación activa)</span>
          </div>
          <div className="stat-chip">
            <strong>{totalAttempts}</strong>
            <span>Intentos guardados</span>
          </div>
        </div>
        {bankSource === 'cache' && (
          <p className="helper-note">
            Banco cargado desde memoria local (modo sin internet activo).
          </p>
        )}
      </section>

      {activeSession && syncedClock && (
        <section className="resume-card" aria-label="Examen en curso guardado">
          <div className="resume-card__info">
            <span className="badge badge--accent">Avance guardado en este dispositivo</span>
            <h2>{activeSession.config.title}</h2>
            <p>
              Respondidas: <strong>{answeredInActive}</strong> / {activeSession.items.length}
              {activeSession.config.timeLimitSeconds > 0
                ? ` · Tiempo restante: ${formatDuration(syncedClock.remainingSeconds)}`
                : ` · Tiempo transcurrido: ${formatDuration(syncedClock.elapsedSeconds)}`}
              {activeSession.config.strictClock ? ' · Reloj continuo activo' : ''}
            </p>
          </div>
          <div className="resume-card__actions">
            <button type="button" className="btn btn--primary" onClick={onResumeSession}>
              <Play size={16} />
              <span>Reanudar examen</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--danger-text"
              onClick={onDiscardSession}
            >
              <Trash2 size={15} />
              <span>Descartar avance</span>
            </button>
          </div>
        </section>
      )}

      {dueRevanchaCount > 0 && (
        <section className="revancha-alert">
          <div>
            <span className="badge badge--danger">Revancha espaciada pendiente</span>
            <h3>
              Tienes {dueRevanchaCount} reactivo{dueRevanchaCount === 1 ? '' : 's'} listo
              {dueRevanchaCount === 1 ? '' : 's'} para repasar hoy
            </h3>
            <p>
              Ciclo 1 / 3 / 7 / 14 días con graduación tras 2 aciertos en días distintos.
            </p>
          </div>
          <button type="button" className="btn btn--primary" onClick={onOpenRevancha}>
            <RefreshCw size={16} />
            <span>Practicar revancha</span>
          </button>
        </section>
      )}

      {/* 1. Tres niveles de entrenamiento (sustituyen a Intensivo y Maratón 400) */}
      <section className="section-block">
        <div className="section-head">
          <h2>Niveles de entrenamiento (3 horas, reloj continuo)</h2>
          <p>
            Escalan proporcionalmente la distribución oficial de tu institución y área
            (redondeo por mayor resto), con rotación anti-memorización y puntos de control
            visuales cada cuarto sin detener el reloj.
          </p>
        </div>

        <div className="modes-grid">
          <article className="mode-card">
            <div className="mode-card__icon">
              <Layers size={22} />
            </div>
            <div className="mode-card__body">
              <div className="mode-card__title-row">
                <h3>Nivel Inicial</h3>
                <span className="pill-tag">
                  {TRAINING_LEVEL_META.inicial.count} preguntas · 3 h
                </span>
              </div>
              <p>
                Ritmo de ~<strong>{TRAINING_LEVEL_META.inicial.paceSeconds} s</strong> por
                pregunta. Ideal para construir resistencia y precisión en condiciones de
                examen.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--full"
              onClick={() => onOpenModeSetup('inicial')}
            >
              Configurar nivel Inicial
            </button>
          </article>

          <article className="mode-card">
            <div className="mode-card__icon">
              <Gauge size={22} />
            </div>
            <div className="mode-card__body">
              <div className="mode-card__title-row">
                <h3>Nivel Intermedio</h3>
                <span className="pill-tag">
                  {TRAINING_LEVEL_META.intermedio.count} preguntas · 3 h
                </span>
              </div>
              <p>
                Ritmo de ~<strong>{TRAINING_LEVEL_META.intermedio.paceSeconds} s</strong> por
                pregunta. Entrena velocidad sostenida y toma de decisiones bajo reloj
                continuo.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--primary btn--full"
              onClick={() => onOpenModeSetup('intermedio')}
            >
              Configurar nivel Intermedio
            </button>
          </article>
        </div>
      </section>

      {/* 2. Oficial exacto como referencia separada */}
      <section className="section-block">
        <div className="section-head">
          <h2>Referencia oficial exacta</h2>
          <p>
            Mide tu desempeño con el formato de referencia UNAM (120) o IPN (140) en 3 horas.
            Sin retroalimentación durante y con reloj que sigue corriendo si sales de la app.
          </p>
        </div>

        <article className="mode-card mode-card--featured">
          <div className="mode-card__icon">
            <Award size={22} />
          </div>
          <div className="mode-card__body">
            <div className="mode-card__title-row">
              <h3>Simulacro Oficial exacto</h3>
              <span className="pill-tag pill-tag--accent">UNAM 120 / IPN 140 · 3 h</span>
            </div>
            <p>
              Distribución oficial configurable por institución y área (verifica tu
              convocatoria vigente). Secciones en orden oficial con orden interno aleatorio y
              semilla guardada con el resultado.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--primary btn--full"
            onClick={() => onOpenModeSetup('oficial')}
          >
            Configurar simulacro oficial
          </button>
        </article>
      </section>

      {/* 3. Práctica complementaria */}
      <section className="section-block">
        <div className="section-head">
          <h2>Práctica complementaria</h2>
          <p>Empieza por el diagnóstico, refuerza temas puntuales y domina tus errores.</p>
        </div>

        <div className="modes-grid modes-grid--3">
          <article className="mode-card">
            <div className="mode-card__icon">
              <Compass size={22} />
            </div>
            <div className="mode-card__body">
              <div className="mode-card__title-row">
                <h3>Diagnóstico</h3>
                <span className="pill-tag pill-tag--accent">Empieza aquí</span>
              </div>
              <p>
                Evaluación corta y equilibrada por materia que ubica tu punto fuerte y tus 3
                temas para avanzar.
              </p>
            </div>
            <div className="mode-card__actions">
              <button
                type="button"
                className="btn btn--primary btn--full"
                onClick={onQuickStartDiagnostico}
              >
                Comenzar diagnóstico
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--full"
                onClick={() => onOpenModeSetup('diagnostico')}
              >
                Ajustar cantidad de reactivos
              </button>
            </div>
          </article>

          <article className="mode-card">
            <div className="mode-card__icon">
              <BookOpen size={22} />
            </div>
            <div className="mode-card__body">
              <div className="mode-card__title-row">
                <h3>Por materia / tema</h3>
                <span className="pill-tag">Sesiones cortas</span>
              </div>
              <p>
                Elige una o varias materias y temas específicos para practicar a tu ritmo con
                explicación opcional al momento.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--full"
              onClick={() => onOpenModeSetup('materia_tema')}
            >
              Elegir materias y temas
            </button>
          </article>

          <article className="mode-card">
            <div className="mode-card__icon">
              <Clock size={22} />
            </div>
            <div className="mode-card__body">
              <div className="mode-card__title-row">
                <h3>Revancha espaciada</h3>
                <span className="pill-tag">1 / 3 / 7 / 14 días</span>
              </div>
              <p>
                Repite a propósito tus fallos y dudas hasta graduarlos con 2 aciertos en días
                distintos. Activos: <strong>{activeRevanchaCount}</strong>.
              </p>
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--full"
              onClick={onOpenRevancha}
            >
              Abrir revancha
            </button>
          </article>
        </div>
      </section>

      {/* 4. Sección «Retos» al final, sin preselección, con aviso no oficial */}
      <section className="section-block retos-section" aria-label="Retos de velocidad">
        <div className="section-head">
          <h2>Retos</h2>
          <p>
            Modo extremo fuera del formato oficial. No viene preseleccionado ni sustituye la
            práctica de precisión.
          </p>
        </div>

        <article className="mode-card mode-card--warning">
          <div className="mode-card__icon mode-card__icon--warning">
            <Zap size={22} />
          </div>
          <div className="mode-card__body">
            <div className="mode-card__title-row">
              <h3>Nivel Extenso · 420 preguntas / 3 h</h3>
              <span className="pill-tag pill-tag--danger">
                <AlertTriangle size={12} /> No es formato oficial · ~
                {TRAINING_LEVEL_META.extenso.paceSeconds} s/preg
              </span>
            </div>
            <p>
              Reto avanzado de velocidad y lectura con 420 reactivos sin repetir en 3 horas de
              reloj continuo. Antes de iniciar deberás elegir institución/área y confirmar el
              aviso.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--full"
            onClick={() => onOpenModeSetup('extenso')}
          >
            Revisar aviso del reto Extenso
          </button>
        </article>
      </section>
    </div>
  );
}
