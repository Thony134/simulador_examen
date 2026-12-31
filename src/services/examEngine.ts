import type { Question } from '../types/bank';
import type {
  ActiveSession,
  ExamConfig,
  ExamSectionInfo,
  OfficialAreaPreset,
  OfficialInstitution,
  QuestionExposureMap,
  SessionQuestionItem,
} from '../types/exam';

const FIXED_PANEL_OPTION_RE =
  /^\s*(panel|gr[aá]fica|estructura|figura|recta|esquema|diagrama|inciso|opci[oó]n)?\s*[A-D]\.?\s*$/i;

export interface AreaBlueprint {
  preset: OfficialAreaPreset;
  institution: OfficialInstitution;
  label: string;
  officialTotal: number;
  /** Orden oficial de las secciones de materia */
  sectionOrder: string[];
  /** Pesos oficiales de referencia para materias disponibles en el banco */
  weights: Record<string, number>;
  /** Materias del examen real aún sin banco (se redistribuyen con aviso visible) */
  missingSubjects: string[];
}

/**
 * Tablas de distribución oficial de referencia (verificar en convocatoria vigente).
 * Materias aún sin banco (Filosofía en UNAM Área 4; Inglés y competencia lectora en IPN)
 * se declaran explícitamente en `missingSubjects` y su peso se redistribuye por mayor resto
 * entre las materias presentes con aviso visible de cobertura incompleta.
 */
export const AREA_BLUEPRINTS: Record<OfficialAreaPreset, AreaBlueprint> = {
  unam_area1: {
    preset: 'unam_area1',
    institution: 'UNAM',
    label: 'UNAM · Área 1 (Físico-Matemáticas e Ingenierías)',
    officialTotal: 120,
    sectionOrder: [
      'Español',
      'Física',
      'Matemáticas',
      'Literatura',
      'Geografía',
      'Biología',
      'Química',
      'Historia Universal',
      'Historia de México',
    ],
    weights: {
      'Español': 18,
      'Física': 16,
      'Matemáticas': 26,
      'Literatura': 10,
      'Geografía': 10,
      'Biología': 10,
      'Química': 10,
      'Historia Universal': 10,
      'Historia de México': 10,
    },
    missingSubjects: [],
  },
  unam_area2: {
    preset: 'unam_area2',
    institution: 'UNAM',
    label: 'UNAM · Área 2 (Ciencias Biológicas, Químicas y de la Salud)',
    officialTotal: 120,
    sectionOrder: [
      'Español',
      'Física',
      'Matemáticas',
      'Literatura',
      'Geografía',
      'Biología',
      'Química',
      'Historia Universal',
      'Historia de México',
    ],
    weights: {
      'Español': 18,
      'Física': 12,
      'Matemáticas': 24,
      'Literatura': 10,
      'Geografía': 10,
      'Biología': 13,
      'Química': 13,
      'Historia Universal': 10,
      'Historia de México': 10,
    },
    missingSubjects: [],
  },
  unam_area3: {
    preset: 'unam_area3',
    institution: 'UNAM',
    label: 'UNAM · Área 3 (Ciencias Sociales)',
    officialTotal: 120,
    sectionOrder: [
      'Español',
      'Física',
      'Matemáticas',
      'Literatura',
      'Geografía',
      'Biología',
      'Química',
      'Historia Universal',
      'Historia de México',
    ],
    weights: {
      'Español': 18,
      'Física': 10,
      'Matemáticas': 24,
      'Literatura': 10,
      'Geografía': 10,
      'Biología': 10,
      'Química': 10,
      'Historia Universal': 14,
      'Historia de México': 14,
    },
    missingSubjects: [],
  },
  unam_area4: {
    preset: 'unam_area4',
    institution: 'UNAM',
    label: 'UNAM · Área 4 (Humanidades y de las Artes)',
    officialTotal: 120,
    sectionOrder: [
      'Español',
      'Física',
      'Matemáticas',
      'Literatura',
      'Geografía',
      'Biología',
      'Química',
      'Historia Universal',
      'Historia de México',
    ],
    weights: {
      'Español': 18,
      'Física': 10,
      'Matemáticas': 22,
      'Literatura': 10,
      'Geografía': 10,
      'Biología': 10,
      'Química': 10,
      'Historia Universal': 10,
      'Historia de México': 10,
    },
    missingSubjects: ['Filosofía (10 reactivos en convocatoria UNAM Área 4)'],
  },
  ipn_ingenieria: {
    preset: 'ipn_ingenieria',
    institution: 'IPN',
    label: 'IPN · Ingeniería y Ciencias Físico-Matemáticas',
    officialTotal: 140,
    sectionOrder: [
      'Matemáticas',
      'Español',
      'Física',
      'Química',
      'Biología',
      'Historia Universal',
      'Historia de México',
      'Literatura',
      'Geografía',
    ],
    weights: {
      'Matemáticas': 37,
      'Español': 18,
      'Física': 20,
      'Química': 16,
      'Biología': 10,
      'Historia Universal': 6,
      'Historia de México': 6,
      'Literatura': 4,
      'Geografía': 4,
    },
    missingSubjects: ['Inglés', 'Competencia lectora extensa IPN'],
  },
  ipn_medico: {
    preset: 'ipn_medico',
    institution: 'IPN',
    label: 'IPN · Ciencias Médico-Biológicas',
    officialTotal: 140,
    sectionOrder: [
      'Matemáticas',
      'Español',
      'Biología',
      'Química',
      'Física',
      'Historia Universal',
      'Historia de México',
      'Literatura',
      'Geografía',
    ],
    weights: {
      'Matemáticas': 28,
      'Español': 18,
      'Biología': 24,
      'Química': 22,
      'Física': 13,
      'Historia Universal': 5,
      'Historia de México': 5,
      'Literatura': 3,
      'Geografía': 3,
    },
    missingSubjects: ['Inglés', 'Competencia lectora extensa IPN'],
  },
  ipn_sociales: {
    preset: 'ipn_sociales',
    institution: 'IPN',
    label: 'IPN · Ciencias Sociales y Administrativas',
    officialTotal: 140,
    sectionOrder: [
      'Matemáticas',
      'Español',
      'Historia de México',
      'Historia Universal',
      'Literatura',
      'Geografía',
      'Biología',
      'Química',
      'Física',
    ],
    weights: {
      'Matemáticas': 30,
      'Español': 22,
      'Historia de México': 16,
      'Historia Universal': 14,
      'Literatura': 10,
      'Geografía': 10,
      'Biología': 6,
      'Química': 6,
      'Física': 7,
    },
    missingSubjects: ['Inglés', 'Competencia lectora extensa IPN'],
  },
};

