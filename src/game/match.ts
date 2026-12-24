import { type Board, type Mark, type Outcome, emptyBoard, otherMark, outcomeOf, placeMark } from './rules';

export type Scores = Readonly<Record<Mark | 'draw', number>>;

/** A series of rounds. The starting player alternates from round to round. */
export class Match {
  board: Board = emptyBoard();
  turn: Mark = 'X';
  outcome: Outcome = { kind: 'playing' };
  scores: Scores = { X: 0, O: 0, draw: 0 };
  private starter: Mark = 'X';

  /** Plays the current turn. Returns false, and changes nothing, for an illegal move. */
  play(index: number): boolean {
    if (this.outcome.kind !== 'playing' || this.board[index] !== null) return false;

    this.board = placeMark(this.board, index, this.turn);
    this.outcome = outcomeOf(this.board);
    if (this.outcome.kind === 'playing') {
      this.turn = otherMark(this.turn);
    } else {
      const winner = this.outcome.kind === 'win' ? this.outcome.mark : 'draw';
      this.scores = { ...this.scores, [winner]: this.scores[winner] + 1 };
    }
    return true;
  }

  nextRound(): void {
    this.starter = otherMark(this.starter);
    this.turn = this.starter;
    this.board = emptyBoard();
    this.outcome = { kind: 'playing' };
  }
}
