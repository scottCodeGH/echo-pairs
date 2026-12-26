import type { Note, Part } from './song';

export type Level = { name: string; hint: string; parts: Part[] };

const drums: Part = {
  name: 'Drums',
  instrument: 'drums',
  notes: [[0, 0, 1], [4, 1, 1], [7, 0, 1], [8, 0, 1], [12, 1, 1], [15, 1, 1]],
  mode: [1, 2, 1],
};

const shaker: Part = {
  name: 'Shaker',
  instrument: 'shaker',
  notes: [[0, 0, 1], [2, 1, 1], [3, 0, 1], [4, 0, 1], [6, 1, 1], [8, 0, 1], [10, 1, 1], [11, 0, 1], [12, 0, 1], [14, 1, 1]],
  mode: [3, 5, 1],
};

const bass: Part = {
  name: 'Bass',
  instrument: 'bass',
  notes: [[0, 0, 3], [3, 0, 2], [6, 2, 2], [8, 0, 2], [11, 3, 1], [12, 2, 3]],
  mode: [1, 4, 1],
};

const keys: Part = {
  name: 'Keys',
  instrument: 'keys',
  notes: [[2, 0, 3], [2, 1, 3], [2, 2, 3], [7, 0, 2], [7, 1, 2], [7, 2, 2], [10, 0, 5], [10, 1, 5], [10, 2, 5]],
  mode: [2, 4, -1],
};

const bells: Part = {
  name: 'Bells',
  instrument: 'bells',
  notes: [[0, 2, 3], [3, 4, 3], [6, 3, 2], [10, 1, 2], [12, 2, 4]],
  mode: [1, 3, 1],
};

const plucks: Part = {
  name: 'Plucks',
  instrument: 'plucks',
  notes: [[0, 0, 1], [1, 1, 1], [2, 2, 1], [3, 3, 1], [8, 0, 1], [9, 1, 1], [10, 2, 1], [11, 3, 1]],
  mode: [1, 5, 1],
};

// Each of these pairs shares an instrument, and one fills the other's gaps.
const highBells: Part = { ...bells, name: 'High bells', notes: [[0, 2, 3], [3, 4, 3], [6, 3, 2]], mode: [2, 5, 1] };
const lowBells: Part = { ...bells, name: 'Low bells', notes: [[8, 1, 3], [11, 0, 1], [12, 2, 4]], mode: [1, 3, 1] };
const risingPlucks: Part = { ...plucks, name: 'Rising plucks', mode: [3, 4, 1] };
const fallingPlucks: Part = {
  ...plucks,
  name: 'Falling plucks',
  notes: [[4, 4, 1], [5, 3, 1], [6, 2, 1], [7, 1, 1], [12, 4, 1], [13, 3, 1], [14, 2, 1], [15, 1, 1]],
};

const flip = ({ mode: [n, m, sign] }: Part): Part['mode'] => [n, m, sign === 1 ? -1 : 1];

/** The same tune, moved up to the next note of the chord so that the two harmonise. */
export function higher(part: Part): Part {
  return {
    ...part,
    name: `Higher ${part.name.toLowerCase()}`,
    notes: part.notes.map(([step, tone, length]): Note => [step, tone + 1, length]),
    mode: flip(part),
  };
}

/**
 * The same tune, last note first. The first beat stays put, so the two still
 * line up, and each note ends before the next one starts. When one mode number is odd and the other even, the flipped figure
 * is a mirror image, which suits a tune that runs the other way.
 */
export function backwards(part: Part): Part {
  const starts = part.notes.map(([step]) => (16 - step) % 16);
  const room = (start: number) => Math.min(...starts.filter((other) => other > start), 16) - start;
  return {
    ...part,
    name: `Backwards ${part.name.toLowerCase()}`,
    notes: part.notes.map(([, tone, length], i): Note => [starts[i], tone, Math.min(length, room(starts[i]))]),
    mode: flip(part),
  };
}

const withTwins = (change: (part: Part) => Part, parts: Part[]) => parts.flatMap((part) => [part, change(part)]);

export const LEVELS: Level[] = [
  {
    name: 'First sounds',
    hint: 'Four sounds, each hidden under two plates. Find a pair by ear and it joins the song.',
    parts: [drums, bass, keys, bells],
  },
  {
    name: 'Full band',
    hint: 'Six sounds, and every one is a different instrument.',
    parts: [drums, shaker, bass, keys, bells, plucks],
  },
  {
    name: 'Tangled',
    hint: 'Eight sounds. The bells play two different tunes, and so do the plucks.',
    parts: [drums, shaker, bass, keys, highBells, lowBells, risingPlucks, fallingPlucks],
  },
  {
    name: 'Up a step',
    hint: 'The keys, bells and plucks each play one tune at two heights. Match the height too.',
    parts: [drums, bass, ...withTwins(higher, [keys, bells, plucks])],
  },
  {
    name: 'Backwards',
    hint: 'Four tunes, and each one also plays backwards. Match the direction too.',
    parts: withTwins(backwards, [drums, bass, { ...bells, mode: [2, 5, 1] }, { ...plucks, mode: [3, 4, 1] }]),
  },
];
