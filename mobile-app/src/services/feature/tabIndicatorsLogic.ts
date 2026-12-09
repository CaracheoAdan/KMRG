import { Message, UserProfile } from '../../types';
import { GamesState } from '../sync/syncDefaults';
import { toLocalDateString } from '../StorageService';

/**
 * Determina si existe al menos una partida en curso esperando la jugada del perfil activo.
 */
export function computeHasMyTurnInGames(
  gamesState?: GamesState | null,
  profile?: UserProfile | null,
): boolean {
  if (!gamesState || !profile) return false;

  // 1. Tres en Raya
  const ttt = gamesState.ticTacToe;
  if (ttt && !ttt.winner && Array.isArray(ttt.board) && ttt.board.some((c) => c !== null)) {
    if (ttt.turn === profile) return true;
  }

  // 2. Batalla Naval
  const bs = gamesState.battleship;
  if (bs && !bs.winner && bs.phase === 'battle' && bs.turn === profile) {
    return true;
  }

  // 3. Ajedrez (blancas = Karla, negras = Javier)
  const chess = gamesState.chess;
  if (
    chess &&
    !chess.winner &&
    (chess.lastMove !== null ||
      (chess.capturedByW?.length || 0) > 0 ||
      (chess.capturedByB?.length || 0) > 0)
  ) {
    const isWhite = profile === 'Karla';
    if ((chess.turn === 'w' && isWhite) || (chess.turn === 'b' && !isWhite)) {
      return true;
    }
  }

  // 4. Dominó
  const dom = gamesState.domino;
  if (dom && !dom.winner) {
    if (dom.phase === 'playing' && dom.turn === profile) return true;
    if (dom.phase === 'picking') {
      const myCount = profile === 'Karla' ? dom.handKarla.length : dom.handJavier.length;
      if (myCount < 7) return true;
    }
  }

  // 5. UNO
  const uno = gamesState.uno;
  if (uno && uno.phase === 'playing' && !uno.winner && uno.turn === profile) {
    return true;
  }

  // 6. Dibuja y Adivina
  const dg = gamesState.drawGuess;
  if (dg && (dg.phase === 'choosing_word' || dg.phase === 'drawing')) {
    if (dg.phase === 'choosing_word' && dg.drawer === profile) return true;
    if (dg.phase === 'drawing' && dg.guesser === profile) return true;
  }

  return false;
}

/**
 * Determina si hay una carta desbloqueada hoy dirigida al usuario actual que aún no se ha leído.
 */
export function computeHasUnreadTodayLetter(
  message?: Message | null,
  profile?: UserProfile | null,
  todayStr: string = toLocalDateString(new Date()),
): boolean {
  if (!message || !profile) return false;
  if (message.is_read) return false;
  const recipientNorm = message.recipient === 'Ella' ? 'Karla' : message.recipient;
  if (recipientNorm && recipientNorm !== profile) return false;
  return toLocalDateString(message.scheduled_date) <= todayStr;
}
