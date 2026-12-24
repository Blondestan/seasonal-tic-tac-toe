import type { Season } from '../season';
import type { Words } from '../words';
import { find } from './dom';

export const OPPONENTS = ['easy', 'unbeatable', 'friend'] as const;
export type Opponent = (typeof OPPONENTS)[number];

const ROLL_MILLISECONDS = 650;

/** The parchment scroll that greets the visitor. It rolls away when they go outside. */
export class Scroll {
  private readonly dialog = find('#scroll', HTMLDialogElement);
  private readonly form = find('#scroll-form', HTMLFormElement);
  private rolling = false;

  constructor(
    words: Words,
    season: Season,
    private readonly calm: boolean,
    private readonly onClose: (opponent: Opponent) => void,
  ) {
    find('#scroll-title', HTMLElement).textContent = words.title;
    find('#scroll-intro', HTMLElement).textContent = words.intro;
    const begin = find('#begin', HTMLButtonElement);
    begin.textContent = words.begin;
    // A plain click, because a sandboxed iframe without allow-forms never fires submit.
    begin.addEventListener('click', () => this.close());
    find(`.seasons a[data-to="${season}"]`, HTMLAnchorElement).setAttribute('aria-current', 'page');

    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.dialog.addEventListener('click', (event) => {
      if (event.target === this.dialog) this.close();
    });
  }

  open(): void {
    if (this.dialog.open) return;
    this.dialog.showModal();
    // Reading the size first makes the browser animate from the rolled-up state.
    this.dialog.getBoundingClientRect();
    this.dialog.classList.add('unrolled');
  }

  private close(): void {
    if (this.rolling) return;
    this.rolling = true;
    this.dialog.classList.remove('unrolled');
    window.setTimeout(
      () => {
        this.rolling = false;
        this.dialog.close();
        this.onClose(this.opponent());
      },
      this.calm ? 0 : ROLL_MILLISECONDS,
    );
  }

  private opponent(): Opponent {
    const chosen = new FormData(this.form).get('opponent');
    return OPPONENTS.find((option) => option === chosen) ?? 'easy';
  }
}
