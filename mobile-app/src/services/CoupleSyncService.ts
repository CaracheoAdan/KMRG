import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../config/supabase';
import { getCurrentCoupleId } from './SupabaseAuthService';
import {
  DominoState,
  DrawGuessState,
  HomeState,
  MoviesAndPlansState,
  SpecialPlace,
  UnoState,
  UserProfile,
} from '../types';
import { toLocalDateString } from './StorageService';
import { sanitizeInput } from '../theme/designSystem';
import {
  enqueueSyncMutation,
  flushSyncOutbox,
  removeSyncMutation,
  FlushOutboxResult,
} from './SyncOutboxService';
import {
  stripLegacyEmoji,
  normalizeHomeState,
  mergeHomeStates,
} from './sync/homeMerge';
import {
  normalizeMoviesState,
  mergeMoviesStates,
} from './sync/moviesMerge';
import {
  SpecialPlacesState,
  DEFAULT_PLACES_STATE,
  normalizePlacesState,
  mergeSpecialPlaces,
} from './sync/placesMerge';
import {
  sealHiddenData,
  unsealHiddenData,
  sealGamesPayloadForNetwork,
} from './sync/gamesCrypto';
import {
  determineStartingPlayer,
  DOMINO_INITIAL_HAND_SIZE,
} from '../components/games/domino/dominoLogic';

const HOME_STATE_KEY = '@kmrg_couple_home_state_v2';
const MOVIES_STATE_KEY = '@kmrg_couple_movies_state_v2';
const GAMES_STATE_KEY = '@kmrg_couple_games_state_v2';
const PLACES_STATE_KEY = '@kmrg_couple_places_state_v1';

import {
  DEFAULT_SPECIAL_PLACES,
  DEFAULT_HOME_STATE,
  DEFAULT_MOVIES_STATE,
  ChessPiece,
  BattleshipShip,
  BATTLESHIP_FLEET_TEMPLATE,
  createRandomBattleshipFleet,
  GameScoreItem,
  GameScoreBreakdown,
  WeeklyChampionSummary,
  GamesLeaderboard,
  UNIFIED_GAME_REWARDS,
  getWeeklyResetKey,
  getDaysRemainingInWeek,
  createDefaultGameScoreItem,
  createDefaultBreakdown,
  SudokuSessionState,
  GamesState,
  createInitialChessBoard,
  DEFAULT_GAMES_STATE,
} from './sync/syncDefaults';

export {
  DEFAULT_SPECIAL_PLACES,
  DEFAULT_HOME_STATE,
  DEFAULT_MOVIES_STATE,
  DEFAULT_PLACES_STATE,
  BATTLESHIP_FLEET_TEMPLATE,
  createRandomBattleshipFleet,
  UNIFIED_GAME_REWARDS,
  getWeeklyResetKey,
  getDaysRemainingInWeek,
  createDefaultGameScoreItem,
  createDefaultBreakdown,
  createInitialChessBoard,
  DEFAULT_GAMES_STATE,
  normalizeHomeState,
  mergeHomeStates,
  normalizeMoviesState,
  mergeMoviesStates,
  normalizePlacesState,
  mergeSpecialPlaces,
  sealHiddenData,
  unsealHiddenData,
  sealGamesPayloadForNetwork,
};

export type {
  ChessPiece,
  BattleshipShip,
  GameScoreItem,
  GameScoreBreakdown,
  WeeklyChampionSummary,
  GamesLeaderboard,
  SudokuSessionState,
  GamesState,
  SpecialPlacesState,
};

function mergeScoreItem(a?: GameScoreItem, b?: GameScoreItem): GameScoreItem {
  const itemA = a || createDefaultGameScoreItem();
  const itemB = b || createDefaultGameScoreItem();
  return {
    winsKarla: Math.max(itemA.winsKarla, itemB.winsKarla),
    winsJavier: Math.max(itemA.winsJavier, itemB.winsJavier),
    pointsKarla: Math.max(itemA.pointsKarla, itemB.pointsKarla),
    pointsJavier: Math.max(itemA.pointsJavier, itemB.pointsJavier),
    trophiesKarla: Math.max(itemA.trophiesKarla, itemB.trophiesKarla),
    trophiesJavier: Math.max(itemA.trophiesJavier, itemB.trophiesJavier),
  };
}

