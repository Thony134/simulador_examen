import { describe, expect, it } from 'vitest';
import { evaluateSession } from '../services/analyticsEngine';
import { buildPresetConfig, generateExamSession } from '../services/examEngine';
import {
  DAY_MS,
  getRevanchaSummary,
  updateRevanchaFromAttempt,
} from '../services/revanchaEngine';
import type { Question } from '../types/bank';

const sampleBank: Question[] = [
  {
    id: 'MAT-009',
    institucion: 'UNAM/IPN',
    materia: 'Matemáticas',
    tema: 'Álgebra',
    subtema: 'Perímetro',
    dificultad: 'media',
    enunciado: 'Calcula el perímetro del rectángulo.',
    opciones: ['12x - 4y', '6x - 2y', '9x - 2y', '12x + 4y'],
    respuesta: 0,
    explicacion: '2(3x - 2y) + 2(3x) = 12x - 4y.',
    tiempo_estimado_segundos: 60,
    recurso_visual: 'MAT-009.svg',
    tipo_visual: 'figura_geometrica',
    texto_alternativo: 'Rectángulo con lados 3x - 2y y 3x.',
  },
  {
    id: 'FIS-011',
    institucion: 'UNAM/IPN',
    materia: 'Física',
    tema: 'Cinemática',
    subtema: 'MRU',
    dificultad: 'facil',
    enunciado: 'Un móvil recorre 100 m en 5 s. ¿Cuál es su rapidez?',
    opciones: ['10 m/s', '20 m/s', '25 m/s', '50 m/s'],
    respuesta: 1,
    explicacion: 'v = d / t = 100 / 5 = 20 m/s.',
    tiempo_estimado_segundos: 45,
    recurso_visual: 'FIS-011.svg',
    tipo_visual: 'diagrama',
    texto_alternativo: 'Trayectoria recta de 100 m.',
  },
  {
    id: 'ESP-001',
    institucion: 'UNAM/IPN',
    materia: 'Español',
    tema: 'Funciones de la lengua',
    subtema: 'Apelativa',
    dificultad: 'facil',
    enunciado: 'Función que busca influir en la conducta del receptor:',
    opciones: ['Fática', 'Poética', 'Apelativa', 'Referencial'],
    respuesta: 2,
    explicacion: 'La función apelativa exhorta al receptor.',
    tiempo_estimado_segundos: 45,
    recurso_visual: null,
    tipo_visual: null,
    texto_alternativo: null,
  },
];

const byId = new Map(sampleBank.map((q) => [q.id, q]));

describe('analyticsEngine & revanchaEngine', () => {
  it('calcula aciertos, punto fuerte, 3 temas prioritarios, semilla e intento inmutable', () => {
    const cfg = buildPresetConfig('materia_tema', {
      explicitQuestionIds: ['MAT-009', 'FIS-011', 'ESP-001'],
    });
    const session = generateExamSession(sampleBank, cfg, { seed: 314159 });

    session.responses['MAT-009'] = {
      selectedDisplayIndex: 0,
      selectedOriginalIndex: 1, // incorrecta (correcta es 0)
      flagged: false,
      timeSpentSeconds: 70,
      updatedAt: Date.now(),
    };
    session.responses['ESP-001'] = {
      selectedDisplayIndex: 0,
      selectedOriginalIndex: 2, // correcta
      flagged: false,
      timeSpentSeconds: 20,
      updatedAt: Date.now(),
    };
    session.elapsedSeconds = 95;

    const attempt = evaluateSession(session, byId);

    expect(Object.isFrozen(attempt)).toBe(true);
    expect(attempt.seed).toBe(314159);
    expect(attempt.analysis.correct).toBe(1);
    expect(attempt.analysis.incorrect).toBe(1);
    expect(attempt.analysis.omitted).toBe(1);
    expect(attempt.analysis.percentage).toBe(33.3);
    expect(attempt.analysis.strongestArea?.materia).toBe('Español');
    expect(attempt.analysis.priorityTopics.length).toBeGreaterThanOrEqual(2);
    expect(attempt.analysis.errorTypeBreakdown.calculo).toBe(1);
    expect(attempt.analysis.errorTypeBreakdown.omision).toBe(1);
  });

  it('aplica ciclo 1 / 3 / 7 / 14 días y exige 2 aciertos en días distintos para graduación', () => {
    const day0 = new Date('2026-12-01T12:00:00').getTime();
    const cfg = buildPresetConfig('diagnostico', {
      explicitQuestionIds: ['MAT-009'],
    });
    const sFail = generateExamSession(sampleBank, cfg, { seed: 1, now: day0 });
    sFail.responses['MAT-009'] = {
      selectedDisplayIndex: 0,
      selectedOriginalIndex: 2,
      flagged: false,
      timeSpentSeconds: 30,
      updatedAt: day0,
    };

    const failAttempt = evaluateSession(sFail, byId);
    let queue = updateRevanchaFromAttempt([], failAttempt, day0);

    expect(queue).toHaveLength(1);
    expect(queue[0].stage).toBe(0);
    expect(queue[0].nextDueAt).toBe(day0 + 1 * DAY_MS);
    expect(queue[0].hasVisual).toBe(true);

    const passOn = (timestamp: number) => {
      const sRev = generateExamSession(
        sampleBank,
        buildPresetConfig('revancha', { explicitQuestionIds: ['MAT-009'] }),
        { seed: 1, now: timestamp },
      );
      sRev.responses['MAT-009'] = {
        selectedDisplayIndex: 0,
        selectedOriginalIndex: 0,
        flagged: false,
        timeSpentSeconds: 25,
        updatedAt: timestamp,
      };
      const att = evaluateSession(sRev, byId);
      queue = updateRevanchaFromAttempt(queue, att, timestamp);
    };

    const day1 = day0 + 1 * DAY_MS;
    passOn(day1);
    expect(queue[0].stage).toBe(1);
    expect(queue[0].nextDueAt).toBe(day1 + 3 * DAY_MS);
    expect(queue[0].correctDayKeys).toHaveLength(1);

    // Mismo día +1 otra vez: NO debe avanzar
    passOn(day1 + 60_000);
    expect(queue[0].stage).toBe(1);
    expect(queue[0].correctDayKeys).toHaveLength(1);

    const day4 = day1 + 3 * DAY_MS;
    passOn(day4);
    expect(queue[0].stage).toBe(2);
    expect(queue[0].nextDueAt).toBe(day4 + 7 * DAY_MS);
    expect(queue[0].correctDayKeys).toHaveLength(2);

    const day11 = day4 + 7 * DAY_MS;
    passOn(day11);
    expect(queue[0].stage).toBe(3);
    expect(queue[0].nextDueAt).toBe(day11 + 14 * DAY_MS);

    const day25 = day11 + 14 * DAY_MS;
    passOn(day25);
    expect(queue[0].stage).toBe(4);
    expect(getRevanchaSummary(queue, day25).mastered).toHaveLength(1);
  });
});
