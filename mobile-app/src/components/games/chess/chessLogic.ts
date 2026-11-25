import { ChessPiece } from '../../../services/CoupleSyncService';

export const CHESS_SYMBOLS: Record<string, string> = {
  'w-k': '♔',
  'w-q': '♕',
  'w-r': '♖',
  'w-b': '♗',
  'w-n': '♘',
  'w-p': '♙',
  'b-k': '♚',
  'b-q': '♛',
  'b-r': '♜',
  'b-b': '♝',
  'b-n': '♞',
  'b-p': '♟',
};

export const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function getValidChessMoves(
  board: Array<Array<ChessPiece | null>>,
  r: number,
  c: number
): Array<[number, number]> {
  const piece = board[r]?.[c];
  if (!piece) return [];

  const moves: Array<[number, number]> = [];
  const inBounds = (row: number, col: number) => row >= 0 && row < 8 && col >= 0 && col < 8;
  const isEnemy = (row: number, col: number) =>
    inBounds(row, col) && board[row][col] !== null && board[row][col]?.color !== piece.color;
  const isEmpty = (row: number, col: number) => inBounds(row, col) && board[row][col] === null;

  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? -1 : 1;
    const startRow = piece.color === 'w' ? 6 : 1;
    if (isEmpty(r + dir, c)) {
      moves.push([r + dir, c]);
      if (r === startRow && isEmpty(r + dir * 2, c)) {
        moves.push([r + dir * 2, c]);
      }
    }
    if (isEnemy(r + dir, c - 1)) moves.push([r + dir, c - 1]);
    if (isEnemy(r + dir, c + 1)) moves.push([r + dir, c + 1]);
  } else if (piece.type === 'n') {
    const jumps = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      if (isEmpty(r + dr, c + dc) || isEnemy(r + dr, c + dc)) {
        moves.push([r + dr, c + dc]);
      }
    }
  } else if (piece.type === 'k') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        if (isEmpty(r + dr, c + dc) || isEnemy(r + dr, c + dc)) {
          moves.push([r + dr, c + dc]);
        }
      }
    }
  } else {
    const dirs: Array<[number, number]> = [];
    if (piece.type === 'r' || piece.type === 'q') {
      dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
    }
    if (piece.type === 'b' || piece.type === 'q') {
      dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
    }
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        if (isEmpty(nr, nc)) {
          moves.push([nr, nc]);
        } else {
          if (isEnemy(nr, nc)) moves.push([nr, nc]);
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  }

  return moves;
}

export function isKingCurrentlyInCheck(
  board: Array<Array<ChessPiece | null>>,
  kingColor: 'w' | 'b'
): boolean {
  let kingPos: [number, number] | null = null;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.type === 'k' && p.color === kingColor) {
        kingPos = [r, c];
        break;
      }
    }
  }
  if (!kingPos) return false;

  const enemyColor = kingColor === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r]?.[c];
      if (p && p.color === enemyColor) {
        const moves = getValidChessMoves(board, r, c);
        if (moves.some(([mr, mc]) => mr === kingPos![0] && mc === kingPos![1])) {
          return true;
        }
      }
    }
  }
  return false;
}

export function calculateChessMaterialAdvantage(board: Array<Array<ChessPiece | null>>): number {
  let scoreW = 0;
  let scoreB = 0;
  for (const row of board) {
    for (const p of row) {
      if (!p) continue;
      if (p.color === 'w') scoreW += PIECE_VALUES[p.type] || 0;
      else scoreB += PIECE_VALUES[p.type] || 0;
    }
  }
  return scoreW - scoreB;
}

export function applyChessMove(params: {
  board: Array<Array<ChessPiece | null>>;
  from: [number, number];
  to: [number, number];
  capturedByW: string[];
  capturedByB: string[];
  moveHistory: string[];
  promoteTo?: 'q' | 'r' | 'b' | 'n';
}): {
  nextBoard: Array<Array<ChessPiece | null>>;
  nextCapturedW: string[];
  nextCapturedB: string[];
  nextMoveHistory: string[];
  winner: 'w' | 'b' | null;
} {
  const { board, from, to, capturedByW, capturedByB, moveHistory, promoteTo } = params;
  const [sr, sc] = from;
  const [r, c] = to;
  const movingPiece = board[sr][sc]!;
  const nextBoard = board.map((row) => [...row]);
  const targetPiece = nextBoard[r][c];

  const isPromoMove = movingPiece.type === 'p' && (r === 0 || r === 7);
  const promotedType = isPromoMove ? (promoteTo || 'q') : movingPiece.type;
  nextBoard[r][c] = { type: promotedType, color: movingPiece.color };
  nextBoard[sr][sc] = null;

  const COLS_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const PIECE_PREFIX: Record<ChessPiece['type'], string> = {
    k: 'R',
    q: 'D',
    r: 'T',
    b: 'A',
    n: 'C',
    p: '',
  };
  const fromSq = `${COLS_LETTERS[sc]}${8 - sr}`;
  const toSq = `${COLS_LETTERS[c]}${8 - r}`;
  const promoSuffix = isPromoMove ? `=${PIECE_PREFIX[promotedType]}` : '';
  const moveLabel = `${PIECE_PREFIX[movingPiece.type]}${fromSq}${targetPiece ? '×' : '→'}${toSq}${promoSuffix}`;

  const capturedSymbol = targetPiece
    ? CHESS_SYMBOLS[`${targetPiece.color}-${targetPiece.type}`]
    : null;

  const nextCapturedW =
    movingPiece.color === 'w' && capturedSymbol ? [...capturedByW, capturedSymbol] : capturedByW;
  const nextCapturedB =
    movingPiece.color === 'b' && capturedSymbol ? [...capturedByB, capturedSymbol] : capturedByB;

  const winner = targetPiece?.type === 'k' ? movingPiece.color : null;

  return {
    nextBoard,
    nextCapturedW,
    nextCapturedB,
    nextMoveHistory: [...moveHistory, moveLabel],
    winner,
  };
}
