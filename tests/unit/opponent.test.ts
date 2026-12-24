import { describe, expect, it } from 'vitest';
import { chooseCell } from '../../src/game/opponent';
import { type Board, type Mark, emptyBoard, freeCells, otherMark, outcomeOf, placeMark } from '../../src/game/rules';

const first = () => 0;

/** Plays every possible game against the unbeatable opponent and collects the winners. */
function resultsAgainst(board: Board, turn: Mark, computer: Mark, results = new Set<string>()): Set<string> {
  const outcome = outcomeOf(board);
  if (outcome.kind !== 'playing') {
    return results.add(outcome.kind === 'win' ? outcome.mark : 'draw');
  }
  const moves = turn === computer ? [chooseCell(board, computer, 'unbeatable', first)] : freeCells(board);
  for (const move of moves) resultsAgainst(placeMark(board, move, turn), otherMark(turn), computer, results);
  return results;
}

describe('opponent', () => {
  it.each(['X', 'O'] as const)('never loses any possible game when the unbeatable one plays %s', (computer) => {
    const results = resultsAgainst(emptyBoard(), 'X', computer);
    expect(results).not.toContain(otherMark(computer));
    expect(results).toContain(computer);
  });

  it('wins at once instead of only blocking', () => {
    const board: Board = ['X', 'X', null, 'O', 'O', null, 'X', null, null];
    expect(chooseCell(board, 'O', 'unbeatable')).toBe(5);
    expect(chooseCell(board, 'O', 'easy')).toBe(5);
  });

  it('lets the easy one miss a block', () => {
    const board: Board = ['X', 'X', null, 'O', null, null, null, null, null];
    expect(chooseCell(board, 'O', 'easy', () => 0.99)).toBe(8);
  });

  it('refuses a full board', () => {
    const full = Array<Mark>(9).fill('X');
    expect(() => chooseCell(full, 'O', 'easy')).toThrow(RangeError);
  });
});
