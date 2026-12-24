import type { SaveData } from './types';

const STORAGE_KEY = 'titan_drift_save_v1';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  highScore: 0,
  bestWave: 1,
  muted: false,
};

const memoryFallback = new Map<string, unknown>();

function readLocalFallback(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SaveData;
  } catch {
    const mem = memoryFallback.get(STORAGE_KEY);
    return (mem as SaveData) ?? null;
  }
}

function writeLocalFallback(data: SaveData): void {
  memoryFallback.set(STORAGE_KEY, data);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Sandboxed iframe — memoryFallback already updated
  }
}

function sanitizeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SAVE };
  }
  const obj = raw as Partial<SaveData>;
  return {
    schemaVersion: 1,
    highScore: Number.isFinite(obj.highScore) && (obj.highScore as number) >= 0 ? Math.floor(obj.highScore as number) : 0,
    bestWave: Number.isFinite(obj.bestWave) && (obj.bestWave as number) >= 1 ? Math.floor(obj.bestWave as number) : 1,
    muted: Boolean(obj.muted),
  };
}

export async function loadSaveData(): Promise<SaveData> {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const result = await Promise.race([
        storage.get<SaveData>(STORAGE_KEY, DEFAULT_SAVE),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      return sanitizeSave(result);
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }
  return sanitizeSave(readLocalFallback());
}

export function persistSaveData(data: SaveData): void {
  const clean = sanitizeSave(data);
  const storage = window.pillowfort?.storage;
  if (storage) {
    storage.set(STORAGE_KEY, clean).catch(() => {});
  } else {
    writeLocalFallback(clean);
  }
}

export function registerAutoSave(getSnapshot: () => SaveData): () => void {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    return storage.onAutoSave(
      () => ({ [STORAGE_KEY]: sanitizeSave(getSnapshot()) }),
      { intervalMs: 12000 },
    );
  }
  return () => {};
}
