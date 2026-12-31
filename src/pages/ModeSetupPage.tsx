import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Info, Play } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import {
  AREA_BLUEPRINTS,
  buildCoverageNotice,
  buildPresetConfig,
  normalizeMateriaForDistribution,
  scaleDistributionLargestRemainder,
  TRAINING_LEVEL_META,
} from '../services/examEngine';
import type { BankStats, Question } from '../types/bank';
import type {
  ExamConfig,
  ExamMode,
  OfficialAreaPreset,
  OfficialInstitution,
} from '../types/exam';

interface ModeSetupPageProps {
  mode: ExamMode;
  bankStats: BankStats;
  questions: Question[];
  initialMaterias?: string[];
  initialTemas?: string[];
  onBack: () => void;
  onStartExam: (config: ExamConfig) => void;
}

const UNAM_PRESETS: OfficialAreaPreset[] = [
  'unam_area1',
  'unam_area2',
  'unam_area3',
  'unam_area4',
];
const IPN_PRESETS: OfficialAreaPreset[] = [
  'ipn_ingenieria',
  'ipn_medico',
  'ipn_sociales',
];

export function ModeSetupPage({
  mode,
  bankStats,
  questions,
  initialMaterias,
  initialTemas,
  onBack,
  onStartExam,
}: ModeSetupPageProps) {
  const isExtenso = mode === 'extenso';
  const isStructuredExam =
    mode === 'oficial' ||
    mode === 'inicial' ||
    mode === 'intermedio' ||
    mode === 'extenso';

  // En Extenso (Retos) no viene preseleccionado ni el área ni la confirmación
  const [institution, setInstitution] = useState<OfficialInstitution | null>(
    isExtenso ? null : 'UNAM',
  );
  const [areaPreset, setAreaPreset] = useState<OfficialAreaPreset | null>(
    isExtenso ? null : 'unam_area1',
  );
  const [extensoAcknowledged, setExtensoAcknowledged] = useState(false);

  // Diagnóstico state (tamaño exacto PENDIENTE de Anthony -> configurable)
  const [diagCount, setDiagCount] = useState<number>(
    BRAND_CONFIG.pendingDefaults.diagnosticoDefaultCount,
  );

  // Materia / Tema state
  const [selectedMaterias, setSelectedMaterias] = useState<string[]>(
    initialMaterias && initialMaterias.length > 0
      ? initialMaterias
      : [bankStats.materias[0] || 'Matemáticas'],
  );
  const [selectedTemas, setSelectedTemas] = useState<string[]>(initialTemas ?? []);
  const [practiceCount, setPracticeCount] = useState<number>(20);
  const [useTimer, setUseTimer] = useState<boolean>(false);
  const [immediateFeedback, setImmediateFeedback] = useState<boolean>(false);

  const availableNormalizedByMateria = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      const key = normalizeMateriaForDistribution(q.materia);
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [questions]);

  const handleSelectInstitution = (next: OfficialInstitution) => {
    setInstitution(next);
    setAreaPreset(next === 'UNAM' ? 'unam_area1' : 'ipn_ingenieria');
  };

  const activeBlueprint = areaPreset ? AREA_BLUEPRINTS[areaPreset] : null;
  const targetQuestionCount = useMemo(() => {
    if (mode === 'inicial') return TRAINING_LEVEL_META.inicial.count;
    if (mode === 'intermedio') return TRAINING_LEVEL_META.intermedio.count;
    if (mode === 'extenso') return TRAINING_LEVEL_META.extenso.count;
    if (mode === 'oficial') return activeBlueprint?.officialTotal ?? 120;
    return diagCount;
  }, [mode, activeBlueprint, diagCount]);

  const scaledPreview = useMemo(() => {
    if (!isStructuredExam || !activeBlueprint) return null;
    const quotas = scaleDistributionLargestRemainder(
      activeBlueprint.weights,
      availableNormalizedByMateria,
      activeBlueprint.sectionOrder,
      targetQuestionCount,
    );
    return activeBlueprint.sectionOrder
      .map((materia) => ({ materia, count: quotas[materia] ?? 0 }))
      .filter((entry) => entry.count > 0);
  }, [isStructuredExam, activeBlueprint, availableNormalizedByMateria, targetQuestionCount]);

  const availableTemas = useMemo(() => {
    const out: { materia: string; tema: string; count: number }[] = [];
    for (const m of selectedMaterias) {
      const list = bankStats.temasByMateria[m] || [];
      for (const t of list) {
        out.push({ materia: m, tema: t.tema, count: t.count });
      }
    }
    return out;
  }, [selectedMaterias, bankStats]);

  const matchingPracticeCount = useMemo(() => {
    if (mode !== 'materia_tema') return 0;
    const matSet = new Set(selectedMaterias);
    const temaSet = new Set(selectedTemas);
    return questions.filter((q) => {
      if (matSet.size > 0 && !matSet.has(q.materia)) return false;
      if (temaSet.size > 0 && !temaSet.has(q.tema)) return false;
      return true;
    }).length;
  }, [mode, questions, selectedMaterias, selectedTemas]);

  const toggleMateria = (materia: string) => {
    setSelectedMaterias((prev) => {
      const exists = prev.includes(materia);
      const next = exists ? prev.filter((m) => m !== materia) : [...prev, materia];
      const validTemas = new Set(
        next.flatMap((m) => (bankStats.temasByMateria[m] || []).map((t) => t.tema)),
      );
      setSelectedTemas((oldTemas) => oldTemas.filter((t) => validTemas.has(t)));
      return next;
    });
  };

  const toggleTema = (tema: string) => {
    setSelectedTemas((prev) =>
      prev.includes(tema) ? prev.filter((t) => t !== tema) : [...prev, tema],
    );
  };

  const handleLaunch = () => {
    if (mode === 'diagnostico') {
      onStartExam(buildPresetConfig('diagnostico', { questionCount: diagCount }));
      return;
    }

    if (isStructuredExam && institution && areaPreset) {
      onStartExam(
        buildPresetConfig(mode, {
          institution,
          areaPreset,
        }),
      );
      return;
    }

    if (mode === 'materia_tema') {
      const effectiveCount = Math.min(practiceCount, matchingPracticeCount);
      const estimatedMins = useTimer ? Math.max(10, Math.ceil(effectiveCount * 1.25)) : 0;
      onStartExam(
        buildPresetConfig('materia_tema', {
          selectedMaterias,
          selectedTemas,
          questionCount: effectiveCount,
          timeLimitMinutes: estimatedMins,
          immediateFeedback,
        }),
      );
    }
  };

  const structuredHeading =
    mode === 'oficial'
      ? 'Configurar simulacro Oficial exacto'
      : mode === 'inicial'
        ? 'Configurar Nivel Inicial (130 reactivos · 3 h)'
        : mode === 'intermedio'
          ? 'Configurar Nivel Intermedio (250 reactivos · 3 h)'
          : 'Reto Nivel Extenso (420 reactivos · 3 h)';

  const paceSeconds = Math.round((180 * 60) / Math.max(1, targetQuestionCount));
  const coverageNotice = activeBlueprint ? buildCoverageNotice(activeBlueprint) : undefined;
  const canLaunchStructured =
    Boolean(institution && areaPreset) && (!isExtenso || extensoAcknowledged);

  return (
    <div className="page-container page-container--narrow">
      <button type="button" className="btn btn--ghost btn--sm back-link" onClick={onBack}>
        <ArrowLeft size={16} />
        <span>Volver al inicio</span>
      </button>

      <div className="setup-card">
        {mode === 'diagnostico' && (
          <>
            <h1>Configurar diagnóstico inicial</h1>
            <p className="muted">
              Evaluación equilibrada por materia para ubicar tu punto fuerte y tus 3 temas
              para avanzar.
            </p>

            <div className="form-group">
              <label className="form-label">Cantidad de reactivos (configurable)</label>
              <div className="segmented-control">
                {BRAND_CONFIG.pendingDefaults.diagnosticoCountOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`segmented-btn ${diagCount === n ? 'segmented-btn--active' : ''}`}
                    onClick={() => setDiagCount(n)}
                  >
                    {n} reactivos (~{Math.round(n * 1.25)} min)
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn btn--primary btn--lg btn--full"
              onClick={handleLaunch}
            >
              <Play size={18} />
              <span>Comenzar diagnóstico ({diagCount} reactivos)</span>
            </button>
          </>
        )}

        {isStructuredExam && (
          <>
            {isExtenso && (
              <div className="warning-banner">
                <AlertTriangle size={22} />
                <div>
                  <strong>AVISO: ESTE RETO NO ES FORMATO OFICIAL</strong>
                  <p>
                    Nivel Extenso consta de <strong>420 reactivos en 3 horas</strong> (~26
                    segundos por pregunta). Es un reto de velocidad y lectura avanzada; no
                    sustituye el simulacro oficial de precisión (UNAM 120 / IPN 140).
                  </p>
                </div>
              </div>
            )}

            <h1>{structuredHeading}</h1>
            <p className="muted">
              {mode === 'oficial'
                ? 'Referencia oficial exacta: UNAM 120 o IPN 140 reactivos en 3 horas (verifica la distribución en tu convocatoria vigente).'
                : `Escala proporcionalmente la distribución oficial de tu examen a ${targetQuestionCount} reactivos en 3 horas (~${paceSeconds} s/pregunta) con redondeo por mayor resto.`}
            </p>

            <div className="form-group">
              <label className="form-label">
                1. Elige institución {isExtenso ? '(sin preselección)' : ''}
              </label>
              <div className="segmented-control">
                <button
                  type="button"
                  className={`segmented-btn ${institution === 'UNAM' ? 'segmented-btn--active' : ''}`}
                  onClick={() => handleSelectInstitution('UNAM')}
                >
                  UNAM {mode === 'oficial' ? '· 120 / 3 h' : '· escala UNAM'}
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${institution === 'IPN' ? 'segmented-btn--active' : ''}`}
                  onClick={() => handleSelectInstitution('IPN')}
                >
                  IPN {mode === 'oficial' ? '· 140 / 3 h' : '· escala IPN'}
                </button>
              </div>
            </div>

            {institution && (
              <div className="form-group">
                <label htmlFor="area-preset" className="form-label">
                  2. Elige el área del examen
                </label>
                <select
                  id="area-preset"
                  className="select-input"
                  value={areaPreset ?? ''}
                  onChange={(e) => setAreaPreset(e.target.value as OfficialAreaPreset)}
                >
                  {(institution === 'UNAM' ? UNAM_PRESETS : IPN_PRESETS).map((p) => (
                    <option key={p} value={p}>
                      {AREA_BLUEPRINTS[p].label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {coverageNotice && (
              <div className="warning-banner warning-banner--soft" role="note">
                <Info size={20} />
                <div>
                  <strong>Aviso de cobertura del banco</strong>
                  <p>{coverageNotice}</p>
                </div>
              </div>
            )}

            {scaledPreview && (
              <div className="distribution-preview">
                <div className="distribution-preview__head">
                  <strong>
                    Distribución exacta en orden oficial ({targetQuestionCount} reactivos)
                  </strong>
                  <span>3 horas continuas · ~{paceSeconds} s/preg</span>
                </div>
                <div className="distribution-grid">
                  {scaledPreview.map((item) => (
                    <div key={item.materia} className="distribution-cell">
                      <span>{item.materia}</span>
                      <strong>{item.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="info-box">
              <strong>Reglas de esta sesión:</strong> reloj continuo de 3 h (sigue corriendo
              si sales de la app), sin retroalimentación durante, puntos de control visuales
              cada 1/4 sin detener el reloj, rotación anti-memorización y semilla única
              guardada en el resultado.
            </div>

            {isExtenso && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={extensoAcknowledged}
                  onChange={(e) => setExtensoAcknowledged(e.target.checked)}
                />
                <span>
                  Entiendo que Nivel Extenso (420 en 3 h) <strong>no es formato oficial</strong>{' '}
                  y quiero comenzar el reto.
                </span>
              </label>
            )}

            <button
              type="button"
              className={`btn ${isExtenso ? 'btn--danger' : 'btn--primary'} btn--lg btn--full`}
              disabled={!canLaunchStructured}
              onClick={handleLaunch}
            >
              <Play size={18} />
              <span>
                {isExtenso
                  ? 'Comenzar reto Extenso (420 reactivos)'
                  : `Comenzar examen (${targetQuestionCount} reactivos)`}
              </span>
            </button>
          </>
        )}

        {mode === 'materia_tema' && (
          <>
            <h1>Practicar por materia y tema</h1>
            <p className="muted">
              Elige una o varias materias y filtra temas puntuales para sesiones cortas. La
              rotación prioriza reactivos que aún no has visto.
            </p>

            <div className="form-group">
              <div className="form-label-row">
                <label className="form-label">Materias ({selectedMaterias.length})</label>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    if (selectedMaterias.length === bankStats.materias.length) {
                      setSelectedMaterias([]);
                      setSelectedTemas([]);
                    } else {
                      setSelectedMaterias([...bankStats.materias]);
                    }
                  }}
                >
                  {selectedMaterias.length === bankStats.materias.length
                    ? 'Limpiar selección'
                    : 'Seleccionar todas'}
                </button>
              </div>
              <div className="chip-row">
                {bankStats.materias.map((m) => {
                  const active = selectedMaterias.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      className={`chip ${active ? 'chip--active' : ''}`}
                      onClick={() => toggleMateria(m)}
                    >
                      {m} ({bankStats.byMateria[m]})
                    </button>
                  );
                })}
              </div>
            </div>

            {availableTemas.length > 0 && (
              <div className="form-group">
                <div className="form-label-row">
                  <label className="form-label">
                    Temas opcionales ({selectedTemas.length === 0 ? 'Todos' : selectedTemas.length})
                  </label>
                  {selectedTemas.length > 0 && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setSelectedTemas([])}
                    >
                      Usar todos los temas
                    </button>
                  )}
                </div>
                <div className="chip-row chip-row--scroll">
                  {availableTemas.map((t) => {
                    const active = selectedTemas.includes(t.tema);
                    return (
                      <button
                        key={`${t.materia}::${t.tema}`}
                        type="button"
                        className={`chip chip--sm ${active ? 'chip--active' : ''}`}
                        onClick={() => toggleTema(t.tema)}
                      >
                        {t.tema} ({t.count})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">
                Cantidad de reactivos (disponibles: {matchingPracticeCount})
              </label>
              <div className="segmented-control">
                {[10, 20, 30, 40].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`segmented-btn ${practiceCount === n ? 'segmented-btn--active' : ''}`}
                    disabled={matchingPracticeCount === 0}
                    onClick={() => setPracticeCount(n)}
                  >
                    {n} reactivos
                  </button>
                ))}
              </div>
            </div>

            <div className="toggle-list">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={useTimer}
                  onChange={(e) => setUseTimer(e.target.checked)}
                />
                <span>Activar temporizador sugerido (~75 s por reactivo)</span>
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={immediateFeedback}
                  onChange={(e) => setImmediateFeedback(e.target.checked)}
                />
                <span>Ver explicación al momento después de responder</span>
              </label>
            </div>

            <button
              type="button"
              className="btn btn--primary btn--lg btn--full"
              disabled={matchingPracticeCount === 0}
              onClick={handleLaunch}
            >
              <Play size={18} />
              <span>
                Comenzar práctica ({Math.min(practiceCount, matchingPracticeCount)} reactivos)
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
