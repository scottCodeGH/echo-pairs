# Echo Pairs

A memory game you play by ear. Sixteen plates hide eight sounds, two plates each. Tap a plate to hear it, then find its twin. Every pair you find joins the backing track, so finding them all builds the whole song.

This is a one-board prototype. It exists to answer one question: is matching by ear fun?

## Play

Play it at https://scottcodegh.github.io/echo-pairs/, or run it yourself:

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Turn your sound on.

- Tap an open plate to hear it again. This doesn't cost a turn.
- You don't have to wait for a sound to finish before you tap the next plate.
- Tap a matched plate to take its part out of the song or bring it back.
- Turn on **Show sound patterns** to play with your eyes. The sand on each plate draws a figure for its sound.
- The arrow keys move between plates. Enter or Space taps one.

Each new board has a new layout, key, tempo and set of chords.

## How it works

There are no audio files and no game engine. The browser's Web Audio API makes every sound.

| File | What it does |
| --- | --- |
| `src/song.ts` | The eight parts, the chords and the keys. Edit this to change the music. |
| `src/audio.ts` | The instruments, the previews and the looping song |
| `src/board.ts` | The rules of the game |
| `src/plate.ts` | The sand, which settles into [Chladni figures](https://en.wikipedia.org/wiki/Ernst_Chladni) |
| `src/main.ts` | Connects them to the page |

The sounds are easy to tell apart, with two exceptions: the high and low bells, and the rising and falling plucks. Each of those pairs uses one instrument with two tunes that interlock.

## Checks

```bash
npm test         # rules and music data
npm run build    # type check and production build
```

The tests need Node.js 22.18 or later. Every push to `main` that passes both checks is published to GitHub Pages.

## License

MIT
