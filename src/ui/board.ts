import { type Board, CELL_COUNT, type Mark } from '../game/rules';
import type { CellSpot } from '../world/world';
import { find } from './dom';

export function describeCell(index: number): string {
  return `row ${Math.floor(index / 3) + 1}, column ${(index % 3) + 1}`;
}

/**
 * Nine real buttons laid over the 3D plots. They give mouse, touch, keyboard and
 * screen reader players the same board, and become a flat board when 3D is unavailable.
 */
export class BoardView {
  private readonly buttons: HTMLButtonElement[];

  constructor(
    private readonly names: Readonly<Record<Mark, string>>,
    onPick: (index: number) => void,
    onVisit: (index: number) => void,
  ) {
    this.buttons = Array.from({ length: CELL_COUNT }, (_, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'cell';
      button.addEventListener('click', () => onPick(index));
      button.addEventListener('focus', () => {
        if (button.matches(':focus-visible')) onVisit(index);
      });
      button.addEventListener('keydown', (event) => this.handleKey(event, index));
      return button;
    });
    find('#board', HTMLElement).append(...this.buttons);
  }

  show(board: Board, locked: boolean, winningLine: readonly number[]): void {
    this.buttons.forEach((button, index) => {
      const mark = board[index] ?? null;
      button.textContent = mark ?? '';
      button.setAttribute('aria-disabled', String(locked || mark !== null));
      button.classList.toggle('winning', winningLine.includes(index));
      button.setAttribute('aria-label', `${describeCell(index)}, ${mark ? this.names[mark] : 'empty'}`);
    });
  }

  /** Puts each button over its plot, or back in the plain grid when there are no plots. */
  layOver(spots: readonly CellSpot[]): void {
    this.buttons.forEach((button, index) => {
      const spot = spots[index];
      if (!spot) {
        button.removeAttribute('style');
        return;
      }
      button.style.left = `${spot.x}px`;
      button.style.top = `${spot.y}px`;
      button.style.width = `${spot.size}px`;
      button.style.height = `${spot.size * 0.86}px`;
    });
  }

  focusFirst(): void {
    this.buttons[0]?.focus();
  }

  private handleKey(event: KeyboardEvent, index: number): void {
    // Enter held down on another button must not go on to fill the cell that takes the focus.
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    this.moveFocus(event, index);
  }

  private moveFocus(event: KeyboardEvent, index: number): void {
    const column = index % 3;
    const targets: Partial<Record<string, number>> = {
      ArrowLeft: column > 0 ? index - 1 : index,
      ArrowRight: column < 2 ? index + 1 : index,
      ArrowUp: index > 2 ? index - 3 : index,
      ArrowDown: index < 6 ? index + 3 : index,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    this.buttons[target]?.focus();
  }
}
