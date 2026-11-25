import { BattleshipShip } from '../../../services/CoupleSyncService';
import { UserProfile } from '../../../types';

export function isShipSunk(ship: BattleshipShip, shots: number[]): boolean {
  if (!ship || !Array.isArray(ship.cells) || ship.cells.length === 0) return false;
  return ship.cells.every((c) => shots.includes(c));
}

export function countRemainingShips(fleet: BattleshipShip[], enemyShots: number[]): number {
  if (!Array.isArray(fleet) || fleet.length === 0) return 0;
  return fleet.filter((s) => !isShipSunk(s, enemyShots)).length;
}

export function applyBattleshipShot(params: {
  shooter: UserProfile;
  cellIdx: number;
  currentShots: number[];
  targetFleet: BattleshipShip[];
}): {
  valid: boolean;
  nextShots: number[];
  isHit: boolean;
  sunkShipName?: string;
  allEnemySunk: boolean;
  nextTurn: UserProfile;
} {
  const { shooter, cellIdx, currentShots, targetFleet } = params;
  if (
    !Array.isArray(targetFleet) ||
    targetFleet.length === 0 ||
    cellIdx < 0 ||
    cellIdx >= 100 ||
    currentShots.includes(cellIdx)
  ) {
    return {
      valid: false,
      nextShots: currentShots,
      isHit: false,
      allEnemySunk: false,
      nextTurn: shooter,
    };
  }

  const nextShots = [...currentShots, cellIdx];
  const hitShip = targetFleet.find((s) => Array.isArray(s.cells) && s.cells.includes(cellIdx));
  const isHit = Boolean(hitShip);
  const justSunk = hitShip ? isShipSunk(hitShip, nextShots) : false;
  const allEnemySunk = targetFleet.length > 0 && targetFleet.every((s) => isShipSunk(s, nextShots));

  const nextTurn: UserProfile = isHit
    ? shooter
    : shooter === 'Karla'
    ? 'Javier'
    : 'Karla';

  return {
    valid: true,
    nextShots,
    isHit,
    sunkShipName: justSunk && hitShip ? hitShip.name : undefined,
    allEnemySunk,
    nextTurn,
  };
}
