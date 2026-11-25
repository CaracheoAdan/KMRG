import { SudokuSessionState } from '../../../services/CoupleSyncService';
import { UserProfile } from '../../../types';

export const BASE_SUDOKU = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

export const MAX_SUDOKU_MISTAKES = 3;

export function clearSudokuPeerNotes(
  notes: Record<string, number[]>,
  r: number,
  c: number,
  val: number
): Record<string, number[]> {
  const nextNotes: Record<string, number[]> = { ...notes };
  delete nextNotes[`${r}-${c}`];
  const boxRow = Math.floor(r / 3);
  const boxCol = Math.floor(c / 3);

  Object.keys(nextNotes).forEach((key) => {
    const [krStr, kcStr] = key.split('-');
    const kr = Number(krStr);
    const kc = Number(kcStr);
    const samePeer =
      kr === r ||
      kc === c ||
      (Math.floor(kr / 3) === boxRow && Math.floor(kc / 3) === boxCol);
    if (samePeer && Array.isArray(nextNotes[key])) {
      const filtered = nextNotes[key].filter((n) => n !== val);
      if (filtered.length > 0) {
        nextNotes[key] = filtered;
      } else {
        delete nextNotes[key];
      }
    }
  });

  return nextNotes;
}

export function createSudokuSession(
  difficulty: 'easy' | 'medium' | 'hard',
  sessionId: string
): SudokuSessionState {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }

  let solution = BASE_SUDOKU.map((row) => row.map((v) => digits[v - 1]));
  if (Math.random() > 0.5) {
    solution = solution.reverse();
  }

  const blanks = difficulty === 'easy' ? 28 : difficulty === 'medium' ? 40 : 50;
  const board = solution.map((r) => [...r]);
  const fixed = Array.from({ length: 9 }, () => Array(9).fill(true));

  let removed = 0;
  while (removed < blanks) {
    const r = Math.floor(Math.random() * 9);
    const c = Math.floor(Math.random() * 9);
    if (board[r][c] !== 0) {
      board[r][c] = 0;
      fixed[r][c] = false;
      removed++;
    }
  }

  return {
    sessionId,
    difficulty,
    board,
    fixed,
    solution,
    notes: {},
    score: 0,
    mistakes: 0,
    completed: false,
    completedBy: null,
    placedBy: {},
    updatedAt: Date.now(),
    version: 1,
  };
}

export function isSudokuBoardComplete(board: number[][], solution: number[][]): boolean {
  return board.every((row, ri) => row.every((cell, ci) => cell === solution[ri][ci]));
}

export function applySudokuDigit(params: {
  session: SudokuSessionState;
  row: number;
  col: number;
  num: number;
  isNoteMode: boolean;
  player: UserProfile;
}): {
  changed: boolean;
  nextSession: SudokuSessionState;
  justCompleted: boolean;
  hitGameOver: boolean;
} {
  const { session, row, col, num, isNoteMode, player } = params;
  if (session.completed || session.mistakes >= MAX_SUDOKU_MISTAKES || session.fixed[row][col]) {
    return { changed: false, nextSession: session, justCompleted: false, hitGameOver: false };
  }

  const cellKey = `${row}-${col}`;

  if (num === 0) {
    const nextBoard = session.board.map((r) => [...r]);
    nextBoard[row][col] = 0;
    const nextNotes = { ...session.notes };
    delete nextNotes[cellKey];
    const nextPlacedBy = { ...(session.placedBy || {}) };
    delete nextPlacedBy[cellKey];
    return {
      changed: true,
      justCompleted: false,
      hitGameOver: false,
      nextSession: {
        ...session,
        board: nextBoard,
        notes: nextNotes,
        placedBy: nextPlacedBy,
      },
    };
  }

  if (isNoteMode && session.board[row][col] === 0) {
    const currentNotes = session.notes[cellKey] || [];
    const nextCellNotes = currentNotes.includes(num)
      ? currentNotes.filter((n) => n !== num)
      : [...currentNotes, num].sort();
    return {
      changed: true,
      justCompleted: false,
      hitGameOver: false,
      nextSession: {
        ...session,
        notes: { ...session.notes, [cellKey]: nextCellNotes },
      },
    };
  }

  const correctVal = session.solution[row][col];
  const nextBoard = session.board.map((r) => [...r]);
  const wasAlreadyCorrect = session.board[row][col] === correctVal;
  nextBoard[row][col] = num;

  let nextScore = session.score;
  let nextMistakes = session.mistakes;
  let nextNotes = session.notes;
  const nextPlacedBy = { ...(session.placedBy || {}) };
  const mult = session.difficulty === 'easy' ? 1 : session.difficulty === 'medium' ? 1.5 : 2;

  if (num === correctVal) {
    if (!wasAlreadyCorrect) {
      nextScore += Math.round(50 * mult);
    }
    nextPlacedBy[cellKey] = player;
    nextNotes = clearSudokuPeerNotes(session.notes, row, col, num);
  } else {
    nextMistakes += 1;
    nextScore = Math.max(0, nextScore - 20);
  }

  const isComplete = isSudokuBoardComplete(nextBoard, session.solution);
  const finalScore = isComplete ? nextScore + Math.round(500 * mult) : nextScore;

  return {
    changed: true,
    justCompleted: isComplete,
    hitGameOver: !isComplete && nextMistakes >= MAX_SUDOKU_MISTAKES,
    nextSession: {
      ...session,
      board: nextBoard,
      notes: nextNotes,
      placedBy: nextPlacedBy,
      score: finalScore,
      mistakes: nextMistakes,
      completed: isComplete,
      completedBy: isComplete ? player : session.completedBy || null,
    },
  };
}
