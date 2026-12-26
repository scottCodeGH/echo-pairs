import '@fontsource-variable/unbounded';
import '@fontsource-variable/instrument-sans';
import './style.css';
import { Player, type Hit } from './audio';
import { Board } from './board';
import { Sand } from './plate';
import { PARTS } from './song';

const COLUMNS = 4;
const SAND_COLOR = '#fff1d6';

const find = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const plates = find<HTMLDivElement>('#plates');
const message = find<HTMLParagraphElement>('#message');
const turns = find<HTMLElement>('#turns');
const pairs = find<HTMLElement>('#pairs');
const showPatterns = find<HTMLInputElement>('#patterns');

const player = new Player();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let board = new Board(PARTS.length);
/** When to finish the turn, on the audio clock, which stops while the tab is hidden. */
let settleAt = Infinity;
let hits: Hit[] = [];

const buttons = board.parts.map((_, plate) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'plate';
  button.append(document.createElement('canvas'));
  button.addEventListener('click', () => press(plate));
  plates.append(button);
  return button;
});
const sands = buttons.map((button) => new Sand(button.querySelector('canvas')!, calm));

function press(plate: number): void {
  player.unlock();

  // Pressing on during a finished turn settles it now, so fast players never wait.
  const justSettled = settle();
  if (justSettled?.match && justSettled.plates.includes(plate)) return;

  if (board.matched[plate]) return togglePart(board.parts[plate]);

  const replay = board.open.includes(plate);
  if (!replay && !board.pick(plate)) return;
  hits = hits.filter((hit) => hit.plate === null);
  player.playPreview(board.parts[plate], plate);
  if (!replay && board.open.length === 2) {
    settleAt = player.now + player.barSeconds + 0.15;
  } else {
    message.textContent = 'Now find its twin. Tap the same plate to hear it again.';
  }
  render();
}

function settle(): ReturnType<Board['settle']> {
  settleAt = Infinity;
  const outcome = board.settle();
  if (!outcome) return null;
  hits = hits.filter((hit) => hit.plate === null);
  player.stopPreview();
  player.resumeSong();
  if (outcome.match) player.addPart(outcome.part);
  const { name } = PARTS[outcome.part];
  if (board.won) message.textContent = `That's the whole song, in ${board.turns} turns. Tap a plate to take its part out or bring it back.`;
  else message.textContent = outcome.match ? `${name} found and added to the song.` : 'Those two are different.';
  render();
  return outcome;
}

function togglePart(part: number): void {
  if (player.playing.has(part)) player.playing.delete(part);
  else player.addPart(part);
  message.textContent = `${PARTS[part].name} ${player.playing.has(part) ? 'back in' : 'taken out'}.`;
  render();
}

function newBoard(): void {
  settleAt = Infinity;
  hits = [];
  player.reset();
  board = new Board(PARTS.length);
  message.textContent = 'Tap any plate to start.';
  render();
}

function render(): void {
  turns.textContent = String(board.turns);
  pairs.textContent = `${board.pairsFound} of ${PARTS.length}`;
  buttons.forEach((button, plate) => {
    const part = PARTS[board.parts[plate]];
    const open = board.open.includes(plate);
    const matched = board.matched[plate];
    const sounding = matched && player.playing.has(board.parts[plate]);
    button.classList.toggle('open', open);
    button.classList.toggle('matched', matched);
    button.classList.toggle('sounding', sounding);

    let state = 'closed';
    if (open) state = showPatterns.checked ? `open, ${part.name}` : 'open';
    if (matched) state = `${part.name}, ${sounding ? 'in the song' : 'taken out'}`;
    const row = Math.floor(plate / COLUMNS) + 1;
    button.setAttribute('aria-label', `Row ${row}, column ${(plate % COLUMNS) + 1}: ${state}`);

    const figure = matched || (open && showPatterns.checked) ? part.mode : null;
    if (sands[plate].figure !== figure) sands[plate].show(figure);
  });
}

function animate(): void {
  const now = player.now;
  if (now >= settleAt) settle();
  const due = hits.filter((hit) => hit.time <= now);
  if (due.length) hits = hits.filter((hit) => hit.time > now);
  for (const { part, plate } of due) {
    if (plate !== null) sands[plate].strike(1);
    // The song is silent while a plate plays alone, so its sand rests too.
    else if (!player.hushed) board.parts.forEach((p, i) => p === part && board.matched[i] && sands[i].strike(0.45));
  }
  for (const sand of sands) sand.frame(SAND_COLOR);
  requestAnimationFrame(animate);
}

const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
plates.addEventListener('keydown', (event) => {
  const from = buttons.indexOf(event.target as HTMLButtonElement);
  const move = ARROWS[event.key];
  if (from < 0 || !move) return;
  event.preventDefault();
  const sameRow = Math.floor(from / COLUMNS) === Math.floor((from + move) / COLUMNS);
  if (Math.abs(move) === 1 && !sameRow) return;
  buttons[from + move]?.focus();
});

player.onHit = (hit) => hits.push(hit);
showPatterns.addEventListener('change', render);
find('#new').addEventListener('click', newBoard);
document.addEventListener('visibilitychange', () => player.setHidden(document.hidden));
new ResizeObserver(() => sands.forEach((sand) => sand.resize())).observe(plates);

render();
requestAnimationFrame(animate);
