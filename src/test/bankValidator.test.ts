import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateBank } from '../services/bankValidator';

const rootDir = path.resolve(__dirname, '../..');
const jsonPath = path.join(rootDir, 'public', 'data', 'banco-global.json');
const visualsDir = path.join(rootDir, 'public', 'visuals');

describe('bankValidator', () => {
  it('valida al 100% el banco real de 1,448 reactivos y sus 111 visuales SVG en disco', () => {
    const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const svgFiles = new Set(
      fs.readdirSync(visualsDir).filter((f) => f.endsWith('.svg')),
    );

    const { questions, report } = validateBank(raw, svgFiles);

    expect(report.valid).toBe(true);
    expect(report.issues.filter((i) => i.severity === 'error')).toHaveLength(0);
    expect(questions).toHaveLength(1448);
    expect(report.stats.totalVisuals).toBe(111);
    expect(svgFiles.size).toBe(111);
  });

  it('detecta errores de esquema, rutas SVG inseguras y duplicados exactos', () => {
    const sample = [
      {
        id: 'TEST-001',
        institucion: 'UNAM/IPN',
        materia: 'Matemáticas',
        tema: 'Álgebra',
        subtema: 'Ecuaciones',
        dificultad: 'facil',
        enunciado: '¿Cuánto es 2 + 2?',
        opciones: ['3', '4', '5', '6'],
        respuesta: 1,
        explicacion: '2 + 2 = 4.',
        tiempo_estimado_segundos: 30,
        recurso_visual: null,
        tipo_visual: null,
        texto_alternativo: null,
      },
      {
        id: 'TEST-002',
        institucion: 'UNAM/IPN',
        materia: 'Matemáticas',
        tema: 'Álgebra',
        subtema: 'Ecuaciones',
        dificultad: 'facil',
        enunciado: '¿Cuánto es 2 + 2?',
        opciones: ['3', '4', '5', '6'],
        respuesta: 1,
        explicacion: 'Duplicado exacto.',
        tiempo_estimado_segundos: 30,
        recurso_visual: null,
        tipo_visual: null,
        texto_alternativo: null,
      },
      {
        id: 'TEST-BAD',
        institucion: 'UNAM/IPN',
        materia: 'Física',
        tema: 'Óptica',
        subtema: 'Lentes',
        dificultad: 'media',
        enunciado: 'Pregunta con ruta SVG maliciosa',
        opciones: ['A', 'B', 'C', 'D'],
        respuesta: 9,
        explicacion: 'Inválida',
        tiempo_estimado_segundos: 45,
        recurso_visual: '../secret.svg',
        tipo_visual: 'diagrama',
        texto_alternativo: 'Alt',
      },
    ];

    const { questions, report } = validateBank(sample);
    expect(report.valid).toBe(false);
    expect(questions).toHaveLength(2);
    expect(report.issues.some((i) => i.code === 'DUPLICATE_CONTENT')).toBe(true);
    expect(report.issues.some((i) => i.code === 'INVALID_ANSWER_INDEX')).toBe(true);
    expect(report.issues.some((i) => i.code === 'INVALID_VISUAL_FILENAME')).toBe(true);
  });
});
