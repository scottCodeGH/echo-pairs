# Echo Pairs

A memory game you play by ear. Each sound is hidden under two plates. Tap a plate to hear it, then find its twin. Every pair you find joins the backing track, so finding them all builds the whole song.

[![A game under way: four pairs found, and one plate open](docs/playing.png)](https://scottcodegh.github.io/echo-pairs/)

There are five levels:

1. **First sounds:** four easy sounds.
2. **Full band:** six different instruments.
3. **Tangled:** eight sounds, where two instruments each play two tunes.
4. **Up a step:** three tunes that each play at two heights.
5. **Backwards:** four tunes that each also play backwards.

**Today's board** is the same for everyone and changes at midnight. You get one try, and you can share your score without giving the board away.

All the levels are open from the start. Your best score for each one is kept in your browser.

<p>
  <img src="docs/finished.png" width="74%" alt="A finished board, where the sand on every plate has settled into a figure">
  <img src="docs/phone.png" width="21.35%" alt="The game on a phone">
</p>

## Play

Play it at https://scottcodegh.github.io/echo-pairs/, or run it yourself:

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Turn your sound on.

- Tap an open plate to hear it again. This doesn't cost a turn.
- You don't have to wait for a sound to finish before you tap the next plate.
- Tap a matched plate to mute its part of the song or bring it back.
- Turn on **Show sound patterns** to play with your eyes. The sand on each plate draws a figure for its sound.
- The arrow keys move between plates. Enter or Space taps one.

Each new board has a new layout, key, tempo and set of chords.

## How it works

There are no audio files and no game engine. The browser's Web Audio API makes every sound.

| File | What it does |
| --- | --- |
| `src/levels.ts` | The levels and their tunes. Edit this to change the music. |
| `src/song.ts` | The chords, keys and tempos |
| `src/audio.ts` | The instruments, the previews and the looping song |
| `src/board.ts` | The rules of the game |
| `src/daily.ts` | The daily board. The date is the seed, so there is no server. |
| `src/plate.ts` | The sand, which settles into [Chladni figures](https://en.wikipedia.org/wiki/Ernst_Chladni) |
| `src/main.ts` | Connects them to the page |

Every tune is written as steps up a chord, so any set of parts sounds good together. That includes a tune played over a higher or backwards copy of itself.

## Checks

```bash
npm test         # rules and music data
npm run build    # type check and production build
```

The tests need Node.js 22.18 or later. Every push to `main` that passes both checks is published to GitHub Pages.

## License

MIT
