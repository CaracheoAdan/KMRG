import { UserProfile } from '../../../types';

export const TIC_TAC_TOE_WIN_LINES: ReadonlyArray<[number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export type TicTacToeWinner = UserProfile | 'Empate' | null;

export function checkTicTacToeWinner(
  board: Array<UserProfile | null>
): { winner: TicTacToeWinner; winningLine: number[] | null } {
  for (const line of TIC_TAC_TOE_WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winningLine: [...line] };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'Empate', winningLine: null };
  }
  return { winner: null, winningLine: null };
}

export interface TicTacToeMoveResult {
  valid: boolean;
  board: Array<UserProfile | null>;
  moveOrder: number[];
  winner: TicTacToeWinner;
  winningLine: number[] | null;
  nextTurn: UserProfile;
}

/**
 * Aplica una jugada de 3 en Raya en modo clásico o infinito (máximo 3 fichas activas por jugador).
 */
export function applyTicTacToeMove(params: {
  board: Array<UserProfile | null>;
  moveOrder: number[];
  turn: UserProfile;
  index: number;
  infiniteMode?: boolean;
}): TicTacToeMoveResult {
  const { board, moveOrder, turn, index, infiniteMode = false } = params;
  if (index < 0 || index >= 9 || board[index] !== null) {
    return {
      valid: false,
      board,
      moveOrder,
      winner: null,
      winningLine: null,
      nextTurn: turn,
    };
  }

  const nextBoard = [...board];
  let nextMoveOrder = [...moveOrder];

  if (infiniteMode) {
    const playerOrder = nextMoveOrder.filter((pos) => nextBoard[pos] === turn);
    if (playerOrder.length >= 3) {
      const oldestIdx = playerOrder[0];
      nextBoard[oldestIdx] = null;
      nextMoveOrder = nextMoveOrder.filter((pos) => pos !== oldestIdx);
    }
    nextMoveOrder.push(index);
  }

  nextBoard[index] = turn;
  const { winner, winningLine } = checkTicTacToeWinner(nextBoard);
  const nextTurn: UserProfile = turn === 'Karla' ? 'Javier' : 'Karla';

  return {
    valid: true,
    board: nextBoard,
    moveOrder: nextMoveOrder,
    winner,
    winningLine,
    nextTurn,
  };
}
