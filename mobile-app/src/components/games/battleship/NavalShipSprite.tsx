import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Path,
  Rect,
  Circle,
  Line,
  G,
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
} from 'react-native-svg';
import type { BattleshipShip } from '../../../services/CoupleSyncService';

export const SHIP_CONFIG: Record<
  string,
  {
    name: string;
    size: number;
    bg: string;
    darkBg: string;
    lightBg: string;
    icon: string;
    desc: string;
  }
> = {
  carrier: {
    name: 'Portaaviones',
    size: 5,
    bg: '#475569',
    darkBg: '#1e293b',
    lightBg: '#94a3b8',
    icon: 'airplane',
    desc: 'Cubierta angular con catapultas y cazas',
  },
  battleship: {
    name: 'Acorazado',
    size: 4,
    bg: '#334155',
    darkBg: '#0f172a',
    lightBg: '#94a3b8',
    icon: 'shield',
    desc: 'Cubierta blindada con torretas triples',
  },
  cruiser: {
    name: 'Crucero',
    size: 3,
    bg: '#0369a1',
    darkBg: '#0c4a6e',
    lightBg: '#38bdf8',
    icon: 'boat',
    desc: 'Lanzadores VLS y helipuerto de popa',
  },
  submarine: {
    name: 'Submarino',
    size: 3,
    bg: '#115e59',
    darkBg: '#042f2e',
    lightBg: '#2dd4bf',
    icon: 'locate',
    desc: 'Casco sigiloso con hidroplanos y periscopio',
  },
  destroyer: {
    name: 'Destructor',
    size: 2,
    bg: '#64748b',
    darkBg: '#334155',
    lightBg: '#cbd5e1',
    icon: 'flame',
    desc: 'Interceptor furtivo de proa afilada',
  },
};

export const getShipIsHoriz = (ship: BattleshipShip): boolean =>
  (ship.orientation ||
    (ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === 1 ? 'H' : 'V')) === 'H';

export const computeShipDragPlacement = (
  ship: BattleshipShip,
  allFleet: BattleshipShip[],
  dR: number,
  dC: number,
) => {
  const isHoriz = getShipIsHoriz(ship);
  const minR = Math.min(...ship.cells.map((c) => Math.floor(c / 10)));
  const minC = Math.min(...ship.cells.map((c) => c % 10));
  const maxR = isHoriz ? 9 : 10 - ship.size;
  const maxC = isHoriz ? 10 - ship.size : 9;
  const targetR = Math.max(0, Math.min(minR + dR, maxR));
  const targetC = Math.max(0, Math.min(minC + dC, maxC));

  const occupiedByOthers = new Set<number>();
  for (const other of allFleet) {
    if (other.id === ship.id) continue;
    for (const c of other.cells) occupiedByOthers.add(c);
  }

  const tryCellsAt = (r: number, c: number): number[] | null => {
    if (r < 0 || r > maxR || c < 0 || c > maxC) return null;
    const candidate: number[] = [];
    for (let i = 0; i < ship.size; i++) {
      const nr = isHoriz ? r : r + i;
      const nc = isHoriz ? c + i : c;
      const idx = nr * 10 + nc;
      if (occupiedByOthers.has(idx)) return null;
      candidate.push(idx);
    }
    return candidate;
  };

  const rawCells: number[] = [];
  for (let i = 0; i < ship.size; i++) {
    const nr = isHoriz ? targetR : targetR + i;
    const nc = isHoriz ? targetC + i : targetC;
    rawCells.push(nr * 10 + nc);
  }

  return {
    isHoriz,
    targetR,
    targetC,
    rawCells,
    directCells: tryCellsAt(targetR, targetC),
    tryCellsAt,
  };
};

export interface NavalShipSpriteProps {
  shipId: string;
  size: number;
  orientation: 'H' | 'V';
  cellSize: number;
  isSelected?: boolean;
  isGhost?: boolean;
  isValidGhost?: boolean;
  isSunk?: boolean;
  isMini?: boolean;
  miniW?: number;
  miniH?: number;
}

