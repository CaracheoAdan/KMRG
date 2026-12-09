import { DominoPlacedTile, DominoState, DominoTile, UserProfile } from '../../../types';

export const ALL_DOMINO_TILES: DominoTile[] = (() => {
  const tiles: DominoTile[] = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      tiles.push({
        id: `${i}-${j}`,
        left: i,
        right: j,
      });
    }
  }
  return tiles;
})();

export function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function calculateHandPips(hand: DominoTile[]): number {
  return hand.reduce((sum, tile) => sum + tile.left + tile.right, 0);
}

export const DOMINO_TARGET_SCORE = 100;
export const DOMINO_INITIAL_HAND_SIZE = 7;

/**
 * Regla oficial de salida de dominó:
 * Comienza quien tenga el doble ("mula") más alto: 6-6, luego 5-5, 4-4, 3-3, 2-2, 1-1, 0-0.
 * Si ninguno posee dobles, inicia quien tenga la ficha con mayor suma total de puntos.
 */
export function determineStartingPlayer(
  handKarla: DominoTile[],
  handJavier: DominoTile[],
  names?: { Karla: string; Javier: string }
): { starter: UserProfile; reason: string; openingTileId: string | null } {
  const nameK = names?.Karla || 'Karlita';
  const nameJ = names?.Javier || 'Javier';

  // Buscar dobles de 6 a 0
  for (let val = 6; val >= 0; val--) {
    const tileK = handKarla.find((t) => t.left === val && t.right === val);
    const tileJ = handJavier.find((t) => t.left === val && t.right === val);

    if (tileK && !tileJ) {
      return {
        starter: 'Karla',
        reason: `${nameK} tiene el doble más alto ${val}-${val}`,
        openingTileId: tileK.id,
      };
    }
    if (tileJ && !tileK) {
      return {
        starter: 'Javier',
        reason: `${nameJ} tiene el doble más alto ${val}-${val}`,
        openingTileId: tileJ.id,
      };
    }
  }

  // Si ninguno tiene dobles (caso excepcional), buscar la ficha con mayor suma de puntos
  const maxTileScore = (hand: DominoTile[]) =>
    hand.reduce(
      (best, t) => {
        const score = t.left + t.right;
        return score > best.score ? { score, tile: t } : best;
      },
      { score: -1, tile: null as DominoTile | null }
    );

  const bestK = maxTileScore(handKarla);
  const bestJ = maxTileScore(handJavier);
  const highPipK = bestK.tile ? Math.max(bestK.tile.left, bestK.tile.right) : -1;
  const highPipJ = bestJ.tile ? Math.max(bestJ.tile.left, bestJ.tile.right) : -1;

  if (bestK.score > bestJ.score || (bestK.score === bestJ.score && highPipK >= highPipJ)) {
    return {
      starter: 'Karla',
      reason: `${nameK} inicia por mayor ficha ${bestK.tile?.left}-${bestK.tile?.right}`,
      openingTileId: bestK.tile?.id || null,
    };
  }
  return {
    starter: 'Javier',
    reason: `${nameJ} inicia por mayor ficha ${bestJ.tile?.left}-${bestJ.tile?.right}`,
    openingTileId: bestJ.tile?.id || null,
  };
}

export function canPlayTile(
  tile: DominoTile,
  openLeft: number | null,
  openRight: number | null
): { canPlayLeft: boolean; canPlayRight: boolean; canPlayAny: boolean } {
  if (openLeft === null || openRight === null) {
    return { canPlayLeft: true, canPlayRight: true, canPlayAny: true };
  }

  const canPlayLeft = tile.left === openLeft || tile.right === openLeft;
  const canPlayRight = tile.left === openRight || tile.right === openRight;

  return {
    canPlayLeft,
    canPlayRight,
    canPlayAny: canPlayLeft || canPlayRight,
  };
}

export function getPlayableTiles(
  hand: DominoTile[],
  openLeft: number | null,
  openRight: number | null
): DominoTile[] {
  return hand.filter((t) => canPlayTile(t, openLeft, openRight).canPlayAny);
}

export function startNewDominoGame(
  starterOverride?: UserProfile,
  _names?: { Karla: string; Javier: string }
): DominoState {
  const shuffled = shuffleArray(ALL_DOMINO_TILES);

  return {
    phase: 'picking',
    board: [],
    openLeft: null,
    openRight: null,
    handKarla: [],
    handJavier: [],
    boneyard: shuffled, // Las 28 fichas volteadas en la mesa listas para recoger
    turn: starterOverride || 'Karla',
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
    scoreKarla: 0,
    scoreJavier: 0,
    openingTileId: null,
    consecutivePasses: 0,
    lastAction: '¡Fichas volteadas! Cada quien elija sus 7 fichas.',
    updatedAt: Date.now(),
    version: 1,
  };
}

/**
 * Permite a un jugador recoger una ficha volteada de la mesa durante la fase `picking`.
 * Cuando ambos completan sus 7 fichas, pasa automáticamente a `playing` y define
 * quién inicia según la regla oficial (mula/doble más alta).
 */