export function mergeGamesStates(base: GamesState, incoming: GamesState): GamesState {
  const normBase = normalizeGamesState(base);
  const normIncoming = normalizeGamesState(incoming);

  // Si una de las dos tiene una semana más reciente, esa toma precedencia
  if (normIncoming.leaderboard.weekKey > normBase.leaderboard.weekKey) {
    return normIncoming;
  }
  if (normBase.leaderboard.weekKey > normIncoming.leaderboard.weekKey) {
    return normBase;
  }

  // Misma semana: combinamos puntuaciones de manera consistente
  const mergedBreakdown: GameScoreBreakdown = {
    tictactoe: mergeScoreItem(normBase.leaderboard.breakdown.tictactoe, normIncoming.leaderboard.breakdown.tictactoe),
    sudoku: mergeScoreItem(normBase.leaderboard.breakdown.sudoku, normIncoming.leaderboard.breakdown.sudoku),
    chess: mergeScoreItem(normBase.leaderboard.breakdown.chess, normIncoming.leaderboard.breakdown.chess),
    hangman: mergeScoreItem(normBase.leaderboard.breakdown.hangman, normIncoming.leaderboard.breakdown.hangman),
    battleship: mergeScoreItem(normBase.leaderboard.breakdown.battleship, normIncoming.leaderboard.breakdown.battleship),
    drawguess: mergeScoreItem(normBase.leaderboard.breakdown.drawguess, normIncoming.leaderboard.breakdown.drawguess),
    domino: mergeScoreItem(normBase.leaderboard.breakdown.domino, normIncoming.leaderboard.breakdown.domino),
    uno: mergeScoreItem(normBase.leaderboard.breakdown.uno, normIncoming.leaderboard.breakdown.uno),
  };

  const pickFresher = <T extends { version?: number; updatedAt?: number | string }>(
    baseVal: T,
    incVal: T
  ): boolean => {
    const bVer = typeof baseVal?.version === 'number' ? baseVal.version : 0;
    const iVer = typeof incVal?.version === 'number' ? incVal.version : 0;
    if (iVer !== bVer) return iVer > bVer;
    const bTs = typeof baseVal?.updatedAt === 'number' ? baseVal.updatedAt : 0;
    const iTs = typeof incVal?.updatedAt === 'number' ? incVal.updatedAt : 0;
    return iTs >= bTs;
  };

  return {
    ...normBase,
    ...normIncoming,
    leaderboard: {
      pointsKarla: Math.max(normBase.leaderboard.pointsKarla || 0, normIncoming.leaderboard.pointsKarla || 0),
      pointsJavier: Math.max(normBase.leaderboard.pointsJavier || 0, normIncoming.leaderboard.pointsJavier || 0),
      trophiesKarla: Math.max(normBase.leaderboard.trophiesKarla || 0, normIncoming.leaderboard.trophiesKarla || 0),
      trophiesJavier: Math.max(normBase.leaderboard.trophiesJavier || 0, normIncoming.leaderboard.trophiesJavier || 0),
      weekKey: normIncoming.leaderboard.weekKey,
      breakdown: mergedBreakdown,
      lastWeekSummary: normIncoming.leaderboard.lastWeekSummary || normBase.leaderboard.lastWeekSummary || null,
    },
    ticTacToe: (() => {
      const baseTtt = normBase.ticTacToe;
      const incTtt = normIncoming.ticTacToe;
      let active = incTtt;
      if ((incTtt.round || 1) !== (baseTtt.round || 1)) {
        active = (incTtt.round || 1) > (baseTtt.round || 1) ? incTtt : baseTtt;
      } else {
        const bVer = typeof baseTtt.version === 'number' ? baseTtt.version : 0;
        const iVer = typeof incTtt.version === 'number' ? incTtt.version : 0;
        if (iVer !== bVer) {
          active = iVer > bVer ? incTtt : baseTtt;
        } else {
          const bTs = typeof baseTtt.updatedAt === 'number' ? baseTtt.updatedAt : 0;
          const iTs = typeof incTtt.updatedAt === 'number' ? incTtt.updatedAt : 0;
          if (iTs !== bTs) {
            active = iTs > bTs ? incTtt : baseTtt;
          } else {
            const bMoves = (baseTtt.board || []).filter(Boolean).length;
            const iMoves = (incTtt.board || []).filter(Boolean).length;
            active = iMoves >= bMoves ? incTtt : baseTtt;
          }
        }
      }
      return {
        ...active,
        version: Math.max(baseTtt.version || 0, incTtt.version || 0),
        scoreKarla: Math.max(baseTtt.scoreKarla || 0, incTtt.scoreKarla || 0),
        scoreJavier: Math.max(baseTtt.scoreJavier || 0, incTtt.scoreJavier || 0),
      };
    })(),
    sudoku: (() => {
      const baseSud = normBase.sudoku;
      const incSud = normIncoming.sudoku;
      const bSess = baseSud.session || null;
      const iSess = incSud.session || null;
      let mergedSession = iSess || bSess || null;
      if (bSess && iSess) {
        if (bSess.sessionId !== iSess.sessionId) {
          const bVer = typeof bSess.version === 'number' ? bSess.version : 0;
          const iVer = typeof iSess.version === 'number' ? iSess.version : 0;
          const bTs = typeof bSess.updatedAt === 'number' ? bSess.updatedAt : 0;
          const iTs = typeof iSess.updatedAt === 'number' ? iSess.updatedAt : 0;
          let chooseInc: boolean;
          if (bSess.completed && !iSess.completed && (iVer > bVer || iTs >= bTs)) {
            chooseInc = true;
          } else if (iSess.completed && !bSess.completed && (bVer > iVer || bTs >= iTs)) {
            chooseInc = false;
          } else {
            chooseInc = pickFresher(bSess, iSess);
          }
          const chosen = chooseInc ? iSess : bSess;
          mergedSession = {
            ...chosen,
            version: Math.max(bSess.version || 0, iSess.version || 0),
          };
        } else {
          const bVer = typeof bSess.version === 'number' ? bSess.version : 0;
          const iVer = typeof iSess.version === 'number' ? iSess.version : 0;
          const bTs = typeof bSess.updatedAt === 'number' ? bSess.updatedAt : 0;
          const iTs = typeof iSess.updatedAt === 'number' ? iSess.updatedAt : 0;

          if (iVer !== bVer) {
            const chosen = iVer > bVer ? iSess : bSess;
            mergedSession = {
              ...chosen,
              version: Math.max(bVer, iVer),
            };
          } else {
            // Ediciones concurrentes en la misma versión (ej. Karla y Javier colocan números a la vez):
            // fusionar celda por celda para no perder el número de ninguno de los dos
            const useInc =
              iTs !== bTs
                ? iTs > bTs
                : iSess.completed ||
                  iSess.board.flat().filter((n) => n !== 0).length >=
                    bSess.board.flat().filter((n) => n !== 0).length;
            const primary = useInc ? iSess : bSess;
            const secondary = useInc ? bSess : iSess;

            let mergedFromSecondary = false;
            const mergedBoard = primary.board.map((row, r) =>
              row.map((val, c) => {
                const secVal = secondary.board?.[r]?.[c] ?? 0;
                const solVal = primary.solution?.[r]?.[c];
                if (val === 0 && secVal !== 0) {
                  mergedFromSecondary = true;
                  return secVal;
                }
                if (val !== solVal && secVal === solVal && secVal !== 0) {
                  mergedFromSecondary = true;
                  return secVal;
                }
                return val;
              })
            );

            const mergedPlacedBy: Record<string, UserProfile> = {
              ...(secondary.placedBy || {}),
              ...(primary.placedBy || {}),
            };
            const mergedNotes: Record<string, number[]> = { ...(primary.notes || {}) };
            for (let r = 0; r < 9; r++) {
              for (let c = 0; c < 9; c++) {
                const key = `${r}-${c}`;
                if (mergedBoard[r][c] !== 0) {
                  delete mergedNotes[key];
                } else if (!mergedNotes[key] && secondary.notes?.[key]) {
                  mergedNotes[key] = secondary.notes[key];
                }
              }
            }

            const isNowComplete =
              Boolean(primary.completed || secondary.completed) ||
              mergedBoard.every((row, r) =>
                row.every((cell, c) => cell !== 0 && cell === primary.solution?.[r]?.[c])
              );

            mergedSession = {
              ...primary,
              board: mergedBoard,
              notes: mergedNotes,
              placedBy: mergedPlacedBy,
              mistakes: Math.max(primary.mistakes || 0, secondary.mistakes || 0),
              score: Math.max(primary.score || 0, secondary.score || 0),
              completed: isNowComplete,
              completedBy: isNowComplete
                ? primary.completedBy || secondary.completedBy || null
                : null,
              updatedAt: Math.max(bTs, iTs),
              version: Math.max(bVer, iVer) + (mergedFromSecondary ? 1 : 0),
            };
          }
        }
      }
      return {
        bestScoreKarla: Math.max(baseSud.bestScoreKarla || 0, incSud.bestScoreKarla || 0),
        bestScoreJavier: Math.max(baseSud.bestScoreJavier || 0, incSud.bestScoreJavier || 0),
        completedCount: Math.max(baseSud.completedCount || 0, incSud.completedCount || 0),
        session: mergedSession,
      };
    })(),
    chess: (() => {
      const baseCh = normBase.chess;
      const incCh = normIncoming.chess;
      const sameMatch = (baseCh.matchId || '') === (incCh.matchId || '');
      let active = incCh;
      if (!sameMatch) {
        const bVer = typeof baseCh.version === 'number' ? baseCh.version : 0;
        const iVer = typeof incCh.version === 'number' ? incCh.version : 0;
        const bTs = typeof baseCh.updatedAt === 'number' ? baseCh.updatedAt : 0;
        const iTs = typeof incCh.updatedAt === 'number' ? incCh.updatedAt : 0;
        let useInc: boolean;
        if (baseCh.winner && !incCh.winner && (iVer > bVer || iTs >= bTs)) {
          useInc = true;
        } else if (incCh.winner && !baseCh.winner && (bVer > iVer || bTs >= iTs)) {
          useInc = false;
        } else {
          useInc = pickFresher(baseCh, incCh);
        }
        active = useInc ? incCh : baseCh;
      } else {
        const bVer = typeof baseCh.version === 'number' ? baseCh.version : 0;
        const iVer = typeof incCh.version === 'number' ? incCh.version : 0;
        if (iVer !== bVer) {
          active = iVer > bVer ? incCh : baseCh;
        } else {
          const bTs = typeof baseCh.updatedAt === 'number' ? baseCh.updatedAt : 0;
          const iTs = typeof incCh.updatedAt === 'number' ? incCh.updatedAt : 0;
          if (iTs !== bTs) {
            active = iTs > bTs ? incCh : baseCh;
          } else {
            const bHist = baseCh.moveHistory?.length || 0;
            const iHist = incCh.moveHistory?.length || 0;
            active = iHist >= bHist ? incCh : baseCh;
          }
        }
      }
      return {
        ...active,
        version: Math.max(baseCh.version || 0, incCh.version || 0),
        winsKarla: Math.max(baseCh.winsKarla || 0, incCh.winsKarla || 0),
        winsJavier: Math.max(baseCh.winsJavier || 0, incCh.winsJavier || 0),
      };
    })(),
    hangman: (() => {
      const baseHm = normBase.hangman;
      const incHm = normIncoming.hangman;
      const sameRound = (baseHm.roundId || '') === (incHm.roundId || '');
      if (!sameRound) {
        const bVer = typeof baseHm.version === 'number' ? baseHm.version : 0;
        const iVer = typeof incHm.version === 'number' ? incHm.version : 0;
        const bTs = typeof baseHm.updatedAt === 'number' ? baseHm.updatedAt : 0;
        const iTs = typeof incHm.updatedAt === 'number' ? incHm.updatedAt : 0;
        let useInc: boolean;
        if (baseHm.status !== 'playing' && incHm.status === 'playing' && (iVer > bVer || iTs >= bTs)) {
          useInc = true;
        } else if (incHm.status !== 'playing' && baseHm.status === 'playing' && (bVer > iVer || bTs >= iTs)) {
          useInc = false;
        } else {
          useInc = pickFresher(baseHm, incHm);
        }
        const active = useInc ? incHm : baseHm;
        return {
          ...active,
          version: Math.max(baseHm.version || 0, incHm.version || 0),
          scoreKarla: Math.max(baseHm.scoreKarla || 0, incHm.scoreKarla || 0),
          scoreJavier: Math.max(baseHm.scoreJavier || 0, incHm.scoreJavier || 0),
        };
      }

      const useInc = pickFresher(baseHm, incHm);
      const active = useInc ? incHm : baseHm;
      const unionGuessed = Array.from(new Set([...(baseHm.guessed || []), ...(incHm.guessed || [])]));
      const wordUpper = (active.word || '').toUpperCase();
      const allRevealed =
        wordUpper.length > 0 && wordUpper.split('').every((ch) => ch === ' ' || unionGuessed.includes(ch));
      const wrongCount = unionGuessed.filter((l) => !wordUpper.includes(l)).length;
      const isWon = baseHm.status === 'won' || incHm.status === 'won' || allRevealed;
      const isLost = !isWon && (baseHm.status === 'lost' || incHm.status === 'lost' || wrongCount >= 6);
      const nextStatus: 'playing' | 'won' | 'lost' = isWon ? 'won' : isLost ? 'lost' : 'playing';

      return {
        ...active,
        guessed: unionGuessed,
        hintUsed: Boolean(baseHm.hintUsed || incHm.hintUsed),
        status: nextStatus,
        winner: isWon ? (active.winner || incHm.winner || baseHm.winner || null) : null,
        streak: nextStatus === 'lost' ? 0 : Math.max(baseHm.streak || 0, incHm.streak || 0),
        version: Math.max(baseHm.version || 0, incHm.version || 0),
        scoreKarla: Math.max(baseHm.scoreKarla || 0, incHm.scoreKarla || 0),
        scoreJavier: Math.max(baseHm.scoreJavier || 0, incHm.scoreJavier || 0),
      };
    })(),
    battleship: (() => {
      const baseBs = normBase.battleship;
      const incBs = normIncoming.battleship;

      const baseMatchId = baseBs.matchId || '';
      const incMatchId = incBs.matchId || '';
      // Si pertenecen a partidas distintas (nuevo matchId), NUNCA mezclar ganador ni disparos de la partida previa
      if ((baseMatchId || incMatchId) && baseMatchId !== incMatchId) {
        const bFinished = baseBs.phase === 'finished' || Boolean(baseBs.winner);
        const iFinished = incBs.phase === 'finished' || Boolean(incBs.winner);
        const incNewSetup = !iFinished && (incBs.phase === 'setup' || incBs.phase === 'invited' || incBs.phase === 'idle');
        const baseNewSetup = !bFinished && (baseBs.phase === 'setup' || baseBs.phase === 'invited' || baseBs.phase === 'idle');
        const bVer = typeof baseBs.version === 'number' ? baseBs.version : 0;
        const iVer = typeof incBs.version === 'number' ? incBs.version : 0;
        const bTs = typeof baseBs.updatedAt === 'number' ? baseBs.updatedAt : 0;
        const iTs = typeof incBs.updatedAt === 'number' ? incBs.updatedAt : 0;
        let useInc: boolean;
        if (bFinished && incNewSetup && (iVer > bVer || iTs >= bTs)) {
          useInc = true;
        } else if (iFinished && baseNewSetup && (bVer > iVer || bTs >= iTs)) {
          useInc = false;
        } else {
          useInc = pickFresher(baseBs, incBs);
        }
        const active = useInc ? incBs : baseBs;
        return {
          ...active,
          version: Math.max(baseBs.version || 0, incBs.version || 0),
          winsKarla: Math.max(baseBs.winsKarla || 0, incBs.winsKarla || 0),
          winsJavier: Math.max(baseBs.winsJavier || 0, incBs.winsJavier || 0),
        };
      }

      const isPhaseEarly = (p: string) => p === 'setup' || p === 'invited' || p === 'idle';
      const isPhaseLate = (p: string) => p === 'finished' || p === 'battle';

      // Protección contra paquetes viejos dentro del mismo matchId
      if (isPhaseEarly(baseBs.phase) && isPhaseLate(incBs.phase)) {
        if ((baseBs.updatedAt || 0) > (incBs.updatedAt || 0) || (baseBs.version || 0) > (incBs.version || 0)) {
          return {
            ...baseBs,
            version: Math.max(baseBs.version || 0, incBs.version || 0),
            winsKarla: Math.max(baseBs.winsKarla || 0, incBs.winsKarla || 0),
            winsJavier: Math.max(baseBs.winsJavier || 0, incBs.winsJavier || 0),
          };
        }
      }
      if (isPhaseLate(baseBs.phase) && isPhaseEarly(incBs.phase)) {
        if ((incBs.updatedAt || 0) <= (baseBs.updatedAt || 0) && (incBs.version || 0) <= (baseBs.version || 0)) {
          return {
            ...baseBs,
            version: Math.max(baseBs.version || 0, incBs.version || 0),
            winsKarla: Math.max(baseBs.winsKarla || 0, incBs.winsKarla || 0),
            winsJavier: Math.max(baseBs.winsJavier || 0, incBs.winsJavier || 0),
          };
        }
      }

      // Si se está reiniciando explícitamente a setup/idle o volviendo a invitación
      const isReset = isPhaseEarly(incBs.phase) && isPhaseLate(baseBs.phase);
      const isLobbyPhase = incBs.phase === 'idle' || incBs.phase === 'invited';
      const isClearingMatch = isReset || isLobbyPhase;

      // Ready flags: cada jugador es autoridad sobre su propio estado de listo (confirmar o desbloquear "Modificar Flota")
      // sin que una caché vieja de la pareja resucite un ready=true que ya se desbloqueó
      const readyK = isClearingMatch
        ? incBs.readyKarla
        : incBs.lastUpdatedBy === 'Karla'
        ? incBs.readyKarla
        : baseBs.lastUpdatedBy === 'Karla'
        ? baseBs.readyKarla
        : (baseBs.readyKarla || incBs.readyKarla);
      const readyJ = isClearingMatch
        ? incBs.readyJavier
        : incBs.lastUpdatedBy === 'Javier'
        ? incBs.readyJavier
        : baseBs.lastUpdatedBy === 'Javier'
        ? baseBs.readyJavier
        : (baseBs.readyJavier || incBs.readyJavier);
      const bothReady = readyK && readyJ;

      // Flota de Karla: preservar la confirmada si ya está lista
      const fleetK = isClearingMatch
        ? (incBs.fleetKarla || baseBs.fleetKarla)
        : (incBs.readyKarla && Array.isArray(incBs.fleetKarla) && incBs.fleetKarla.length === 5)
        ? incBs.fleetKarla
        : (baseBs.readyKarla && Array.isArray(baseBs.fleetKarla) && baseBs.fleetKarla.length === 5)
        ? baseBs.fleetKarla
        : (Array.isArray(incBs.fleetKarla) && incBs.fleetKarla.length === 5)
        ? incBs.fleetKarla
        : baseBs.fleetKarla;

      // Flota de Javier: preservar la confirmada si ya está lista
      const fleetJ = isClearingMatch
        ? (incBs.fleetJavier || baseBs.fleetJavier)
        : (incBs.readyJavier && Array.isArray(incBs.fleetJavier) && incBs.fleetJavier.length === 5)
        ? incBs.fleetJavier
        : (baseBs.readyJavier && Array.isArray(baseBs.fleetJavier) && baseBs.fleetJavier.length === 5)
        ? baseBs.fleetJavier
        : (Array.isArray(incBs.fleetJavier) && incBs.fleetJavier.length === 5)
        ? incBs.fleetJavier
        : baseBs.fleetJavier;

      // Disparos acumulativos sin duplicados (ningún tiro confirmado se pierde)
      const shotsK = isClearingMatch
        ? (incBs.shotsByKarla || [])
        : Array.from(new Set([...(baseBs.shotsByKarla || []), ...(incBs.shotsByKarla || [])]));
      const shotsJ = isClearingMatch
        ? (incBs.shotsByJavier || [])
        : Array.from(new Set([...(baseBs.shotsByJavier || []), ...(incBs.shotsByJavier || [])]));

      let phase = incBs.phase;
      if (!isClearingMatch && (incBs.winner || baseBs.winner)) {
        phase = 'finished';
      } else if (!isClearingMatch && (bothReady || incBs.phase === 'battle' || baseBs.phase === 'battle')) {
        phase = 'battle';
      }

      const baseTotalShots = (baseBs.shotsByKarla?.length || 0) + (baseBs.shotsByJavier?.length || 0);
      const incTotalShots = (incBs.shotsByKarla?.length || 0) + (incBs.shotsByJavier?.length || 0);
      const lastShot = isClearingMatch
        ? null
        : incTotalShots >= baseTotalShots
        ? incBs.lastShot || baseBs.lastShot
        : baseBs.lastShot || incBs.lastShot;

      const turn = isClearingMatch ? incBs.turn : (incTotalShots >= baseTotalShots ? incBs.turn : baseBs.turn);
      const promotedToBattle = phase === 'battle' && incBs.phase === 'setup' && baseBs.phase === 'setup';

      return {
        ...baseBs,
        ...incBs,
        version: Math.max(baseBs.version || 0, incBs.version || 0) + (promotedToBattle ? 1 : 0),
        phase,
        readyKarla: readyK,
        readyJavier: readyJ,
        fleetKarla: fleetK,
        fleetJavier: fleetJ,
        shotsByKarla: shotsK,
        shotsByJavier: shotsJ,
        turn,
        lastShot,
        winner: isClearingMatch ? null : (incBs.winner || baseBs.winner || null),
        winsKarla: Math.max(baseBs.winsKarla || 0, incBs.winsKarla || 0),
        winsJavier: Math.max(baseBs.winsJavier || 0, incBs.winsJavier || 0),
      };
    })(),
    drawGuess: (() => {
      const baseDg = normBase.drawGuess || DEFAULT_GAMES_STATE.drawGuess;
      const incDg = normIncoming.drawGuess || DEFAULT_GAMES_STATE.drawGuess;

      const baseVer = typeof baseDg.version === 'number' ? baseDg.version : 0;
      const incVer = typeof incDg.version === 'number' ? incDg.version : 0;
      const baseTs = typeof baseDg.updatedAt === 'number' ? baseDg.updatedAt : 0;
      const incTs = typeof incDg.updatedAt === 'number' ? incDg.updatedAt : 0;

      let isIncomingFresher: boolean;
      if (baseDg.phase === 'game_over' && incDg.phase === 'choosing_word' && (incDg.currentRound || 1) === 1 && (incVer > baseVer || incTs >= baseTs)) {
        isIncomingFresher = true;
      } else if (incDg.phase === 'game_over' && baseDg.phase === 'choosing_word' && (baseDg.currentRound || 1) === 1 && (baseVer > incVer || baseTs >= incTs)) {
        isIncomingFresher = false;
      } else {
        isIncomingFresher =
          incVer !== baseVer
            ? incVer > baseVer
            : incTs > baseTs ||
              (incTs === baseTs && (
                (incDg.currentRound || 1) > (baseDg.currentRound || 1) ||
                (incDg.roundsHistory?.length || 0) > (baseDg.roundsHistory?.length || 0) ||
                (incDg.strokes?.length || 0) !== (baseDg.strokes?.length || 0) ||
                incDg.phase !== baseDg.phase
              ));
      }

      const activeState = isIncomingFresher ? incDg : baseDg;
      const otherState = isIncomingFresher ? baseDg : incDg;

      const activePhase = activeState.phase || 'idle';
      const shouldKeepActiveStrokes = activePhase === 'drawing' || activePhase === 'round_end';

      // En una misma ronda de dibujo, un intento del adivinador jamás debe borrar los trazos del dibujante
      const isSameDrawingRound =
        (baseDg.currentRound || 1) === (incDg.currentRound || 1) &&
        baseDg.phase === 'drawing' &&
        incDg.phase === 'drawing';

      let resolvedStrokes = shouldKeepActiveStrokes ? (activeState.strokes || []) : [];
      let resolvedStrokesTs = activeState.strokesUpdatedAt || 0;
      if (isSameDrawingRound) {
        const bStrokeTs = typeof baseDg.strokesUpdatedAt === 'number' ? baseDg.strokesUpdatedAt : 0;
        const iStrokeTs = typeof incDg.strokesUpdatedAt === 'number' ? incDg.strokesUpdatedAt : 0;
        if (bStrokeTs !== iStrokeTs) {
          const strokeOwner = iStrokeTs > bStrokeTs ? incDg : baseDg;
          resolvedStrokes = strokeOwner.strokes || [];
          resolvedStrokesTs = strokeOwner.strokesUpdatedAt || 0;
        } else if ((baseDg.strokes?.length || 0) > 0 && (incDg.strokes?.length || 0) === 0) {
          resolvedStrokes = baseDg.strokes || [];
        } else if ((incDg.strokes?.length || 0) > 0 && (baseDg.strokes?.length || 0) === 0) {
          resolvedStrokes = incDg.strokes || [];
        }
      }

      return {
        ...otherState,
        ...activeState,
        version: Math.max(baseVer, incVer),
        strokes: resolvedStrokes,
        strokesUpdatedAt: resolvedStrokesTs,
        attempts: activeState.attempts || [],
        roundsHistory: (activeState.roundsHistory || []).slice(-6).map((r) => ({ ...r, strokes: [] })),
        winsKarla: Math.max(baseDg.winsKarla || 0, incDg.winsKarla || 0),
        winsJavier: Math.max(baseDg.winsJavier || 0, incDg.winsJavier || 0),
        scoreKarla: activeState.scoreKarla || 0,
        scoreJavier: activeState.scoreJavier || 0,
      };
    })(),
    domino: (() => {
      const baseDom = normBase.domino || DEFAULT_GAMES_STATE.domino;
      const incDom = normIncoming.domino || DEFAULT_GAMES_STATE.domino;
      const baseVer = typeof baseDom.version === 'number' ? baseDom.version : 0;
      const incVer = typeof incDom.version === 'number' ? incDom.version : 0;
      const baseTs = typeof baseDom.updatedAt === 'number' ? baseDom.updatedAt : 0;
      const incTs = typeof incDom.updatedAt === 'number' ? incDom.updatedAt : 0;
      const isActivePhase = (p: DominoState['phase']) => p === 'playing' || p === 'picking';

      let isIncomingFresher: boolean;
      if (baseDom.phase === 'round_over' && isActivePhase(incDom.phase) && (incVer > baseVer || incTs >= baseTs)) {
        isIncomingFresher = true;
      } else if (incDom.phase === 'round_over' && isActivePhase(baseDom.phase) && (baseVer > incVer || baseTs >= incTs)) {
        isIncomingFresher = false;
      } else {
        isIncomingFresher = incVer !== baseVer ? incVer > baseVer : incTs >= baseTs;
      }

      const active = isIncomingFresher ? incDom : baseDom;
      const older = isIncomingFresher ? baseDom : incDom;

      // Fusión concurrente segura durante la fase `picking` (ambos recogiendo fichas volteadas a la vez)
      if (
        baseDom.phase === 'picking' &&
        incDom.phase === 'picking' &&
        baseDom.board.length === 0 &&
        incDom.board.length === 0 &&
        Math.abs(baseVer - incVer) <= 14
      ) {
        const unionUnique = (primary: typeof active.handKarla, secondary: typeof active.handKarla) => {
          const seen = new Set<string>();
          const out: typeof active.handKarla = [];
          for (const t of [...primary, ...secondary]) {
            if (t?.id && !seen.has(t.id) && out.length < DOMINO_INITIAL_HAND_SIZE) {
              seen.add(t.id);
              out.push(t);
            }
          }
          return out;
        };

        const mergedKarla = unionUnique(active.handKarla, older.handKarla);
        const karlaIds = new Set(mergedKarla.map((t) => t.id));
        const mergedJavier = unionUnique(
          active.handJavier.filter((t) => !karlaIds.has(t.id)),
          older.handJavier.filter((t) => !karlaIds.has(t.id)),
        );
        const allPickedIds = new Set([...mergedKarla.map((t) => t.id), ...mergedJavier.map((t) => t.id)]);
        const remainingBoneyard = active.boneyard.filter((t) => t?.id && !allPickedIds.has(t.id));

        if (
          mergedKarla.length >= DOMINO_INITIAL_HAND_SIZE &&
          mergedJavier.length >= DOMINO_INITIAL_HAND_SIZE
        ) {
          const startInfo = determineStartingPlayer(mergedKarla, mergedJavier);
          return {
            ...active,
            phase: 'playing' as const,
            handKarla: mergedKarla,
            handJavier: mergedJavier,
            boneyard: remainingBoneyard,
            turn: startInfo.starter,
            openingTileId: startInfo.openingTileId,
            lastAction: `¡A jugar! ${startInfo.reason}`,
            version: Math.max(baseVer, incVer),
            winsKarla: Math.max(baseDom.winsKarla || 0, incDom.winsKarla || 0),
            winsJavier: Math.max(baseDom.winsJavier || 0, incDom.winsJavier || 0),
            scoreKarla: active.scoreKarla || 0,
            scoreJavier: active.scoreJavier || 0,
          };
        }

        return {
          ...active,
          handKarla: mergedKarla,
          handJavier: mergedJavier,
          boneyard: remainingBoneyard,
          version: Math.max(baseVer, incVer),
          winsKarla: Math.max(baseDom.winsKarla || 0, incDom.winsKarla || 0),
          winsJavier: Math.max(baseDom.winsJavier || 0, incDom.winsJavier || 0),
          scoreKarla: active.scoreKarla || 0,
          scoreJavier: active.scoreJavier || 0,
        };
      }

      return {
        ...active,
        version: Math.max(baseVer, incVer),
        winsKarla: Math.max(baseDom.winsKarla || 0, incDom.winsKarla || 0),
        winsJavier: Math.max(baseDom.winsJavier || 0, incDom.winsJavier || 0),
        scoreKarla: active.scoreKarla || 0,
        scoreJavier: active.scoreJavier || 0,
      };
    })(),
    uno: (() => {
      const baseUno = normBase.uno || DEFAULT_GAMES_STATE.uno;
      const incUno = normIncoming.uno || DEFAULT_GAMES_STATE.uno;
      const baseVer = typeof baseUno.version === 'number' ? baseUno.version : 0;
      const incVer = typeof incUno.version === 'number' ? incUno.version : 0;
      const baseTs = typeof baseUno.updatedAt === 'number' ? baseUno.updatedAt : 0;
      const incTs = typeof incUno.updatedAt === 'number' ? incUno.updatedAt : 0;
      let isIncomingFresher: boolean;
      if (baseUno.phase === 'round_over' && incUno.phase === 'playing' && (incVer > baseVer || incTs >= baseTs)) {
        isIncomingFresher = true;
      } else if (incUno.phase === 'round_over' && baseUno.phase === 'playing' && (baseVer > incVer || baseTs >= incTs)) {
        isIncomingFresher = false;
      } else {
        isIncomingFresher = incVer !== baseVer ? incVer > baseVer : incTs >= baseTs;
      }
      const active = isIncomingFresher ? incUno : baseUno;
      return {
        ...active,
        version: Math.max(baseVer, incVer),
        winsKarla: Math.max(baseUno.winsKarla || 0, incUno.winsKarla || 0),
        winsJavier: Math.max(baseUno.winsJavier || 0, incUno.winsJavier || 0),
        scoreKarla: active.scoreKarla || 0,
        scoreJavier: active.scoreJavier || 0,
      };
    })(),
  };
}

