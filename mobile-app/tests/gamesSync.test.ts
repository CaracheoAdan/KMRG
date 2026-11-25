import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_GAMES_STATE,
  GamesState,
  SudokuSessionState,
  mergeGamesStates,
  saveGamesState,
  getGamesState,
  applyIncomingRealtimeGamesState,
  sealHiddenData,
  unsealHiddenData,
  resetSyncTransportState,
} from '../src/services/CoupleSyncService';
import {
  ALL_DOMINO_TILES,
  startNewDominoGame,
  determineStartingPlayer,
  canPlayTile,
  placeTileOnBoard,
  calculateHandPips,
  DOMINO_TARGET_SCORE,
} from '../src/components/games/domino/dominoLogic';
import {
  createFullUnoDeck,
  startNewUnoGame,
  canPlayUnoCard,
  processCardEffect,
  drawCardsWithRecycle,
  penalizeMissedUno,
  calculateUnoHandPoints,
  UNO_TARGET_SCORE,
} from '../src/components/games/uno/unoLogic';

function makeSudokuSession(overrides: Partial<SudokuSessionState> = {}): SudokuSessionState {
  const solution = Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 9 }, (_, c) => ((r * 3 + Math.floor(r / 3) + c) % 9) + 1)
  );
  const board = solution.map((row, r) => row.map((v, c) => (r === 0 && c < 4 ? 0 : v)));
  const fixed = board.map((row) => row.map((v) => v !== 0));
  return {
    sessionId: 'sud_1',
    difficulty: 'easy',
    board,
    fixed,
    solution,
    notes: {},
    score: 0,
    mistakes: 0,
    completed: false,
    completedBy: null,
    placedBy: {},
    updatedAt: 1000,
    version: 1,
    ...overrides,
  };
}

function cloneState(): GamesState {
  return JSON.parse(JSON.stringify(DEFAULT_GAMES_STATE)) as GamesState;
}