export function pickInitialDominoTile(
  dom: DominoState,
  player: UserProfile,
  tileIndex: number,
  names?: { Karla: string; Javier: string }
): DominoState | null {
  if (dom.phase !== 'picking') return null;
  const myHand = player === 'Karla' ? dom.handKarla : dom.handJavier;
  if (myHand.length >= DOMINO_INITIAL_HAND_SIZE) return null;
  if (tileIndex < 0 || tileIndex >= dom.boneyard.length) return null;

  const pickedTile = dom.boneyard[tileIndex];
  if (!pickedTile) return null;

  const nextBoneyard = dom.boneyard.filter((_, idx) => idx !== tileIndex);
  const nextHandKarla =
    player === 'Karla' ? [...dom.handKarla, pickedTile] : [...dom.handKarla];
  const nextHandJavier =
    player === 'Javier' ? [...dom.handJavier, pickedTile] : [...dom.handJavier];

  const nameK = names?.Karla || 'Karlita';
  const nameJ = names?.Javier || 'Javier';
  const playerLabel = player === 'Karla' ? nameK : nameJ;
  const otherLabel = player === 'Karla' ? nameJ : nameK;

  if (
    nextHandKarla.length >= DOMINO_INITIAL_HAND_SIZE &&
    nextHandJavier.length >= DOMINO_INITIAL_HAND_SIZE
  ) {
    const startInfo = determineStartingPlayer(nextHandKarla, nextHandJavier, names);
    return {
      ...dom,
      phase: 'playing',
      handKarla: nextHandKarla,
      handJavier: nextHandJavier,
      boneyard: nextBoneyard,
      turn: startInfo.starter,
      openingTileId: startInfo.openingTileId,
      lastAction: `¡A jugar! ${startInfo.reason}`,
      updatedAt: Date.now(),
      version: (dom.version || 0) + 1,
    };
  }

  const nextCount = player === 'Karla' ? nextHandKarla.length : nextHandJavier.length;
  const actionText =
    nextCount >= DOMINO_INITIAL_HAND_SIZE
      ? `¡${playerLabel} ya tiene sus 7 fichas! Falta ${otherLabel}.`
      : `${playerLabel} recogió ${nextCount}/${DOMINO_INITIAL_HAND_SIZE} fichas`;

  return {
    ...dom,
    handKarla: nextHandKarla,
    handJavier: nextHandJavier,
    boneyard: nextBoneyard,
    lastAction: actionText,
    updatedAt: Date.now(),
    version: (dom.version || 0) + 1,
  };
}

export interface PlaceDominoResult {
  nextBoard: DominoPlacedTile[];
  nextOpenLeft: number;
  nextOpenRight: number;
  isValid: boolean;
}

export function placeTileOnBoard(
  board: DominoPlacedTile[],
  tile: DominoTile,
  side: 'left' | 'right',
  openLeft: number | null,
  openRight: number | null
): PlaceDominoResult {
  // Primera ficha en mesa
  if (board.length === 0 || openLeft === null || openRight === null) {
    return {
      nextBoard: [
        {
          tile,
          placedLeft: tile.left,
          placedRight: tile.right,
        },
      ],
      nextOpenLeft: tile.left,
      nextOpenRight: tile.right,
      isValid: true,
    };
  }

  if (side === 'left') {
    if (tile.left !== openLeft && tile.right !== openLeft) {
      return {
        nextBoard: board,
        nextOpenLeft: openLeft,
        nextOpenRight: openRight,
        isValid: false,
      };
    }

    // Conecta con openLeft: el lado que coincide va hacia adentro (placedRight)
    const matchingSide = tile.left === openLeft ? tile.left : tile.right;
    const newOuterSide = tile.left === openLeft ? tile.right : tile.left;

    const newPlacedTile: DominoPlacedTile = {
      tile,
      placedLeft: newOuterSide,
      placedRight: matchingSide,
    };

    return {
      nextBoard: [newPlacedTile, ...board],
      nextOpenLeft: newOuterSide,
      nextOpenRight: openRight,
      isValid: true,
    };
  } else {
    if (tile.left !== openRight && tile.right !== openRight) {
      return {
        nextBoard: board,
        nextOpenLeft: openLeft,
        nextOpenRight: openRight,
        isValid: false,
      };
    }

    // Conecta con openRight: el lado que coincide va hacia adentro (placedLeft)
    const matchingSide = tile.left === openRight ? tile.left : tile.right;
    const newOuterSide = tile.left === openRight ? tile.right : tile.left;

    const newPlacedTile: DominoPlacedTile = {
      tile,
      placedLeft: matchingSide,
      placedRight: newOuterSide,
    };

    return {
      nextBoard: [...board, newPlacedTile],
      nextOpenLeft: openLeft,
      nextOpenRight: newOuterSide,
      isValid: true,
    };
  }
}