export const DIAGNOSTICO_SECTION_ORDER = [
  'Español',
  'Literatura',
  'Matemáticas',
  'Física',
  'Química',
  'Biología',
  'Historia Universal',
  'Historia de México',
  'Geografía',
];

export const TRAINING_LEVEL_META = {
  inicial: {
    count: 130,
    minutes: 180,
    label: 'Inicial',
    paceSeconds: Math.round((180 * 60) / 130), // ~83 s
  },
  intermedio: {
    count: 250,
    minutes: 180,
    label: 'Intermedio',
    paceSeconds: Math.round((180 * 60) / 250), // ~43 s
  },
  extenso: {
    count: 420,
    minutes: 180,
    label: 'Extenso',
    paceSeconds: Math.round((180 * 60) / 420), // ~26 s
  },
} as const;

export function generateRandomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] || 1;
  }
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
}

export function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Redondeo por mayor resto (Método de Hamilton) con tope por disponibilidad en banco.
 * Garantiza suma exacta igual a `targetTotal` (o al máximo disponible si el banco total es menor).
 */
export function scaleDistributionLargestRemainder(
  weights: Record<string, number>,
  availableByMateria: Record<string, number>,
  sectionOrder: string[],
  targetTotal: number,
): Record<string, number> {
  const subjects = sectionOrder.filter(
    (m) => (weights[m] ?? 0) > 0 && (availableByMateria[m] ?? 0) > 0,
  );
  const allocation: Record<string, number> = {};
  for (const m of subjects) allocation[m] = 0;

  const totalCapacity = subjects.reduce((acc, m) => acc + (availableByMateria[m] ?? 0), 0);
  let remainingToAssign = Math.min(targetTotal, totalCapacity);

  // Iterativo para manejar topes de capacidad si alguna materia llega a su máximo disponible
  while (remainingToAssign > 0) {
    const open = subjects.filter((m) => allocation[m] < (availableByMateria[m] ?? 0));
    if (open.length === 0) break;

    const openWeight = open.reduce((acc, m) => acc + (weights[m] || 1), 0);
    const quotas = open.map((m, idx) => {
      const exact = (remainingToAssign * (weights[m] || 1)) / openWeight;
      const maxAdd = (availableByMateria[m] ?? 0) - allocation[m];
      const base = Math.min(maxAdd, Math.floor(exact));
      return {
        materia: m,
        orderIdx: idx,
        base,
        remainder: base < maxAdd ? exact - Math.floor(exact) : -1,
        maxAdd,
      };
    });

    let assignedThisRound = 0;
    for (const q of quotas) {
      allocation[q.materia] += q.base;
      assignedThisRound += q.base;
    }
    remainingToAssign -= assignedThisRound;

    if (remainingToAssign <= 0) break;

    // Repartir el resto según mayor parte fraccionaria (desempate determinista por orden oficial)
    const eligibleForRemainder = quotas
      .filter((q) => allocation[q.materia] < (availableByMateria[q.materia] ?? 0))
      .sort((a, b) => b.remainder - a.remainder || a.orderIdx - b.orderIdx);

    if (eligibleForRemainder.length === 0) break;

    let gaveAny = false;
    for (const q of eligibleForRemainder) {
      if (remainingToAssign <= 0) break;
      if (allocation[q.materia] < (availableByMateria[q.materia] ?? 0)) {
        allocation[q.materia] += 1;
        remainingToAssign -= 1;
        gaveAny = true;
      }
    }
    if (!gaveAny) break;
  }

  return allocation;
}

