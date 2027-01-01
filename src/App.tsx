import { useCallback, useEffect, useMemo, useState } from 'react';
import { Layout, type NavTab } from './components/Layout';
import { BRAND_CONFIG } from './config/brand';
import { ExamPage } from './pages/ExamPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { ModeSetupPage } from './pages/ModeSetupPage';
import { ResultsPage } from './pages/ResultsPage';
import { RevanchaPage } from './pages/RevanchaPage';
import { evaluateSession } from './services/analyticsEngine';
import { loadBank } from './services/bankLoader';
import { buildPresetConfig, generateExamSession } from './services/examEngine';
import {
  getRevanchaSummary,
  updateRevanchaFromAttempt,
} from './services/revanchaEngine';
import { DEFAULT_PREFERENCES, storage } from './services/storage';
import type { LoadedBank } from './types/bank';
import type {
  ActiveSession,
  AttemptRecord,
  ExamConfig,
  ExamMode,
  QuestionExposureMap,
  RevanchaItem,
  UserPreferences,
} from './types/exam';

type ScreenState =
  | { view: 'home' }
  | { view: 'setup'; mode: ExamMode; initialMaterias?: string[]; initialTemas?: string[] }
  | { view: 'exam' }
  | { view: 'results'; attempt: AttemptRecord }
  | { view: 'revancha' }
  | { view: 'history' };

