import type { Question } from '../types/bank';
import type {
  ActiveSession,
  AttemptRecord,
  EvaluatedQuestion,
  PriorityTopic,
  ProbableErrorType,
  ResultAnalysis,
  StrongestArea,
  SubjectScore,
  TopicScore,
} from '../types/exam';

const CALC_MATERIAS = new Set(['Matemáticas', 'Física', 'Química']);
const READING_MATERIAS = new Set([
  'Español',
  'Literatura',
  'Historia Universal',
  'Historia de México',
  'Historia',
]);

export const ERROR_TYPE_LABELS: Record<ProbableErrorType, string> = {
  conocimiento: 'Conocimiento',
  lectura: 'Lectura',
  calculo: 'Cálculo',
  distraccion: 'Distracción',
  tiempo: 'Tiempo',
  omision: 'Omisión',
};

export function inferProbableErrorType(params: {
  isCorrect: boolean;
  isOmitted: boolean;
  flagged: boolean;
  timeSpentSeconds: number;
  estimatedSeconds: number;
  materia: string;
}): ProbableErrorType | null {
  if (params.isCorrect) return null;
  if (params.isOmitted) return 'omision';

  const ratio =
    params.estimatedSeconds > 0
      ? params.timeSpentSeconds / params.estimatedSeconds
      : 1;

  if (params.timeSpentSeconds > 0 && ratio < 0.35) {
    return 'tiempo';
  }
  if (params.flagged) {
    return 'distraccion';
  }
  if (CALC_MATERIAS.has(params.materia) && ratio >= 0.8) {
    return 'calculo';
  }
  if (READING_MATERIAS.has(params.materia) && ratio < 0.75) {
    return 'lectura';
  }
  return 'conocimiento';
}