/**
 * Conserva el orden original [0,1,2,3] solo si las 4 opciones hacen referencia explícita
 * a paneles/gráficas/estructuras etiquetadas A, B, C, D dentro de un visual SVG.
 */
export function shouldPreserveOptionOrder(question: Question): boolean {
  if (!question.recurso_visual) return false;
  return question.opciones.every((opt) => FIXED_PANEL_OPTION_RE.test(opt));
}

/**
 * Mezcla las opciones A–D con balance de claves:
 * elige la posición destino de la respuesta correcta entre las letras menos usadas del intento.
 */
export function buildBalancedOptionOrder(
  question: Question,
  keyCounts: [number, number, number, number],
  rng: () => number,
): [number, number, number, number] {
  if (shouldPreserveOptionOrder(question)) {
    keyCounts[question.respuesta] += 1;
    return [0, 1, 2, 3];
  }

  const minCount = Math.min(...keyCounts);
  const candidateSlots: number[] = [];
  for (let slot = 0; slot < 4; slot++) {
    if (keyCounts[slot] === minCount) candidateSlots.push(slot);
  }
  const targetSlot = candidateSlots[Math.floor(rng() * candidateSlots.length)];
  keyCounts[targetSlot] += 1;

  const distractors = shuffleArray(
    [0, 1, 2, 3].filter((i) => i !== question.respuesta),
    rng,
  );

  const order: number[] = [0, 0, 0, 0];
  let dIdx = 0;
  for (let slot = 0; slot < 4; slot++) {
    if (slot === targetSlot) {
      order[slot] = question.respuesta;
    } else {
      order[slot] = distractors[dIdx++];
    }
  }
  return order as [number, number, number, number];
}

export function normalizeMateriaForDistribution(materia: string): string {
  // Compatible con v1 (Historia: 2) y VERSION2 (Historia Universal: 135)
  return materia === 'Historia' ? 'Historia Universal' : materia;
}

/**
 * Prioriza reactivos no vistos y luego vistos hace más tiempo (rotación anti-memorización).
 * Dentro de cada mismo nivel de antigüedad (o entre no vistos), baraja aleatoriamente con `rng`.
 */
function pickPrioritizedQuestions(
  candidates: Question[],
  quota: number,
  exposure: QuestionExposureMap,
  preferIpn: boolean,
  rng: () => number,
): Question[] {
  if (quota <= 0 || candidates.length === 0) return [];

  // Orden base determinista por ID antes de barajar para reproducibilidad total por semilla
  const sortedBase = [...candidates].sort((a, b) => a.id.localeCompare(b.id));

  const unseen = sortedBase.filter((q) => exposure[q.id] === undefined);
  const seen = sortedBase.filter((q) => exposure[q.id] !== undefined);

  const orderPool = (list: Question[]): Question[] => {
    if (!preferIpn) return shuffleArray(list, rng);
    const ipn = shuffleArray(
      list.filter((q) => q.institucion === 'IPN'),
      rng,
    );
    const shared = shuffleArray(
      list.filter((q) => q.institucion !== 'IPN'),
      rng,
    );
    return [...ipn, ...shared];
  };

  // 1) Nunca vistos primero (barajados)
  const prioritized: Question[] = [...orderPool(unseen)];

  // 2) Vistos hace más tiempo después (agrupados por marca de tiempo para barajar empates)
  if (prioritized.length < quota && seen.length > 0) {
    const byTimestamp = new Map<number, Question[]>();
    for (const q of seen) {
      const ts = exposure[q.id] ?? 0;
      if (!byTimestamp.has(ts)) byTimestamp.set(ts, []);
      byTimestamp.get(ts)!.push(q);
    }
    const sortedTimestamps = [...byTimestamp.keys()].sort((a, b) => a - b);
    for (const ts of sortedTimestamps) {
      prioritized.push(...orderPool(byTimestamp.get(ts)!));
    }
  }

  // Selección final hasta la cuota, y orden aleatorio interno dentro de la sección de materia
  const picked = prioritized.slice(0, Math.min(quota, prioritized.length));
  return shuffleArray(picked, rng);
}

