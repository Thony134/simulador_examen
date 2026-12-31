import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AREA_BLUEPRINTS,
  buildBalancedOptionOrder,
  buildPresetConfig,
  createRng,
  generateExamSession,
  getQuarterCheckpoint,
  shouldPreserveOptionOrder,
  syncStrictClock,
} from '../services/examEngine';
import type { Question } from '../types/bank';
import type { QuestionExposureMap } from '../types/exam';

const jsonPath = path.resolve(__dirname, '../../public/data/banco-global.json');
const bank: Question[] = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const byId = new Map(bank.map((q) => [q.id, q]));

describe('examEngine (niveles 130/250/420, mayor resto y rotación anti-memorización)', () => {
  it('escala UNAM Área 1 por mayor resto a 120, 130, 250 y 420 sin repetir reactivos', () => {
    const oficial = generateExamSession(
      bank,
      buildPresetConfig('oficial', { institution: 'UNAM', areaPreset: 'unam_area1' }),
      { seed: 1001 },
    );
    const inicial = generateExamSession(
      bank,
      buildPresetConfig('inicial', { institution: 'UNAM', areaPreset: 'unam_area1' }),
      { seed: 1002 },
    );
    const intermedio = generateExamSession(
      bank,
      buildPresetConfig('intermedio', { institution: 'UNAM', areaPreset: 'unam_area1' }),
      { seed: 1003 },
    );
    const extenso = generateExamSession(
      bank,
      buildPresetConfig('extenso', { institution: 'UNAM', areaPreset: 'unam_area1' }),
      { seed: 1004 },
    );

    expect(oficial.items).toHaveLength(120);
    expect(inicial.items).toHaveLength(130);
    expect(intermedio.items).toHaveLength(250);
    expect(extenso.items).toHaveLength(420);

    // Escalado exacto por mayor resto (Hamilton) para UNAM Área 1:
    // En 130 y 250, las 6 materias de peso 10 tienen resto 0.833 > 0.5 de Español (19.5 y 37.5); en 420 Español es exacto 63.
    expect(oficial.sections.find((s) => s.materia === 'Español')?.count).toBe(18);
    expect(inicial.sections.find((s) => s.materia === 'Español')?.count).toBe(19);
    expect(intermedio.sections.find((s) => s.materia === 'Español')?.count).toBe(37);
    expect(extenso.sections.find((s) => s.materia === 'Español')?.count).toBe(63);
    expect(inicial.sections.reduce((acc, s) => acc + s.count, 0)).toBe(130);
    expect(intermedio.sections.reduce((acc, s) => acc + s.count, 0)).toBe(250);
    expect(extenso.sections.reduce((acc, s) => acc + s.count, 0)).toBe(420);

    // Cero reactivos repetidos incluso en Extenso 420
    expect(new Set(extenso.items.map((i) => i.questionId)).size).toBe(420);
    expect(extenso.config.warningLabel).toContain('NO ES FORMATO OFICIAL');
  });

  it('mantiene orden oficial de secciones, orden aleatorio interno y semilla reproducible', () => {
    const cfg = buildPresetConfig('oficial', {
      institution: 'IPN',
      areaPreset: 'ipn_ingenieria',
    });
    const s1 = generateExamSession(bank, cfg, { seed: 20261231, now: 1_700_000_000_000 });
    const s2 = generateExamSession(bank, cfg, { seed: 20261231, now: 1_700_000_000_000 });
    const sOther = generateExamSession(bank, cfg, { seed: 999999, now: 1_700_000_000_000 });

    expect(s1.items).toHaveLength(140);
    expect(s1.seed).toBe(20261231);
    expect(s1.items).toEqual(s2.items);
    expect(s1.items).not.toEqual(sOther.items);

    // Secciones en el orden oficial del blueprint IPN Ingeniería
    expect(s1.sections.map((sec) => sec.materia)).toEqual(
      AREA_BLUEPRINTS.ipn_ingenieria.sectionOrder,
    );
    expect(s1.config.coverageNotice).toContain('Inglés');
  });

  it('balancea las claves A-D al mezclar y preserva orden A-D en paneles SVG etiquetados', () => {
    const panelQ = bank.find((q) => q.id === 'MAT-038')!;
    expect(shouldPreserveOptionOrder(panelQ)).toBe(true);
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    expect(buildBalancedOptionOrder(panelQ, counts, createRng(7))).toEqual([0, 1, 2, 3]);

    const session = generateExamSession(
      bank,
      buildPresetConfig('intermedio', { institution: 'UNAM', areaPreset: 'unam_area2' }),
      { seed: 777 },
    );

    const keyDist = [0, 0, 0, 0];
    for (const item of session.items) {
      const q = byId.get(item.questionId)!;
      const displayedCorrectSlot = item.optionOrder.indexOf(q.respuesta);
      expect(displayedCorrectSlot).toBeGreaterThanOrEqual(0);
      keyDist[displayedCorrectSlot] += 1;
    }

    const spread = Math.max(...keyDist) - Math.min(...keyDist);
    expect(spread).toBeLessThanOrEqual(3);
  });

  it('prioriza reactivos no vistos y luego vistos hace más tiempo (rotación anti-memorización)', () => {
    const espQuestions = bank.filter((q) => q.materia === 'Español');
    // Marcamos los primeros 120 de Español como recién vistos; quedan 20 sin ver
    const exposure: QuestionExposureMap = {};
    espQuestions.slice(0, 120).forEach((q, idx) => {
      exposure[q.id] = 1_700_000_000_000 + idx * 1000;
    });
    const unseenIds = new Set(espQuestions.slice(120).map((q) => q.id));

    const session = generateExamSession(
      bank,
      buildPresetConfig('materia_tema', {
        selectedMaterias: ['Español'],
        questionCount: 20,
      }),
      { seed: 55, exposure },
    );

    // Todos los 20 elegidos deben venir del grupo de no vistos
    expect(session.items).toHaveLength(20);
    for (const item of session.items) {
      expect(unseenIds.has(item.questionId)).toBe(true);
    }
  });

  it('mantiene el reloj continuo al salir de la app y calcula puntos de control cada cuarto', () => {
    const start = 1_700_000_000_000;
    const session = generateExamSession(
      bank,
      buildPresetConfig('inicial', { institution: 'UNAM', areaPreset: 'unam_area4' }),
      { seed: 42, now: start },
    );

    expect(session.config.coverageNotice).toContain('Filosofía');

    const after10Min = syncStrictClock(session, start + 600_000);
    expect(after10Min.remainingSeconds).toBe(180 * 60 - 600);
    expect(after10Min.expired).toBe(false);

    const after4Hrs = syncStrictClock(session, start + 4 * 3600 * 1000);
    expect(after4Hrs.remainingSeconds).toBe(0);
    expect(after4Hrs.expired).toBe(true);

    // Puntos de control en 130 reactivos (25%=32, 50%=65, 75%=97)
    expect(getQuarterCheckpoint(32, 130).milestoneHit).toBe(1);
    expect(getQuarterCheckpoint(65, 130).milestoneHit).toBe(2);
    expect(getQuarterCheckpoint(97, 130).milestoneHit).toBe(3);
  });
});
