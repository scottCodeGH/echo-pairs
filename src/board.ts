/** The rules of the game. No audio, no DOM, so it can be tested on its own. */

export type Outcome = { match: boolean; plates: [number, number]; part: number };

export class Board {
  /** parts[plate] is the index of the sound under that plate. */
  readonly parts: number[];
  readonly matched: boolean[];
  open: number[] = [];
  turns = 0;
  /** One entry for each finished turn: true for a pair, false for a miss. */
  history: boolean[] = [];

  constructor(pairs: number, random: () => number = Math.random) {
    this.parts = Array.from({ length: pairs * 2 }, (_, i) => i >> 1);
    for (let i = this.parts.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [this.parts[i], this.parts[j]] = [this.parts[j], this.parts[i]];
    }
    this.matched = this.parts.map(() => false);
  }

  /** Opens a plate. Returns false if the plate can't be opened right now. */
  pick(plate: number): boolean {
    if (this.matched[plate] || this.open.includes(plate) || this.open.length === 2) return false;
    this.open.push(plate);
    if (this.open.length === 2) this.turns++;
    return true;
  }

  /** Decides a turn once two plates are open, and closes or keeps them. */
  settle(): Outcome | null {
    if (this.open.length < 2) return null;
    const [a, b] = this.open;
    const match = this.parts[a] === this.parts[b];
    if (match) this.matched[a] = this.matched[b] = true;
    this.open = [];
    this.history.push(match);
    return { match, plates: [a, b], part: this.parts[b] };
  }

  /** The sounds found so far. */
  get found(): number[] {
    return [...new Set(this.parts.filter((_, plate) => this.matched[plate]))];
  }

  /** Puts back the turns, pairs and open plates from an earlier visit. */
  restore(history: boolean[], found: number[], open: number[]): void {
    this.history = [...history];
    this.open = [...open];
    this.turns = history.length + (open.length === 2 ? 1 : 0);
    this.parts.forEach((part, plate) => (this.matched[plate] = found.includes(part)));
  }

  get pairsFound(): number {
    return this.matched.filter(Boolean).length / 2;
  }

  get won(): boolean {
    return this.matched.every(Boolean);
  }
}
