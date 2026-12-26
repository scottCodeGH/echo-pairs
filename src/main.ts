import '@fontsource-variable/unbounded';
import '@fontsource-variable/instrument-sans';
import './style.css';
import { Player, type Hit } from './audio';
import { Board } from './board';
import { dailyLevel, dayName, dayOf, seededRandom, shareText, type DailyProgress } from './daily';
import { LEVELS } from './levels';
import { Sand } from './plate';
import { makeSong, type Part } from './song';
import { load, save } from './storage';

const COLUMNS = 4;
const SAND_COLOR = '#fff1d6';

const find = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const plates = find<HTMLDivElement>('#plates');
const message = find<HTMLParagraphElement>('#message');
const turns = find<HTMLElement>('#turns');
const pairs = find<HTMLElement>('#pairs');
const heading = find<HTMLHeadingElement>('#name');
const best = find<HTMLElement>('#best');
const next = find<HTMLAnchorElement>('#next');
const again = find<HTMLButtonElement>('#new');
const share = find<HTMLButtonElement>('#share');
const result = find<HTMLDivElement>('#result');
const copyByHand = find<HTMLParagraphElement>('#copy-by-hand');
const showPatterns = find<HTMLInputElement>('#patterns');

const player = new Player();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Fewest turns for each level that has been finished, by level number. */
const loadBests = () => load<Record<string, number>>('bests', {});
let bests = loadBests();
let level = 1;
/** The date of the daily board on screen, or null when playing a level. */
let day: string | null = null;
let parts = LEVELS[0].parts;
let board = new Board(parts.length);
let buttons: HTMLButtonElement[] = [];
let sands: Sand[] = [];
/** When to finish the turn, on the audio clock, which stops while the tab is hidden. */
let settleAt = Infinity;
let hits: Hit[] = [];

const links = LEVELS.map(({ name }, i) => {
  const link = document.createElement('a');
  link.href = `#level-${i + 1}`;
  link.textContent = String(i + 1);
  link.title = name;
  find('#levels').append(link);
  return link;
});

const dailyLink = document.createElement('a');
dailyLink.href = '#daily';
dailyLink.textContent = 'Today';
find('#levels').prepend(dailyLink);

/** Opens the board in the address, or the first level that isn't finished. */
function openFromAddress(): void {
  // Finish a turn that is still playing, so its score goes to the level being left.
  settle();
  const cameFromNext = document.activeElement === next;
  const asked = Number(location.hash.match(/^#level-(\d+)$/)?.[1]);
  const unfinished = LEVELS.findIndex((_, i) => !bests[i + 1]) + 1;
  const wantsDaily = location.hash === '#daily' || (!LEVELS[asked - 1] && !unfinished);
  if (wantsDaily) {
    openDaily();
  } else {
    day = null;
    level = LEVELS[asked - 1] ? asked : unfinished;
    newBoard();
  }
  // The next link has just gone, so give the keyboard somewhere to carry on from.
  if (cameFromNext) heading.focus();
}

function newBoard(): void {
  settle();
  const { name, hint, parts } = LEVELS[level - 1];
  setUp(name, hint, parts, Math.random);
  message.textContent = 'Tap any plate to start.';
  render();
}

/** The date decides everything about this board, so everyone gets the same one. */
function openDaily(): void {
  day = dayOf(new Date());
  const random = seededRandom(day);
  const { hint, parts } = dailyLevel(random);
  setUp(`Today's board, ${dayName(day)}`, `${hint} Same board for everyone, one try a day.`, parts, random);

  const saved = savedDaily(day);
  if (saved) {
    board.restore(saved.history, saved.found, saved.open);
    board.found.forEach((part) => player.addPart(part));
    // A turn that was cut off by leaving still counts.
    settle();
  }
  if (!board.turns && !board.open.length) message.textContent = 'Tap any plate to start.';
  else if (!board.won) message.textContent = 'Your board is as you left it. Tap any plate.';
  else message.textContent = player.unlocked ? dailyWin() : "You finished today's board. Tap a plate to hear your song.";
  render();
}

function setUp(name: string, hint: string, newParts: Part[], random: () => number): void {
  hits = [];
  parts = newParts;
  heading.textContent = name;
  find('#hint').textContent = hint;
  player.load(parts, makeSong(random));
  board = new Board(parts.length, random);
  layPlates(board.parts.length);
}

function savedDaily(forDay: string): DailyProgress | null {
  const saved = load<DailyProgress | null>('daily', null);
  return saved?.day === forDay ? saved : null;
}

function saveDaily(): void {
  if (!day) return;
  const stored = load<DailyProgress | null>('daily', null);
  // The first finish counts, and yesterday's board never replaces today's.
  if (stored && (stored.day > day || (stored.day === day && stored.won))) return;
  const { history, found, open, won } = board;
  save('daily', { day, history, found, open, won } satisfies DailyProgress);
}

function dailyWin(): string {
  const tail = day === dayOf(new Date()) ? 'A new board comes tomorrow.' : 'Tap Today for the new board.';
  return `The whole song in ${board.turns} turns. ${tail}`;
}

function layPlates(count: number): void {
  if (buttons.length === count) return;
  buttons = Array.from({ length: count }, (_, plate) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'plate';
    button.append(document.createElement('canvas'));
    button.addEventListener('click', () => press(plate));
    return button;
  });
  plates.replaceChildren(...buttons);
  sands = buttons.map((button) => new Sand(button.querySelector('canvas')!, calm));
  sands.forEach((sand) => sand.resize());
}

function press(plate: number): void {
  const firstTap = !player.unlocked;
  player.unlock();
  // On a board from an earlier visit, the first tap starts the song instead of muting a part.
  if (firstTap && board.matched[plate]) {
    if (board.won) message.textContent = dailyWin();
    return;
  }

  // Pressing on during a finished turn settles it now, so fast players never wait.
  const justSettled = settle();
  if (justSettled?.match && (board.won || justSettled.plates.includes(plate))) return;

  if (board.matched[plate]) return togglePart(board.parts[plate]);

  const replay = board.open.includes(plate);
  if (!replay && !board.pick(plate)) return;
  saveDaily();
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
  saveDaily();
  if (board.won) finish();
  else message.textContent = outcome.match ? `${parts[outcome.part].name} found and added to the song.` : 'Those two are different.';
  render();
  return outcome;
}

function finish(): void {
  if (day) {
    message.textContent = dailyWin();
    return;
  }
  // Read them again, because another tab may have saved a score since.
  bests = loadBests();
  const previous = bests[level];
  const improved = previous !== undefined && board.turns < previous;
  bests[level] = Math.min(board.turns, previous ?? Infinity);
  save('bests', bests);
  message.textContent = `${improved ? 'Your best yet: the' : 'The'} whole song in ${board.turns} turns. Tap a plate to mute its part.`;
}

function togglePart(part: number): void {
  if (player.playing.has(part)) player.playing.delete(part);
  else player.addPart(part);
  message.textContent = `${parts[part].name} ${player.playing.has(part) ? 'back in the song' : 'muted'}.`;
  render();
}

/** Draws one small plate for each turn, filled in for a pair. */
function showHistory(): void {
  result.ariaLabel = `${board.history.length - board.pairsFound} misses and ${board.pairsFound} pairs`;
  result.replaceChildren(
    ...board.history.map((match) => {
      const turn = document.createElement('span');
      turn.classList.toggle('pair', match);
      return turn;
    }),
  );
}

async function shareResult(): Promise<void> {
  if (!day) return;
  const text = shareText(day, board.history, `${location.origin}${location.pathname}#daily`);
  // Phones have a share sheet. On a computer, copying is quicker.
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      return await navigator.share({ text });
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    message.textContent = 'Score copied. Paste it anywhere.';
  } catch {
    copyByHand.textContent = text;
    copyByHand.hidden = false;
    message.textContent = 'Your browser blocked copying. Select the text below and copy it.';
  }
}

