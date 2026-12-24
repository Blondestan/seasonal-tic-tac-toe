import { describe, expect, it } from 'vitest';
import { Match } from '../../src/game/match';

function playAll(match: Match, moves: number[]): void {
  for (const move of moves) expect(match.play(move)).toBe(true);
}

describe('match', () => {
  it('takes turns and counts a win once', () => {
    const match = new Match();
    playAll(match, [0, 3, 1, 4, 2]);
    expect(match.outcome).toMatchObject({ kind: 'win', mark: 'X' });
    expect(match.play(8)).toBe(false);
    expect(match.scores).toEqual({ X: 1, O: 0, draw: 0 });
  });

  it('counts draws', () => {
    const match = new Match();
    playAll(match, [0, 1, 2, 4, 3, 5, 7, 6, 8]);
    expect(match.scores.draw).toBe(1);
  });

  it.each([4, -1, 9, Number.NaN])('ignores the illegal move %s', (index) => {
    const match = new Match();
    match.play(4);
    const before = match.board;
    expect(match.play(index)).toBe(false);
    expect(match.board).toBe(before);
    expect(match.turn).toBe('O');
  });

  it('keeps the score and swaps the starter in the next round', () => {
    const match = new Match();
    playAll(match, [0, 3, 1, 4, 2]);
    match.nextRound();
    expect(match.turn).toBe('O');
    expect(match.scores.X).toBe(1);
    match.nextRound();
    expect(match.turn).toBe('X');
  });
});
