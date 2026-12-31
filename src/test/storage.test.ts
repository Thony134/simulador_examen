import { describe, expect, it } from 'vitest';
import { evaluateSession } from '../services/analyticsEngine';
import { buildPresetConfig, generateExamSession } from '../services/examEngine';
import { storage } from '../services/storage';
import type { Question } from '../types/bank';

const sampleBank: Question[] = [
  {
    id: 'QUI-018',
    institucion: 'UNAM/IPN',
    materia: 'Química',
    tema: 'Enlace químico',
    subtema: 'Lewis',
    dificultad: 'media',
    enunciado: 'Identifica la estructura correcta.',
    opciones: ['Estructura A', 'Estructura B', 'Estructura C', 'Estructura D'],
    respuesta: 0,
    explicacion: 'Cumple la regla del octeto.',
    tiempo_estimado_segundos: 50,
    recurso_visual: 'QUI-018.svg',
    tipo_visual: 'estructura_quimica',
    texto_alternativo: 'Cuatro estructuras etiquetadas A, B, C y D.',
  },
];

describe('storage (autoguardado, inmutabilidad, exposición y respaldo JSON)', () => {
  it('guarda sesión, historial de exposición, preferencias de tema y respaldo JSON', async () => {
    const cfg = buildPresetConfig('oficial', { institution: 'UNAM' });
    const session = generateExamSession(sampleBank, cfg, { seed: 10 });

    await storage.saveActiveSession(session);
    const resumed = await storage.getActiveSession();
    expect(resumed?.id).toBe(session.id);
    expect(resumed?.seed).toBe(10);

    await storage.recordQuestionExposure(['QUI-018'], 1_700_000_000_000);
    const exposure = await storage.getQuestionExposure();
    expect(exposure['QUI-018']).toBe(1_700_000_000_000);

    await storage.savePreferences({
      theme: 'dark',
      fontSize: 'large',
      showTimerWarning: true,
    });
    expect((await storage.getPreferences()).theme).toBe('dark');

    const attempt = evaluateSession(session, new Map(sampleBank.map((q) => [q.id, q])));
    await storage.saveAttempt(attempt);

    // Intento terminado inmutable: no se sobrescribe
    const afterDup = await storage.saveAttempt({
      ...attempt,
      completedAt: attempt.completedAt + 99999,
    });
    expect(afterDup).toHaveLength(1);
    expect(afterDup[0].completedAt).toBe(attempt.completedAt);

    const backup = await storage.exportBackup();
    expect(backup.attempts).toHaveLength(1);
    expect(backup.exposure?.['QUI-018']).toBe(1_700_000_000_000);

    await storage.resetAllLocalData();
    expect(await storage.getAttempts()).toHaveLength(0);
    expect(await storage.getQuestionExposure()).toEqual({});

    const imported = await storage.importBackup(backup);
    expect(imported.attemptsCount).toBe(1);
    expect((await storage.getQuestionExposure())['QUI-018']).toBe(1_700_000_000_000);
  });
});