function render(): void {
  turns.textContent = String(board.turns);
  pairs.textContent = `${board.pairsFound} of ${parts.length}`;
  best.textContent = String(bests[level] ?? '');
  best.parentElement!.hidden = day !== null || !bests[level];
  next.hidden = day !== null || !board.won || level === LEVELS.length;
  again.hidden = day !== null;
  share.hidden = result.hidden = day === null || !board.won;
  if (!result.hidden) showHistory();
  copyByHand.hidden = true;
  next.href = `#level-${level + 1}`;
  links.forEach((link, i) => {
    link.classList.toggle('done', bests[i + 1] !== undefined);
    link.ariaLabel = `Level ${i + 1}, ${LEVELS[i].name}${bests[i + 1] ? ', finished' : ''}`;
    link.ariaCurrent = !day && i + 1 === level ? 'page' : null;
  });
  const finishedToday = savedDaily(dayOf(new Date()))?.won ?? false;
  dailyLink.classList.toggle('done', finishedToday);
  dailyLink.ariaLabel = `Today's board${finishedToday ? ', finished' : ''}`;
  dailyLink.ariaCurrent = day ? 'page' : null;
  buttons.forEach((button, plate) => {
    const part = parts[board.parts[plate]];
    const open = board.open.includes(plate);
    const matched = board.matched[plate];
    const sounding = matched && player.playing.has(board.parts[plate]);
    button.classList.toggle('open', open);
    button.classList.toggle('matched', matched);
    button.classList.toggle('sounding', sounding);

    let state = 'closed';
    if (open) state = showPatterns.checked ? `open, ${part.name}` : 'open';
    if (matched) state = `${part.name}, ${sounding ? 'in the song' : 'muted'}`;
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
again.addEventListener('click', newBoard);
share.addEventListener('click', () => void shareResult());
document.addEventListener('visibilitychange', () => {
  player.setHidden(document.hidden);
  // A tab left open overnight moves on to the new day, unless a game is under way.
  if (!document.hidden && day && day !== dayOf(new Date()) && (board.won || !board.turns)) openDaily();
});
// Finish a turn that is still playing when the page closes, so its score is kept.
window.addEventListener('pagehide', () => settle());
window.addEventListener('hashchange', openFromAddress);
// After midnight the address is still #daily, so the link has to do the work itself.
dailyLink.addEventListener('click', () => {
  if (day && day !== dayOf(new Date())) openDaily();
});
// Keep the daily board the same in every open tab. While a turn is playing in
// the other tab, wait for it to finish.
window.addEventListener('storage', (event) => {
  if (!event.key?.endsWith(':daily')) return;
  const saved = day && savedDaily(day);
  if (saved && saved.open.length < 2 && day === dayOf(new Date())) openDaily();
});
new ResizeObserver(() => sands.forEach((sand) => sand.resize())).observe(plates);

openFromAddress();
requestAnimationFrame(animate);
