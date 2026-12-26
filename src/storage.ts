/** Saved data. Private windows can refuse storage, and the game works without it. */

export function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(`echo-pairs:${key}`) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(`echo-pairs:${key}`, JSON.stringify(value));
  } catch {
    // Nothing to do: the score just isn't kept.
  }
}