function normalizeGamesState(state: GamesState): GamesState {
  const currentWeek = getWeeklyResetKey();
  const rawLb = (state && state.leaderboard) || DEFAULT_GAMES_STATE.leaderboard;
  const isExpiredWeek = Boolean(rawLb.weekKey && rawLb.weekKey !== currentWeek);

  let normalizedLb: GamesLeaderboard;
  let resetGamesForNewWeek = false;

  if (isExpiredWeek) {
    // La semana terminó -> Archivar resumen del ganador semanal y reiniciar para el nuevo torneo semanal
    resetGamesForNewWeek = true;
    const prevWinner: UserProfile | 'Empate' =
      (rawLb.pointsKarla || 0) > (rawLb.pointsJavier || 0)
        ? 'Karla'
        : (rawLb.pointsJavier || 0) > (rawLb.pointsKarla || 0)
        ? 'Javier'
        : 'Empate';

    normalizedLb = {
      pointsKarla: 0,
      pointsJavier: 0,
      trophiesKarla: 0,
      trophiesJavier: 0,
      weekKey: currentWeek,
      breakdown: createDefaultBreakdown(),
      lastWeekSummary: {
        weekKey: rawLb.weekKey,
        winner: prevWinner,
        pointsKarla: rawLb.pointsKarla || 0,
        pointsJavier: rawLb.pointsJavier || 0,
        trophiesKarla: rawLb.trophiesKarla || 0,
        trophiesJavier: rawLb.trophiesJavier || 0,
      },
    };
  } else {
    // Misma semana o primera inicialización
    const rawBreakdown = rawLb.breakdown || ({} as Partial<GameScoreBreakdown>);

    const tttWinsK = state?.ticTacToe?.scoreKarla || 0;
    const tttWinsJ = state?.ticTacToe?.scoreJavier || 0;
    const sudokuDone = state?.sudoku?.completedCount || 0;
    const chessWinsK = state?.chess?.winsKarla || 0;
    const chessWinsJ = state?.chess?.winsJavier || 0;
    const hangmanWinsK = state?.hangman?.scoreKarla || 0;
    const hangmanWinsJ = state?.hangman?.scoreJavier || 0;
    const bsWinsK = state?.battleship?.winsKarla || 0;
    const bsWinsJ = state?.battleship?.winsJavier || 0;

    const breakdown: GameScoreBreakdown = {
      tictactoe: rawBreakdown.tictactoe || {
        winsKarla: tttWinsK,
        winsJavier: tttWinsJ,
        pointsKarla: tttWinsK * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: tttWinsJ * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: tttWinsK * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: tttWinsJ * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      sudoku: rawBreakdown.sudoku || {
        winsKarla: sudokuDone,
        winsJavier: sudokuDone,
        pointsKarla: sudokuDone * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: sudokuDone * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: sudokuDone * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: sudokuDone * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      chess: rawBreakdown.chess || {
        winsKarla: chessWinsK,
        winsJavier: chessWinsJ,
        pointsKarla: chessWinsK * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: chessWinsJ * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: chessWinsK * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: chessWinsJ * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      hangman: rawBreakdown.hangman || {
        winsKarla: hangmanWinsK,
        winsJavier: hangmanWinsJ,
        pointsKarla: hangmanWinsK * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: hangmanWinsJ * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: hangmanWinsK * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: hangmanWinsJ * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      battleship: rawBreakdown.battleship || {
        winsKarla: bsWinsK,
        winsJavier: bsWinsJ,
        pointsKarla: bsWinsK * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: bsWinsJ * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: bsWinsK * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: bsWinsJ * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      drawguess: rawBreakdown.drawguess || {
        winsKarla: state?.drawGuess?.winsKarla || 0,
        winsJavier: state?.drawGuess?.winsJavier || 0,
        pointsKarla: state?.drawGuess?.scoreKarla || 0,
        pointsJavier: state?.drawGuess?.scoreJavier || 0,
        trophiesKarla: (state?.drawGuess?.winsKarla || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: (state?.drawGuess?.winsJavier || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      domino: rawBreakdown.domino || {
        winsKarla: state?.domino?.winsKarla || 0,
        winsJavier: state?.domino?.winsJavier || 0,
        pointsKarla: (state?.domino?.winsKarla || 0) * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: (state?.domino?.winsJavier || 0) * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: (state?.domino?.winsKarla || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: (state?.domino?.winsJavier || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
      uno: rawBreakdown.uno || {
        winsKarla: state?.uno?.winsKarla || 0,
        winsJavier: state?.uno?.winsJavier || 0,
        pointsKarla: (state?.uno?.winsKarla || 0) * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        pointsJavier: (state?.uno?.winsJavier || 0) * UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        trophiesKarla: (state?.uno?.winsKarla || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        trophiesJavier: (state?.uno?.winsJavier || 0) * UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
      },
    };

    normalizedLb = {
      pointsKarla: typeof rawLb.pointsKarla === 'number' ? rawLb.pointsKarla : 0,
      pointsJavier: typeof rawLb.pointsJavier === 'number' ? rawLb.pointsJavier : 0,
      trophiesKarla: typeof rawLb.trophiesKarla === 'number' ? rawLb.trophiesKarla : 0,
      trophiesJavier: typeof rawLb.trophiesJavier === 'number' ? rawLb.trophiesJavier : 0,
      weekKey: currentWeek,
      breakdown,
      lastWeekSummary: rawLb.lastWeekSummary || null,
    };
  }

  const baseTtt = state?.ticTacToe || DEFAULT_GAMES_STATE.ticTacToe;
  const baseSudoku = state?.sudoku || DEFAULT_GAMES_STATE.sudoku;
  const baseHangman = state?.hangman || DEFAULT_GAMES_STATE.hangman;
  const baseChess = state?.chess || DEFAULT_GAMES_STATE.chess;
  const baseBs = state?.battleship || DEFAULT_GAMES_STATE.battleship;

  return {
    leaderboard: normalizedLb,
    ticTacToe: {
      ...DEFAULT_GAMES_STATE.ticTacToe,
      ...baseTtt,
      scoreKarla: resetGamesForNewWeek ? 0 : baseTtt.scoreKarla || 0,
      scoreJavier: resetGamesForNewWeek ? 0 : baseTtt.scoreJavier || 0,
      round: resetGamesForNewWeek ? 1 : baseTtt.round || 1,
    },
    sudoku: {
      ...DEFAULT_GAMES_STATE.sudoku,
      ...baseSudoku,
      completedCount: resetGamesForNewWeek ? 0 : baseSudoku.completedCount || 0,
      bestScoreKarla: resetGamesForNewWeek ? 0 : baseSudoku.bestScoreKarla || 0,
      bestScoreJavier: resetGamesForNewWeek ? 0 : baseSudoku.bestScoreJavier || 0,
      session:
        baseSudoku.session &&
        Array.isArray(baseSudoku.session.board) &&
        baseSudoku.session.board.length === 9 &&
        Array.isArray(baseSudoku.session.solution) &&
        baseSudoku.session.solution.length === 9
          ? baseSudoku.session
          : null,
    },
    hangman: {
      ...DEFAULT_GAMES_STATE.hangman,
      ...baseHangman,
      scoreKarla: resetGamesForNewWeek ? 0 : baseHangman.scoreKarla || 0,
      scoreJavier: resetGamesForNewWeek ? 0 : baseHangman.scoreJavier || 0,
      streak: resetGamesForNewWeek ? 0 : baseHangman.streak || 0,
      hint: stripLegacyEmoji(baseHangman?.hint || DEFAULT_GAMES_STATE.hangman.hint),
      category: stripLegacyEmoji(baseHangman?.category || DEFAULT_GAMES_STATE.hangman.category),
    },
    chess: {
      ...DEFAULT_GAMES_STATE.chess,
      ...baseChess,
      winsKarla: resetGamesForNewWeek ? 0 : baseChess.winsKarla || 0,
      winsJavier: resetGamesForNewWeek ? 0 : baseChess.winsJavier || 0,
    },
    battleship: {
      ...DEFAULT_GAMES_STATE.battleship,
      ...baseBs,
      winsKarla: resetGamesForNewWeek ? 0 : baseBs.winsKarla || 0,
      winsJavier: resetGamesForNewWeek ? 0 : baseBs.winsJavier || 0,
      phase: baseBs?.phase || 'idle',
      fleetKarla:
        Array.isArray(baseBs?.fleetKarla) &&
        baseBs.fleetKarla.length === 5 &&
        baseBs.fleetKarla[0]?.size === 5
          ? baseBs.fleetKarla
          : DEFAULT_GAMES_STATE.battleship.fleetKarla,
      fleetJavier:
        Array.isArray(baseBs?.fleetJavier) &&
        baseBs.fleetJavier.length === 5 &&
        baseBs.fleetJavier[0]?.size === 5
          ? baseBs.fleetJavier
          : DEFAULT_GAMES_STATE.battleship.fleetJavier,
      shotsByKarla: Array.isArray(baseBs?.shotsByKarla) ? baseBs.shotsByKarla : [],
      shotsByJavier: Array.isArray(baseBs?.shotsByJavier) ? baseBs.shotsByJavier : [],
    },
    drawGuess: {
      ...DEFAULT_GAMES_STATE.drawGuess,
      ...(state?.drawGuess || {}),
      phase: state?.drawGuess?.phase || 'idle',
      drawer: state?.drawGuess?.drawer || 'Karla',
      guesser: state?.drawGuess?.guesser || 'Javier',
      strokes:
        state?.drawGuess?.phase === 'drawing' || state?.drawGuess?.phase === 'round_end'
          ? state?.drawGuess?.strokes || []
          : [],
      roundsHistory: Array.isArray(state?.drawGuess?.roundsHistory)
        ? state.drawGuess.roundsHistory.slice(-6).map((r) => ({ ...r, strokes: [] }))
        : [],
      winsKarla: resetGamesForNewWeek ? 0 : state?.drawGuess?.winsKarla || 0,
      winsJavier: resetGamesForNewWeek ? 0 : state?.drawGuess?.winsJavier || 0,
    },
    domino: {
      ...DEFAULT_GAMES_STATE.domino,
      ...(state?.domino || {}),
      handKarla: unsealHiddenData(state?.domino?.handKarla, DEFAULT_GAMES_STATE.domino.handKarla),
      handJavier: unsealHiddenData(state?.domino?.handJavier, DEFAULT_GAMES_STATE.domino.handJavier),
      boneyard: unsealHiddenData(state?.domino?.boneyard, DEFAULT_GAMES_STATE.domino.boneyard),
      winsKarla: resetGamesForNewWeek ? 0 : state?.domino?.winsKarla || 0,
      winsJavier: resetGamesForNewWeek ? 0 : state?.domino?.winsJavier || 0,
      scoreKarla: resetGamesForNewWeek ? 0 : state?.domino?.scoreKarla || 0,
      scoreJavier: resetGamesForNewWeek ? 0 : state?.domino?.scoreJavier || 0,
    },
    uno: {
      ...DEFAULT_GAMES_STATE.uno,
      ...(state?.uno || {}),
      deck: unsealHiddenData(state?.uno?.deck, DEFAULT_GAMES_STATE.uno.deck),
      handKarla: unsealHiddenData(state?.uno?.handKarla, DEFAULT_GAMES_STATE.uno.handKarla),
      handJavier: unsealHiddenData(state?.uno?.handJavier, DEFAULT_GAMES_STATE.uno.handJavier),
      winsKarla: resetGamesForNewWeek ? 0 : state?.uno?.winsKarla || 0,
      winsJavier: resetGamesForNewWeek ? 0 : state?.uno?.winsJavier || 0,
      scoreKarla: resetGamesForNewWeek ? 0 : state?.uno?.scoreKarla || 0,
      scoreJavier: resetGamesForNewWeek ? 0 : state?.uno?.scoreJavier || 0,
    },
  };
}

const lastSyncFetchMs = new Map<string, number>();
const inFlightSyncPromises = new Map<string, Promise<any>>();
const STATE_FETCH_COOLDOWN_MS = 15_000;
let coupleStatesTableAvailable: boolean | null = null;

export function resetSyncTransportState(): void {
  coupleStatesTableAvailable = null;
  lastSyncFetchMs.clear();
  lastBroadcastSerialized.clear();
}

async function fetchLatestSyncedState<T>(
  syncType: string,
  localKey: string,
  defaultValue: T,
  normalizer?: (val: T) => T,
  merger?: (localVal: T, remoteVal: T) => T,
  forceRefresh: boolean = false
): Promise<T> {
  // Deduplicar peticiones simultáneas del mismo syncType al arrancar la app
  const existingPromise = !forceRefresh ? inFlightSyncPromises.get(syncType) : undefined;
  if (existingPromise) {
    return existingPromise as Promise<T>;
  }

  const runFetch = async (): Promise<T> => {
    const applyNormalize = (val: T): T => (normalizer ? normalizer(val) : val);

    let localCached: T | null = null;
    try {
      let raw = await AsyncStorage.getItem(localKey);

      // Migración automática de claves legadas/anteriores para evitar pérdida de datos en actualizaciones
      if (!raw) {
        const legacyCandidates = [
          localKey.replace('_v2', '_v1'),
          localKey.replace('_v2', ''),
          localKey.replace('_v1', ''),
        ];
        for (const leg of legacyCandidates) {
          if (leg !== localKey) {
            const legRaw = await AsyncStorage.getItem(leg);
            if (legRaw) {
              raw = legRaw;
              // Escribir en la clave actual para futuras lecturas rápidas
              await AsyncStorage.setItem(localKey, legRaw);
              break;
            }
          }
        }
      }

      if (raw) {
        localCached = applyNormalize({ ...defaultValue, ...(JSON.parse(raw) as T) });
      }
    } catch {
      // Ignorar error de lectura local
    }

    const lastFetch = lastSyncFetchMs.get(syncType) || 0;
    if (!forceRefresh && localCached && Date.now() - lastFetch < STATE_FETCH_COOLDOWN_MS) {
      return localCached;
    }

    try {
      // 1) Intentar lectura rápida de fila única en 'couple_states' (UPSERT)
      const coupleId = await getCurrentCoupleId();
      let shouldFallbackToInteractions = coupleStatesTableAvailable === false;
      if (coupleStatesTableAvailable !== false) {
        let csQuery = supabase
          .from('couple_states')
          .select('payload, updated_at')
          .eq('state_key', syncType);
        if (coupleId) {
          csQuery = csQuery.eq('couple_id', coupleId);
        }
        const { data: csData, error: csErr } = await csQuery.limit(1);

        if (csErr) {
          if (isMissingCoupleStatesTableError(csErr)) {
            coupleStatesTableAvailable = false;
            shouldFallbackToInteractions = true;
          }
        } else {
          coupleStatesTableAvailable = true;
          const row = Array.isArray(csData) && csData.length > 0 ? csData[0] : null;
          if (row && row.payload && typeof row.payload === 'object') {
            lastSyncFetchMs.set(syncType, Date.now());
            const remoteNormalized = applyNormalize({ ...defaultValue, ...(row.payload as T) });
            const finalState = localCached
              ? merger
                ? merger(localCached, remoteNormalized)
                : { ...remoteNormalized, ...localCached }
              : remoteNormalized;
            await AsyncStorage.setItem(localKey, JSON.stringify(finalState));
            return finalState;
          }
          // Si aún no hay fila en couple_states, intentar migración transparente desde interactions
          shouldFallbackToInteractions = true;
        }
      }

      // 2) Fallback / migración transparente desde tabla 'interactions'
      if (!shouldFallbackToInteractions) {
        return localCached ?? applyNormalize(defaultValue);
      }
      const { data, error } = await supabase
        .from('interactions')
        .select('payload, created_at')
        .eq('type', syncType)
        .order('created_at', { ascending: false })
        .limit(2);

      if (!error && data && data.length > 0) {
        lastSyncFetchMs.set(syncType, Date.now());
        const validPayloads = data
          .filter((row: any) => row && row.payload && typeof row.payload === 'object')
          .map((row: any) => applyNormalize({ ...defaultValue, ...(row.payload as T) }))
          .reverse(); // Ordenar del más antiguo al más reciente para preservar historial

        if (validPayloads.length > 0) {
          let remoteMerged = validPayloads[0];
          for (let i = 1; i < validPayloads.length; i++) {
            remoteMerged = merger
              ? merger(remoteMerged, validPayloads[i])
              : { ...remoteMerged, ...validPayloads[i] };
          }

          const finalState = localCached
            ? merger
              ? merger(localCached, remoteMerged)
              : { ...remoteMerged, ...localCached }
            : remoteMerged;
          await AsyncStorage.setItem(localKey, JSON.stringify(finalState));
          return finalState;
        }
      }
    } catch {
      // Usar caché local si no hay red
    }

    return localCached ?? applyNormalize(defaultValue);
  };

  const promise = runFetch().finally(() => {
    inFlightSyncPromises.delete(syncType);
  });
  inFlightSyncPromises.set(syncType, promise);
  return promise;
}

function collectArrayIds(obj: any): string[] {
  if (!obj || typeof obj !== 'object') return [];
  const keys = ['loveReasons', 'timeCapsules', 'movies', 'bucketList', 'places'];
  const ids: string[] = [];
  for (const k of keys) {
    if (Array.isArray(obj[k])) {
      for (const item of obj[k]) {
        if (item && typeof item.id === 'string') ids.push(item.id);
      }
    }
  }
  return ids;
}

function isMissingCoupleStatesTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const message = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST204' ||
    (message.includes('couple_states') &&
      (message.includes('does not exist') || message.includes('could not find')))
  );
}

const lastBroadcastSerialized = new Map<string, string>();

async function saveAndBroadcastState<T>(
  sender: UserProfile,
  syncType: string,
  localKey: string,
  newState: T,
  normalizer?: (val: T) => T,
  merger?: (baseVal: T, incVal: T) => T
): Promise<T> {
  let cleanState: any = normalizer ? normalizer(newState) : newState;
  let prevParsedState: any = null;

  try {
    const prevRaw = await AsyncStorage.getItem(localKey);
    if (prevRaw && cleanState && typeof cleanState === 'object') {
      const prevParsed = JSON.parse(prevRaw);
      prevParsedState = prevParsed;
      const isUninitializedDefault =
        syncType === 'sync_home_state' && cleanState.lastInteractionDate === '1970-01-01';
      const prevIds = collectArrayIds(prevParsed);
      const currentIds = new Set(collectArrayIds(cleanState));
      const newlyDeleted = isUninitializedDefault ? [] : prevIds.filter((id) => !currentIds.has(id));
      const existingDeleted: string[] = Array.isArray(cleanState.deletedIds)
        ? cleanState.deletedIds
        : Array.isArray(prevParsed?.deletedIds)
        ? prevParsed.deletedIds
        : [];
      if (newlyDeleted.length > 0 || existingDeleted.length > 0) {
        cleanState = {
          ...cleanState,
          deletedIds: Array.from(new Set([...existingDeleted, ...newlyDeleted])).slice(-200),
        };
      }
      if (merger) {
        cleanState = merger(prevParsed as T, cleanState as T);
      }
    }
    await AsyncStorage.setItem(localKey, JSON.stringify(cleanState));
    lastSyncFetchMs.set(syncType, Date.now());
  } catch {
    // Ignorar error local
  }

  // Disparar automáticamente notificación Push remota a la pareja si la acción lo amerita
  try {
    const { dispatchOutgoingSyncPushNotification } = require('./NotificationService');
    if (typeof dispatchOutgoingSyncPushNotification === 'function') {
      void dispatchOutgoingSyncPushNotification(sender, syncType, prevParsedState, cleanState);
    }
  } catch {
    // Ignorar si no está disponible en entorno de test
  }

  try {
    // Para juegos en tiempo real, fusionar con el último estado remoto antes de hacer UPSERT
    // evita que dos acciones simultáneas (ej. ambos pulsan "Flota Lista" o colocan números en Sudoku)
    // se sobrescriban entre sí en couple_states.
    if (syncType === 'sync_games_state' && merger && coupleStatesTableAvailable !== false) {
      const coupleIdForRead = await getCurrentCoupleId();
      let remoteQuery = supabase
        .from('couple_states')
        .select('payload')
        .eq('state_key', syncType);
      if (coupleIdForRead) {
        remoteQuery = remoteQuery.eq('couple_id', coupleIdForRead);
      }
      const { data: remoteRows, error: remoteErr } = await remoteQuery.limit(1);

      if (!remoteErr && Array.isArray(remoteRows) && remoteRows.length > 0) {
        const remotePayload = remoteRows[0]?.payload;
        if (remotePayload && typeof remotePayload === 'object') {
          const remoteNorm = normalizer ? normalizer(remotePayload as T) : (remotePayload as T);
          cleanState = merger(remoteNorm, cleanState as T);
          try {
            await AsyncStorage.setItem(localKey, JSON.stringify(cleanState));
            lastSyncFetchMs.set(syncType, Date.now());
          } catch {
            // Ignorar error local
          }
        }
      } else if (remoteErr && isMissingCoupleStatesTableError(remoteErr)) {
        coupleStatesTableAvailable = false;
      }
    }

    const networkPayload =
      syncType === 'sync_games_state'
        ? sealGamesPayloadForNetwork(cleanState as GamesState)
        : (cleanState as unknown as Record<string, unknown>);
    const serialized = JSON.stringify(networkPayload);
    if (lastBroadcastSerialized.get(syncType) === serialized) {
      return cleanState as T;
    }
    if (coupleStatesTableAvailable !== false) {
      const coupleId = await getCurrentCoupleId();
      const { error: upsertErr } = await supabase.from('couple_states').upsert(
        {
          ...(coupleId ? { couple_id: coupleId } : {}),
          state_key: syncType,
          sender,
          payload: networkPayload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: coupleId ? 'couple_id,state_key' : 'state_key' }
      );
      if (!upsertErr) {
        coupleStatesTableAvailable = true;
        lastBroadcastSerialized.set(syncType, serialized);
        void removeSyncMutation(syncType);
        return cleanState as T;
      }
      if (!isMissingCoupleStatesTableError(upsertErr)) {
        // Error transitorio de red/servidor: encolar en outbox persistente para reintento al reconectar
        void enqueueSyncMutation(syncType, sender, networkPayload);
        return cleanState as T;
      }
      coupleStatesTableAvailable = false;
    }

    const { error: insertErr } = await supabase.from('interactions').insert([
      {
        sender,
        type: syncType,
        payload: networkPayload,
      },
    ]);
    if (!insertErr) {
      lastBroadcastSerialized.set(syncType, serialized);
      void removeSyncMutation(syncType);
    } else {
      void enqueueSyncMutation(syncType, sender, networkPayload);
    }
  } catch {
    // Guardado localmente + encolado en outbox persistente
    try {
      const fallbackPayload =
        syncType === 'sync_games_state'
          ? sealGamesPayloadForNetwork(cleanState as GamesState)
          : (cleanState as unknown as Record<string, unknown>);
      void enqueueSyncMutation(syncType, sender, fallbackPayload);
    } catch {
      // Ignorar si falla serialización
    }
  }

  return cleanState as T;
}

function mergeOutboxPayloadWithRemote(
  stateKey: string,
  queuedPayload: Record<string, unknown>,
  remotePayload: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!remotePayload || typeof remotePayload !== 'object') {
    return queuedPayload;
  }
  try {
    // El estado remoto es `base` y la mutación local encolada es `incoming` (más reciente)
    if (stateKey === 'sync_home_state') {
      return mergeHomeStates(
        { ...DEFAULT_HOME_STATE, ...(remotePayload as Partial<HomeState>) },
        { ...DEFAULT_HOME_STATE, ...(queuedPayload as Partial<HomeState>) },
      ) as unknown as Record<string, unknown>;
    }
    if (stateKey === 'sync_movies_state') {
      return mergeMoviesStates(
        { ...DEFAULT_MOVIES_STATE, ...(remotePayload as Partial<MoviesAndPlansState>) },
        { ...DEFAULT_MOVIES_STATE, ...(queuedPayload as Partial<MoviesAndPlansState>) },
      ) as unknown as Record<string, unknown>;
    }
    if (stateKey === 'sync_games_state') {
      const normalizedQueued = normalizeGamesState({
        ...DEFAULT_GAMES_STATE,
        ...(queuedPayload as Partial<GamesState>),
      });
      const normalizedRemote = normalizeGamesState({
        ...DEFAULT_GAMES_STATE,
        ...(remotePayload as Partial<GamesState>),
      });
      const merged = mergeGamesStates(normalizedRemote, normalizedQueued);
      return sealGamesPayloadForNetwork(merged);
    }
    if (stateKey === 'sync_places_state') {
      return mergeSpecialPlaces(
        { ...DEFAULT_PLACES_STATE, ...(remotePayload as Partial<SpecialPlacesState>) },
        { ...DEFAULT_PLACES_STATE, ...(queuedPayload as Partial<SpecialPlacesState>) },
      ) as unknown as Record<string, unknown>;
    }
  } catch {
    // Si falla la fusión, usar el payload encolado original
  }
  return queuedPayload;
}

/**
 * Reintenta enviar todas las mutaciones offline pendientes en la cola Outbox,
 * fusionando primero con el estado remoto más reciente para no pisar ediciones de la pareja.
 */
export async function flushCoupleSyncOutbox(): Promise<FlushOutboxResult> {
  return flushSyncOutbox(async (item) => {
    let payloadToSend = item.payload;

    if (coupleStatesTableAvailable !== false) {
      const coupleId = await getCurrentCoupleId();
      try {
        let remoteQuery = supabase
          .from('couple_states')
          .select('payload')
          .eq('state_key', item.stateKey);
        if (coupleId) {
          remoteQuery = remoteQuery.eq('couple_id', coupleId);
        }
        const { data: remoteRow, error: fetchErr } = await remoteQuery.maybeSingle();

        if (!fetchErr && remoteRow?.payload && typeof remoteRow.payload === 'object') {
          payloadToSend = mergeOutboxPayloadWithRemote(
            item.stateKey,
            item.payload,
            remoteRow.payload as Record<string, unknown>,
          );
        }
      } catch {
        // Continuar con el payload encolado si no se pudo leer remoto
      }

      const { error: upsertErr } = await supabase.from('couple_states').upsert(
        {
          ...(coupleId ? { couple_id: coupleId } : {}),
          state_key: item.stateKey,
          sender: item.sender,
          payload: payloadToSend,
          updated_at: new Date().toISOString(),
        },
        { onConflict: coupleId ? 'couple_id,state_key' : 'state_key' },
      );
      if (!upsertErr) {
        coupleStatesTableAvailable = true;
        lastBroadcastSerialized.set(item.stateKey, JSON.stringify(payloadToSend));
        return true;
      }
      if (!isMissingCoupleStatesTableError(upsertErr)) {
        return false;
      }
      coupleStatesTableAvailable = false;
    }

    const { error: insertErr } = await supabase.from('interactions').insert([
      {
        sender: item.sender,
        type: item.stateKey,
        payload: payloadToSend,
      },
    ]);
    if (!insertErr) {
      lastBroadcastSerialized.set(item.stateKey, JSON.stringify(payloadToSend));
      return true;
    }
    return false;
  });
}

export const getCachedHomeState = async (): Promise<HomeState> => {
  try {
    const raw = await AsyncStorage.getItem(HOME_STATE_KEY);
    if (raw) {
      return normalizeHomeState({ ...DEFAULT_HOME_STATE, ...(JSON.parse(raw) as HomeState) });
    }
  } catch {
    // Ignorar error de lectura local
  }
  return DEFAULT_HOME_STATE;
};

export const getHomeState = async (): Promise<HomeState> => {
  const synced = await fetchLatestSyncedState<HomeState>(
    'sync_home_state',
    HOME_STATE_KEY,
    DEFAULT_HOME_STATE,
    normalizeHomeState,
    mergeHomeStates
  );
  notifyHomeState(synced);
  return synced;
};

// Fuente única de verdad para el estado de Hoy (racha, mascota, perfiles): los listeners se notifican en cada guardado
const homeStateListeners = new Set<(s: HomeState) => void>();

export function subscribeHomeState(listener: (s: HomeState) => void): () => void {
  homeStateListeners.add(listener);
  return () => {
    homeStateListeners.delete(listener);
  };
}

export function notifyHomeState(state: HomeState): void {
  const clean = normalizeHomeState(state);
  homeStateListeners.forEach((l) => {
    try {
      l(clean);
    } catch {
      // Ignorar errores en listeners de UI
    }
  });
}

export async function applyIncomingRealtimeHomeState(
  incoming: Partial<HomeState>
): Promise<HomeState> {
  const cached = await getCachedHomeState();
  const merged = mergeHomeStates(
    cached,
    { ...DEFAULT_HOME_STATE, ...incoming } as HomeState
  );
  try {
    await AsyncStorage.setItem(HOME_STATE_KEY, JSON.stringify(merged));
    lastSyncFetchMs.set('sync_home_state', Date.now());
  } catch {}
  notifyHomeState(merged);
  return merged;
}

export async function applyIncomingRealtimePlacesState(
  currentPlaces: SpecialPlace[],
  incoming: Partial<SpecialPlacesState>
): Promise<SpecialPlacesState> {
  let base: SpecialPlacesState = { places: currentPlaces };
  try {
    const raw = await AsyncStorage.getItem(PLACES_STATE_KEY);
    if (raw) {
      base = normalizePlacesState({ ...DEFAULT_PLACES_STATE, ...(JSON.parse(raw) as SpecialPlacesState) });
    }
  } catch {}
  const merged = mergeSpecialPlaces(
    base,
    normalizePlacesState({ ...DEFAULT_PLACES_STATE, ...incoming } as SpecialPlacesState)
  );
  try {
    await AsyncStorage.setItem(PLACES_STATE_KEY, JSON.stringify(merged));
    lastSyncFetchMs.set('sync_places_state', Date.now());
  } catch {}
  return merged;
}

export const saveHomeState = async (sender: UserProfile, state: HomeState): Promise<void> => {
  notifyHomeState(state);
  const merged = await saveAndBroadcastState<HomeState>(
    sender,
    'sync_home_state',
    HOME_STATE_KEY,
    state,
    normalizeHomeState,
    mergeHomeStates
  );
  notifyHomeState(merged);
};

export const getMoviesState = (): Promise<MoviesAndPlansState> =>
  fetchLatestSyncedState<MoviesAndPlansState>(
    'sync_movies_state',
    MOVIES_STATE_KEY,
    DEFAULT_MOVIES_STATE,
    normalizeMoviesState,
    mergeMoviesStates
  );

export const saveMoviesState = async (
  sender: UserProfile,
  state: MoviesAndPlansState
): Promise<void> => {
  await saveAndBroadcastState<MoviesAndPlansState>(
    sender,
    'sync_movies_state',
    MOVIES_STATE_KEY,
    state,
    normalizeMoviesState,
    mergeMoviesStates
  );
};

const gamesStateListeners = new Set<(s: GamesState) => void>();

export function subscribeGamesState(listener: (s: GamesState) => void): () => void {
  gamesStateListeners.add(listener);
  return () => {
    gamesStateListeners.delete(listener);
  };
}

export function notifyGamesState(state: GamesState): void {
  const clean = normalizeGamesState(state);
  gamesStateListeners.forEach((listener) => {
    try {
      listener(clean);
    } catch {
      // Ignorar errores de listener individual
    }
  });
}

export const getGamesState = async (forceRefresh: boolean = false): Promise<GamesState> => {
  const synced = await fetchLatestSyncedState<GamesState>(
    'sync_games_state',
    GAMES_STATE_KEY,
    DEFAULT_GAMES_STATE,
    normalizeGamesState,
    mergeGamesStates,
    forceRefresh
  );
  notifyGamesState(synced);
  return synced;
};

export async function applyIncomingRealtimeGamesState(
  currentState: GamesState | null,
  incoming: Partial<GamesState>
): Promise<GamesState> {
  let base: GamesState = currentState ? normalizeGamesState(currentState) : DEFAULT_GAMES_STATE;
  try {
    const raw = await AsyncStorage.getItem(GAMES_STATE_KEY);
    if (raw) {
      const parsed = normalizeGamesState({ ...DEFAULT_GAMES_STATE, ...(JSON.parse(raw) as GamesState) });
      base = currentState ? mergeGamesStates(parsed, base) : parsed;
    }
  } catch {}
  const incomingNormalized = normalizeGamesState({
    ...DEFAULT_GAMES_STATE,
    ...incoming,
  } as GamesState);
  const merged = mergeGamesStates(base, incomingNormalized);
  try {
    await AsyncStorage.setItem(GAMES_STATE_KEY, JSON.stringify(merged));
    lastSyncFetchMs.set('sync_games_state', Date.now());
  } catch {}
  notifyGamesState(merged);
  return merged;
}

export const saveGamesState = async (sender: UserProfile, state: GamesState): Promise<GamesState> => {
  const saved = await saveAndBroadcastState<GamesState>(
    sender,
    'sync_games_state',
    GAMES_STATE_KEY,
    state,
    normalizeGamesState,
    mergeGamesStates
  );
  notifyGamesState(saved);
  return saved;
};

export const getSpecialPlacesState = (): Promise<SpecialPlacesState> =>
  fetchLatestSyncedState<SpecialPlacesState>(
    'sync_places_state',
    PLACES_STATE_KEY,
    DEFAULT_PLACES_STATE,
    normalizePlacesState,
    mergeSpecialPlaces
  );

export const saveSpecialPlacesState = async (
  sender: UserProfile,
  state: SpecialPlacesState
): Promise<void> => {
  await saveAndBroadcastState<SpecialPlacesState>(
    sender,
    'sync_places_state',
    PLACES_STATE_KEY,
    state,
    normalizePlacesState,
    mergeSpecialPlaces
  );
};
