# Simulador Examen — PWA de Práctica UNAM / IPN (Material No Oficial)

> **Aviso obligatorio:** Este proyecto es **material de práctica independiente y no oficial**. No usa logos ni mantiene afiliación, patrocinio ni respaldo de la **UNAM** ni del **IPN**. Los porcentajes mostrados son únicamente orientativos de práctica: **no representan un puntaje oficial ni predicen ingreso**.

Aplicación web progresiva (**PWA**) gratuita, *mobile-first* y **offline-first** construida con **Vite + React + TypeScript**. Funciona en **iPhone (Safari → Añadir a pantalla de inicio)**, **Android (Chrome)** y **PC/Mac**, en **modo invitado sin registro** y con **privacidad simplificada para menores** (nunca solicita ni guarda CURP, INE, domicilio, teléfono, escuela, ubicación ni fotos).

Repositorio público: [Thony134/simulador_examen](https://github.com/Thony134/simulador_examen)

---

## Características principales

### 1. Niveles de entrenamiento (3 horas, reloj continuo) y Referencia Oficial
Escalan proporcionalmente la distribución oficial de la institución y área elegidas (redondeo por **mayor resto** para sumar el total exacto), con aviso visible de cobertura cuando faltan materias aún sin banco y puntos de control visuales cada 1/4 del examen sin detener el reloj:
- **Nivel Inicial**: 130 preguntas / 3 h (~83 s por pregunta).
- **Nivel Intermedio**: 250 preguntas / 3 h (~43 s por pregunta).
- **Oficial exacto (referencia separada)**: **UNAM 120 / IPN 140** en 3 h, sin retroalimentación durante y con reloj continuo que sigue corriendo si sales de la app.
- **Sección «Retos» (al final, sin preselección)**: **Nivel Extenso** — 420 preguntas / 3 h (~26 s por pregunta), con aviso explícito de que **no es formato oficial**.
- **Práctica complementaria**:
  - **Diagnóstico** *(Empieza aquí)*: examen corto equilibrado que ubica tu punto fuerte y recomienda ruta.
  - **Por materia / tema**: sesiones cortas configurables (10 / 20 / 30 / 40), con explicación opcional al momento.
  - **Revancha espaciada**: reúne automáticamente errores, omisiones y reactivos marcados con duda en ciclo **1 / 3 / 7 / 14 días**, con graduación a *Dominada* tras completar el ciclo y acumular **al menos 2 aciertos en días distintos**.

### 2. Rotación anti-memorización
- Selección aleatoria **sin repetir reactivos dentro del intento** (el banco de 1,448 alcanza incluso para Extenso 420 sin repetir).
- **Secciones en orden oficial** del examen elegido y **orden interno aleatorio** dentro de cada materia.
- **Opciones A–D mezcladas con balance de claves** (preservando el orden fijo A–D únicamente en visuales con paneles explícitamente etiquetados).
- **Historial local de exposición**: prioriza reactivos no vistos y luego los vistos hace más tiempo (Revancha es la excepción y repite a propósito).
- **Semilla aleatoria por intento**, guardada junto con el resultado inmutable para auditoría y revisión exacta.

### 3. Banco original y visuales SVG ampliables
- `public/data/banco-global.json` y `public/data/banco-global.csv` (20 columnas): **1,448 reactivos originales transformados** y verificados.
- `public/visuals/`: **111 recursos visuales SVG originales** con texto alternativo accesible y ampliación táctil con zoom (`+` / `-` / restablecer), presentes durante el examen, en la revisión de resultados y en la Revancha.
- **Materias pendientes de rondas futuras** (no inventadas): Filosofía (UNAM Área 4), Inglés, competencia lectora (IPN) y comprensión lectora extensa.

### 4. Paleta azul seria (claro + oscuro opcional) y accesibilidad
- **Modo claro**: fondo `#EEF3F8`, superficie `#FFFFFF`, texto `#10233B`, secundario `#4A6076`, borde `#C9D7E6`, primario `#14509E`, selección `#DCEAF8`.
- **Modo oscuro opcional**: fondo `#0B1726`, superficie `#12253C`, texto `#E8F0F8`, primario `#5B9BE8` con texto `#0B1726` encima, selección `#173A5E` con texto `#E8F0F8`, borde `#24405F`.
- Tipografía del sistema (base 17 px, enunciado 18–19 px), tarjetas de opción ≥52 px, contraste AA ≥4.5:1, estados comunicados con icono + texto (nunca solo color) y reloj sobrio que solo cambia bajo 10 min (ámbar) y bajo 2 min (rojo) sin parpadeos.

### 5. PWA instalable y funcionamiento offline
- Service Worker con Workbox (`registerType: 'prompt'`) que precachea el shell de la app, `banco-global.json` y los 111 visuales SVG (**121 entradas únicas**).
- **Nunca actualiza a mitad de un examen** y guarda cada respuesta automáticamente en IndexedDB (con respaldo en `localStorage`).

---

## Cómo correrlo en local

### Requisitos
- **Node.js 20+** (probado en Windows con Node v22.11.0 y npm 10.9.0)
- Sin cuentas, sin secretos y sin servicios de pago.

### Comandos (Windows PowerShell usa `npm.cmd`; macOS/Linux usa `npm`)

```powershell
# 1. Instalar dependencias
npm.cmd install

# 2. Validar integridad del banco (JSON, CSV de 20 columnas y 111 visuales SVG)
npm.cmd run validate:bank

# 3. Correr todas las pruebas automáticas
npm.cmd run test

# 4. Iniciar servidor de desarrollo (http://localhost:5173)
npm.cmd run dev
```

### Probar la PWA real y el modo sin internet (offline)

```powershell
# Compilar build de producción local (TypeScript + Vite + Service Worker)
npm.cmd run build

# Servir localmente la PWA compilada (http://localhost:4173)
npm.cmd run preview
```

1. Abre `http://localhost:4173` y espera 2 segundos a que el Service Worker termine el precaché.
2. En DevTools → **Network** activa **Offline** y recarga: los 1,448 reactivos, los 111 SVGs, el autoguardado y los resultados siguen funcionando sin conexión.

---

## Pendientes de Anthony (no decididos por agentes)
- Nombre definitivo de marca (`src/config/brand.ts`, `vite.config.ts`, `index.html`).
- Servidor / dominio final de despliegue gratuito (`src/config/brand.ts`).
- Tamaño exacto definitivo del Diagnóstico (`src/config/brand.ts`).
- Responsable del aviso de privacidad (`src/config/brand.ts`).
- Sincronización a `banco-globalVERSION2.csv` (cuando esté disponible localmente, sustituir en `public/data/` y ejecutar `npm.cmd run validate:bank`) y revisión humana del ~10% antes de publicar.