export const NavalShipSprite = React.memo<NavalShipSpriteProps>(({
  shipId,
  size,
  orientation,
  cellSize,
  isSelected = false,
  isGhost = false,
  isValidGhost = true,
  isSunk = false,
  isMini = false,
  miniW,
  miniH,
}) => {
  const meta = SHIP_CONFIG[shipId] || {
    bg: '#475569',
    darkBg: '#1e293b',
    lightBg: '#94a3b8',
  };

  const W = isMini ? (miniW || size * 14) : size * cellSize;
  const H = isMini ? (miniH || 14) : cellSize;
  const isHoriz = orientation === 'H';

  const svgWidth = isMini ? W : isHoriz ? W : H;
  const svgHeight = isMini ? H : isHoriz ? H : W;

  const gradId = `navalGrad_${shipId}_${isGhost ? (isValidGhost ? 'valid' : 'invalid') : isSunk ? 'sunk' : 'normal'}_${isMini ? 'mini' : 'board'}`;

  const fillStart = isGhost
    ? isValidGhost
      ? 'rgba(34, 197, 94, 0.45)'
      : 'rgba(239, 68, 68, 0.45)'
    : isSunk
    ? '#7f1d1d'
    : meta.lightBg;

  const fillMid = isGhost
    ? isValidGhost
      ? 'rgba(22, 163, 74, 0.55)'
      : 'rgba(220, 38, 38, 0.55)'
    : isSunk
    ? '#450a0a'
    : meta.bg;

  const fillEnd = isGhost
    ? isValidGhost
      ? 'rgba(21, 128, 61, 0.65)'
      : 'rgba(185, 28, 28, 0.65)'
    : isSunk
    ? '#1f0707'
    : meta.darkBg;

  const strokeColor = isGhost
    ? isValidGhost
      ? '#22c55e'
      : '#ef4444'
    : isSelected
    ? '#facc15'
    : isSunk
    ? '#f87171'
    : 'rgba(226, 232, 240, 0.78)';

  const strokeWidth = isGhost ? 2 : isSelected ? 2.4 : isMini ? 0.75 : 1.15;

  const padY = isMini ? Math.max(1.2, H * 0.14) : Math.max(2.6, H * 0.11);
  const yTop = padY;
  const yBot = H - padY;
  const midY = H / 2;
  const beamH = yBot - yTop;
  const bowX = isMini ? 1.4 : 2.8;
  const sternX = W - (isMini ? 1.4 : 2.8);

  const isCarrier = shipId === 'carrier';
  const isSub = shipId === 'submarine';
  const isDestroyer = shipId === 'destroyer';

  const bowLen = isSub
    ? Math.min(W * 0.24, H * 0.65)
    : isDestroyer
    ? Math.min(W * 0.30, H * 0.85)
    : Math.min(W * 0.22, H * 0.72);
  const sternBevel = isSub ? Math.min(W * 0.22, H * 0.55) : Math.min(W * 0.08, 4.5);

  const hullPath = isCarrier
    ? (() => {
        const deckTop = Math.max(1, yTop - (isMini ? 0.3 : 1.0));
        const deckBot = Math.min(H - 1, yBot + (isMini ? 0.3 : 0.8));
        return `M ${bowX} ${yTop + beamH * 0.14} L ${bowX + W * 0.08} ${yTop} L ${W * 0.26} ${deckTop} L ${W * 0.76} ${deckTop} L ${sternX - 2} ${yTop + 0.6} L ${sternX} ${yTop + 2} L ${sternX} ${yBot - 2} L ${sternX - 2} ${deckBot - 0.8} L ${W * 0.14} ${deckBot} L ${bowX + W * 0.05} ${yBot - beamH * 0.12} Z`;
      })()
    : isSub
    ? `M ${bowX + bowLen} ${yTop} L ${W * 0.58} ${yTop} Q ${W * 0.84} ${yTop + beamH * 0.08} ${sternX} ${midY - beamH * 0.22} L ${sternX} ${midY + beamH * 0.22} Q ${W * 0.84} ${yBot - beamH * 0.08} ${W * 0.58} ${yBot} L ${bowX + bowLen} ${yBot} Q ${bowX} ${yBot} ${bowX} ${midY} Q ${bowX} ${yTop} ${bowX + bowLen} ${yTop} Z`
    : `M ${bowX} ${midY} Q ${bowX + bowLen * 0.45} ${yTop} ${bowX + bowLen} ${yTop} L ${sternX - sternBevel} ${yTop} Q ${sternX} ${yTop + 1} ${sternX} ${yTop + beamH * 0.22} L ${sternX} ${yBot - beamH * 0.22} Q ${sternX} ${yBot - 1} ${sternX - sternBevel} ${yBot} L ${bowX + bowLen} ${yBot} Q ${bowX + bowLen * 0.45} ${yBot} ${bowX} ${midY} Z`;

  const innerDeckPath = isCarrier
    ? `M ${bowX + W * 0.1} ${yTop + 2} L ${W * 0.75} ${yTop + 1} L ${sternX - 2.5} ${yTop + 2.5} L ${sternX - 2.5} ${yBot - 2} L ${W * 0.16} ${yBot - 1} Z`
    : isSub
    ? `M ${bowX + bowLen + 2} ${midY - beamH * 0.14} L ${W * 0.72} ${midY - beamH * 0.12} L ${W * 0.72} ${midY + beamH * 0.12} L ${bowX + bowLen + 2} ${midY + beamH * 0.14} Z`
    : `M ${bowX + bowLen * 0.55} ${midY} L ${bowX + bowLen + 1} ${yTop + 2} L ${sternX - sternBevel - 1} ${yTop + 2} L ${sternX - sternBevel - 1} ${yBot - 2} L ${bowX + bowLen + 1} ${yBot - 2} Z`;

  const renderHorizontalShipInterior = () => (
    <G opacity={isSunk ? 0.72 : 1}>
      {!isMini && !isGhost && (
        <Path
          d={hullPath}
          transform="translate(1.5, 2.2)"
          fill="rgba(2, 6, 23, 0.55)"
        />
      )}

      {!isGhost && isSub && (
        <G>
          <Rect
            x={W * 0.22}
            y={Math.max(0.8, yTop - (isMini ? 1 : 2.2))}
            width={isMini ? W * 0.08 : 5}
            height={isMini ? 1.3 : 2.6}
            rx={0.6}
            fill="#0d9488"
            stroke="rgba(204, 251, 241, 0.65)"
            strokeWidth={0.5}
          />
          <Rect
            x={W * 0.22}
            y={Math.min(H - 2, yBot - (isMini ? 0.3 : 0.4))}
            width={isMini ? W * 0.08 : 5}
            height={isMini ? 1.3 : 2.6}
            rx={0.6}
            fill="#0d9488"
            stroke="rgba(204, 251, 241, 0.65)"
            strokeWidth={0.5}
          />
          {!isMini && (
            <G>
              <Line
                x1={sternX - 1.5}
                y1={midY - beamH * 0.34}
                x2={sternX - 1.5}
                y2={midY + beamH * 0.34}
                stroke="#5eead4"
                strokeWidth={1.6}
              />
              <Line
                x1={sternX}
                y1={midY - 2.6}
                x2={sternX + 1}
                y2={midY + 2.6}
                stroke="#fbbf24"
                strokeWidth={1.4}
              />
            </G>
          )}
        </G>
      )}

      {!isMini && !isGhost && !isSunk && (
        <G opacity={0.45}>
          <Path
            d={`M ${sternX - 2} ${midY - beamH * 0.26} Q ${sternX} ${midY} ${sternX - 2} ${midY + beamH * 0.26}`}
            stroke="#e0f2fe"
            strokeWidth={1.2}
            fill="none"
          />
        </G>
      )}

      <Path
        d={hullPath}
        fill={`url(#${gradId})`}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
      />

      {!isGhost && (
        <Path
          d={innerDeckPath}
          fill={isSub ? 'rgba(20, 184, 166, 0.16)' : 'rgba(15, 23, 42, 0.36)'}
          stroke="rgba(255, 255, 255, 0.14)"
          strokeWidth={0.55}
        />
      )}

      {!isGhost && isCarrier && (
        <G>
          <Path
            d={`M ${W * 0.18} ${midY - beamH * 0.30} L ${sternX - 3} ${midY + beamH * 0.02} L ${sternX - 3} ${midY + beamH * 0.34} L ${W * 0.18} ${midY + beamH * 0.04} Z`}
            fill="rgba(15, 23, 42, 0.55)"
          />
          <Line
            x1={W * 0.18}
            y1={midY - beamH * 0.30}
            x2={sternX - 3}
            y2={midY + beamH * 0.02}
            stroke="#facc15"
            strokeWidth={isMini ? 0.6 : 1.0}
          />
          <Line
            x1={W * 0.20}
            y1={midY - beamH * 0.13}
            x2={sternX - 4}
            y2={midY + beamH * 0.17}
            stroke="#f8fafc"
            strokeWidth={isMini ? 0.75 : 1.3}
            strokeDasharray={isMini ? '2.5,2' : '5,3.5'}
          />
          {!isMini && (
            <G>
              <Line
                x1={bowX + 5}
                y1={midY - beamH * 0.18}
                x2={W * 0.28}
                y2={midY - beamH * 0.18}
                stroke="#38bdf8"
                strokeWidth={1.1}
              />
              <Line
                x1={bowX + 5}
                y1={midY + beamH * 0.16}
                x2={W * 0.24}
                y2={midY + beamH * 0.16}
                stroke="#38bdf8"
                strokeWidth={1.1}
              />
              <Line
                x1={W * 0.78}
                y1={midY - beamH * 0.08}
                x2={W * 0.78}
                y2={midY + beamH * 0.25}
                stroke="rgba(226, 232, 240, 0.65)"
                strokeWidth={0.9}
              />
              <Line
                x1={W * 0.84}
                y1={midY - beamH * 0.06}
                x2={W * 0.84}
                y2={midY + beamH * 0.27}
                stroke="rgba(226, 232, 240, 0.65)"
                strokeWidth={0.9}
              />
            </G>
          )}
          <Rect
            x={W * 0.48}
            y={yBot - beamH * 0.30}
            width={W * 0.16}
            height={beamH * 0.24}
            rx={1.5}
            fill="#0f172a"
            stroke="#cbd5e1"
            strokeWidth={0.65}
          />
          {!isMini && (
            <Rect
              x={W * 0.51}
              y={yBot - beamH * 0.24}
              width={W * 0.09}
              height={beamH * 0.10}
              rx={0.8}
              fill="#38bdf8"
            />
          )}
          {!isMini && (
            <G>
              <Path
                d={`M ${W * 0.16} ${midY - beamH * 0.18} L ${W * 0.22} ${midY - beamH * 0.30} L ${W * 0.22} ${midY - beamH * 0.06} Z`}
                fill="#e2e8f0"
                stroke="#0f172a"
                strokeWidth={0.5}
              />
              <Path
                d={`M ${W * 0.37} ${yBot - beamH * 0.22} L ${W * 0.43} ${yBot - beamH * 0.34} L ${W * 0.43} ${yBot - beamH * 0.10} Z`}
                fill="#cbd5e1"
                stroke="#0f172a"
                strokeWidth={0.5}
              />
              <Path
                d={`M ${W * 0.69} ${yBot - beamH * 0.20} L ${W * 0.75} ${yBot - beamH * 0.32} L ${W * 0.75} ${yBot - beamH * 0.08} Z`}
                fill="#ef4444"
                stroke="#ffffff"
                strokeWidth={0.45}
              />
            </G>
          )}
        </G>
      )}

      {!isGhost && shipId === 'battleship' && (
        <G>
          <Rect
            x={bowX + bowLen + 1}
            y={midY - beamH * 0.28}
            width={Math.max(4, sternX - bowX - bowLen - sternBevel - 2)}
            height={beamH * 0.56}
            rx={2}
            fill="rgba(180, 83, 9, 0.48)"
            stroke="rgba(253, 230, 138, 0.25)"
            strokeWidth={0.5}
          />
          {!isMini && (
            <Line
              x1={bowX + bowLen + 3}
              y1={midY}
              x2={sternX - sternBevel - 3}
              y2={midY}
              stroke="rgba(254, 243, 199, 0.2)"
              strokeWidth={0.7}
            />
          )}
          <Circle
            cx={W * 0.25}
            cy={midY}
            r={isMini ? Math.max(1.8, H * 0.17) : Math.max(3.6, H * 0.16)}
            fill="#475569"
            stroke="#e2e8f0"
            strokeWidth={0.7}
          />
          <Line
            x1={W * 0.25}
            y1={midY - (isMini ? 0.8 : 1.5)}
            x2={W * 0.25 - (isMini ? 3.5 : 8.5)}
            y2={midY - (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.25}
            y1={midY}
            x2={W * 0.25 - (isMini ? 3.5 : 8.5)}
            y2={midY}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.25}
            y1={midY + (isMini ? 0.8 : 1.5)}
            x2={W * 0.25 - (isMini ? 3.5 : 8.5)}
            y2={midY + (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Circle
            cx={W * 0.41}
            cy={midY}
            r={isMini ? Math.max(1.8, H * 0.17) : Math.max(3.6, H * 0.16)}
            fill="#64748b"
            stroke="#e2e8f0"
            strokeWidth={0.7}
          />
          <Line
            x1={W * 0.41}
            y1={midY - (isMini ? 0.8 : 1.5)}
            x2={W * 0.41 - (isMini ? 3.5 : 8.5)}
            y2={midY - (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.41}
            y1={midY}
            x2={W * 0.41 - (isMini ? 3.5 : 8.5)}
            y2={midY}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.41}
            y1={midY + (isMini ? 0.8 : 1.5)}
            x2={W * 0.41 - (isMini ? 3.5 : 8.5)}
            y2={midY + (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Rect
            x={W * 0.52}
            y={midY - beamH * 0.28}
            width={W * 0.17}
            height={beamH * 0.56}
            rx={2}
            fill="#1e293b"
            stroke="#cbd5e1"
            strokeWidth={0.75}
          />
          <Rect
            x={W * 0.55}
            y={midY - beamH * 0.14}
            width={W * 0.08}
            height={beamH * 0.28}
            rx={1}
            fill="#f59e0b"
          />
          <Circle
            cx={W * 0.80}
            cy={midY}
            r={isMini ? Math.max(1.8, H * 0.17) : Math.max(3.6, H * 0.16)}
            fill="#475569"
            stroke="#e2e8f0"
            strokeWidth={0.7}
          />
          <Line
            x1={W * 0.80}
            y1={midY - (isMini ? 0.8 : 1.5)}
            x2={W * 0.80 + (isMini ? 3.5 : 8.5)}
            y2={midY - (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.80}
            y1={midY}
            x2={W * 0.80 + (isMini ? 3.5 : 8.5)}
            y2={midY}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
          <Line
            x1={W * 0.80}
            y1={midY + (isMini ? 0.8 : 1.5)}
            x2={W * 0.80 + (isMini ? 3.5 : 8.5)}
            y2={midY + (isMini ? 0.8 : 1.5)}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.7 : 1.3}
          />
        </G>
      )}

      {!isGhost && shipId === 'cruiser' && (
        <G>
          <Circle
            cx={W * 0.22}
            cy={midY}
            r={isMini ? 1.7 : 3.2}
            fill="#e0f2fe"
            stroke="#0f172a"
            strokeWidth={0.65}
          />
          <Line
            x1={W * 0.22}
            y1={midY}
            x2={W * 0.22 - (isMini ? 3.2 : 7.5)}
            y2={midY}
            stroke="#082f49"
            strokeWidth={isMini ? 0.8 : 1.4}
          />
          {!isMini && (
            <Rect
              x={W * 0.30}
              y={midY - beamH * 0.19}
              width={W * 0.10}
              height={beamH * 0.38}
              rx={1}
              fill="#082f49"
              stroke="#7dd3fc"
              strokeWidth={0.7}
            />
          )}
          <Rect
            x={W * 0.44}
            y={midY - beamH * 0.24}
            width={W * 0.22}
            height={beamH * 0.48}
            rx={1.5}
            fill="#0c4a6e"
            stroke="#bae6fd"
            strokeWidth={0.7}
          />
          <Circle
            cx={W * 0.51}
            cy={midY}
            r={isMini ? 1 : 1.8}
            fill="#020617"
            stroke="#7dd3fc"
            strokeWidth={0.5}
          />
          <Circle
            cx={W * 0.60}
            cy={midY}
            r={isMini ? 1 : 1.8}
            fill="#020617"
            stroke="#7dd3fc"
            strokeWidth={0.5}
          />
          <Circle
            cx={W * 0.81}
            cy={midY}
            r={isMini ? Math.max(1.8, H * 0.20) : Math.max(4, H * 0.22)}
            fill="rgba(15, 23, 42, 0.55)"
            stroke="#fbbf24"
            strokeWidth={isMini ? 0.65 : 1}
          />
          {!isMini && (
            <Path
              d={`M ${W * 0.81 - 2} ${midY - 2.2} L ${W * 0.81 - 2} ${midY + 2.2} M ${W * 0.81 + 2} ${midY - 2.2} L ${W * 0.81 + 2} ${midY + 2.2} M ${W * 0.81 - 2} ${midY} L ${W * 0.81 + 2} ${midY}`}
              stroke="#f8fafc"
              strokeWidth={1.1}
            />
          )}
        </G>
      )}

      {!isGhost && isSub && (
        <G>
          {!isMini && (
            <Line
              x1={bowX + bowLen}
              y1={midY}
              x2={sternX - 4}
              y2={midY}
              stroke="rgba(153, 246, 228, 0.25)"
              strokeWidth={0.9}
              strokeDasharray="3,2"
            />
          )}
          <Rect
            x={W * 0.39}
            y={midY - beamH * 0.22}
            width={W * 0.20}
            height={beamH * 0.44}
            rx={isMini ? 1.8 : 3.5}
            fill="#042f2e"
            stroke="#5eead4"
            strokeWidth={0.75}
          />
          <Circle
            cx={W * 0.48}
            cy={midY}
            r={isMini ? 1.1 : 2}
            fill="#38bdf8"
            stroke="#ffffff"
            strokeWidth={0.55}
          />
          {!isMini && (
            <G opacity={0.45}>
              <Line x1={W * 0.21} y1={yTop + 2} x2={W * 0.34} y2={yTop + 2} stroke="#99f6e4" strokeWidth={0.9} />
              <Line x1={W * 0.21} y1={yBot - 2} x2={W * 0.34} y2={yBot - 2} stroke="#99f6e4" strokeWidth={0.9} />
              <Line x1={W * 0.64} y1={yTop + 2.5} x2={W * 0.76} y2={yTop + 3.2} stroke="#99f6e4" strokeWidth={0.9} />
              <Line x1={W * 0.64} y1={yBot - 2.5} x2={W * 0.76} y2={yBot - 3.2} stroke="#99f6e4" strokeWidth={0.9} />
            </G>
          )}
        </G>
      )}

      {!isGhost && isDestroyer && (
        <G>
          {!isMini && (
            <Path
              d={`M ${bowX + W * 0.22} ${midY - beamH * 0.20} L ${bowX + W * 0.11} ${midY} L ${bowX + W * 0.22} ${midY + beamH * 0.20}`}
              stroke="#38bdf8"
              strokeWidth={1.1}
              fill="none"
            />
          )}
          <Circle
            cx={W * 0.34}
            cy={midY}
            r={isMini ? 1.7 : 3.2}
            fill="#1e293b"
            stroke="#f8fafc"
            strokeWidth={0.65}
          />
          <Line
            x1={W * 0.34}
            y1={midY}
            x2={W * 0.34 - (isMini ? 3 : 7)}
            y2={midY}
            stroke="#0f172a"
            strokeWidth={isMini ? 0.8 : 1.4}
          />
          <Rect
            x={W * 0.50}
            y={midY - beamH * 0.23}
            width={W * 0.20}
            height={beamH * 0.46}
            rx={1.5}
            fill="#0f172a"
            stroke="#cbd5e1"
            strokeWidth={0.65}
          />
          <Line
            x1={W * 0.60}
            y1={midY - beamH * 0.16}
            x2={W * 0.60}
            y2={midY + beamH * 0.16}
            stroke="#38bdf8"
            strokeWidth={isMini ? 0.75 : 1.2}
          />
          {!isMini && (
            <G>
              <Rect
                x={W * 0.76}
                y={midY - beamH * 0.20}
                width={W * 0.10}
                height={beamH * 0.16}
                rx={0.8}
                fill="#ef4444"
              />
              <Rect
                x={W * 0.76}
                y={midY + beamH * 0.04}
                width={W * 0.10}
                height={beamH * 0.16}
                rx={0.8}
                fill="#ef4444"
              />
            </G>
          )}
        </G>
      )}
    </G>
  );

  return (
    <Svg
      width={svgWidth}
      height={svgHeight}
      viewBox={`0 0 ${svgWidth} ${svgHeight}`}
      pointerEvents="none"
    >
      <Defs>
        <SvgLinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={fillStart} />
          <Stop offset="50%" stopColor={fillMid} />
          <Stop offset="100%" stopColor={fillEnd} />
        </SvgLinearGradient>
      </Defs>

      {isHoriz || isMini ? (
        renderHorizontalShipInterior()
      ) : (
        <G transform={`rotate(90) translate(0, -${H})`}>
          {renderHorizontalShipInterior()}
        </G>
      )}
    </Svg>
  );
});

export const OceanSonarOverlay = React.memo<{ gridWidth: number; coordsHeaderPx: number }>(({
  gridWidth,
  coordsHeaderPx,
}) => {
  const half = gridWidth / 2;
  return (
    <Svg
      style={[StyleSheet.absoluteFill, { left: coordsHeaderPx }]}
      pointerEvents="none"
      width={gridWidth}
      height={gridWidth}
    >
      <Circle
        cx={half}
        cy={half}
        r={gridWidth * 0.18}
        stroke="rgba(56, 189, 248, 0.14)"
        strokeWidth={0.9}
        strokeDasharray="4,4"
        fill="none"
      />
      <Circle
        cx={half}
        cy={half}
        r={gridWidth * 0.34}
        stroke="rgba(56, 189, 248, 0.12)"
        strokeWidth={0.9}
        strokeDasharray="5,5"
        fill="none"
      />
      <Circle
        cx={half}
        cy={half}
        r={gridWidth * 0.48}
        stroke="rgba(56, 189, 248, 0.11)"
        strokeWidth={1}
        fill="none"
      />
      <Line
        x1={half}
        y1={0}
        x2={half}
        y2={gridWidth}
        stroke="rgba(56, 189, 248, 0.10)"
        strokeWidth={0.8}
      />
      <Line
        x1={0}
        y1={half}
        x2={gridWidth}
        y2={half}
        stroke="rgba(56, 189, 248, 0.10)"
        strokeWidth={0.8}
      />
      <Path
        d={`M 0 ${gridWidth * 0.25} Q ${gridWidth * 0.25} ${gridWidth * 0.22} ${half} ${gridWidth * 0.25} T ${gridWidth} ${gridWidth * 0.25}`}
        stroke="rgba(125, 211, 252, 0.11)"
        strokeWidth={1.1}
        fill="none"
      />
      <Path
        d={`M 0 ${gridWidth * 0.56} Q ${gridWidth * 0.3} ${gridWidth * 0.59} ${gridWidth * 0.6} ${gridWidth * 0.54} T ${gridWidth} ${gridWidth * 0.56}`}
        stroke="rgba(125, 211, 252, 0.09)"
        strokeWidth={1.1}
        fill="none"
      />
      <Path
        d={`M 0 ${gridWidth * 0.84} Q ${gridWidth * 0.2} ${gridWidth * 0.81} ${half} ${gridWidth * 0.85} T ${gridWidth} ${gridWidth * 0.84}`}
        stroke="rgba(125, 211, 252, 0.10)"
        strokeWidth={1.1}
        fill="none"
      />
    </Svg>
  );
});