export function buildCoverageNotice(blueprint: AreaBlueprint): string | undefined {
  if (blueprint.missingSubjects.length === 0) return undefined;
  return `Cobertura parcial del banco: aún faltan ${blueprint.missingSubjects.join(' y ')} (se integrarán en rondas futuras, no se inventan). Sus reactivos se redistribuyen proporcionalmente entre las materias disponibles.`;
}

export function buildPresetConfig(
  mode: ExamConfig['mode'],
  options?: {
    institution?: OfficialInstitution;
    areaPreset?: OfficialAreaPreset;
    questionCount?: number;
    timeLimitMinutes?: number;
    selectedMaterias?: string[];
    selectedTemas?: string[];
    immediateFeedback?: boolean;
    explicitQuestionIds?: string[];
    titleOverride?: string;
  },
): ExamConfig {
  switch (mode) {
    case 'diagnostico': {
      const count = options?.questionCount ?? 36;
      const mins = options?.timeLimitMinutes ?? Math.max(25, Math.round(count * 1.25));
      return {
        mode: 'diagnostico',
        title: 'Diagnóstico inicial',
        subtitle: `${count} reactivos equilibrados por materia · Recomienda tu ruta`,
        questionCount: count,
        timeLimitSeconds: mins * 60,
        strictClock: false,
        immediateFeedback: false,
        explicitQuestionIds: options?.explicitQuestionIds,
      };
    }

    case 'oficial': {
      const inst: OfficialInstitution = options?.institution ?? 'UNAM';
      const defaultPreset: OfficialAreaPreset =
        inst === 'IPN' ? 'ipn_ingenieria' : 'unam_area1';
      const preset = options?.areaPreset ?? defaultPreset;
      const bp = AREA_BLUEPRINTS[preset];
      const count = options?.questionCount ?? bp.officialTotal;
      const minutes = options?.timeLimitMinutes ?? 180;
      return {
        mode: 'oficial',
        title: `Oficial exacto · ${bp.institution} (${count})`,
        subtitle: `${count} reactivos en 3 h · ${bp.label}`,
        institution: bp.institution,
        areaPreset: preset,
        questionCount: count,
        timeLimitSeconds: minutes * 60,
        strictClock: true,
        immediateFeedback: false,
        missingSubjects: bp.missingSubjects,
        coverageNotice: buildCoverageNotice(bp),
      };
    }

    case 'inicial':
    case 'intermedio':
    case 'extenso': {
      const meta = TRAINING_LEVEL_META[mode];
      const inst: OfficialInstitution = options?.institution ?? 'UNAM';
      const defaultPreset: OfficialAreaPreset =
        inst === 'IPN' ? 'ipn_ingenieria' : 'unam_area1';
      const preset = options?.areaPreset ?? defaultPreset;
      const bp = AREA_BLUEPRINTS[preset];
      return {
        mode,
        title: `Nivel ${meta.label} (${meta.count} reactivos · ${bp.institution})`,
        subtitle: `${meta.count} reactivos en 3 h (~${meta.paceSeconds} s/preg) · ${bp.label}`,
        institution: bp.institution,
        areaPreset: preset,
        questionCount: meta.count,
        timeLimitSeconds: meta.minutes * 60,
        // Todos los niveles usan reloj continuo de 3 h sin retroalimentación durante
        strictClock: true,
        immediateFeedback: false,
        missingSubjects: bp.missingSubjects,
        coverageNotice: buildCoverageNotice(bp),
        warningLabel:
          mode === 'extenso'
            ? 'RETO DE VELOCIDAD (NO ES FORMATO OFICIAL): 420 reactivos en 3 h (~26 s/pregunta). Úsalo como reto avanzado; no sustituye la práctica de precisión.'
            : undefined,
      };
    }

    case 'materia_tema': {
      const materias = options?.selectedMaterias ?? [];
      const temas = options?.selectedTemas ?? [];
      const count = options?.questionCount ?? 20;
      const mins = options?.timeLimitMinutes ?? 0;
      return {
        mode: 'materia_tema',
        title:
          options?.titleOverride ??
          (materias.length === 1
            ? `Práctica · ${materias[0]}`
            : materias.length > 1
              ? `Práctica · ${materias.length} materias`
              : 'Práctica por Materia y Tema'),
        subtitle:
          temas.length > 0
            ? `${temas.length} tema(s) seleccionado(s)`
            : 'Sesión corta para reforzar tus puntos débiles',
        selectedMaterias: materias,
        selectedTemas: temas,
        questionCount: count,
        timeLimitSeconds: mins > 0 ? mins * 60 : 0,
        strictClock: false,
        immediateFeedback: options?.immediateFeedback ?? false,
        explicitQuestionIds: options?.explicitQuestionIds,
      };
    }

    case 'revancha': {
      const ids = options?.explicitQuestionIds ?? [];
      return {
        mode: 'revancha',
        title: 'Revancha Espaciada',
        subtitle: 'Falladas y dudas · Ciclo 1 / 3 / 7 / 14 días (graduación: 2 días distintos)',
        questionCount: ids.length,
        timeLimitSeconds: 0,
        strictClock: false,
        explicitQuestionIds: ids,
        immediateFeedback: options?.immediateFeedback ?? true,
      };
    }
  }
}

