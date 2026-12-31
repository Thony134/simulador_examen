import type {
  AttemptRecord,
  RevanchaItem,
  RevanchaStage,
} from '../types/exam';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/**
 * Intervalos cerrados de repetición espaciada (Contexto compartido):
 * Etapa 0 -> 1 día (24 h)
 * Etapa 1 -> 3 días
 * Etapa 2 -> 7 días
 * Etapa 3 -> 14 días
 * Etapa 4 -> Dominada (requiere haber completado ciclo y ≥ 2 aciertos en días distintos)
 */
export const STAGE_INTERVALS_MS: Record<0 | 1 | 2 | 3, number> = {
  0: 1 * DAY_MS,
  1: 3 * DAY_MS,
  2: 7 * DAY_MS,
  3: 14 * DAY_MS,
};

export const STAGE_LABELS: Record<RevanchaStage, string> = {
  0: 'Repaso 1 día',
  1: 'Repaso 3 días',
  2: 'Repaso 7 días',
  3: 'Repaso 14 días',
  4: 'Dominada',
};

export function toLocalDayKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Integra los resultados de un intento terminado en la cola de Revancha espaciada:
 * - Si el reactivo fue fallado, omitido o marcado con duda -> entra/reinicia en etapa 0 (+1 día)
 *   y reinicia el conteo de días distintos acertados.
 * - Si se responde bien sin duda (en modo revancha o ya vencido):
 *   - Registra el día calendario local (`YYYY-MM-DD`).
 *   - Avanza de etapa (1 d -> 3 d -> 7 d -> 14 d).
 *   - Solo se gradúa a Dominada (etapa 4) si tiene al menos 2 aciertos en días calendario distintos.
 */
export function updateRevanchaFromAttempt(
  currentQueue: RevanchaItem[],
  attempt: AttemptRecord,
  now: number = Date.now(),
): RevanchaItem[] {
  const map = new Map<string, RevanchaItem>(
    currentQueue.map((item) => [
      item.questionId,
      {
        ...item,
        correctDayKeys: Array.isArray(item.correctDayKeys)
          ? [...item.correctDayKeys]
          : [],
      },
    ]),
  );

  const isRevanchaMode = attempt.config.mode === 'revancha';
  const todayKey = toLocalDayKey(now);

  for (const ev of attempt.analysis.evaluatedQuestions) {
    const existing = map.get(ev.questionId);
    const needsReview = !ev.isCorrect || ev.flagged;

    if (needsReview) {
      const reason: RevanchaItem['lastReason'] = ev.isOmitted
        ? 'omision'
        : !ev.isCorrect
          ? 'error'
          : 'duda';

      map.set(ev.questionId, {
        questionId: ev.questionId,
        materia: ev.materia,
        tema: ev.tema,
        stage: 0,
        nextDueAt: now + STAGE_INTERVALS_MS[0],
        lastPracticedAt: now,
        timesWrong: (existing?.timesWrong ?? 0) + (ev.isCorrect ? 0 : 1),
        timesFlagged: (existing?.timesFlagged ?? 0) + (ev.flagged ? 1 : 0),
        streakCorrect: 0,
        correctDayKeys: [],
        lastReason: reason,
        hasVisual: Boolean(ev.recurso_visual),
      });
    } else if (existing && existing.stage < 4) {
      if (isRevanchaMode || existing.nextDueAt <= now) {
        const distinctDays = new Set(existing.correctDayKeys || []);
        distinctDays.add(todayKey);
        const updatedDays = [...distinctDays].sort();

        const isNewDay = !(existing.correctDayKeys || []).includes(todayKey);

        // Si ya acertó hoy mismo en otro repaso, conserva su etapa actual (no se salta días en el mismo día)
        let nextStage: RevanchaStage = existing.stage;
        if (isNewDay || existing.streakCorrect === 0) {
          const candidate = Math.min(4, existing.stage + 1) as RevanchaStage;
          // Graduación (etapa 4) exige ≥ 2 aciertos en días distintos
          if (candidate === 4 && updatedDays.length < 2) {
            nextStage = 3;
          } else {
            nextStage = candidate;
          }
        }

        const nextDueAt =
          nextStage === 4
            ? now + 30 * DAY_MS
            : now + STAGE_INTERVALS_MS[nextStage as 0 | 1 | 2 | 3];

        map.set(ev.questionId, {
          ...existing,
          stage: nextStage,
          nextDueAt,
          lastPracticedAt: now,
          streakCorrect: existing.streakCorrect + 1,
          correctDayKeys: updatedDays,
          hasVisual: Boolean(ev.recurso_visual),
        });
      }
    }
  }

  return [...map.values()].sort((a, b) => a.nextDueAt - b.nextDueAt);
}

export function getRevanchaSummary(queue: RevanchaItem[], now: number = Date.now()) {
  const active = queue.filter((i) => i.stage < 4);
  const dueNow = active.filter((i) => i.nextDueAt <= now);
  const upcoming = active.filter((i) => i.nextDueAt > now);
  const mastered = queue.filter((i) => i.stage === 4);

  const byStage = {
    stage0: active.filter((i) => i.stage === 0).length,
    stage1: active.filter((i) => i.stage === 1).length,
    stage2: active.filter((i) => i.stage === 2).length,
    stage3: active.filter((i) => i.stage === 3).length,
    mastered: mastered.length,
  };

  return {
    totalTracked: queue.length,
    activeCount: active.length,
    dueNow,
    upcoming,
    mastered,
    byStage,
  };
}

export function formatRelativeDue(nextDueAt: number, now: number = Date.now()): string {
  const diff = nextDueAt - now;
  if (diff <= 0) return 'Lista para practicar hoy';
  const hours = Math.ceil(diff / HOUR_MS);
  if (hours < 24) return `En ${hours} h`;
  const days = Math.ceil(diff / DAY_MS);
  return days === 1 ? 'En 1 día' : `En ${days} días`;
}
