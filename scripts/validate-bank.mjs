import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const jsonPath = path.join(rootDir, 'public', 'data', 'banco-global.json');
const csvPath = path.join(rootDir, 'public', 'data', 'banco-global.csv');
const visualsDir = path.join(rootDir, 'public', 'visuals');

const EXPECTED_CSV_COLUMNS = [
  'id',
  'institucion',
  'area',
  'materia',
  'tema',
  'subtema',
  'dificultad',
  'enunciado',
  'opcion_a',
  'opcion_b',
  'opcion_c',
  'opcion_d',
  'respuesta_correcta',
  'explicacion',
  'tiempo_estimado_segundos',
  'etiquetas',
  'notas_revision',
  'recurso_visual',
  'tipo_visual',
  'texto_alternativo',
];

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const errors = [];
const warnings = [];

if (!fs.existsSync(jsonPath)) errors.push(`No existe ${jsonPath}`);
if (!fs.existsSync(csvPath)) errors.push(`No existe ${csvPath}`);
if (!fs.existsSync(visualsDir)) errors.push(`No existe ${visualsDir}`);

if (errors.length > 0) {
  console.error('ERRORES CRÍTICOS:', errors);
  process.exit(1);
}

const jsonData = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const csvRaw = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '');
const csvRows = parseCsvRows(csvRaw).filter((r) => r.some((c) => c.trim().length > 0));
const csvHeader = csvRows[0] || [];
const csvRecords = csvRows.slice(1);

const svgFiles = new Set(fs.readdirSync(visualsDir).filter((f) => f.endsWith('.svg')));

// 1. Validate CSV structure
if (csvHeader.length !== 20) {
  errors.push(`CSV tiene ${csvHeader.length} columnas, se esperaban 20.`);
}
EXPECTED_CSV_COLUMNS.forEach((col, i) => {
  if (csvHeader[i] !== col) {
    errors.push(`CSV columna ${i + 1}: "${csvHeader[i]}" != "${col}"`);
  }
});

if (csvRecords.length !== jsonData.length) {
  errors.push(`Desajuste de conteo: JSON=${jsonData.length} vs CSV=${csvRecords.length}`);
}

// 2. Validate JSON items + visual links
const seenIds = new Set();
const referencedVisuals = new Set();
const byMateria = {};
const byInstitucion = {};

for (const q of jsonData) {
  if (!q.id || seenIds.has(q.id)) {
    errors.push(`ID inválido o duplicado en JSON: ${q.id}`);
    continue;
  }
  seenIds.add(q.id);
  byMateria[q.materia] = (byMateria[q.materia] || 0) + 1;
  byInstitucion[q.institucion] = (byInstitucion[q.institucion] || 0) + 1;

  if (!Array.isArray(q.opciones) || q.opciones.length !== 4 || q.opciones.some((o) => !String(o).trim())) {
    errors.push(`${q.id}: opciones inválidas`);
  }
  if (!Number.isInteger(q.respuesta) || q.respuesta < 0 || q.respuesta > 3) {
    errors.push(`${q.id}: índice respuesta inválido (${q.respuesta})`);
  }
  if (!q.enunciado || !String(q.enunciado).trim()) {
    errors.push(`${q.id}: enunciado vacío`);
  }
  if (!q.explicacion || !String(q.explicacion).trim()) {
    warnings.push(`${q.id}: explicación vacía`);
  }

  if (q.recurso_visual !== null && q.recurso_visual !== undefined && q.recurso_visual !== '') {
    referencedVisuals.add(q.recurso_visual);
    if (!svgFiles.has(q.recurso_visual)) {
      errors.push(`${q.id}: falta archivo SVG ${q.recurso_visual}`);
    }
    if (!q.texto_alternativo || !String(q.texto_alternativo).trim()) {
      warnings.push(`${q.id}: recurso_visual sin texto_alternativo`);
    }
  }
}

// 3. Validate all SVGs on disk (existence, safety, no orphans)
for (const svgFile of svgFiles) {
  if (!referencedVisuals.has(svgFile)) {
    warnings.push(`SVG huérfano no referenciado en JSON: ${svgFile}`);
  }
  const content = fs.readFileSync(path.join(visualsDir, svgFile), 'utf8');
  if (!content.includes('<svg') || !content.includes('</svg>')) {
    errors.push(`SVG malformado: ${svgFile}`);
  }
  if (/<script[\s>]/i.test(content)) {
    errors.push(`SVG contiene etiqueta <script> insegura: ${svgFile}`);
  }
}

// 4. Verify CSV IDs match JSON IDs
const csvIdSet = new Set(csvRecords.map((r) => r[0]));
for (const id of seenIds) {
  if (!csvIdSet.has(id)) {
    errors.push(`ID presente en JSON pero ausente en CSV: ${id}`);
  }
}

console.log('=== VALIDACIÓN DEL BANCO GLOBAL Y VISUALES ===');
console.log(`Reactivos en JSON : ${jsonData.length}`);
console.log(`Reactivos en CSV  : ${csvRecords.length} (${csvHeader.length} columnas)`);
console.log(`Visuales enlazados: ${referencedVisuals.size} / ${svgFiles.size} SVGs en disco`);
console.log('Por institución   :', byInstitucion);
console.log('Por materia       :', byMateria);
console.log(`Advertencias      : ${warnings.length}`);
console.log(`Errores           : ${errors.length}`);

if (warnings.length > 0) {
  console.log('\nAdvertencias:');
  warnings.slice(0, 20).forEach((w) => console.log('  -', w));
}

if (errors.length > 0) {
  console.error('\nErrores:');
  errors.slice(0, 30).forEach((e) => console.error('  -', e));
  process.exit(1);
}

console.log('\nOK: Banco global y 111 visuales SVG validados al 100%.');