export default function App() {
  const [bank, setBank] = useState<LoadedBank | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [screen, setScreen] = useState<ScreenState>({ view: 'home' });

  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [revanchaQueue, setRevanchaQueue] = useState<RevanchaItem[]>([]);
  const [exposureMap, setExposureMap] = useState<QuestionExposureMap>({});
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineToast, setOfflineToast] = useState<string | null>(null);
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false);

  // Sincroniza tema claro/oscuro en el documento y meta theme-color
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        prefs.theme === 'dark'
          ? BRAND_CONFIG.colors.dark.bg
          : BRAND_CONFIG.colors.light.primary,
      );
    }
  }, [prefs.theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onPwaOfflineReady = () => {
      setOfflineToast('Aplicación lista para usarse sin internet.');
      window.setTimeout(() => setOfflineToast(null), 5000);
    };
    const onNeedRefresh = () => {
      setUpdateAvailable(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('pwa:offline-ready', onPwaOfflineReady);
    window.addEventListener('pwa:need-refresh', onNeedRefresh);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('pwa:offline-ready', onPwaOfflineReady);
      window.removeEventListener('pwa:need-refresh', onNeedRefresh);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [
          loadedBank,
          savedSession,
          savedAttempts,
          savedRevancha,
          savedExposure,
          savedPrefs,
        ] = await Promise.all([
          loadBank(),
          storage.getActiveSession(),
          storage.getAttempts(),
          storage.getRevanchaQueue(),
          storage.getQuestionExposure(),
          storage.getPreferences(),
        ]);
        if (cancelled) return;
        setBank(loadedBank);
        setActiveSession(savedSession);
        setAttempts(savedAttempts);
        setRevanchaQueue(savedRevancha);
        setExposureMap(savedExposure);
        setPrefs(savedPrefs);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el banco de reactivos.',
        );
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const revanchaSummary = useMemo(
    () => getRevanchaSummary(revanchaQueue),
    [revanchaQueue],
  );

  const handleToggleTheme = useCallback(() => {
    setPrefs((prev) => {
      const next: UserPreferences = {
        ...prev,
        theme: prev.theme === 'dark' ? 'light' : 'dark',
      };
      void storage.savePreferences(next);
      return next;
    });
  }, []);

  const handleToggleFontSize = useCallback(() => {
    setPrefs((prev) => {
      const next: UserPreferences = {
        ...prev,
        fontSize: prev.fontSize === 'normal' ? 'large' : 'normal',
      };
      void storage.savePreferences(next);
      return next;
    });
  }, []);

  const handleStartExam = useCallback(
    (config: ExamConfig) => {
      if (!bank) return;
      if (
        activeSession &&
        !window.confirm(
          'Tienes un examen guardado en curso. Si empiezas uno nuevo, se reemplazará el anterior. ¿Quieres continuar?',
        )
      ) {
        return;
      }
      const session = generateExamSession(bank.questions, config, {
        exposure: exposureMap,
      });
      setActiveSession(session);
      void storage.saveActiveSession(session);

      // La exposición para rotación se registra al abrir cada pregunta, no al asignar el examen.

      setScreen({ view: 'exam' });
      window.scrollTo({ top: 0 });
    },
    [bank, activeSession, exposureMap],
  );

  const handleQuestionViewed = useCallback(
    (questionId: string) => {
      if (activeSession?.config.mode === 'revancha') return;
      void storage.recordQuestionExposure([questionId]).then(setExposureMap);
    },
    [activeSession],
  );

  const handleUpdateSession = useCallback((updated: ActiveSession) => {
    setActiveSession(updated);
    void storage.saveActiveSession(updated);
  }, []);

  const handleFinishSession = useCallback(
    async (finalSession: ActiveSession) => {
      if (!bank) return;
      const attempt = evaluateSession(finalSession, bank.byId);
      const updatedRevancha = updateRevanchaFromAttempt(revanchaQueue, attempt);
      // Mostrar resultados de inmediato: guardar en el dispositivo no debe bloquear la entrega.
      setAttempts((prev) => [attempt, ...prev.filter((a) => a.id !== attempt.id)]);
      setRevanchaQueue(updatedRevancha);
      setActiveSession(null);
      setScreen({ view: 'results', attempt });
      window.scrollTo({ top: 0 });
      try {
        const updatedAttempts = await storage.saveAttempt(attempt);
        setAttempts(updatedAttempts);
        await Promise.all([
          storage.saveRevanchaQueue(updatedRevancha),
          storage.clearActiveSession(),
        ]);
      } catch {
        // El resultado ya se mostró; el guardado local se reintentará en el siguiente uso.
      }
    },
    [bank, revanchaQueue],
  );

  const handleDiscardSession = useCallback(async () => {
    if (!window.confirm('¿Quieres descartar el examen guardado en curso?')) return;
    await storage.clearActiveSession();
    setActiveSession(null);
  }, []);

  const handleStartRevancha = useCallback(
    (questionIds: string[], immediateFeedback = true) => {
      if (questionIds.length === 0) return;
      const config = buildPresetConfig('revancha', {
        explicitQuestionIds: questionIds,
        immediateFeedback,
      });
      handleStartExam(config);
    },
    [handleStartExam],
  );

  const handlePracticeTopicTen = useCallback(
    (materia: string, tema: string) => {
      if (!bank) return;
      const matching = bank.questions.filter(
        (q) => q.materia === materia && q.tema === tema,
      );
      if (matching.length === 0) {
        setScreen({
          view: 'setup',
          mode: 'materia_tema',
          initialMaterias: [materia],
          initialTemas: [tema],
        });
        return;
      }
      const config = buildPresetConfig('materia_tema', {
        selectedMaterias: [materia],
        selectedTemas: [tema],
        questionCount: Math.min(10, matching.length),
        timeLimitMinutes: 0,
        immediateFeedback: true,
        titleOverride: `Práctica rápida · ${tema}`,
      });
      handleStartExam(config);
    },
    [bank, handleStartExam],
  );

  const handleNavigate = (tab: NavTab) => {
    setScreen({ view: tab });
    window.scrollTo({ top: 0 });
  };

  const handleExportBackup = async () => {
    const payload = await storage.exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-simulador-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    await storage.importBackup(parsed);
    const [nextAttempts, nextRevancha, nextExposure, nextPrefs] = await Promise.all([
      storage.getAttempts(),
      storage.getRevanchaQueue(),
      storage.getQuestionExposure(),
      storage.getPreferences(),
    ]);
    setAttempts(nextAttempts);
    setRevanchaQueue(nextRevancha);
    setExposureMap(nextExposure);
    setPrefs(nextPrefs);
  };

  const handleResetAll = async () => {
    await storage.resetAllLocalData();
    setActiveSession(null);
    setAttempts([]);
    setRevanchaQueue([]);
    setExposureMap({});
    setPrefs(DEFAULT_PREFERENCES);
  };

  if (loadError) {
    return (
      <div className="loading-screen">
        <div className="setup-card">
          <h1>No se pudo cargar el banco de reactivos</h1>
          <p className="muted">{loadError}</p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => window.location.reload()}
          >
            Reintentar carga
          </button>
        </div>
      </div>
    );
  }

  if (!bank) {
    return (
      <div className="loading-screen" role="status" aria-live="polite">
        <div className="spinner" />
        <p>Cargando banco de reactivos y visuales SVG…</p>
      </div>
    );
  }

  const activeTab: NavTab =
    screen.view === 'revancha'
      ? 'revancha'
      : screen.view === 'history'
        ? 'history'
        : 'home';

  return (
    <Layout
      activeTab={activeTab}
      onNavigate={handleNavigate}
      dueRevanchaCount={revanchaSummary.dueNow.length}
      isOnline={isOnline}
      theme={prefs.theme}
      onToggleTheme={handleToggleTheme}
      fontSize={prefs.fontSize}
      onToggleFontSize={handleToggleFontSize}
      hideChrome={screen.view === 'exam'}
    >
      {offlineToast && screen.view !== 'exam' && (
        <div className="toast-banner" role="status">
          {offlineToast}
        </div>
      )}

      {/* Decisión cerrada: nunca actualizar a mitad de examen */}
      {updateAvailable && screen.view !== 'exam' && !activeSession && (
        <div className="update-banner" role="status">
          <span>Hay una nueva versión disponible del simulador.</span>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => void window.__applyPwaUpdate?.()}
          >
            Actualizar ahora
          </button>
        </div>
      )}

      {screen.view === 'home' && (
        <HomePage
          bankStats={bank.stats}
          bankSource={bank.source}
          activeSession={activeSession}
          dueRevanchaCount={revanchaSummary.dueNow.length}
          activeRevanchaCount={revanchaSummary.activeCount}
          totalAttempts={attempts.length}
          seenQuestionsCount={Object.keys(exposureMap).length}
          onResumeSession={() => setScreen({ view: 'exam' })}
          onDiscardSession={() => void handleDiscardSession()}
          onQuickStartDiagnostico={() =>
            handleStartExam(buildPresetConfig('diagnostico'))
          }
          onOpenModeSetup={(mode) => setScreen({ view: 'setup', mode })}
          onOpenRevancha={() => setScreen({ view: 'revancha' })}
        />
      )}

      {screen.view === 'setup' && (
        <ModeSetupPage
          mode={screen.mode}
          bankStats={bank.stats}
          questions={bank.questions}
          initialMaterias={screen.initialMaterias}
          initialTemas={screen.initialTemas}
          onBack={() => setScreen({ view: 'home' })}
          onStartExam={handleStartExam}
        />
      )}

      {screen.view === 'exam' && activeSession && (
        <ExamPage
          session={activeSession}
          bankById={bank.byId}
          onUpdateSession={handleUpdateSession}
          onQuestionViewed={handleQuestionViewed}
          onFinishSession={(finalSession) => void handleFinishSession(finalSession)}
          onExitToHome={() => setScreen({ view: 'home' })}
        />
      )}

      {screen.view === 'results' && (
        <ResultsPage
          attempt={screen.attempt}
          onBackHome={() => setScreen({ view: 'home' })}
          onPracticeTopicTen={handlePracticeTopicTen}
          onConfigureTopic={(materia, tema) =>
            setScreen({
              view: 'setup',
              mode: 'materia_tema',
              initialMaterias: [materia],
              initialTemas: [tema],
            })
          }
          onStartRevanchaNow={(ids) => handleStartRevancha(ids, true)}
          onOpenRevanchaPanel={() => setScreen({ view: 'revancha' })}
        />
      )}

      {screen.view === 'revancha' && (
        <RevanchaPage
          queue={revanchaQueue}
          bankById={bank.byId}
          onStartRevancha={handleStartRevancha}
          onGoHome={() => setScreen({ view: 'home' })}
        />
      )}

      {screen.view === 'history' && (
        <HistoryPage
          attempts={attempts}
          onViewAttempt={(attempt) => setScreen({ view: 'results', attempt })}
          onDeleteAttempt={async (id) => {
            const next = await storage.deleteAttempt(id);
            setAttempts(next);
          }}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onResetAll={handleResetAll}
          onGoHome={() => setScreen({ view: 'home' })}
        />
      )}
    </Layout>
  );
}
