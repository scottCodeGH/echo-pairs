/** What the song is made of. Each part is one bar of sixteenth notes. */

export type Instrument = 'drums' | 'shaker' | 'bass' | 'keys' | 'bells' | 'plucks';

/**
 * [step 0-15, tone, length in steps].
 * For pitched parts, tone counts up through the notes of the current chord:
 * 0 1 2 are the root, third and fifth, and 3 is the root an octave higher.
 * For drums, 0 is kick and 1 is snare. For the shaker, tone 1 is an accent.
 */
export type Note = [step: number, tone: number, length: number];

export type Part = {
  name: string;
  instrument: Instrument;
  notes: Note[];
  /** Vibration mode of the plate: decides the figure the sand settles into. */
  mode: [n: number, m: number, sign: 1 | -1];
};

// The bells and the plucks come in two versions that fill each other's gaps.
// They are easy to mix up alone, and they interlock once both are playing.
export const PARTS: Part[] = [
  {
    name: 'Drums',
    instrument: 'drums',
    notes: [[0, 0, 1], [4, 1, 1], [7, 0, 1], [8, 0, 1], [12, 1, 1], [15, 1, 1]],
    mode: [1, 2, 1],
  },
  {
    name: 'Shaker',
    instrument: 'shaker',
    notes: [[0, 0, 1], [2, 1, 1], [3, 0, 1], [4, 0, 1], [6, 1, 1], [8, 0, 1], [10, 1, 1], [11, 0, 1], [12, 0, 1], [14, 1, 1]],
    mode: [3, 5, 1],
  },
  {
    name: 'Bass',
    instrument: 'bass',
    notes: [[0, 0, 3], [3, 0, 2], [6, 2, 2], [8, 0, 2], [11, 3, 1], [12, 2, 3]],
    mode: [1, 3, 1],
  },
  {
    name: 'Keys',
    instrument: 'keys',
    notes: [[2, 0, 3], [2, 1, 3], [2, 2, 3], [7, 0, 2], [7, 1, 2], [7, 2, 2], [10, 0, 5], [10, 1, 5], [10, 2, 5]],
    mode: [2, 4, -1],
  },
  {
    name: 'High bells',
    instrument: 'bells',
    notes: [[0, 2, 3], [3, 4, 3], [6, 3, 2]],
    mode: [2, 5, 1],
  },
  {
    name: 'Low bells',
    instrument: 'bells',
    notes: [[8, 1, 3], [11, 0, 1], [12, 2, 4]],
    mode: [1, 4, -1],
  },
  {
    name: 'Rising plucks',
    instrument: 'plucks',
    notes: [[0, 0, 1], [1, 1, 1], [2, 2, 1], [3, 3, 1], [8, 0, 1], [9, 1, 1], [10, 2, 1], [11, 3, 1]],
    mode: [3, 4, 1],
  },
  {
    name: 'Falling plucks',
    instrument: 'plucks',
    notes: [[4, 4, 1], [5, 3, 1], [6, 2, 1], [7, 1, 1], [12, 4, 1], [13, 3, 1], [14, 2, 1], [15, 1, 1]],
    mode: [1, 5, 1],
  },
];

/** A chord is its three notes, in semitones above the home note. */
type Chord = [number, number, number];

const PROGRESSIONS: Chord[][] = [
  [[9, 12, 16], [5, 9, 12], [0, 4, 7], [7, 11, 14]],
  [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
  [[5, 9, 12], [7, 11, 14], [4, 7, 11], [9, 12, 16]],
];

export type Song = { chords: Chord[]; home: number; stepSeconds: number };

export function makeSong(random: () => number = Math.random): Song {
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const beatsPerMinute = pick([104, 110, 116]);
  return {
    chords: pick(PROGRESSIONS),
    home: pick([46, 48, 50]),
    stepSeconds: 60 / beatsPerMinute / 4,
  };
}

const OCTAVE: Partial<Record<Instrument, number>> = { bass: -12, keys: 12, bells: 24, plucks: 12 };

/** The MIDI note for a chord tone, so 60 is middle C. */
export function pitch(song: Song, instrument: Instrument, bar: number, tone: number): number {
  const chord = song.chords[bar % song.chords.length];
  return song.home + chord[tone % 3] + 12 * Math.floor(tone / 3) + (OCTAVE[instrument] ?? 0);
}
