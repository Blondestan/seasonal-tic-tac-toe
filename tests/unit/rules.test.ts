import { describe, expect, it } from 'vitest';
import { type Board, type Mark, emptyBoard, outcomeOf, placeMark } from '../../src/game/rules';

function boardFrom(text: string): Board {
  return [...text].map((cell) => (cell === '.' ? null : (cell as Mark)));
}

describe('rules', () => {
  it.each(['XXX......', '...XXX...', '......XXX', 'X..X..X..', '.X..X..X.', '..X..X..X', 'X...X...X', '..X.X.X..'])(
    'sees the winning line in %s',
    (text) => {
      const line = [...text].flatMap((cell, index) => (cell === 'X' ? [index] : []));
      expect(outcomeOf(boardFrom(text))).toEqual({ kind: 'win', mark: 'X', line });
    },
  );

  it('calls a full board without a line a draw', () => {
    expect(outcomeOf(boardFrom('XOXXOOOXX'))).toEqual({ kind: 'draw' });
  });

  it('counts a win on the last free cell as a win', () => {
    expect(outcomeOf(boardFrom('XXXOOXOXO')).kind).toBe('win');
  });

  it('keeps playing while cells are free', () => {
    expect(outcomeOf(boardFrom('XO.......')).kind).toBe('playing');
  });

  it('places a mark without changing the original board', () => {
    const before = emptyBoard();
    expect(placeMark(before, 4, 'X')[4]).toBe('X');
    expect(before).toEqual(emptyBoard());
  });

  it.each([0, -1, 9, 1.5, Number.NaN])('refuses a taken or impossible cell: %s', (index) => {
    expect(() => placeMark(boardFrom('X........'), index, 'O')).toThrow(RangeError);
  });
});
