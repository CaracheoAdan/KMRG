import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  checkTicTacToeWinner,
  applyTicTacToeMove,
} from '../src/components/games/tictactoe/ticTacToeLogic';
import {
  MAX_SUDOKU_MISTAKES,
  createSudokuSession,
  clearSudokuPeerNotes,
  applySudokuDigit,
} from '../src/components/games/sudoku/sudokuLogic';
import {
  getValidChessMoves,
  isKingCurrentlyInCheck,
  calculateChessMaterialAdvantage,
  applyChessMove,
} from '../src/components/games/chess/chessLogic';
import {
  MAX_HANGMAN_WRONG,
  sanitizeCustomHangmanWord,
  pickRandomHangmanWord,
  countHangmanWrongGuesses,
  evaluateHangmanGuess,
} from '../src/components/games/hangman/hangmanLogic';
import {
  isShipSunk,
  countRemainingShips,
  applyBattleshipShot,
} from '../src/components/games/battleship/battleshipLogic';
import { ChessPiece, createInitialChessBoard } from '../src/services/CoupleSyncService';

describe('Motores modulares puros de juegos', () => {
  it('TicTacToe: victoria clásica, empate y modo infinito con máximo 3 fichas', () => {
    const empty = Array(9).fill(null);
    const m1 = applyTicTacToeMove({ board: empty, moveOrder: [], turn: 'Karla', index: 0 });
    assert.equal(m1.valid, true);
    assert.equal(m1.nextTurn, 'Javier');

    // Intento en casilla ocupada debe fallar
    const invalid = applyTicTacToeMove({
      board: m1.board,
      moveOrder: m1.moveOrder,
      turn: 'Javier',
      index: 0,
    });
    assert.equal(invalid.valid, false);

    // Victoria diagonal de Karla
    const win = checkTicTacToeWinner([
      'Karla', 'Javier', null,
      'Javier', 'Karla', null,
      null, null, 'Karla',
    ]);
    assert.equal(win.winner, 'Karla');
    assert.deepEqual(win.winningLine, [0, 4, 8]);

    // Empate
    const draw = checkTicTacToeWinner([
      'Karla', 'Javier', 'Karla',
      'Karla', 'Javier', 'Javier',
      'Javier', 'Karla', 'Karla',
    ]);
    assert.equal(draw.winner, 'Empate');

    // Modo infinito: 4ª ficha de Karla retira su ficha más antigua (índice 0)
    const infStart: Array<'Karla' | 'Javier' | null> = [
      'Karla', 'Javier', 'Karla',
      'Javier', 'Karla', null,
      null, null, null,
    ];
    const infMove = applyTicTacToeMove({
      board: infStart,
      moveOrder: [0, 1, 2, 3, 4],
      turn: 'Karla',
      index: 8,
      infiniteMode: true,
    });
    assert.equal(infMove.valid, true);
    assert.equal(infMove.board[0], null);
    assert.equal(infMove.board[8], 'Karla');
  });

  it('Sudoku: creación válida, notas inteligentes, acierto, error y completado cooperativo', () => {
    const session = createSudokuSession('easy', 'sud_eng_1');
    assert.equal(session.board.length, 9);
    assert.equal(session.solution.length, 9);

    // Buscar una celda vacía
    let emptyR = -1;
    let emptyC = -1;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (!session.fixed[r][c]) {
          emptyR = r;
          emptyC = c;
          break;
        }
      }
      if (emptyR !== -1) break;
    }
    assert.ok(emptyR !== -1 && emptyC !== -1);

    const correctDigit = session.solution[emptyR][emptyC];
    const wrongDigit = correctDigit === 9 ? 1 : correctDigit + 1;

    // Agregar nota en celda vacía y en celda par misma fila
    const peerC = (emptyC + 1) % 9;
    const withNotes = {
      ...session,
      notes: {
        [`${emptyR}-${peerC}`]: [correctDigit, wrongDigit],
      },
    };
    const cleared = clearSudokuPeerNotes(withNotes.notes, emptyR, emptyC, correctDigit);
    assert.deepEqual(cleared[`${emptyR}-${peerC}`], [wrongDigit]);

    // Dígito erróneo suma 1 error
    const errRes = applySudokuDigit({
      session: withNotes,
      row: emptyR,
      col: emptyC,
      num: wrongDigit,
      isNoteMode: false,
      player: 'Javier',
    });
    assert.equal(errRes.changed, true);
    assert.equal(errRes.nextSession.mistakes, 1);

    // Dígito correcto suma puntos y atribuye placedBy
    const okRes = applySudokuDigit({
      session: errRes.nextSession,
      row: emptyR,
      col: emptyC,
      num: correctDigit,
      isNoteMode: false,
      player: 'Karla',
    });
    assert.equal(okRes.changed, true);
    assert.equal(okRes.nextSession.placedBy?.[`${emptyR}-${emptyC}`], 'Karla');
    assert.ok(okRes.nextSession.score > 0);

    // Si quedan 1 sola celda vacía y se completa, dispara justCompleted=true y no permite más ediciones
    const almostSolvedBoard = session.solution.map((r) => [...r]);
    almostSolvedBoard[emptyR][emptyC] = 0;
    const almostSession = {
      ...session,
      board: almostSolvedBoard,
      fixed: session.solution.map((r, ri) => r.map((_, ci) => !(ri === emptyR && ci === emptyC))),
    };
    const finishRes = applySudokuDigit({
      session: almostSession,
      row: emptyR,
      col: emptyC,
      num: correctDigit,
      isNoteMode: false,
      player: 'Javier',
    });
    assert.equal(finishRes.justCompleted, true);
    assert.equal(finishRes.nextSession.completed, true);
    assert.equal(finishRes.nextSession.completedBy, 'Javier');

    // Límite de errores
    const lostRes = applySudokuDigit({
      session: { ...session, mistakes: MAX_SUDOKU_MISTAKES - 1 },
      row: emptyR,
      col: emptyC,
      num: wrongDigit,
      isNoteMode: false,
      player: 'Javier',
    });
    assert.equal(lostRes.hitGameOver, true);
  });

  it('Ajedrez: movimientos válidos, detección de jaque, ventaja material y coronación', () => {
    const initial = createInitialChessBoard();
    // Peón blanco en e2 (fila 6, col 4) puede avanzar 1 o 2 casillas
    const pawnMoves = getValidChessMoves(initial, 6, 4);
    assert.equal(pawnMoves.length, 2);
    assert.equal(calculateChessMaterialAdvantage(initial), 0);

    // Tablero mínimo con jaque al rey negro y coronación
    const custom: Array<Array<ChessPiece | null>> = Array.from({ length: 8 }, () =>
      Array(8).fill(null)
    );
    custom[0][4] = { type: 'k', color: 'b' };
    custom[7][4] = { type: 'k', color: 'w' };
    custom[1][0] = { type: 'p', color: 'w' };
    custom[4][4] = { type: 'r', color: 'w' };

    assert.equal(isKingCurrentlyInCheck(custom, 'b'), true);
    assert.equal(isKingCurrentlyInCheck(custom, 'w'), false);

    // Promoción de peón blanco a reina en fila 0
    const promo = applyChessMove({
      board: custom,
      from: [1, 0],
      to: [0, 0],
      capturedByW: [],
      capturedByB: [],
      moveHistory: [],
      promoteTo: 'q',
    });
    assert.equal(promo.nextBoard[0][0]?.type, 'q');
    assert.equal(promo.winner, null);
    assert.ok(promo.nextMoveHistory[0].includes('=D'));
  });

  it('Ahorcado: sanitización de palabras, diccionario, rachas y derrota por 6 fallos', () => {
    assert.equal(sanitizeCustomHangmanWord('  Corazón Azul! 123 '), 'CORAZON AZUL ');
    const picked = pickRandomHangmanWord('BESOS');
    assert.notEqual(picked.word, 'BESOS');

    const g1 = evaluateHangmanGuess({
      word: 'SOL',
      guessed: ['S', 'O'],
      letter: 'L',
      streak: 2,
      scoreKarla: 3,
      scoreJavier: 1,
      player: 'Karla',
    });
    assert.equal(g1.status, 'won');
    assert.equal(g1.winner, 'Karla');
    assert.equal(g1.streak, 3);
    assert.equal(g1.scoreKarla, 4);

    // 6 fallos consecutivos => lost y streak=0
    const wrongs = ['A', 'B', 'C', 'D', 'E'];
    assert.equal(countHangmanWrongGuesses('SOL', wrongs), 5);
    const lost = evaluateHangmanGuess({
      word: 'SOL',
      guessed: wrongs,
      letter: 'F',
      streak: MAX_HANGMAN_WRONG,
      scoreKarla: 1,
      scoreJavier: 1,
      player: 'Javier',
    });
    assert.equal(lost.status, 'lost');
    assert.equal(lost.streak, 0);
  });

  it('Batalla Naval: impacto mantiene turno, fallo cambia turno y detecta barco hundido y victoria', () => {
    const fleet = [
      { id: 'f1', name: 'Lancha', size: 2, cells: [10, 11], orientation: 'H' as const },
    ];
    assert.equal(countRemainingShips(fleet, []), 1);

    const miss = applyBattleshipShot({
      shooter: 'Karla',
      cellIdx: 55,
      currentShots: [],
      targetFleet: fleet,
    });
    assert.equal(miss.valid, true);
    assert.equal(miss.isHit, false);
    assert.equal(miss.nextTurn, 'Javier');

    const hit1 = applyBattleshipShot({
      shooter: 'Karla',
      cellIdx: 10,
      currentShots: miss.nextShots,
      targetFleet: fleet,
    });
    assert.equal(hit1.isHit, true);
    assert.equal(hit1.nextTurn, 'Karla');
    assert.equal(hit1.allEnemySunk, false);
    assert.equal(isShipSunk(fleet[0], hit1.nextShots), false);

    const hit2 = applyBattleshipShot({
      shooter: 'Karla',
      cellIdx: 11,
      currentShots: hit1.nextShots,
      targetFleet: fleet,
    });
    assert.equal(hit2.isHit, true);
    assert.equal(hit2.sunkShipName, 'Lancha');
    assert.equal(hit2.allEnemySunk, true);
    assert.equal(countRemainingShips(fleet, hit2.nextShots), 0);
  });
});
