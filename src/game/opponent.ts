import { type Board, CELL_COUNT, type Mark, freeCells, otherMark, outcomeOf, placeMark } from './rules';

export type Skill = 'easy' | 'unbeatable';
export type RandomSource = () => number;

/** Picks a cell for `mark`. The board must still have a free cell. */
export function chooseCell(
  board: Board,
  mark: Mark,
  skill: Skill,
  random: RandomSource = Math.random,
): number {
  const free = freeCells(board);
  const candidates = skill === 'unbeatable' ? bestCells(board, mark, free) : easyCells(board, mark, free);
  const choice = candidates[Math.floor(random() * candidates.length)];
  if (choice === undefined) {
    throw new RangeError('There is no free cell to choose');
  }
  return choice;
}

/** The easy opponent finishes its own line but never notices yours. */
function easyCells(board: Board, mark: Mark, free: number[]): number[] {
  const wins = free.filter((cell) => outcomeOf(placeMark(board, cell, mark)).kind === 'win');
  return wins.length > 0 ? wins : free;
}

function bestCells(board: Board, mark: Mark, free: number[]): number[] {
  // Every opening leads to a draw, so searching the empty board would only freeze the animation.
  if (free.length === CELL_COUNT) return free;
  const scored = free.map((cell) => ({ cell, score: -bestScore(placeMark(board, cell, mark), otherMark(mark)) }));
  const best = Math.max(...scored.map(({ score }) => score));
  return scored.filter(({ score }) => score === best).map(({ cell }) => cell);
}

/** Negamax score for the player about to move. Quicker wins score higher. */
function bestScore(board: Board, mover: Mark): number {
  const outcome = outcomeOf(board);
  const free = freeCells(board);
  if (outcome.kind === 'win') return -(free.length + 1);
  if (outcome.kind === 'draw') return 0;
  return Math.max(...free.map((cell) => -bestScore(placeMark(board, cell, mover), otherMark(mover))));
}
