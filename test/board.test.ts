import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board } from '../src/board.ts';
import { dailyLevel, dayOf, seededRandom, shareText } from '../src/daily.ts';
import { LEVELS, backwards, higher } from '../src/levels.ts';
import { makeSong, pitch } from '../src/song.ts';

const twinOf = (board: Board, plate: number) => board.parts.findIndex((p, i) => p === board.parts[plate] && i !== plate);
const strangerTo = (board: Board, plate: number) => board.parts.findIndex((p) => p !== board.parts[plate]);

test('every sound is under exactly two plates', () => {
  const { parts } = new Board(8);
  for (let part = 0; part < 8; part++) assert.equal(parts.filter((p) => p === part).length, 2);
});

test('a match stays found and a miss closes, each costing one turn', () => {
  const board = new Board(8);
  board.pick(0);
  board.pick(strangerTo(board, 0));
  assert.equal(board.settle()?.match, false);
  assert.equal(board.pairsFound, 0);
  board.pick(0);
  board.pick(twinOf(board, 0));
  assert.equal(board.settle()?.match, true);
  assert.equal(board.pairsFound, 1);
  assert.equal(board.turns, 2);
});

test('a plate cannot match itself, reopen after a match, or open as a third', () => {
  const board = new Board(8);
  assert.equal(board.pick(0), true);
  assert.equal(board.pick(0), false);
  assert.equal(board.settle(), null);
  board.pick(twinOf(board, 0));
  assert.equal(board.pick(strangerTo(board, 0)), false);
  board.settle();
  assert.equal(board.pick(0), false);
});

test('finding every pair wins, and a new board starts clean', () => {
  const board = new Board(8);
  for (let plate = 0; plate < 16; plate++) {
    if (!board.pick(plate)) continue;
    board.pick(twinOf(board, plate));
    board.settle();
  }
  assert.equal(board.won, true);
  assert.equal(board.turns, 8);
  const next = new Board(8);
  assert.deepEqual([next.turns, next.pairsFound, next.won], [0, 0, false]);
});

test('within a level, no two parts share a name, a tune or a sand figure', () => {
  for (const { name, parts } of LEVELS) {
    const tune = (notes: number[][]) => JSON.stringify([...notes].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
    assert.equal(new Set(parts.map((p) => p.name)).size, parts.length, name);
    assert.equal(new Set(parts.map((p) => p.instrument + tune(p.notes))).size, parts.length, name);
    assert.equal(new Set(parts.map((p) => p.mode.join())).size, parts.length, name);
  }
});

test('every level fills whole rows of four, and none is smaller than the last', () => {
  const sizes = LEVELS.map((level) => level.parts.length);
  assert.ok(sizes.every((size) => (size * 2) % 4 === 0));
  assert.deepEqual(sizes, [...sizes].sort((a, b) => a - b));
});

test('a higher tune keeps its rhythm, and a backwards one keeps its notes', () => {
  const bells = LEVELS[0].parts[3];
  const column = (part: typeof bells, i: number) => part.notes.map((note) => note[i]);
  assert.deepEqual(column(higher(bells), 0), column(bells, 0));
  assert.notDeepEqual(column(higher(bells), 1), column(bells, 1));
  assert.deepEqual(column(backwards(bells), 1), column(bells, 1));
  assert.deepEqual(column(backwards(backwards(bells)), 0), column(bells, 0));
});

test('no note runs into the next one', () => {
  for (const part of LEVELS.flatMap((level) => level.parts)) {
    for (const [step, , length] of part.notes) {
      const later = part.notes.map(([other]) => other).filter((other) => other > step);
      assert.ok(step + length <= Math.min(16, ...later), `${part.name}, step ${step}`);
    }
  }
});

test('every pitched note is in a playable range', () => {
  for (let run = 0; run < 50; run++) {
    const song = makeSong();
    for (const part of LEVELS.flatMap((level) => level.parts)) {
      if (part.instrument === 'drums' || part.instrument === 'shaker') continue;
      for (let bar = 0; bar < 4; bar++) {
        for (const [, tone] of part.notes) {
          const midi = pitch(song, part.instrument, bar, tone);
          assert.ok(midi >= 28 && midi <= 104, `${part.name} plays ${midi}`);
        }
      }
    }
  }
});

test('a day gives everyone the same board and song', () => {
  const build = (day: string) => {
    const random = seededRandom(day);
    const level = dailyLevel(random);
    const song = makeSong(random);
    return JSON.stringify([level.name, song, new Board(level.parts.length, random).parts]);
  };
  assert.equal(build('2026-12-26'), build('2026-12-26'));
  const days = Array.from({ length: 365 }, (_, i) => dayOf(new Date(2027, 0, 1 + i)));
  assert.equal(new Set(days).size, 365);
  assert.equal(new Set(days.map(build)).size, 365);
  const names = days.map((day) => dailyLevel(seededRandom(day)).name);
  for (const name of new Set(names)) assert.ok(names.filter((n) => n === name).length > 80, name);
});

test('the day follows the local calendar, not UTC', () => {
  assert.equal(dayOf(new Date(2026, 11, 26, 0, 1)), '2026-12-26');
  assert.equal(dayOf(new Date(2026, 11, 26, 23, 59)), '2026-12-26');
});

test('a restored board carries on from the same place', () => {
  const board = new Board(8, seededRandom('x'));
  board.pick(0);
  board.pick(strangerTo(board, 0));
  board.settle();
  board.pick(0);
  board.pick(twinOf(board, 0));
  board.settle();
  const copy = new Board(8, seededRandom('x'));
  copy.restore(board.history, board.found, []);
  assert.deepEqual([copy.turns, copy.matched, copy.history], [2, board.matched, [false, true]]);
});

test('leaving with plates open gives no free listen', () => {
  const one = new Board(8);
  one.restore([], [], [3]);
  assert.deepEqual([one.turns, one.open], [0, [3]]);
  one.pick(strangerTo(one, 3));
  assert.equal(one.turns, 1);
  const two = new Board(8);
  two.restore([], [], [0, strangerTo(two, 0)]);
  assert.equal(two.settle()?.match, false);
  assert.deepEqual([two.turns, two.history], [1, [false]]);
});

test('the shared score shows the turns and not the board', () => {
  const text = shareText('2026-12-26', [false, true, ...Array(7).fill(true)], 'https://example.com/#daily');
  assert.equal(text, 'Echo Pairs, December 26\n9 turns\n⚪🎵🎵🎵🎵🎵🎵🎵\n🎵\nhttps://example.com/#daily');
});