export function generateExamSession(
  bank: Question[],
  config: ExamConfig,
  options?: {
    seed?: number;
    exposure?: QuestionExposureMap;
    now?: number;
  },
): ActiveSession {
  const seed = options?.seed ?? generateRandomSeed();
  const exposure = options?.exposure ?? {};
  const now = options?.now ?? Date.now();
  const rng = createRng(seed);
  const byId = new Map(bank.map((q) => [q.id, q]));

  const orderedSelected: Question[] = [];
  const sections: ExamSectionInfo[] = [];

  if (config.explicitQuestionIds && config.explicitQuestionIds.length > 0) {
    // Revancha repite a propósito; baraja con semilla del intento
    const list = config.explicitQuestionIds
      .map((id) => byId.get(id))
      .filter((q): q is Question => Boolean(q));
    const shuffled = shuffleArray(list, rng);
    orderedSelected.push(...shuffled);
    if (shuffled.length > 0) {
      sections.push({
        materia: config.mode === 'revancha' ? 'Revancha' : 'Práctica dirigida',
        startIndex: 0,
        count: shuffled.length,
      });
    }
  } else if (config.mode === 'materia_tema') {
    let filtered = [...bank];
    if (config.selectedMaterias && config.selectedMaterias.length > 0) {
      const matSet = new Set(config.selectedMaterias);
      filtered = filtered.filter((q) => matSet.has(q.materia));
    }
    if (config.selectedTemas && config.selectedTemas.length > 0) {
      const temaSet = new Set(config.selectedTemas);
      filtered = filtered.filter((q) => temaSet.has(q.tema));
    }
    const picked = pickPrioritizedQuestions(
      filtered,
      Math.min(config.questionCount, filtered.length),
      exposure,
      false,
      rng,
    );
    orderedSelected.push(...picked);
    if (picked.length > 0) {
      sections.push({
        materia:
          config.selectedMaterias && config.selectedMaterias.length === 1
            ? config.selectedMaterias[0]
            : 'Práctica enfocada',
        startIndex: 0,
        count: picked.length,
      });
    }
  } else {
    // Exámenes estructurados por sección en orden oficial (Diagnóstico, Oficial, Inicial 130, Intermedio 250, Extenso 420)
    const buckets = new Map<string, Question[]>();
    for (const q of bank) {
      const key = normalizeMateriaForDistribution(q.materia);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key)!.push(q);
    }

    const availableByMateria: Record<string, number> = {};
    for (const [m, list] of buckets.entries()) {
      availableByMateria[m] = list.length;
    }

    let sectionOrder: string[];
    let weights: Record<string, number>;
    let preferIpn = false;

    if (config.mode === 'diagnostico') {
      sectionOrder = DIAGNOSTICO_SECTION_ORDER;
      weights = Object.fromEntries(DIAGNOSTICO_SECTION_ORDER.map((m) => [m, 1]));
    } else {
      const preset: OfficialAreaPreset = config.areaPreset ?? 'unam_area1';
      const bp = AREA_BLUEPRINTS[preset];
      sectionOrder = bp.sectionOrder;
      weights = bp.weights;
      preferIpn = bp.institution === 'IPN';
    }

    const quotas = scaleDistributionLargestRemainder(
      weights,
      availableByMateria,
      sectionOrder,
      config.questionCount,
    );

    // Construye secciones en el orden oficial, con orden aleatorio interno dentro de cada sección
    for (const materia of sectionOrder) {
      const quota = quotas[materia] ?? 0;
      if (quota <= 0) continue;
      const candidates = buckets.get(materia) ?? [];
      const picked = pickPrioritizedQuestions(
        candidates,
        quota,
        exposure,
        preferIpn,
        rng,
      );
      if (picked.length > 0) {
        sections.push({
          materia,
          startIndex: orderedSelected.length,
          count: picked.length,
        });
        orderedSelected.push(...picked);
      }
    }
  }

  if (orderedSelected.length === 0) {
    throw new Error('No hay reactivos disponibles con los filtros seleccionados.');
  }

  // Mezcla de opciones A–D con balance de claves a lo largo del intento
  const keyCounts: [number, number, number, number] = [0, 0, 0, 0];
  const items: SessionQuestionItem[] = orderedSelected.map((q) => ({
    questionId: q.id,
    optionOrder: buildBalancedOptionOrder(q, keyCounts, rng),
  }));

  const isTimedExam =
    config.mode === 'oficial' ||
    config.mode === 'inicial' ||
    config.mode === 'intermedio' ||
    config.mode === 'extenso';

  const normalizedConfig: ExamConfig = {
    ...config,
    questionCount: items.length,
    immediateFeedback: isTimedExam ? false : config.immediateFeedback,
  };

  const endsAt =
    normalizedConfig.strictClock && normalizedConfig.timeLimitSeconds > 0
      ? now + normalizedConfig.timeLimitSeconds * 1000
      : null;

  return {
    id: `sess_${now}_${Math.floor(rng() * 100000)}`,
    seed,
    config: normalizedConfig,
    items,
    sections,
    responses: {},
    currentIndex: 0,
    elapsedSeconds: 0,
    remainingSeconds: normalizedConfig.timeLimitSeconds,
    endsAt,
    isPaused: false,
    startedAt: now,
    lastSavedAt: now,
  };
}

