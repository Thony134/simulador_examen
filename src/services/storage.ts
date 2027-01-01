import type {
  ActiveSession,
  AttemptRecord,
  LocalBackupPayload,
  QuestionExposureMap,
  RevanchaItem,
  UserPreferences,
} from '../types/exam';
import type { Question } from '../types/bank';

const DB_NAME = 'simulador_examen_db_v1';
const STORE_NAME = 'kv';
const LS_PREFIX = 'sim_exam_v1:';

const KEYS = {
  ACTIVE_SESSION: 'active_session',
  ATTEMPTS: 'attempts',
  REVANCHA: 'revancha',
  EXPOSURE: 'question_exposure',
  PREFERENCES: 'preferences',
  BANK_CACHE: 'bank_cache',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  fontSize: 'normal',
  showTimerWarning: true,
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    const timeout = window.setTimeout(() => resolve(null), 2000);
    const done = (db: IDBDatabase | null) => {
      window.clearTimeout(timeout);
      resolve(db);
    };
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onblocked = () => done(null);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => done(request.result);
      request.onerror = () => done(null);
    } catch {
      done(null);
    }
  });
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return lsGet<T>(key);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        if (req.result !== undefined) {
          resolve(req.result as T);
        } else {
          resolve(lsGet<T>(key));
        }
      };
      req.onerror = () => resolve(lsGet<T>(key));
    } catch {
      resolve(lsGet<T>(key));
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  lsSet(key, value);
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      const timeout = window.setTimeout(() => resolve(), 2000);
      tx.oncomplete = () => { window.clearTimeout(timeout); resolve(); };
      tx.onerror = () => { window.clearTimeout(timeout); resolve(); };
      tx.onabort = () => { window.clearTimeout(timeout); resolve(); };
    } catch {
      resolve();
    }
  });
}

async function idbDelete(key: string): Promise<void> {
  lsRemove(key);
  const db = await openDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      const timeout = window.setTimeout(() => resolve(), 2000);
      tx.oncomplete = () => { window.clearTimeout(timeout); resolve(); };
      tx.onerror = () => { window.clearTimeout(timeout); resolve(); };
      tx.onabort = () => { window.clearTimeout(timeout); resolve(); };
    } catch {
      resolve();
    }
  });
}

function lsGet<T>(key: string): T | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(LS_PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function lsSet<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (key === KEYS.BANK_CACHE) return;
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // Quota exceeded or private browsing — IndexedDB remains primary
  }
}

function lsRemove(key: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(LS_PREFIX + key);
  } catch {
    // ignore
  }
}

export const storage = {
  async getActiveSession(): Promise<ActiveSession | null> {
    return idbGet<ActiveSession>(KEYS.ACTIVE_SESSION);
  },

  async saveActiveSession(session: ActiveSession): Promise<void> {
    await idbSet(KEYS.ACTIVE_SESSION, {
      ...session,
      lastSavedAt: Date.now(),
    });
  },

  async clearActiveSession(): Promise<void> {
    await idbDelete(KEYS.ACTIVE_SESSION);
  },

  async getAttempts(): Promise<AttemptRecord[]> {
    const list = await idbGet<AttemptRecord[]>(KEYS.ATTEMPTS);
    return Array.isArray(list) ? list : [];
  },

  async saveAttempt(attempt: AttemptRecord): Promise<AttemptRecord[]> {
    const existing = await this.getAttempts();
    // Decisión cerrada: intentos terminados inmutables
    if (existing.some((a) => a.id === attempt.id)) {
      return existing;
    }
    const updated = [attempt, ...existing].slice(0, 150);
    await idbSet(KEYS.ATTEMPTS, updated);
    return updated;
  },

  async deleteAttempt(attemptId: string): Promise<AttemptRecord[]> {
    const existing = await this.getAttempts();
    const updated = existing.filter((a) => a.id !== attemptId);
    await idbSet(KEYS.ATTEMPTS, updated);
    return updated;
  },

  async clearAttempts(): Promise<void> {
    await idbSet(KEYS.ATTEMPTS, []);
  },

  async getRevanchaQueue(): Promise<RevanchaItem[]> {
    const list = await idbGet<RevanchaItem[]>(KEYS.REVANCHA);
    return Array.isArray(list) ? list : [];
  },

  async saveRevanchaQueue(items: RevanchaItem[]): Promise<void> {
    await idbSet(KEYS.REVANCHA, items);
  },

  async getQuestionExposure(): Promise<QuestionExposureMap> {
    const map = await idbGet<QuestionExposureMap>(KEYS.EXPOSURE);
    return map && typeof map === 'object' ? map : {};
  },

  async recordQuestionExposure(
    questionIds: string[],
    seenAt: number = Date.now(),
  ): Promise<QuestionExposureMap> {
    const current = await this.getQuestionExposure();
    const next: QuestionExposureMap = { ...current };
    for (const id of questionIds) {
      next[id] = seenAt;
    }
    await idbSet(KEYS.EXPOSURE, next);
    return next;
  },

  async getPreferences(): Promise<UserPreferences> {
    const prefs = await idbGet<UserPreferences>(KEYS.PREFERENCES);
    return { ...DEFAULT_PREFERENCES, ...(prefs || {}) };
  },

  async savePreferences(prefs: UserPreferences): Promise<void> {
    await idbSet(KEYS.PREFERENCES, prefs);
  },

  async getCachedBank(): Promise<{ questions: Question[]; cachedAt: number } | null> {
    return idbGet<{ questions: Question[]; cachedAt: number }>(KEYS.BANK_CACHE);
  },

  async saveCachedBank(questions: Question[]): Promise<void> {
    await idbSet(KEYS.BANK_CACHE, { questions, cachedAt: Date.now() });
  },

  async exportBackup(): Promise<LocalBackupPayload> {
    const [attempts, revancha, exposure, preferences] = await Promise.all([
      this.getAttempts(),
      this.getRevanchaQueue(),
      this.getQuestionExposure(),
      this.getPreferences(),
    ]);
    return {
      version: 1,
      exportedAt: Date.now(),
      attempts,
      revancha,
      exposure,
      preferences,
    };
  },

  async importBackup(payload: unknown): Promise<{ attemptsCount: number; revanchaCount: number }> {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Archivo de respaldo inválido.');
    }
    const data = payload as Partial<LocalBackupPayload>;
    if (data.version !== 1 || !Array.isArray(data.attempts) || !Array.isArray(data.revancha)) {
      throw new Error('Formato de respaldo incompatible (se esperaba versión 1).');
    }
    await idbSet(KEYS.ATTEMPTS, data.attempts);
    await idbSet(KEYS.REVANCHA, data.revancha);
    if (data.exposure && typeof data.exposure === 'object') {
      await idbSet(KEYS.EXPOSURE, data.exposure);
    }
    if (data.preferences) {
      await idbSet(KEYS.PREFERENCES, { ...DEFAULT_PREFERENCES, ...data.preferences });
    }
    return {
      attemptsCount: data.attempts.length,
      revanchaCount: data.revancha.length,
    };
  },

  async resetAllLocalData(): Promise<void> {
    await Promise.all([
      this.clearActiveSession(),
      this.clearAttempts(),
      this.saveRevanchaQueue([]),
      idbSet(KEYS.EXPOSURE, {}),
      this.savePreferences(DEFAULT_PREFERENCES),
    ]);
  },
};
