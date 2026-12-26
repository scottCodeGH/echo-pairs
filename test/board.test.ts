import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board } from '../src/board.ts';
import { PARTS, makeSong, pitch } from '../src/song.ts';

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

test('no two sounds share a rhythm and tune, or a sand figure', () => {
  assert.equal(new Set(PARTS.map((p) => p.instrument + JSON.stringify(p.notes))).size, PARTS.length);
  assert.equal(new Set(PARTS.map((p) => p.mode.join())).size, PARTS.length);
});

test('every pitched note is in a playable range', () => {
  for (let run = 0; run < 50; run++) {
    const song = makeSong();
    for (const part of PARTS) {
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
