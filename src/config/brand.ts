/**
 * CONFIGURACIÓN DE MARCA, PALETA CERRADA (2026-12-31) Y MARCADORES PENDIENTES
 * ===========================================================================
 * Colores, niveles (Inicial 130 / Intermedio 250 / Extenso 420 + Oficial exacto)
 * y repositorio público ya están cerrados.
 * Lo marcado PENDIENTE lo decide Anthony. Prohibido usar logos de UNAM o IPN.
 */
export const BRAND_CONFIG = {
  /** PENDIENTE DE ANTHONY: Nombre definitivo de la plataforma */
  appName: 'Simulador Examen',
  /** PENDIENTE DE ANTHONY: Nombre corto para pantalla de inicio (máx. 12 caracteres) */
  shortName: 'Simulador',
  /** Subtítulo descriptivo neutral */
  tagline: 'Práctica tipo examen en línea · UNAM / IPN (material no oficial)',
  /** Aviso obligatorio de material no oficial */
  unofficialNotice:
    'Material de práctica independiente y no oficial. Sin logos, afiliación ni respaldo de la UNAM ni del IPN.',
  /** Aviso obligatorio en resultados */
  scoreDisclaimer:
    'Este porcentaje es solo de práctica: no es puntaje oficial ni predice ingreso.',
  /** Aviso corto de privacidad simplificada para menores (decisión cerrada) */
  privacyNotice:
    'Modo invitado sin registro y pensado para menores: nunca pedimos CURP, INE, domicilio, teléfono, escuela, ubicación ni fotos. Tu avance se guarda solo en este dispositivo.',
  /** PENDIENTE DE ANTHONY: Responsable legal/contacto del aviso de privacidad */
  privacyResponsiblePlaceholder: 'PENDIENTE_RESPONSABLE_PRIVACIDAD (definir antes de publicar)',
  /** Paleta azul seria y cómoda cerrada el 2026-12-31 (claro + oscuro opcional) */
  colors: {
    light: {
      bg: '#EEF3F8',
      surface: '#FFFFFF',
      surfaceSoft: '#E3ECF5',
      text: '#10233B',
      textSecondary: '#4A6076',
      border: '#C9D7E6',
      primary: '#14509E',
      primaryHover: '#0E3D7A',
      selection: '#DCEAF8',
      correct: '#177245',
      correctSoft: '#E2F2E8',
      wrong: '#B3261E',
      wrongSoft: '#FBE9E7',
      flag: '#8A5A00',
      flagSoft: '#FFF3D6',
      warning: '#7A4A00',
      warningSoft: '#FFF6E0',
    },
    dark: {
      bg: '#0B1726',
      surface: '#12253C',
      surfaceSoft: '#17304D',
      text: '#E8F0F8',
      textSecondary: '#A9BED4',
      border: '#24405F',
      primary: '#5B9BE8',
      primaryText: '#0B1726',
      selection: '#173A5E',
      correct: '#5FD08A',
      correctSoft: '#123524',
      wrong: '#FF9D94',
      wrongSoft: '#3D1A17',
      flag: '#FFCE6B',
      flagSoft: '#3A2E10',
      warning: '#FFCE6B',
      warningSoft: '#33270E',
    },
  },
  /** PENDIENTE DE ANTHONY: Servidor, dominio y sincronización opcional futura */
  server: {
    apiBaseUrl: null as string | null,
    syncEnabled: false,
    providerPlaceholder: 'PENDIENTE_SERVIDOR_DOMINIO (ej. Cloudflare Pages + Supabase opcional)',
  },
  /** Tamaño exacto del Diagnóstico (PENDIENTE de Anthony; configurable mientras se cierra) */
  pendingDefaults: {
    diagnosticoCountOptions: [27, 36, 45] as const,
    diagnosticoDefaultCount: 36,
  },
  /** Repositorio público oficial del proyecto */
  repositoryUrl: 'https://github.com/Thony134/simulador_examen',
  /** Versión del banco integrado */
  bankVersion: '1,448 reactivos originales + 111 visuales SVG',
} as const;
