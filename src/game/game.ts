import { type Daylight, atTime, daylightAt, lightName } from '../daylight';
import type { Season } from '../season';
import { BoardView, describeCell } from '../ui/board';
import { find } from '../ui/dom';
import { type Opponent, Scroll } from '../ui/scroll';
import { WORDS, type Words } from '../words';
import { World } from '../world/world';
import { Match } from './match';
import { chooseCell } from './opponent';

const THINKING_MILLISECONDS = 700;

export interface Setting {
  season: Season;
  /** The season that the date and hemisphere give. */
  automatic: Season;
  isAutomatic: boolean;
  layout: number;
  /** A time of day to preview, or null to follow the clock. */
  time: string | null;
}

/** Connects the match, the scroll, the board buttons and the 3D world. */
export class Game {
  private readonly words: Words;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly board: BoardView;
  private readonly scroll: Scroll;
  private readonly status = find('#status', HTMLElement);
  private readonly score = find('#score', HTMLElement);
  private readonly again = find('#again', HTMLButtonElement);
  private world: World | null = null;
  private match = new Match();
  private opponent: Opponent | null = null;
  private thinking = 0;
  private rivalCell: number | null = null;

  constructor(private readonly setting: Setting) {
    const { season } = setting;
    this.words = WORDS[season];
    document.documentElement.dataset.season = season;
    document.title = this.words.title;
    this.board = new BoardView(
      this.words.marks,
      (index) => this.pick(index),
      (index) => this.world?.walkToCell(index),
    );
    this.scroll = new Scroll(this.words, setting, this.calm, (opponent) => this.playAgainst(opponent));
    this.again.addEventListener('click', () => this.nextRound());
    find('#open-scroll', HTMLButtonElement).addEventListener('click', () => this.scroll.open());
    // The buttons move when "Play again" hides, so the second half of a double click could hit another one.
    const ignoreSecondClick = (event: MouseEvent) => {
      if (event.detail < 2) return;
      event.preventDefault();
      event.stopPropagation();
    };
    find('.actions', HTMLElement).addEventListener('click', ignoreSecondClick, { capture: true });
  }

  start(): void {
    // A page that embeds the game has its own way back, and a framed link could not leave the frame.
    find('#home', HTMLAnchorElement).hidden = window.parent !== window;
    this.enterWorld();
    this.refresh();
    this.scroll.open();
  }

  private enterWorld(): void {
    const canvas = find('#world', HTMLCanvasElement);
    try {
      this.world = new World(canvas, {
        season: this.setting.season,
        layout: this.setting.layout,
        calm: this.calm,
        daylight: () => this.daylight(),
      });
    } catch {
      this.leaveWorld();
      return;
    }
    canvas.addEventListener('webglcontextlost', () => this.leaveWorld());
    new ResizeObserver(() => {
      this.world?.resize();
      this.board.layOver(this.world?.cellSpots() ?? []);
    }).observe(canvas);
    const follow = (event: PointerEvent) => this.world?.walkToScreen(event.clientX, event.clientY);
    const stage = find('#stage', HTMLElement);
    stage.addEventListener('pointermove', follow);
    stage.addEventListener('pointerdown', follow);
    this.world.start();
  }

  /** The light of this moment. The page also names it, so that it can be seen from outside the canvas. */
  private daylight(): Daylight {
    const { season, time } = this.setting;
    const now = new Date();
    const light = daylightAt(time ? atTime(now, time) : now, season);
    document.documentElement.dataset.light = lightName(light);
    return light;
  }

  /** Falls back to a plain board when the browser cannot draw 3D. */
  private leaveWorld(): void {
    this.world?.dispose();
    this.world = null;
    this.board.layOver([]);
    document.documentElement.classList.add('flat');
  }

  private playAgainst(opponent: Opponent): void {
    if (opponent === this.opponent) return;
    this.opponent = opponent;
    this.match = new Match();
    this.beginRound();
  }

  private nextRound(): void {
    this.match.nextRound();
    this.beginRound();
    this.board.focusFirst();
  }

  private beginRound(): void {
    window.clearTimeout(this.thinking);
    this.rivalCell = null;
    this.refresh();
    this.letRivalMove();
  }

  private pick(index: number): void {
    if (this.isRivalTurn() || !this.match.play(index)) return;
    this.refresh();
    this.world?.walkToCell(index);
    this.letRivalMove();
  }

  private isRivalTurn(): boolean {
    return this.opponent !== 'friend' && this.match.turn === 'O' && this.match.outcome.kind === 'playing';
  }

  private letRivalMove(): void {
    const skill = this.opponent;
    if (!this.isRivalTurn() || skill === null || skill === 'friend') return;
    this.thinking = window.setTimeout(() => {
      this.rivalCell = chooseCell(this.match.board, 'O', skill);
      this.match.play(this.rivalCell);
      this.world?.hopRival();
      this.refresh();
    }, THINKING_MILLISECONDS);
  }

  private refresh(): void {
    const { board, outcome, scores } = this.match;
    const [first, second] = this.playerNames();
    this.board.show(board, outcome.kind !== 'playing' || this.isRivalTurn(), outcome.kind === 'win' ? outcome.line : []);
    this.status.textContent = this.statusText();
    this.score.textContent = `${first} ${scores.X}, ${second} ${scores.O}, draws ${scores.draw}`;
    this.again.hidden = outcome.kind === 'playing';

    this.world?.showBoard(board);
    if (outcome.kind === 'win') {
      this.world?.celebrate(outcome.line, outcome.mark === 'X' || this.opponent === 'friend');
    }
  }

  private playerNames(): readonly [string, string] {
    return this.opponent === 'friend' ? ['Player 1', 'Player 2'] : ['You', this.words.rival];
  }

  private statusText(): string {
    const { outcome, turn } = this.match;
    const [first, second] = this.playerNames();
    if (outcome.kind === 'draw') return 'A draw. Nobody got three in a row.';
    if (outcome.kind === 'win') {
      if (outcome.mark === 'O') return `${second} wins this round.`;
      return this.opponent === 'friend' ? `${first} wins this round.` : 'You win this round!';
    }
    if (this.opponent === 'friend') {
      return `${turn === 'X' ? first : second}, place your ${this.words.marks[turn]}.`;
    }
    if (turn === 'O') return `${second} is thinking.`;
    return this.rivalCell === null
      ? 'Your turn. Pick a spot.'
      : `${second} took ${describeCell(this.rivalCell)}. Your turn.`;
  }
}