describe('Sincronización y ciclo de vida de los 8 juegos', () => {
  beforeEach(() => {
    global.__kmrgTestEnv.reset();
  });

  // =========================================================================
  // 1. SUDOKU (Incluyendo regresión crítica de tablero completado)
  // =========================================================================
  it('Sudoku: iniciar nueva partida después de ganar NO debe rellenar ni restaurar la partida ganada', async () => {
    const wonBoard = makeSudokuSession().solution.map((r) => [...r]);
    const finishedSession = makeSudokuSession({
      sessionId: 'sud_won_1',
      board: wonBoard,
      completed: true,
      completedBy: 'Karla',
      score: 1200,
      updatedAt: 5000,
      version: 55,
    });

    const stateAfterWin: GamesState = {
      ...cloneState(),
      sudoku: {
        bestScoreKarla: 1200,
        bestScoreJavier: 0,
        completedCount: 1,
        session: finishedSession,
      },
    };

    const savedWin = await saveGamesState('Karla', stateAfterWin);
    assert.equal(savedWin.sudoku.session?.completed, true);
    assert.equal(savedWin.sudoku.session?.sessionId, 'sud_won_1');

    // Simular nueva partida tras ganar (caso A: con version monotónica; caso B: incluso con version=2 como antes!)
    const freshSessionStaleVer = makeSudokuSession({
      sessionId: 'sud_new_2',
      completed: false,
      completedBy: null,
      updatedAt: 6000,
      version: 2,
    });
    const mergedDirect = mergeGamesStates(savedWin, {
      ...savedWin,
      sudoku: {
        ...savedWin.sudoku,
        session: freshSessionStaleVer,
      },
    });

    assert.equal(mergedDirect.sudoku.session?.sessionId, 'sud_new_2');
    assert.equal(mergedDirect.sudoku.session?.completed, false);
    assert.equal(mergedDirect.sudoku.session?.board[0][0], 0);
    assert.ok((mergedDirect.sudoku.session?.version || 0) >= 55);

    // Ahora probar ciclo completo saveGamesState + getGamesState(true)
    const freshMonotonic = makeSudokuSession({
      sessionId: 'sud_new_3',
      completed: false,
      completedBy: null,
      updatedAt: 7000,
      version: 56,
    });
    const savedNew = await saveGamesState('Javier', {
      ...savedWin,
      sudoku: {
        ...savedWin.sudoku,
        session: freshMonotonic,
      },
    });
    assert.equal(savedNew.sudoku.session?.sessionId, 'sud_new_3');
    assert.equal(savedNew.sudoku.session?.completed, false);

    const reloaded = await getGamesState(true);
    assert.equal(reloaded.sudoku.session?.sessionId, 'sud_new_3');
    assert.equal(reloaded.sudoku.session?.completed, false);
    assert.equal(reloaded.sudoku.session?.board[0][0], 0);
  });

  it('Sudoku: borrar un número en la misma sesión no regresa el número borrado', () => {
    const sess1 = makeSudokuSession({
      sessionId: 'sud_coop',
      updatedAt: 1000,
      version: 10,
    });
    sess1.board[0][0] = sess1.solution[0][0];

    const sess2Erased = makeSudokuSession({
      sessionId: 'sud_coop',
      updatedAt: 2000,
      version: 11,
    });
    sess2Erased.board[0][0] = 0;

    const base = { ...cloneState(), sudoku: { ...cloneState().sudoku, session: sess1 } };
    const inc = { ...cloneState(), sudoku: { ...cloneState().sudoku, session: sess2Erased } };
    const merged = mergeGamesStates(base, inc);

    assert.equal(merged.sudoku.session?.board[0][0], 0);
    assert.equal(merged.sudoku.session?.version, 11);
  });

  // =========================================================================
  // 2. BATTLESHIP (Incluyendo regresión crítica post-victoria)
  // =========================================================================
  it('Battleship: al reiniciar tras ganar una partida, no hereda victoria ni disparos anteriores', async () => {
    const match1Finished: GamesState = {
      ...cloneState(),
      battleship: {
        ...cloneState().battleship,
        matchId: 'bs_1',
        phase: 'finished',
        readyKarla: true,
        readyJavier: true,
        shotsByKarla: [0, 1, 2, 3, 4],
        shotsByJavier: [10, 11],
        winner: 'Karla',
        winsKarla: 1,
        winsJavier: 0,
        updatedAt: 5000,
        version: 30,
      },
    };

    await saveGamesState('Karla', match1Finished);

    // Javier reinicia a nueva sala incluso si su caché local tuviera una version vieja
    const match2Reset: GamesState = {
      ...match1Finished,
      battleship: {
        ...match1Finished.battleship,
        matchId: 'bs_2',
        phase: 'setup',
        readyKarla: false,
        readyJavier: false,
        shotsByKarla: [],
        shotsByJavier: [],
        lastShot: null,
        winner: null,
        updatedAt: 6000,
        version: 4,
      },
    };

    const savedReset = await saveGamesState('Javier', match2Reset);
    assert.equal(savedReset.battleship.matchId, 'bs_2');
    assert.equal(savedReset.battleship.phase, 'setup');
    assert.equal(savedReset.battleship.winner, null);
    assert.deepEqual(savedReset.battleship.shotsByKarla, []);
    assert.deepEqual(savedReset.battleship.shotsByJavier, []);

    // Simular paquete realtime retrasado de la partida 1 ya ganada
    const afterStaleRealtime = await applyIncomingRealtimeGamesState(savedReset, match1Finished);
    assert.equal(afterStaleRealtime.battleship.matchId, 'bs_2');
    assert.equal(afterStaleRealtime.battleship.phase, 'setup');
    assert.equal(afterStaleRealtime.battleship.winner, null);

    const reloaded = await getGamesState(true);
    assert.equal(reloaded.battleship.matchId, 'bs_2');
    assert.equal(reloaded.battleship.phase, 'setup');
    assert.equal(reloaded.battleship.winner, null);
  });

  it('Battleship: un paquete viejo en setup no retrocede ni borra disparos de una batalla activa', () => {
    const inBattle: GamesState = {
      ...cloneState(),
      battleship: {
        ...cloneState().battleship,
        matchId: 'bs_same',
        phase: 'battle',
        readyKarla: true,
        readyJavier: true,
        shotsByKarla: [5, 15, 25],
        shotsByJavier: [2, 3],
        updatedAt: 5000,
        version: 12,
      },
    };
    const staleSetup: GamesState = {
      ...cloneState(),
      battleship: {
        ...cloneState().battleship,
        matchId: 'bs_same',
        phase: 'setup',
        readyKarla: true,
        readyJavier: false,
        shotsByKarla: [],
        shotsByJavier: [],
        updatedAt: 3000,
        version: 8,
      },
    };

    const merged = mergeGamesStates(inBattle, staleSetup);
    assert.equal(merged.battleship.phase, 'battle');
    assert.deepEqual(merged.battleship.shotsByKarla, [5, 15, 25]);
    assert.deepEqual(merged.battleship.shotsByJavier, [2, 3]);
  });

  // =========================================================================
  // 3. PINTA Y DIBUJA (DrawGuess)
  // =========================================================================
  it('Dibuja y Adivina: intentos del adivinador no borran los trazos activos del dibujante y revancha limpia puntos', () => {
    const drawerStroke = {
      id: 'st_1',
      color: '#ef4444',
      strokeWidth: 7,
      points: [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.5 }],
    };

    const drawerState: GamesState = {
      ...cloneState(),
      drawGuess: {
        ...cloneState().drawGuess,
        phase: 'drawing',
        currentRound: 1,
        drawer: 'Karla',
        guesser: 'Javier',
        strokes: [drawerStroke],
        strokesUpdatedAt: 9000,
        attempts: [],
        updatedAt: 9000,
        version: 5,
      },
    };

    // Adivinador envía intento con strokes vacíos y version mayor (ej. su snapshot no traía los trazos locales todavía)
    const guesserAttemptState: GamesState = {
      ...cloneState(),
      drawGuess: {
        ...cloneState().drawGuess,
        phase: 'drawing',
        currentRound: 1,
        drawer: 'Karla',
        guesser: 'Javier',
        strokes: [],
        strokesUpdatedAt: 4000,
        attempts: [{ player: 'Javier', guess: 'Gato', isClose: false, isCorrect: false, timestamp: 9500 }],
        updatedAt: 9500,
        version: 6,
      },
    };

    const mergedPlaying = mergeGamesStates(drawerState, guesserAttemptState);
    assert.equal(mergedPlaying.drawGuess.attempts?.length, 1);
    assert.equal(mergedPlaying.drawGuess.strokes.length, 1);
    assert.equal(mergedPlaying.drawGuess.strokes[0].id, 'st_1');

    // Revancha después de game_over: scoreKarla y scoreJavier de partida deben volver a 0!
    const finishedDg: GamesState = {
      ...cloneState(),
      drawGuess: {
        ...cloneState().drawGuess,
        phase: 'game_over',
        currentRound: 4,
        scoreKarla: 350,
        scoreJavier: 200,
        winsKarla: 2,
        winsJavier: 1,
        winner: 'Karla',
        updatedAt: 10000,
        version: 20,
      },
    };
    const rematchDg: GamesState = {
      ...cloneState(),
      drawGuess: {
        ...cloneState().drawGuess,
        phase: 'choosing_word',
        currentRound: 1,
        scoreKarla: 0,
        scoreJavier: 0,
        winsKarla: 2,
        winsJavier: 1,
        winner: null,
        strokes: [],
        attempts: [],
        updatedAt: 11000,
        version: 21,
      },
    };

    const mergedRematch = mergeGamesStates(finishedDg, rematchDg);
    assert.equal(mergedRematch.drawGuess.phase, 'choosing_word');
    assert.equal(mergedRematch.drawGuess.scoreKarla, 0);
    assert.equal(mergedRematch.drawGuess.scoreJavier, 0);
    assert.equal(mergedRematch.drawGuess.winsKarla, 2);
  });

  // =========================================================================
  // 4. AHORCADO (Hangman)
  // =========================================================================
  it('Ahorcado: mezcla letras en la misma ronda y cambia de palabra limpiamente al ganar', () => {
    const karlaWon: GamesState = {
      ...cloneState(),
      hangman: {
        ...cloneState().hangman,
        roundId: 'hm_1',
        word: 'AMOR',
        guessed: ['A', 'M', 'O', 'R'],
        status: 'won',
        winner: 'Karla',
        scoreKarla: 1,
        streak: 1,
        updatedAt: 5000,
        version: 10,
      },
    };
    const nextWord: GamesState = {
      ...cloneState(),
      hangman: {
        ...cloneState().hangman,
        roundId: 'hm_2',
        word: 'ESTRELLA',
        guessed: [],
        status: 'playing',
        winner: null,
        scoreKarla: 1,
        streak: 1,
        updatedAt: 6000,
        version: 11,
      },
    };

    const merged = mergeGamesStates(karlaWon, nextWord);
    assert.equal(merged.hangman.roundId, 'hm_2');
    assert.equal(merged.hangman.word, 'ESTRELLA');
    assert.equal(merged.hangman.status, 'playing');
    assert.equal(merged.hangman.winner, null);
    assert.deepEqual(merged.hangman.guessed, []);
  });

  // =========================================================================
  // 5. TRES EN RAYA (TicTacToe) & 6. AJEDREZ (Chess)
  // =========================================================================
  it('Tres en Raya y Ajedrez: nueva ronda/partida reemplaza limpiamente a una terminada', () => {
    const tttWon: GamesState = {
      ...cloneState(),
      ticTacToe: {
        ...cloneState().ticTacToe,
        round: 1,
        board: ['Karla', 'Karla', 'Karla', null, null, null, null, null, null],
        winner: 'Karla',
        scoreKarla: 1,
        version: 5,
        updatedAt: 5000,
      },
    };
    const tttNext: GamesState = {
      ...cloneState(),
      ticTacToe: {
        ...tttWon.ticTacToe,
        round: 2,
        board: Array(9).fill(null),
        winner: null,
        version: 6,
        updatedAt: 6000,
      },
    };
    const mergedTtt = mergeGamesStates(tttWon, tttNext);
    assert.equal(mergedTtt.ticTacToe.round, 2);
    assert.equal(mergedTtt.ticTacToe.winner, null);
    assert.equal(mergedTtt.ticTacToe.board.filter(Boolean).length, 0);

    const chessWon: GamesState = {
      ...cloneState(),
      chess: {
        ...cloneState().chess,
        matchId: 'chess_1',
        winner: 'w',
        winsKarla: 1,
        version: 24,
        updatedAt: 5000,
      },
    };
    const chessReset: GamesState = {
      ...cloneState(),
      chess: {
        ...cloneState().chess,
        matchId: 'chess_2',
        winner: null,
        moveHistory: [],
        version: 2, // Incluso con caché desfasada en version
        updatedAt: 6000,
      },
    };
    const mergedChess = mergeGamesStates(chessWon, chessReset);
    assert.equal(mergedChess.chess.matchId, 'chess_2');
    assert.equal(mergedChess.chess.winner, null);
  });

  // =========================================================================
  // 7. DOMINÓ (Lógica + Merge + Reset de marcador al llegar a 100)
  // =========================================================================
  it('Dominó: reparte 28 fichas únicas, aplica reglas y resetea puntos al superar la meta', () => {
    assert.equal(ALL_DOMINO_TILES.length, 28);
    const dom = startNewDominoGame();
    assert.equal(dom.handKarla.length, 7);
    assert.equal(dom.handJavier.length, 7);
    assert.equal(dom.boneyard.length, 14);
    assert.equal(
      calculateHandPips([{ id: '6-6', left: 6, right: 6 }, { id: '2-3', left: 2, right: 3 }]),
      17
    );

    const starterInfo = determineStartingPlayer(
      [{ id: '5-5', left: 5, right: 5 }],
      [{ id: '6-6', left: 6, right: 6 }]
    );
    assert.equal(starterInfo.starter, 'Javier');

    assert.equal(canPlayTile({ id: '4-6', left: 4, right: 6 }, 6, 3).canPlayLeft, true);
    const placed = placeTileOnBoard([], { id: '6-6', left: 6, right: 6 }, 'left', null, null);
    assert.equal(placed.isValid, true);
    assert.equal(placed.nextOpenLeft, 6);
    assert.equal(placed.nextOpenRight, 6);

    const domOver: GamesState = {
      ...cloneState(),
      domino: {
        ...dom,
        phase: 'round_over',
        winner: 'Karla',
        scoreKarla: DOMINO_TARGET_SCORE + 12,
        scoreJavier: 40,
        winsKarla: 3,
        updatedAt: 5000,
        version: 18,
      },
    };
    const domNew: GamesState = {
      ...cloneState(),
      domino: {
        ...startNewDominoGame(),
        phase: 'playing',
        winner: null,
        scoreKarla: 0,
        scoreJavier: 0,
        winsKarla: 3,
        updatedAt: 6000,
        version: 19,
      },
    };
    const mergedDom = mergeGamesStates(domOver, domNew);
    assert.equal(mergedDom.domino.phase, 'playing');
    assert.equal(mergedDom.domino.scoreKarla, 0);
    assert.equal(mergedDom.domino.scoreJavier, 0);
    assert.equal(mergedDom.domino.winsKarla, 3);
  });

  // =========================================================================
  // 8. UNO (Lógica + Sellado + Merge + Reset de marcador al llegar a 500)
  // =========================================================================
  it('UNO: mazo de 108 cartas, reglas de cartas especiales, reciclaje y reset tras meta', () => {
    const deck = createFullUnoDeck();
    assert.equal(deck.length, 108);

    const uno = startNewUnoGame('Karla');
    assert.equal(uno.handKarla.length, 7);
    assert.equal(uno.handJavier.length, 7);
    assert.notEqual(uno.currentCard.color, 'wild');

    // +4 ilegal si tiene carta del color activo
    assert.equal(
      canPlayUnoCard(
        { id: 'w4', color: 'wild', value: 'wild_draw4' },
        { id: 'r5', color: 'red', value: '5' },
        'red',
        [{ id: 'r1', color: 'red', value: '1' }, { id: 'w4', color: 'wild', value: 'wild_draw4' }]
      ),
      false
    );

    const draw2State = {
      ...uno,
      turn: 'Karla' as const,
      currentCard: { id: 'r5', color: 'red' as const, value: '5' as const },
      currentColor: 'red' as const,
      handKarla: [{ id: 'rd2', color: 'red' as const, value: 'draw2' as const }, { id: 'b2', color: 'blue' as const, value: '2' as const }],
      handJavier: [{ id: 'g1', color: 'green' as const, value: '1' as const }],
    };
    const eff = processCardEffect(draw2State, draw2State.handKarla[0]);
    assert.equal(eff.nextHandJavier.length, 3);
    assert.equal(eff.nextTurn, 'Karla');

    // Reciclaje del descarte cuando mazo vacío
    const rec = drawCardsWithRecycle(
      [],
      [
        { id: 'c1', color: 'blue', value: '1' },
        { id: 'c2', color: 'green', value: '2' },
        { id: 'top', color: 'red', value: '9' },
      ],
      { id: 'top', color: 'red', value: '9' },
      1
    );
    assert.equal(rec.drawn.length, 1);
    assert.equal(rec.nextDiscardPile.length, 1);
    assert.equal(calculateUnoHandPoints([{ id: 'w', color: 'wild', value: 'wild' }]), 50);

    const missed = penalizeMissedUno(
      { ...uno, handJavier: [{ id: 'j1', color: 'red', value: '4' }], calledUnoJavier: false },
      'Javier'
    );
    assert.equal(missed.nextHandJavier.length, 3);

    // Sellado/dessellado seguro
    const sealed = sealHiddenData(uno.handKarla);
    assert.ok(sealed.startsWith('kmrg_sealed:'));
    assert.deepEqual(unsealHiddenData(sealed, []), uno.handKarla);

    // Reset de score tras alcanzar UNO_TARGET_SCORE
    const unoOver: GamesState = {
      ...cloneState(),
      uno: {
        ...uno,
        phase: 'round_over',
        winner: 'Javier',
        scoreJavier: UNO_TARGET_SCORE + 20,
        scoreKarla: 120,
        winsJavier: 4,
        updatedAt: 5000,
        version: 22,
      },
    };
    const unoNew: GamesState = {
      ...cloneState(),
      uno: {
        ...startNewUnoGame('Karla'),
        phase: 'playing',
        winner: null,
        scoreKarla: 0,
        scoreJavier: 0,
        winsJavier: 4,
        updatedAt: 6000,
        version: 23,
      },
    };
    const mergedUno = mergeGamesStates(unoOver, unoNew);
    assert.equal(mergedUno.uno.phase, 'playing');
    assert.equal(mergedUno.uno.scoreJavier, 0);
    assert.equal(mergedUno.uno.scoreKarla, 0);
  });

  // =========================================================================
  // 7. TRANSPORTE SUPABASE: couple_states UPSERT + FALLBACK AUTOMÁTICO
  // =========================================================================
  it('Transporte Supabase: guarda con UPSERT en couple_states y hace fallback transparente a interactions', async () => {
    resetSyncTransportState();
    global.__kmrgTestEnv.setCoupleStatesTableMissing?.(false);

    const stateUpsert: GamesState = {
      ...cloneState(),
      ticTacToe: {
        ...cloneState().ticTacToe,
        scoreKarla: 77,
        updatedAt: 9001,
        version: 12,
      },
    };
    await saveGamesState('Karla', stateUpsert);

    const csRows = global.__kmrgTestEnv.getCoupleStates?.() || [];
    assert.equal(csRows.length, 1);
    assert.equal(csRows[0].state_key, 'sync_games_state');
    assert.equal(global.__kmrgTestEnv.getInteractions?.().length, 0);

    // Simular dispositivo remoto leyendo directo desde couple_states
    await global.__kmrgTestEnv.getStorageMap?.().clear();
    const fetchedUpsert = await getGamesState(true);
    assert.equal(fetchedUpsert.ticTacToe.scoreKarla, 77);

    // Ahora simular entorno sin tabla couple_states (error 42P01): debe caer a interactions sin fallar
    resetSyncTransportState();
    global.__kmrgTestEnv.setCoupleStatesTableMissing?.(true);

    const stateFallback: GamesState = {
      ...cloneState(),
      ticTacToe: {
        ...cloneState().ticTacToe,
        scoreJavier: 88,
        updatedAt: 9500,
        version: 15,
      },
    };
    await saveGamesState('Javier', stateFallback);
    const interRows = global.__kmrgTestEnv.getInteractions?.() || [];
    assert.equal(interRows.length, 1);
    assert.equal(interRows[0].type, 'sync_games_state');

    await global.__kmrgTestEnv.getStorageMap?.().clear();
    const fetchedFallback = await getGamesState(true);
    assert.equal(fetchedFallback.ticTacToe.scoreJavier, 88);
    resetSyncTransportState();
  });
});
