import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { clearMemoryBank } from '../services/bankLoader';
import type { Question } from '../types/bank';

const mockQuestions: Question[] = [
  {
    id: 'MAT-009',
    institucion: 'UNAM/IPN',
    materia: 'Matemáticas',
    tema: 'Álgebra básica',
    subtema: 'Perímetro',
    dificultad: 'media',
    enunciado: 'Encuentra el perímetro del rectángulo mostrado.',
    opciones: ['12x - 4y', '6x - 2y', '9x - 2y', '12x + 4y'],
    respuesta: 0,
    explicacion: 'Se suman los cuatro lados: 2(3x - 2y) + 2(3x) = 12x - 4y.',
    tiempo_estimado_segundos: 60,
    recurso_visual: 'MAT-009.svg',
    tipo_visual: 'figura_geometrica',
    texto_alternativo: 'Rectángulo con base 3x - 2y y altura 3x.',
  },
  {
    id: 'ESP-001',
    institucion: 'UNAM/IPN',
    materia: 'Español',
    tema: 'Funciones de la lengua',
    subtema: 'Apelativa',
    dificultad: 'facil',
    enunciado: '¿Qué función predomina en «Cierra la llave del agua»?',
    opciones: ['Fática', 'Poética', 'Referencial', 'Apelativa'],
    respuesta: 3,
    explicacion: 'Busca influir en la conducta del receptor.',
    tiempo_estimado_segundos: 45,
    recurso_visual: null,
    tipo_visual: null,
    texto_alternativo: null,
  },
];

describe('App flujo completo (Paleta claro/oscuro, Niveles 130/250/420, SVG, Resultados y Revancha)', () => {
  beforeEach(() => {
    clearMemoryBank();
    document.documentElement.dataset.theme = 'light';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockQuestions,
      }),
    );
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muestra niveles 130/250/420 + Oficial exacto, alterna tema oscuro y completa flujo con SVG y Revancha', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Entrena a ritmo real de examen/i)).toBeInTheDocument();
    });

    // Verificar nuevos niveles y ausencia de Intensivo / Maratón 400
    expect(screen.getByRole('heading', { name: /Nivel Inicial/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Nivel Intermedio/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Simulacro Oficial exacto/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Nivel Extenso · 420 preguntas \/ 3 h/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Maratón 400/i)).not.toBeInTheDocument();

    // Verificar avisos legales y privacidad para menores
    expect(screen.getByText(/Material de práctica independiente y no oficial/i)).toBeInTheDocument();
    expect(screen.getByText(/nunca pedimos CURP, INE/i)).toBeInTheDocument();

    // Alternar modo oscuro
    await user.click(screen.getByRole('button', { name: /Cambiar a modo oscuro/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');

    // Comenzar diagnóstico
    await user.click(screen.getByRole('button', { name: /Comenzar diagnóstico/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pregunta 1 de 2/i)).toBeInTheDocument();
    });

    const zoomBtn = screen.queryByRole('button', { name: /Ampliar recurso visual/i });
    if (zoomBtn) {
      await user.click(zoomBtn);
      expect(
        screen.getByRole('dialog', { name: /Vista ampliada del recurso visual/i }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Cerrar vista ampliada/i }));
    }

    const radios1 = screen.getAllByRole('radio');
    await user.click(radios1[0]);
    await user.click(screen.getByRole('button', { name: /Marcar duda/i }));
    await user.click(screen.getByRole('button', { name: /Siguiente/i }));

    await waitFor(() => {
      expect(screen.getByText(/Pregunta 2 de 2/i)).toBeInTheDocument();
    });

    const zoomBtn2 = screen.queryByRole('button', { name: /Ampliar recurso visual/i });
    if (zoomBtn2) {
      await user.click(zoomBtn2);
      expect(
        screen.getByRole('dialog', { name: /Vista ampliada del recurso visual/i }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Cerrar vista ampliada/i }));
    }

    await user.click(screen.getByRole('button', { name: /Entregar/i }));
    expect(screen.getByText(/Revisión antes de entregar/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Entregar examen/i }));

    await waitFor(() => {
      expect(screen.getByText(/no es puntaje oficial ni predice ingreso/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Semilla #/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Tus 3 temas para avanzar/i }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /Practicar 10/i }).length,
    ).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Abrir Revancha/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Revancha Espaciada/i })).toBeInTheDocument();
    });
    expect(screen.getByText(/1 \/ 3 \/ 7 \/ 14 días/i)).toBeInTheDocument();
  });
});
