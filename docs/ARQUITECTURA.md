# Arquitectura — Simulador Examen (PWA Offline-First)

Alineada al **Contexto Compartido y Diseño y Modos (actualizado 2026-12-31)**.

## Decisiones arquitectónicas cerradas
1. **PWA estática-first (Vite + React + TypeScript)**: sin backend obligatorio ni costos en v1; lista para hosting estático gratuito (como Cloudflare Pages cuando se decida publicar).
2. **Invitado primero, privacidad para menores**: sin registro ni datos personales sensibles (nunca CURP, INE, domicilio, teléfono, escuela, ubicación ni fotos).
3. **Niveles continuos de 3 horas y escalado por mayor resto**:
   - `Inicial (130)`, `Intermedio (250)`, `Extenso (420 en Retos, sin preselección)` y `Oficial exacto (UNAM 120 / IPN 140)`.
   - `scaleDistributionLargestRemainder` en `src/services/examEngine.ts` escala proporcionalmente cada área oficial respetando capacidad del banco y emitiendo `coverageNotice` si faltan materias aún sin banco.
   - Reloj continuo real (`endsAt` + `syncStrictClock`) que sigue corriendo al salir de la app; puntos de control visuales cada 1/4 del examen sin detener el reloj.
4. **Rotación anti-memorización**:
   - Historial local de exposición (`QuestionExposureMap` en IndexedDB/`localStorage`) que prioriza reactivos no vistos y luego los vistos hace más tiempo.
   - Secciones en orden oficial de examen con orden interno barajado por semilla.
   - Mezcla de opciones A–D con balance de claves (`buildBalancedOptionOrder`), preservando orden en visuales con paneles etiquetados A–D.
   - Semilla (`seed`) guardada en `ActiveSession` y preservada en `AttemptRecord` inmutable (`Object.freeze`).
   - Revancha espaciada (`1 / 3 / 7 / 14 días`, graduación tras **2 aciertos en días distintos**) repite a propósito.
5. **PWA segura para exámenes**:
   - Service Worker Workbox (`registerType: 'prompt'`) con **121 entradas únicas** (shell + `banco-global.json` + 111 SVGs).
   - Nunca actualiza ni recarga a mitad de un examen.
6. **Paleta azul seria (claro + oscuro opcional)**:
   - Claro: `#EEF3F8` fondo, `#FFFFFF` superficie, `#10233B` texto, `#14509E` primario, `#DCEAF8` selección.
   - Oscuro: `#0B1726` fondo, `#12253C` superficie, `#E8F0F8` texto, `#5B9BE8` primario con texto `#0B1726`, `#173A5E` selección con texto `#E8F0F8`, `#24405F` borde separador.