/**
 * Sincroniza el reloj real continuo (Oficial y los 3 niveles de 3 h).
 * El reloj sigue corriendo aunque el usuario salga de la app.
 */
export function syncStrictClock(
  session: ActiveSession,
  now: number = Date.now(),
): { elapsedSeconds: number; remainingSeconds: number; expired: boolean } {
  if (!session.config.strictClock || session.endsAt === null) {
    return {
      elapsedSeconds: session.elapsedSeconds,
      remainingSeconds: session.remainingSeconds,
      expired:
        session.config.timeLimitSeconds > 0 && session.remainingSeconds <= 0,
    };
  }
  const remainingSeconds = Math.max(0, Math.ceil((session.endsAt - now) / 1000));
  const elapsedSeconds = Math.max(
    session.elapsedSeconds,
    Math.min(
      session.config.timeLimitSeconds,
      Math.floor((now - session.startedAt) / 1000),
    ),
  );
  return {
    elapsedSeconds,
    remainingSeconds,
    expired: remainingSeconds === 0,
  };
}

/**
 * Devuelve el punto de control visual (cada cuarto del examen) sin detener el reloj.
 */
export function getQuarterCheckpoint(
  currentIndex: number,
  total: number,
): { quarter: 1 | 2 | 3 | 4; milestoneHit: 1 | 2 | 3 | null } {
  if (total < 16) {
    return { quarter: 1, milestoneHit: null };
  }
  const q1 = Math.floor(total * 0.25);
  const q2 = Math.floor(total * 0.5);
  const q3 = Math.floor(total * 0.75);

  const quarter: 1 | 2 | 3 | 4 =
    currentIndex < q1 ? 1 : currentIndex < q2 ? 2 : currentIndex < q3 ? 3 : 4;

  const milestoneHit: 1 | 2 | 3 | null =
    currentIndex === q1 ? 1 : currentIndex === q2 ? 2 : currentIndex === q3 ? 3 : null;

  return { quarter, milestoneHit };
}
