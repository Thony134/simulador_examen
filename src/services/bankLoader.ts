import type { LoadedBank } from '../types/bank';
import { validateBank } from './bankValidator';
import { storage } from './storage';

const BANK_URL = `${import.meta.env.BASE_URL}data/banco-global.json`;

let memoryBank: LoadedBank | null = null;

export function getVisualUrl(filename: string | null | undefined): string | null {
  if (!filename) return null;
  const clean = filename.trim();
  if (!clean) return null;
  return `${import.meta.env.BASE_URL}visuals/${encodeURIComponent(clean)}`;
}

export async function loadBank(forceRefresh = false): Promise<LoadedBank> {
  if (memoryBank && !forceRefresh) return memoryBank;

  try {
    const response = await fetch(BANK_URL, {
      cache: forceRefresh ? 'reload' : 'default',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al cargar el banco de reactivos`);
    }
    const raw = (await response.json()) as unknown;
    const { questions, report } = validateBank(raw);
    if (questions.length === 0) {
      throw new Error('El banco cargado no contiene reactivos válidos.');
    }

    const byId = new Map(questions.map((q) => [q.id, q]));
    const loaded: LoadedBank = {
      questions,
      byId,
      stats: report.stats,
      validation: report,
      loadedAt: Date.now(),
      source: 'network',
    };
    memoryBank = loaded;

    // Persist validated bank in IndexedDB so it stays available offline
    void storage.saveCachedBank(questions);
    return loaded;
  } catch (networkErr) {
    const cached = await storage.getCachedBank();
    if (cached && cached.questions.length > 0) {
      const { questions, report } = validateBank(cached.questions);
      const byId = new Map(questions.map((q) => [q.id, q]));
      const loaded: LoadedBank = {
        questions,
        byId,
        stats: report.stats,
        validation: report,
        loadedAt: cached.cachedAt,
        source: 'cache',
      };
      memoryBank = loaded;
      return loaded;
    }
    throw networkErr;
  }
}

export function clearMemoryBank(): void {
  memoryBank = null;
}
