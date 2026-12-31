import { useState } from 'react';
import { MessageSquareWarning } from 'lucide-react';

const STORAGE_KEY = 'question_reports';
const CATEGORIES = [
  'La respuesta correcta parece incorrecta',
  'Hay más de una respuesta válida',
  'El enunciado es confuso',
  'La imagen o gráfica no se ve bien',
  'Error de ortografía o formato',
  'Otro problema',
] as const;

export function ReportQuestionButton({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const saveReport = (category: string) => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const reports = raw ? (JSON.parse(raw) as unknown[]) : [];
      reports.push({ questionId, category, reportedAt: new Date().toISOString() });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // Sin almacenamiento disponible: el reporte no se conserva.
    }
    setSaved(true);
    setOpen(false);
  };

  if (saved) {
    return (
      <span className="report-saved" role="status">
        Reporte guardado en este dispositivo. Gracias.
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => setOpen(true)}
      >
        <MessageSquareWarning size={15} />
        <span>Reportar pregunta</span>
      </button>
      {open && (
        <div className="report-dialog-backdrop" role="presentation">
          <div
            className="report-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={`Reportar la pregunta ${questionId}`}
          >
            <h3>Reportar pregunta {questionId}</h3>
            <p>
              Elige el problema. El reporte se guarda solo en este dispositivo,
              sin datos personales.
            </p>
            <div className="report-dialog__options">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => saveReport(category)}
                >
                  {category}
                </button>
              ))}
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
