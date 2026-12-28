const memoryFallback = new Map<string, unknown>();

function readFallback<T>(key: string, defaultValue: T): T {
  if (memoryFallback.has(key)) {
    return memoryFallback.get(key) as T;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) {
      return JSON.parse(raw) as T;
    }
  } catch {
    // Sandboxed iframe blocks direct localStorage
  }
  return defaultValue;
}

function writeFallback<T>(key: string, value: T): void {
  memoryFallback.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sandboxed iframe blocks direct localStorage
  }
}

export async function loadHighScore(): Promise<number> {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const val = await Promise.race([
        storage.get<number>('vector_breach_high_score', 0),
        new Promise<number>((resolve) => setTimeout(() => resolve(0), 600)),
      ]);
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        return val;
      }
    } catch {
      // ignore and fall back
    }
  }
  const fallback = readFallback<number>('vector_breach_high_score', 0);
  return typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 0;
}

export async function saveHighScore(score: number): Promise<void> {
  const clean = Math.max(0, Math.floor(score));
  writeFallback('vector_breach_high_score', clean);
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      await storage.set('vector_breach_high_score', clean);
    } catch {
      // ignore
    }
  }
}

export function registerAutoSave(getHighScore: () => number): () => void {
  const storage = window.pillowfort?.storage;
  if (!storage?.onAutoSave) {
    return () => {};
  }
  return storage.onAutoSave(
    () => ({
      vector_breach_high_score: Math.max(0, Math.floor(getHighScore())),
    }),
    { intervalMs: 10000 }
  );
}

export function setTouchGamepadControls(_playing: boolean): void {
  // Custom dual-thumb touch zones + glowing PARRY/EMP buttons handle mobile play directly.
  window.pillowfort?.gamepad?.setControls(null);
}
