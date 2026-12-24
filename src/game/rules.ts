export type Mark = 'X' | 'O';
export type Board = readonly (Mark | null)[];

export type Outcome =
  | { kind: 'playing' }
  | { kind: 'draw' }
  | { kind: 'win'; mark: Mark; line: readonly number[] };

export const CELL_COUNT = 9;

const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function emptyBoard(): Board {
  return Array<null>(CELL_COUNT).fill(null);
}

export function otherMark(mark: Mark): Mark {
  return mark === 'X' ? 'O' : 'X';
}

export function freeCells(board: Board): number[] {
  return board.flatMap((cell, index) => (cell === null ? [index] : []));
}

export function placeMark(board: Board, index: number, mark: Mark): Board {
  if (board[index] !== null) {
    throw new RangeError(`Cell ${index} is not free`);
  }
  return board.map((cell, i) => (i === index ? mark : cell));
}

export function outcomeOf(board: Board): Outcome {
  for (const line of LINES) {
    const mark = board[line[0]];
    if (mark && mark === board[line[1]] && mark === board[line[2]]) {
      return { kind: 'win', mark, line };
    }
  }
  return board.includes(null) ? { kind: 'playing' } : { kind: 'draw' };
}
