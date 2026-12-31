export type Difficulty = 'facil' | 'media' | 'dificil';

export interface Question {
  id: string;
  institucion: string;
  materia: string;
  tema: string;
  subtema: string;
  dificultad: Difficulty;
  enunciado: string;
  opciones: [string, string, string, string];
  /** Índice 0..3 de la opción correcta en `opciones` (antes de mezclar) */
  respuesta: 0 | 1 | 2 | 3;
  explicacion: string;
  tiempo_estimado_segundos: number;
  /** Nombre del archivo SVG en /visuals/ (ej. "MAT-009.svg") o null */
  recurso_visual: string | null;
  tipo_visual: string | null;
  texto_alternativo: string | null;
}

export interface BankValidationIssue {
  severity: 'error' | 'warning';
  questionId?: string;
  code: string;
  message: string;
}

export interface BankStats {
  totalQuestions: number;
  totalVisuals: number;
  byMateria: Record<string, number>;
  byInstitucion: Record<string, number>;
  byDificultad: Record<Difficulty, number>;
  materias: string[];
  temasByMateria: Record<string, { tema: string; count: number }[]>;
}

export interface BankValidationReport {
  valid: boolean;
  stats: BankStats;
  issues: BankValidationIssue[];
}

export interface LoadedBank {
  questions: Question[];
  byId: Map<string, Question>;
  stats: BankStats;
  validation: BankValidationReport;
  loadedAt: number;
  source: 'network' | 'cache';
}
