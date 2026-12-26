import { LEVELS, type Level } from './levels.ts';

/**
 * What the browser keeps, so that a refresh doesn't lose or restart the day's
 * board. It includes the open plates, or a refresh would give a free listen.
 */
export type DailyProgress = { day: string; history: boolean[]; found: number[]; open: number[]; won: boolean };

/** The player's own calendar date, such as 2026-12-26. */
export function dayOf(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function dayName(day: string): string {
  return new Date(`${day}T12:00`).toLocaleDateString('en', { month: 'long', day: 'numeric' });
}

/**
 * Random numbers that are the same for everyone who starts from the same text.
 * It uses whole-number arithmetic only, so every browser gets the same result.
 */
export function seededRandom(text: string): () => number {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** The daily board always has eight sounds, so scores can be compared. */
export function dailyLevel(random: () => number): Level {
  const full = LEVELS.filter((level) => level.parts.length === 8);
  return full[Math.floor(random() * full.length)];
}

/** One symbol for each turn: a note for a pair, a blank for a miss. */
export function trail(history: boolean[]): string {
  const symbols = history.map((match) => (match ? '🎵' : '⚪'));
  const rows: string[] = [];
  while (symbols.length) rows.push(symbols.splice(0, 8).join(''));
  return rows.join('\n');
}

export function shareText(day: string, history: boolean[], address: string): string {
  return `Echo Pairs, ${dayName(day)}\n${history.length} turns\n${trail(history)}\n${address}`;
}