export function evaluateSession(
  session: ActiveSession,
  bankById: Map<string, Question>,
): AttemptRecord {
  const evaluatedQuestions: EvaluatedQuestion[] = [];
  const errorTypeBreakdown: Record<ProbableErrorType, number> = {
    conocimiento: 0,
    lectura: 0,
    calculo: 0,
    distraccion: 0,
    tiempo: 0,
    omision: 0,
  };

  let correct = 0;
  let incorrect = 0;
  let omitted = 0;
  let flaggedCount = 0;
  let sumQuestionTimes = 0;

  const materiaMap = new Map<
    string,
    { total: number; correct: number; incorrect: number; omitted: number; time: number }
  >();
  const topicMap = new Map<
    string,
    {
      materia: string;
      tema: string;
      total: number;
      correct: number;
      incorrect: number;
      omitted: number;
      time: number;
    }
  >();

  for (const item of session.items) {
    const q = bankById.get(item.questionId);
    if (!q) continue;

    const resp = session.responses[q.id];
    const selectedOriginalIndex = resp?.selectedOriginalIndex ?? null;
    const isOmitted = selectedOriginalIndex === null;
    const isCorrect = !isOmitted && selectedOriginalIndex === q.respuesta;
    const flagged = Boolean(resp?.flagged);
    const timeSpentSeconds = resp?.timeSpentSeconds ?? 0;

    if (isCorrect) correct += 1;
    else if (isOmitted) omitted += 1;
    else incorrect += 1;

    if (flagged) flaggedCount += 1;
    sumQuestionTimes += timeSpentSeconds;

    const probableErrorType = inferProbableErrorType({
      isCorrect,
      isOmitted,
      flagged,
      timeSpentSeconds,
      estimatedSeconds: q.tiempo_estimado_segundos,
      materia: q.materia,
    });
    if (probableErrorType) {
      errorTypeBreakdown[probableErrorType] += 1;
    }

    const ev: EvaluatedQuestion = {
      questionId: q.id,
      materia: q.materia,
      tema: q.tema,
      subtema: q.subtema,
      dificultad: q.dificultad,
      enunciado: q.enunciado,
      opciones: q.opciones,
      optionOrder: item.optionOrder,
      correctOriginalIndex: q.respuesta,
      selectedOriginalIndex,
      isCorrect,
      isOmitted,
      flagged,
      timeSpentSeconds,
      estimatedSeconds: q.tiempo_estimado_segundos,
      probableErrorType,
      explicacion: q.explicacion,
      recurso_visual: q.recurso_visual,
      tipo_visual: q.tipo_visual,
      texto_alternativo: q.texto_alternativo,
    };
    evaluatedQuestions.push(ev);

    const mEntry = materiaMap.get(q.materia) ?? {
      total: 0,
      correct: 0,
      incorrect: 0,
      omitted: 0,
      time: 0,
    };
    mEntry.total += 1;
    if (isCorrect) mEntry.correct += 1;
    else if (isOmitted) mEntry.omitted += 1;
    else mEntry.incorrect += 1;
    mEntry.time += timeSpentSeconds;
    materiaMap.set(q.materia, mEntry);

    const tKey = `${q.materia}::${q.tema}`;
    const tEntry = topicMap.get(tKey) ?? {
      materia: q.materia,
      tema: q.tema,
      total: 0,
      correct: 0,
      incorrect: 0,
      omitted: 0,
      time: 0,
    };
    tEntry.total += 1;
    if (isCorrect) tEntry.correct += 1;
    else if (isOmitted) tEntry.omitted += 1;
    else tEntry.incorrect += 1;
    tEntry.time += timeSpentSeconds;
    topicMap.set(tKey, tEntry);
  }

  const totalQuestions = evaluatedQuestions.length;
  const percentage =
    totalQuestions > 0 ? Math.round((correct / totalQuestions) * 1000) / 10 : 0;
  const totalTimeSeconds = Math.max(session.elapsedSeconds, sumQuestionTimes);
  const avgTimeSeconds =
    totalQuestions > 0 ? Math.round(totalTimeSeconds / totalQuestions) : 0;

  const byMateria: SubjectScore[] = [...materiaMap.entries()]
    .map(([materia, s]) => ({
      materia,
      total: s.total,
      correct: s.correct,
      incorrect: s.incorrect,
      omitted: s.omitted,
      percentage: s.total > 0 ? Math.round((s.correct / s.total) * 1000) / 10 : 0,
      avgTimeSeconds: s.total > 0 ? Math.round(s.time / s.total) : 0,
    }))
    .sort((a, b) => a.percentage - b.percentage || b.total - a.total);

  // Punto fuerte: materia con mayor porcentaje de acierto (y más aciertos en empate)
  const bestMateria = [...byMateria]
    .filter((m) => m.correct > 0)
    .sort((a, b) => b.percentage - a.percentage || b.correct - a.correct)[0];

  const strongestArea: StrongestArea | null = bestMateria
    ? {
        materia: bestMateria.materia,
        correct: bestMateria.correct,
        total: bestMateria.total,
        percentage: bestMateria.percentage,
      }
    : null;

  const byTema: TopicScore[] = [...topicMap.entries()]
    .map(([, t]) => ({
      materia: t.materia,
      tema: t.tema,
      total: t.total,
      correct: t.correct,
      incorrect: t.incorrect,
      omitted: t.omitted,
      percentage: t.total > 0 ? Math.round((t.correct / t.total) * 1000) / 10 : 0,
      avgTimeSeconds: t.total > 0 ? Math.round(t.time / t.total) : 0,
    }))
    .sort(
      (a, b) =>
        b.incorrect + b.omitted - (a.incorrect + a.omitted) ||
        a.percentage - b.percentage,
    );

  const priorityTopics: PriorityTopic[] = byTema
    .filter((t) => t.incorrect + t.omitted > 0)
    .sort((a, b) => {
      const scoreA = (a.incorrect + a.omitted) * (100 - a.percentage + 25);
      const scoreB = (b.incorrect + b.omitted) * (100 - b.percentage + 25);
      return scoreB - scoreA;
    })
    .slice(0, 3)
    .map((t) => {
      const failedCount = t.incorrect + t.omitted;
      const reason =
        t.omitted > t.incorrect
          ? `${t.omitted} omitida(s) y ${t.incorrect} error(es) de ${t.total} (${t.percentage}% de acierto).`
          : `${failedCount} fallo(s) de ${t.total} reactivos (${t.percentage}% de acierto).`;
      return {
        materia: t.materia,
        tema: t.tema,
        failedCount,
        totalCount: t.total,
        accuracyPct: t.percentage,
        reason,
      };
    });

  const slowestQuestions = [...evaluatedQuestions]
    .filter((q) => q.timeSpentSeconds > 0)
    .sort((a, b) => b.timeSpentSeconds - a.timeSpentSeconds)
    .slice(0, 5);

  const recommendedStudyRoute = buildStudyRoute({
    percentage,
    omitted,
    incorrect,
    flaggedCount,
    avgTimeSeconds,
    priorityTopics,
    mode: session.config.mode,
  });

  const analysis: ResultAnalysis = {
    totalQuestions,
    correct,
    incorrect,
    omitted,
    flaggedCount,
    percentage,
    totalTimeSeconds,
    avgTimeSeconds,
    strongestArea,
    byMateria,
    byTema,
    slowestQuestions,
    errorTypeBreakdown,
    priorityTopics,
    recommendedStudyRoute,
    evaluatedQuestions,
  };

  // Intento terminado inmutable con semilla preservada para auditoría/revisión
  return Object.freeze({
    id: `att_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    seed: session.seed,
    startedAt: session.startedAt,
    completedAt: Date.now(),
    config: session.config,
    analysis,
  });
}

function buildStudyRoute(params: {
  percentage: number;
  omitted: number;
  incorrect: number;
  flaggedCount: number;
  avgTimeSeconds: number;
  priorityTopics: PriorityTopic[];
  mode: string;
}): string[] {
  const steps: string[] = [];

  if (params.priorityTopics.length > 0) {
    const names = params.priorityTopics.map((t) => `${t.tema} (${t.materia})`).join(', ');
    steps.push(`Refuerza primero tus 3 temas para avanzar con prácticas cortas de 10 reactivos: ${names}.`);
  }

  if (params.incorrect + params.omitted + params.flaggedCount > 0) {
    steps.push(
      'Tus errores y dudas pasaron a Revancha Espaciada (1, 3, 7 y 14 días). Repásalos mañana para consolidarlos.',
    );
  }

  if (params.omitted > 0) {
    steps.push(
      `Dejaste ${params.omitted} reactivo(s) sin responder: practica descartar opciones y marcar duda para volver antes de entregar.`,
    );
  }

  if (params.percentage < 60) {
    steps.push(
      'Siguiente paso sugerido: trabaja por materia y tema sin presión de tiempo hasta afianzar los conceptos base.',
    );
  } else if (params.percentage < 80) {
    steps.push(
      'Buen ritmo: alterna sesiones cortas de tus temas débiles con Nivel Inicial (130 en 3 h) u Oficial exacto.',
    );
  } else {
    steps.push(
      'Base firme en esta práctica: puedes subir ritmo con Nivel Intermedio (250 en 3 h) o un Oficial exacto (120 UNAM / 140 IPN).',
    );
  }

  if (params.avgTimeSeconds > 95 && params.mode !== 'materia_tema') {
    steps.push(
      `Tu promedio fue de ${params.avgTimeSeconds} s por reactivo (referencia de 120 en 3 h: ~90 s). Revisa los reactivos más lentos abajo.`,
    );
  }

  return steps;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
