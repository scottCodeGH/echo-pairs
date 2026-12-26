/** The notes, chords and keys. The tunes themselves are in levels.ts. */

export type Instrument = 'drums' | 'shaker' | 'bass' | 'keys' | 'bells' | 'plucks';

/**
 * [step 0-15, tone, length in steps].
 * For pitched parts, tone counts up through the notes of the current chord:
 * 0 1 2 are the root, third and fifth, and 3 is the root an octave higher.
 * For drums, 0 is kick and 1 is snare. For the shaker, tone 1 is an accent.
 */
export type Note = [step: number, tone: number, length: number];

/** One bar of sixteenth notes that loops in the song. */
export type Part = {
  name: string;
  instrument: Instrument;
  notes: Note[];
  /** Vibration mode of the plate: decides the figure the sand settles into. */
  mode: [n: number, m: number, sign: 1 | -1];
};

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
