import type { Difficulty } from './bank';

/**
 * Modos cerrados el 2026-12-31:
 * - Tres niveles de 3 h (sustituyen a Intensivo y Maratón 400): inicial (130), intermedio (250), extenso (420)
 * - Oficial exacto como referencia: UNAM 120 / IPN 140 en 3 h
 * - Práctica complementaria: diagnostico, materia_tema, revancha
 */
export type ExamMode =
  | 'diagnostico'
  | 'inicial'
  | 'intermedio'
  | 'extenso'
  | 'oficial'
  | 'materia_tema'
  | 'revancha';

export type OfficialInstitution = 'UNAM' | 'IPN';

export type OfficialAreaPreset =
  | 'unam_area1'
  | 'unam_area2'
  | 'unam_area3'
  | 'unam_area4'
  | 'ipn_ingenieria'
  | 'ipn_medico'
  | 'ipn_sociales';

export interface ExamSectionInfo {
  materia: string;
  startIndex: number;
  count: number;
}

export interface ExamConfig {
  mode: ExamMode;
  title: string;
  subtitle?: string;
  /** Total de reactivos solicitados */
  questionCount: number;
  /** Límite de tiempo total en segundos (0 = sin límite / cronómetro libre) */
  timeLimitSeconds: number;
  /**
   * Reloj continuo real (`endsAt`): activo en Oficial y en los 3 niveles de 3 h.
   * El reloj sigue corriendo al salir de la app y no se detiene en puntos de control.
   */
  strictClock?: boolean;
  /** Institución y área elegidas para distribución proporcional */
  institution?: OfficialInstitution;
  areaPreset?: OfficialAreaPreset;
  /** Solo para modo Por materia/tema */
  selectedMaterias?: string[];
  selectedTemas?: string[];
  /** Solo para Por materia/tema o Revancha (NUNCA activo en Oficial ni niveles de 3 h) */
  immediateFeedback?: boolean;
  /** Etiqueta de advertencia (ej. Extenso 420 no es formato oficial) */
  warningLabel?: string;
  /** Materias del examen oficial sin banco aún, redistribuidas proporcionalmente */
  missingSubjects?: string[];
  /** Aviso visible de cobertura incompleta cuando faltan materias en el banco */
  coverageNotice?: string;
  /** IDs explícitos (Revancha o práctica directa de 10 reactivos por tema) */
  explicitQuestionIds?: string[];
}

export interface SessionQuestionItem {
  questionId: string;
  /**
   * Permutación de índices originales [0..3] para mostrar como A, B, C, D.
   */
  optionOrder: [number, number, number, number];
}

export interface QuestionResponse {
  selectedDisplayIndex: number | null;
  selectedOriginalIndex: number | null;
  flagged: boolean;
  timeSpentSeconds: number;
  updatedAt: number;
}

export interface ActiveSession {
  id: string;
  /** Semilla aleatoria del intento para reproducibilidad y revisión fiel */
  seed: number;
  config: ExamConfig;
  items: SessionQuestionItem[];
  /** Secciones de materia en orden oficial del examen elegido */
  sections: ExamSectionInfo[];
  responses: Record<string, QuestionResponse>;
  currentIndex: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  /** Marca de tiempo absoluta de fin cuando `config.strictClock` es true */
  endsAt: number | null;
  isPaused: boolean;
  startedAt: number;
  lastSavedAt: number;
}

export type ProbableErrorType =
  | 'omision'
  | 'tiempo'
  | 'distraccion'
  | 'calculo'
  | 'lectura'
  | 'conocimiento';

export interface EvaluatedQuestion {
  questionId: string;
  materia: string;
  tema: string;
  subtema: string;
  dificultad: Difficulty;
  enunciado: string;
  opciones: [string, string, string, string];
  optionOrder: [number, number, number, number];
  correctOriginalIndex: 0 | 1 | 2 | 3;
  selectedOriginalIndex: number | null;
  isCorrect: boolean;
  isOmitted: boolean;
  flagged: boolean;
  timeSpentSeconds: number;
  estimatedSeconds: number;
  probableErrorType: ProbableErrorType | null;
  explicacion: string;
  recurso_visual: string | null;
  tipo_visual: string | null;
  texto_alternativo: string | null;
}

export interface SubjectScore {
  materia: string;
  total: number;
  correct: number;
  incorrect: number;
  omitted: number;
  percentage: number;
  avgTimeSeconds: number;
}

export interface TopicScore {
  materia: string;
  tema: string;
  total: number;
  correct: number;
  incorrect: number;
  omitted: number;
  percentage: number;
  avgTimeSeconds: number;
}

export interface PriorityTopic {
  materia: string;
  tema: string;
  failedCount: number;
  totalCount: number;
  accuracyPct: number;
  reason: string;
}

export interface StrongestArea {
  materia: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface ResultAnalysis {
  totalQuestions: number;
  correct: number;
  incorrect: number;
  omitted: number;
  flaggedCount: number;
  percentage: number;
  totalTimeSeconds: number;
  avgTimeSeconds: number;
  strongestArea: StrongestArea | null;
  byMateria: SubjectScore[];
  byTema: TopicScore[];
  slowestQuestions: EvaluatedQuestion[];
  errorTypeBreakdown: Record<ProbableErrorType, number>;
  priorityTopics: PriorityTopic[];
  recommendedStudyRoute: string[];
  evaluatedQuestions: EvaluatedQuestion[];
}

export interface AttemptRecord {
  readonly id: string;
  /** Semilla usada para generar este intento (guardada con el resultado) */
  readonly seed: number;
  readonly completedAt: number;
  readonly startedAt: number;
  readonly config: ExamConfig;
  readonly analysis: ResultAnalysis;
}

/**
 * Etapas de Revancha espaciada (1 / 3 / 7 / 14 días):
 * 0 = repaso 1 día (24 h)
 * 1 = repaso 3 días
 * 2 = repaso 7 días
 * 3 = repaso 14 días
 * 4 = dominada (graduación tras completar ciclo y ≥ 2 aciertos en días distintos)
 */
export type RevanchaStage = 0 | 1 | 2 | 3 | 4;

export interface RevanchaItem {
  questionId: string;
  materia: string;
  tema: string;
  stage: RevanchaStage;
  nextDueAt: number;
  lastPracticedAt: number;
  timesWrong: number;
  timesFlagged: number;
  streakCorrect: number;
  correctDayKeys: string[];
  lastReason: 'error' | 'duda' | 'omision';
  hasVisual: boolean;
}

/** Historial local de exposición por reactivo (questionId -> última marca de tiempo vista) */
export type QuestionExposureMap = Record<string, number>;

export type ThemeMode = 'light' | 'dark';

export interface UserPreferences {
  theme: ThemeMode;
  fontSize: 'normal' | 'large';
  showTimerWarning: boolean;
}

export interface LocalBackupPayload {
  version: 1;
  exportedAt: number;
  attempts: AttemptRecord[];
  revancha: RevanchaItem[];
  exposure?: QuestionExposureMap;
  preferences: UserPreferences;
}
