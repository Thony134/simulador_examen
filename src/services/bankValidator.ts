import type {
  BankStats,
  BankValidationIssue,
  BankValidationReport,
  Difficulty,
  Question,
} from '../types/bank';

const VALID_DIFFICULTIES = new Set<Difficulty>(['facil', 'media', 'dificil']);
const SAFE_SVG_NAME = /^[A-Za-z0-9_-]+\.svg$/;

function normalizeSignature(enunciado: string, opciones: string[]): string {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  return `${norm(enunciado)}||${opciones.map(norm).join('|')}`;
}

export function validateBank(
  rawData: unknown,
  availableSvgFiles?: Set<string>,
): { questions: Question[]; report: BankValidationReport } {
  const issues: BankValidationIssue[] = [];
  const validQuestions: Question[] = [];
  const seenIds = new Set<string>();
  const seenSignatures = new Map<string, string>();

  const byMateria: Record<string, number> = {};
  const byInstitucion: Record<string, number> = {};
  const byDificultad: Record<Difficulty, number> = { facil: 0, media: 0, dificil: 0 };
  const temaCounts = new Map<string, Map<string, number>>();
  let totalVisuals = 0;

  if (!Array.isArray(rawData)) {
    issues.push({
      severity: 'error',
      code: 'BANK_NOT_ARRAY',
      message: 'El archivo del banco debe contener un arreglo JSON de reactivos.',
    });
    return {
      questions: [],
      report: {
        valid: false,
        issues,
        stats: {
          totalQuestions: 0,
          totalVisuals: 0,
          byMateria,
          byInstitucion,
          byDificultad,
          materias: [],
          temasByMateria: {},
        },
      },
    };
  }

  rawData.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      issues.push({
        severity: 'error',
        code: 'INVALID_ITEM',
        message: `Reactivo en índice ${index} no es un objeto válido.`,
      });
      return;
    }

    const q = entry as Record<string, unknown>;
    const id = typeof q.id === 'string' ? q.id.trim() : '';
    if (!id) {
      issues.push({
        severity: 'error',
        code: 'MISSING_ID',
        message: `Reactivo en índice ${index} sin ID.`,
      });
      return;
    }

    if (seenIds.has(id)) {
      issues.push({
        severity: 'error',
        questionId: id,
        code: 'DUPLICATE_ID',
        message: `ID duplicado: ${id}`,
      });
      return;
    }
    seenIds.add(id);

    const institucion = typeof q.institucion === 'string' ? q.institucion.trim() : '';
    const materia = typeof q.materia === 'string' ? q.materia.trim() : '';
    const tema = typeof q.tema === 'string' ? q.tema.trim() : '';
    const subtema = typeof q.subtema === 'string' ? q.subtema.trim() : '';
    const dificultad = q.dificultad as Difficulty;
    const enunciado = typeof q.enunciado === 'string' ? q.enunciado.trim() : '';
    const explicacion = typeof q.explicacion === 'string' ? q.explicacion.trim() : '';
    const opciones = Array.isArray(q.opciones) ? q.opciones : [];
    const respuesta = q.respuesta;
    const tiempo =
      typeof q.tiempo_estimado_segundos === 'number' && q.tiempo_estimado_segundos > 0
        ? q.tiempo_estimado_segundos
        : 60;

    let hasFatalError = false;
    if (!materia || !tema || !enunciado) {
      issues.push({
        severity: 'error',
        questionId: id,
        code: 'MISSING_REQUIRED_TEXT',
        message: `${id}: faltan campos obligatorios (materia, tema o enunciado).`,
      });
      hasFatalError = true;
    }

    if (
      opciones.length !== 4 ||
      opciones.some((opt) => typeof opt !== 'string' || opt.trim().length === 0)
    ) {
      issues.push({
        severity: 'error',
        questionId: id,
        code: 'INVALID_OPTIONS',
        message: `${id}: debe tener exactamente 4 opciones de texto no vacías.`,
      });
      hasFatalError = true;
    }

    if (
      typeof respuesta !== 'number' ||
      !Number.isInteger(respuesta) ||
      respuesta < 0 ||
      respuesta > 3
    ) {
      issues.push({
        severity: 'error',
        questionId: id,
        code: 'INVALID_ANSWER_INDEX',
        message: `${id}: índice de respuesta fuera de rango (0..3): ${String(respuesta)}`,
      });
      hasFatalError = true;
    }

    if (!VALID_DIFFICULTIES.has(dificultad)) {
      issues.push({
        severity: 'warning',
        questionId: id,
        code: 'UNKNOWN_DIFFICULTY',
        message: `${id}: dificultad no estándar (${String(q.dificultad)}), se normaliza a "media".`,
      });
    }

    if (!explicacion) {
      issues.push({
        severity: 'warning',
        questionId: id,
        code: 'EMPTY_EXPLANATION',
        message: `${id}: sin explicación registrada.`,
      });
    }

    const rawVisual =
      typeof q.recurso_visual === 'string' && q.recurso_visual.trim().length > 0
        ? q.recurso_visual.trim()
        : null;
    const tipoVisual =
      typeof q.tipo_visual === 'string' && q.tipo_visual.trim().length > 0
        ? q.tipo_visual.trim()
        : null;
    const textoAlt =
      typeof q.texto_alternativo === 'string' && q.texto_alternativo.trim().length > 0
        ? q.texto_alternativo.trim()
        : null;

    if (rawVisual) {
      if (!SAFE_SVG_NAME.test(rawVisual)) {
        issues.push({
          severity: 'error',
          questionId: id,
          code: 'INVALID_VISUAL_FILENAME',
          message: `${id}: recurso_visual no es un nombre SVG seguro (${rawVisual}).`,
        });
        hasFatalError = true;
      } else if (availableSvgFiles && !availableSvgFiles.has(rawVisual)) {
        issues.push({
          severity: 'error',
          questionId: id,
          code: 'MISSING_VISUAL_FILE',
          message: `${id}: no existe el archivo visual ${rawVisual} en public/visuals/.`,
        });
        hasFatalError = true;
      }
      if (!textoAlt) {
        issues.push({
          severity: 'warning',
          questionId: id,
          code: 'MISSING_VISUAL_ALT',
          message: `${id}: recurso_visual presente sin texto_alternativo.`,
        });
      }
    }

    if (hasFatalError) return;

    const cleanOptions = opciones.map((o) => (o as string).trim()) as [
      string,
      string,
      string,
      string,
    ];
    const sig = normalizeSignature(enunciado, cleanOptions);
    if (seenSignatures.has(sig)) {
      issues.push({
        severity: 'warning',
        questionId: id,
        code: 'DUPLICATE_CONTENT',
        message: `${id}: contenido idéntico al reactivo ${seenSignatures.get(sig)}.`,
      });
    } else {
      seenSignatures.set(sig, id);
    }

    const normalizedDiff: Difficulty = VALID_DIFFICULTIES.has(dificultad)
      ? dificultad
      : 'media';

    const question: Question = {
      id,
      institucion: institucion || 'UNAM/IPN',
      materia,
      tema,
      subtema: subtema || tema,
      dificultad: normalizedDiff,
      enunciado,
      opciones: cleanOptions,
      respuesta: respuesta as 0 | 1 | 2 | 3,
      explicacion:
        explicacion || 'Revisa el concepto clave del tema y contrasta las opciones.',
      tiempo_estimado_segundos: tiempo,
      recurso_visual: rawVisual,
      tipo_visual: tipoVisual,
      texto_alternativo: textoAlt,
    };

    validQuestions.push(question);

    byMateria[materia] = (byMateria[materia] || 0) + 1;
    byInstitucion[question.institucion] = (byInstitucion[question.institucion] || 0) + 1;
    byDificultad[normalizedDiff] += 1;
    if (rawVisual) totalVisuals += 1;

    if (!temaCounts.has(materia)) temaCounts.set(materia, new Map());
    const tMap = temaCounts.get(materia)!;
    tMap.set(tema, (tMap.get(tema) || 0) + 1);
  });

  const materias = Object.keys(byMateria).sort((a, b) => a.localeCompare(b, 'es'));
  const temasByMateria: BankStats['temasByMateria'] = {};
  for (const m of materias) {
    const tMap = temaCounts.get(m)!;
    temasByMateria[m] = [...tMap.entries()]
      .map(([tema, count]) => ({ tema, count }))
      .sort((a, b) => b.count - a.count || a.tema.localeCompare(b.tema, 'es'));
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  return {
    questions: validQuestions,
    report: {
      valid: !hasErrors && validQuestions.length > 0,
      issues,
      stats: {
        totalQuestions: validQuestions.length,
        totalVisuals,
        byMateria,
        byInstitucion,
        byDificultad,
        materias,
        temasByMateria,
      },
    },
  };
}
