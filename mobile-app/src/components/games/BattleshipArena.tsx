import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Animated,
  Dimensions,
  PanResponder,
  ScrollView,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import {
  SHIP_CONFIG,
  getShipIsHoriz,
  computeShipDragPlacement,
  NavalShipSprite,
  OceanSonarOverlay,
} from './battleship/NavalShipSprite';
import {
  GamesState,
  BattleshipShip,
  createRandomBattleshipFleet,
} from '../../services/CoupleSyncService';
import { UserProfile } from '../../types';
import { GAMES_THEME, triggerGameHaptic } from '../../theme/gamesTheme';
import { GameButton } from './common/GameButton';
import { useProfile } from '../../contexts/ProfileContext';
import { useTheme } from '../../contexts/ThemeContext';

interface Props {
  boardPx: number;
  isFull: boolean;
  primaryColor: string;
  currentProfile: UserProfile;
  battleshipState: GamesState['battleship'];
  onSendInvite: () => void;
  onAcceptInvite: () => void;
  onReadyFleet: (fleet: BattleshipShip[], ready?: boolean) => void;
  onFire: (idx: number) => void;
  onReset: () => void;
  onDragStateChange?: (isDragging: boolean) => void;
}

const { width: SCREEN_W } = Dimensions.get('window');

const COLS_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const ROWS_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

// ============================================================================
// COMPONENTE PRINCIPAL: BATTLESHIP ARENA
// ============================================================================
export const BattleshipArena: React.FC<Props> = ({
  currentProfile,
  battleshipState: bs,
  onSendInvite,
  onAcceptInvite,
  onReadyFleet,
  onFire,
  onReset,
  onDragStateChange,
}) => {
  const { getDisplayName, getAvatarUri } = useProfile();
  const partnerProfile: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';
  const myDisplayName = getDisplayName(currentProfile);
  const partnerDisplayName = getDisplayName(partnerProfile);
  const myAvatarUri = getAvatarUri(currentProfile);
  const partnerAvatarUri = getAvatarUri(partnerProfile);
  const formatShotCoord = (cell: number) =>
    `${COLS_LETTERS[cell % 10]}${Math.floor(cell / 10) + 1}`;
  const { colors, isDark } = useTheme();

  const [radarMode, setRadarMode] = useState<'attack' | 'fleet'>('attack');
  const [localSetupFleet, setLocalSetupFleet] = useState<BattleshipShip[] | null>(null);
  const [selectedSetupShipId, setSelectedSetupShipId] = useState<string>('carrier');

  // Estado del arrastre (Drag & Drop a 60fps sin re-renders durante onPanResponderMove)
  const [draggedShipId, setDraggedShipId] = useState<string | null>(null);
  const ghostXAnim = useRef(new Animated.Value(0)).current;
  const ghostYAnim = useRef(new Animated.Value(0)).current;
  const ghostWAnim = useRef(new Animated.Value(0)).current;
  const ghostHAnim = useRef(new Animated.Value(0)).current;
  const ghostValidOpacity = useRef(new Animated.Value(0)).current;
  const ghostInvalidOpacity = useRef(new Animated.Value(0)).current;

  // Aviso interactivo dinámico ("No cabe aquí", etc.)
  const [helpBanner, setHelpBanner] = useState<{ text: string; isError: boolean } | null>(null);
  const helpBannerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animaciones
  const radarPulseAnim = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const dragPan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;

  // Detección de doble toque y toques rápidos
  const lastTapRef = useRef<{ time: number; shipId: string }>({ time: 0, shipId: '' });

  // Dimensionamiento simétrico riguroso para eliminar el recorte de la columna J
  const availableWidth = Math.min(SCREEN_W - 24, 360);
  const coordsHeaderPx = 18;
  const framePadding = 4;
  const frameBorder = 2;
  const totalGutter = coordsHeaderPx + framePadding * 2 + frameBorder * 2;
  const cellSize = Math.floor((availableWidth - totalGutter) / 10);
  const gridWidth = cellSize * 10;
  const exactFrameWidth = gridWidth + totalGutter;

  // Pulso de radar (solo activo en fase de invitación para no consumir CPU durante setup/combate)
  useEffect(() => {
    if (bs.phase !== 'idle' && bs.phase !== 'invited') {
      radarPulseAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(radarPulseAnim, { toValue: 1, duration: 1400, useNativeDriver: true }),
        Animated.timing(radarPulseAnim, { toValue: 0, duration: 1400, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [radarPulseAnim, bs.phase]);

  // Limpiar timer de aviso
  useEffect(() => {
    return () => {
      if (helpBannerTimeoutRef.current) clearTimeout(helpBannerTimeoutRef.current);
    };
  }, []);

  const showBanner = (text: string, isError = false) => {
    if (helpBannerTimeoutRef.current) clearTimeout(helpBannerTimeoutRef.current);
    setHelpBanner({ text, isError });
    helpBannerTimeoutRef.current = setTimeout(() => {
      setHelpBanner(null);
    }, 2500);
  };

  const triggerShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -8, duration: 45, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 55, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  };

  // Flota propia sincronizada
  const myFleet: BattleshipShip[] = useMemo(() => {
    if (bs.phase === 'setup' && localSetupFleet && localSetupFleet.length === 5) {
      return localSetupFleet;
    }
    const fromState = currentProfile === 'Karla' ? bs.fleetKarla : bs.fleetJavier;
    if (fromState && fromState.length === 5) return fromState;
    if (localSetupFleet && localSetupFleet.length === 5) return localSetupFleet;
    return createRandomBattleshipFleet();
  }, [localSetupFleet, currentProfile, bs.fleetKarla, bs.fleetJavier, bs.phase]);

  useEffect(() => {
    if (bs.phase === 'battle') {
      setLocalSetupFleet(null);
    } else if (bs.phase === 'finished') {
      setLocalSetupFleet(null);
      setRadarMode('attack');
    }
  }, [bs.phase]);

  const isMyTurn = bs.phase === 'battle' && bs.turn === currentProfile;
  const enemyFleet: BattleshipShip[] =
    currentProfile === 'Karla' ? bs.fleetJavier || [] : bs.fleetKarla || [];
  const myShots: number[] =
    currentProfile === 'Karla' ? bs.shotsByKarla || [] : bs.shotsByJavier || [];
  const enemyShots: number[] =
    currentProfile === 'Karla' ? bs.shotsByJavier || [] : bs.shotsByKarla || [];

  const amIReady = currentProfile === 'Karla' ? bs.readyKarla : bs.readyJavier;
  const isPartnerReady = currentProfile === 'Karla' ? bs.readyJavier : bs.readyKarla;

  const isShipSunk = (ship: BattleshipShip, shots: number[]) =>
    ship.cells.every((c) => shots.includes(c));

  const remainingShipsKarla = useMemo(
    () => (bs.fleetKarla || []).filter((s) => !isShipSunk(s, bs.shotsByJavier || [])).length,
    [bs.fleetKarla, bs.shotsByJavier]
  );
  const remainingShipsJavier = useMemo(
    () => (bs.fleetJavier || []).filter((s) => !isShipSunk(s, bs.shotsByKarla || [])).length,
    [bs.fleetJavier, bs.shotsByKarla]
  );

  // Validación rigurosa de flota para habilitar "Confirmar Flota"
  const isFleetValid = useMemo(() => {
    if (!myFleet || myFleet.length !== 5) return false;
    const allCells = new Set<number>();
    for (const ship of myFleet) {
      const conf = SHIP_CONFIG[ship.id];
      if (!conf || ship.cells.length !== conf.size) return false;
      for (const c of ship.cells) {
        if (c < 0 || c >= 100) return false;
        if (allCells.has(c)) return false;
        allCells.add(c);
      }
    }
    return allCells.size === 17;
  }, [myFleet]);

  // ============================================================================
  // ROTACIÓN INTELIGENTE (Proa, Inward-push, Búsqueda radio 2, Shake y Banner)
  // ============================================================================
  const handleSmartRotate = useCallback(
    (shipId: string) => {
      const ship = myFleet.find((s) => s.id === shipId);
      if (!ship) return;

      const isHoriz =
        (ship.orientation ||
          (ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === 1 ? 'H' : 'V')) === 'H';
      const newOrient: 'H' | 'V' = isHoriz ? 'V' : 'H';
      const size = ship.size;

      // Casilla de proa (origen)
      const originCell = ship.cells[0];
      const r0 = Math.floor(originCell / 10);
      const c0 = originCell % 10;

      // Empujar hacia adentro si al rotar se saldría del tablero
      const maxR = newOrient === 'V' ? 10 - size : 9;
      const maxC = newOrient === 'H' ? 10 - size : 9;
      const baseR = Math.max(0, Math.min(r0, maxR));
      const baseC = Math.max(0, Math.min(c0, maxC));

      const otherShips = myFleet.filter((s) => s.id !== shipId);
      const occupiedByOthers = new Set<number>();
      for (const s of otherShips) {
        for (const cell of s.cells) {
          occupiedByOthers.add(cell);
        }
      }

      const checkPlacement = (r: number, c: number): number[] | null => {
        if (newOrient === 'V' && (r < 0 || r + size > 10 || c < 0 || c > 9)) return null;
        if (newOrient === 'H' && (r < 0 || r > 9 || c < 0 || c + size > 10)) return null;

        const cells: number[] = [];
        for (let i = 0; i < size; i++) {
          const nr = newOrient === 'H' ? r : r + i;
          const nc = newOrient === 'H' ? c + i : c;
          const cellIdx = nr * 10 + nc;
          if (occupiedByOthers.has(cellIdx)) return null;
          cells.push(cellIdx);
        }
        return cells;
      };

      // 1. Probar posición base empujada
      let validCells = checkPlacement(baseR, baseC);

      // 2. Si choca, buscar en un radio de 2 casillas ordenadas por cercanía
      if (!validCells) {
        const offsets: Array<{ dr: number; dc: number; distSq: number }> = [];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            if (dr === 0 && dc === 0) continue;
            offsets.push({ dr, dc, distSq: dr * dr + dc * dc });
          }
        }
        offsets.sort((a, b) => a.distSq - b.distSq);

        for (const off of offsets) {
          const testR = baseR + off.dr;
          const testC = baseC + off.dc;
          const candidate = checkPlacement(testR, testC);
          if (candidate) {
            validCells = candidate;
            break;
          }
        }
      }

      // 3. Si no cabe en ninguna, no rota: shake + vibración error + aviso
      if (!validCells) {
        void triggerGameHaptic('error');
        triggerShake();
        showBanner('No cabe aquí', true);
        return;
      }

      // Rotación exitosa
      const updated: BattleshipShip[] = myFleet.map((s) =>
        s.id === shipId ? { ...s, orientation: newOrient, cells: validCells! } : s
      );
      setLocalSetupFleet(updated);
      if (amIReady) {
        onReadyFleet(updated, false);
      }
      void triggerGameHaptic('selection');
    },
    [myFleet, amIReady, onReadyFleet]
  );

  // ============================================================================
  // MOVER TOCANDO CASILLA VACÍA
  // ============================================================================
  const handleMoveShipToCell = useCallback(
    (shipId: string, targetCellIdx: number) => {
      const ship = myFleet.find((s) => s.id === shipId);
      if (!ship) return;

      const isHoriz =
        (ship.orientation ||
          (ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === 1 ? 'H' : 'V')) === 'H';
      const size = ship.size;

      const r = Math.floor(targetCellIdx / 10);
      const c = targetCellIdx % 10;

      // Clamping para que el barco quepa adentro del tablero
      const maxR = isHoriz ? 9 : 10 - size;
      const maxC = isHoriz ? 10 - size : 9;
      const safeR = Math.max(0, Math.min(r, maxR));
      const safeC = Math.max(0, Math.min(c, maxC));

      const otherShips = myFleet.filter((s) => s.id !== shipId);
      const occupiedByOthers = new Set<number>();
      for (const s of otherShips) {
        for (const cell of s.cells) {
          occupiedByOthers.add(cell);
        }
      }

      const checkAt = (rPos: number, cPos: number): number[] | null => {
        if (isHoriz && (rPos < 0 || rPos > 9 || cPos < 0 || cPos + size > 10)) return null;
        if (!isHoriz && (rPos < 0 || rPos + size > 10 || cPos < 0 || cPos > 9)) return null;
        const cells: number[] = [];
        for (let i = 0; i < size; i++) {
          const nr = isHoriz ? rPos : rPos + i;
          const nc = isHoriz ? cPos + i : cPos;
          const cellIdx = nr * 10 + nc;
          if (occupiedByOthers.has(cellIdx)) return null;
          cells.push(cellIdx);
        }
        return cells;
      };

      let placed = checkAt(safeR, safeC);

      // Si choca, intentar alrededor en radio 1
      if (!placed) {
        const offsets = [
          { dr: -1, dc: 0 },
          { dr: 1, dc: 0 },
          { dr: 0, dc: -1 },
          { dr: 0, dc: 1 },
        ];
        for (const off of offsets) {
          const cand = checkAt(safeR + off.dr, safeC + off.dc);
          if (cand) {
            placed = cand;
            break;
          }
        }
      }

      if (!placed) {
        void triggerGameHaptic('error');
        triggerShake();
        showBanner('No cabe aquí', true);
        return;
      }

      const updated: BattleshipShip[] = myFleet.map((s) =>
        s.id === shipId ? { ...s, cells: placed! } : s
      );
      setLocalSetupFleet(updated);
      if (amIReady) {
        onReadyFleet(updated, false);
      }
      void triggerGameHaptic('selection');
    },
    [myFleet, amIReady, onReadyFleet]
  );

  // ============================================================================
  // REVOLVER ALEATORIAMENTE (Sin desbordes ni choques)
  // ============================================================================
  const handleRandomizeFleet = () => {
    const randomized = createRandomBattleshipFleet();
    setLocalSetupFleet(randomized);
    if (amIReady) {
      onReadyFleet(randomized, false);
    }
    void triggerGameHaptic('medium');
    showBanner('Flota redistribuida al azar');
  };

  const handleConfirmReady = () => {
    if (myFleet && isFleetValid) {
      void triggerGameHaptic('success');
      onReadyFleet(myFleet, true);
      setRadarMode('attack');
    }
  };

  const handleUnlockFleet = () => {
    void triggerGameHaptic('light');
    onReadyFleet(myFleet, false);
  };

  const handleFireAtCell = (idx: number) => {
    void triggerGameHaptic('heavy');
    onFire(idx);
  };

  // Ref con estado actual para PanResponders y handlers (actualizado síncronamente en render)
  const stateRef = useRef({
    myFleet,
    selectedSetupShipId,
    draggedShipId,
    cellSize,
    coordsHeaderPx,
    amIReady,
    handleSmartRotate,
    handleMoveShipToCell,
    onReadyFleet,
    onDragStateChange,
    showBanner,
    triggerShake,
  });
  stateRef.current = {
    myFleet,
    selectedSetupShipId,
    draggedShipId,
    cellSize,
    coordsHeaderPx,
    amIReady,
    handleSmartRotate,
    handleMoveShipToCell,
    onReadyFleet,
    onDragStateChange,
    showBanner,
    triggerShake,
  };

  // Cuadrícula 10x10 memorizada para fase setup: evita re-renderizar 100 celdas en cada movimiento del barco
  const setupGridRows = useMemo(() => {
    return Array.from({ length: 10 }).map((_, r) => (
      <View key={r} style={{ flexDirection: 'row' }}>
        <View style={[styles.coordNumberCell, { height: cellSize, width: coordsHeaderPx }]}>
          <Text style={styles.coordNumberText}>{ROWS_NUMBERS[r]}</Text>
        </View>
        {Array.from({ length: 10 }).map((__, c) => {
          const idx = r * 10 + c;
          const isAlternate = (r + c) % 2 === 0;
          return (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.7}
              onPress={() => {
                const { selectedSetupShipId: selId, handleMoveShipToCell: moveShip } = stateRef.current;
                if (selId) {
                  moveShip(selId, idx);
                }
              }}
              style={[
                styles.oceanCell,
                {
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: isAlternate
                    ? 'rgba(15, 45, 72, 0.52)'
                    : 'rgba(6, 28, 49, 0.72)',
                },
              ]}
            />
          );
        })}
      </View>
    ));
  }, [cellSize, coordsHeaderPx]);

  // Ref para reducir re-renders durante el arrastre (throttling de celda objetivo)
  const lastGhostKeyRef = useRef<string>('');

  // ============================================================================
  // PANRESPONDERS ESTABLES PARA ARRASTRE Y ROTACIÓN DE BARCOS
  // Se mantienen idénticos entre renders para que React Native nunca aborte el gesto
  // ============================================================================
  const panRespondersRef = useRef<Record<string, ReturnType<typeof PanResponder.create>>>({});

  const getShipPanResponder = useCallback(
    (shipId: string) => {
      if (!panRespondersRef.current[shipId]) {
        panRespondersRef.current[shipId] = PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onStartShouldSetPanResponderCapture: () => true,
          onMoveShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponderCapture: () => true,
          onPanResponderTerminationRequest: () => false,
          onShouldBlockNativeResponder: () => true,

          onPanResponderGrant: () => {
            const {
              myFleet: currentFleet,
              selectedSetupShipId: currentSelected,
              amIReady: ready,
              onReadyFleet: syncReady,
              onDragStateChange: notifyDrag,
            } = stateRef.current;

            notifyDrag?.(true);

            if (ready) {
              syncReady(currentFleet, false);
            }

            const currentShip = currentFleet.find((s) => s.id === shipId);
            if (!currentShip) return;

            setDraggedShipId(shipId);
            if (currentSelected !== shipId) {
              setSelectedSetupShipId(shipId);
            }
            lastGhostKeyRef.current = '';
            dragPan.setValue({ x: 0, y: 0 });
            const isH = getShipIsHoriz(currentShip);
            const cSize = stateRef.current.cellSize;
            const cHeader = stateRef.current.coordsHeaderPx;
            const minR = Math.min(...currentShip.cells.map((c) => Math.floor(c / 10)));
            const minC = Math.min(...currentShip.cells.map((c) => c % 10));
            ghostWAnim.setValue((isH ? currentShip.size * cSize : cSize) - 4);
            ghostHAnim.setValue((isH ? cSize : currentShip.size * cSize) - 4);
            ghostXAnim.setValue(minC * cSize + cHeader + 2);
            ghostYAnim.setValue(minR * cSize + 2);
            ghostValidOpacity.setValue(0);
            ghostInvalidOpacity.setValue(0);
            void triggerGameHaptic('selection');
          },

          onPanResponderMove: (_, gesture) => {
            dragPan.setValue({ x: gesture.dx, y: gesture.dy });

            const { myFleet: currentFleet, cellSize: cSize, coordsHeaderPx: cHeader } = stateRef.current;
            const currentShip = currentFleet.find((s) => s.id === shipId);
            if (!currentShip) return;

            const dR = Math.round(gesture.dy / cSize);
            const dC = Math.round(gesture.dx / cSize);
            const { targetR, targetC, directCells } = computeShipDragPlacement(
              currentShip,
              currentFleet,
              dR,
              dC
            );

            const isValidPlacement = Boolean(directCells);
            const stateKey = `${currentShip.id}_${targetR}_${targetC}_${isValidPlacement}`;

            if (stateKey !== lastGhostKeyRef.current) {
              lastGhostKeyRef.current = stateKey;
              ghostXAnim.setValue(targetC * cSize + cHeader + 2);
              ghostYAnim.setValue(targetR * cSize + 2);
              ghostValidOpacity.setValue(isValidPlacement ? 1 : 0);
              ghostInvalidOpacity.setValue(isValidPlacement ? 0 : 1);
            }
          },

          onPanResponderRelease: (_, gesture) => {
            const {
              myFleet: currentFleet,
              cellSize: cSize,
              selectedSetupShipId: currentSelected,
              handleSmartRotate: rotateShip,
              onDragStateChange: notifyDrag,
              showBanner: banner,
              triggerShake: shake,
            } = stateRef.current;

            notifyDrag?.(false);
            ghostValidOpacity.setValue(0);
            ghostInvalidOpacity.setValue(0);

            const currentShip = currentFleet.find((s) => s.id === shipId);
            if (!currentShip) {
              setDraggedShipId(null);
              dragPan.setValue({ x: 0, y: 0 });
              return;
            }

            const wasTap = Math.abs(gesture.dx) < 6 && Math.abs(gesture.dy) < 6;

            if (wasTap) {
              dragPan.setValue({ x: 0, y: 0 });
              setDraggedShipId(null);

              const now = Date.now();
              const lastTap = lastTapRef.current;
              const isDoubleTap = lastTap.shipId === shipId && now - lastTap.time < 350;
              lastTapRef.current = { time: now, shipId };

              if (currentSelected === shipId || isDoubleTap) {
                rotateShip(shipId);
              } else {
                setSelectedSetupShipId(shipId);
                void triggerGameHaptic('selection');
              }
              return;
            }

            // Arrastre terminado: usar posición sujeta al tablero + snap cercano de 1 casilla
            const dR = Math.round(gesture.dy / cSize);
            const dC = Math.round(gesture.dx / cSize);
            const { targetR, targetC, directCells, tryCellsAt } = computeShipDragPlacement(
              currentShip,
              currentFleet,
              dR,
              dC
            );

            let placedCells: number[] | null = directCells;
            if (!placedCells) {
              const nearbyOffsets = [
                { dr: -1, dc: 0 },
                { dr: 1, dc: 0 },
                { dr: 0, dc: -1 },
                { dr: 0, dc: 1 },
                { dr: -1, dc: -1 },
                { dr: -1, dc: 1 },
                { dr: 1, dc: -1 },
                { dr: 1, dc: 1 },
              ];
              for (const off of nearbyOffsets) {
                const candidate = tryCellsAt(targetR + off.dr, targetC + off.dc);
                if (candidate) {
                  placedCells = candidate;
                  break;
                }
              }
            }

            dragPan.setValue({ x: 0, y: 0 });
            setDraggedShipId(null);

            if (placedCells) {
              const updated = currentFleet.map((s) =>
                s.id === currentShip.id ? { ...s, cells: placedCells! } : s
              );
              setLocalSetupFleet(updated);
              void triggerGameHaptic('selection');
            } else {
              void triggerGameHaptic('error');
              shake();
              banner('No cabe aquí', true);
            }
          },

          onPanResponderTerminate: () => {
            stateRef.current.onDragStateChange?.(false);
            dragPan.setValue({ x: 0, y: 0 });
            ghostValidOpacity.setValue(0);
            ghostInvalidOpacity.setValue(0);
            setDraggedShipId(null);
          },
        });
      }
      return panRespondersRef.current[shipId];
    },
    [dragPan, ghostXAnim, ghostYAnim, ghostWAnim, ghostHAnim, ghostValidOpacity, ghostInvalidOpacity]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* ================= FASE 1: INVITACIÓN / SALA DE ESPERA ================= */}
      {(bs.phase === 'idle' || bs.phase === 'invited') && (
        <View style={[styles.cardContainer, GAMES_THEME.shadows.card]}>
          <LinearGradient
            colors={['#020617', '#082f49', '#0c4a6e']}
            style={[styles.oceanCard as any, GAMES_THEME.shadows.glowCyan]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.navalTopBadge}>
              <Ionicons name="radio" size={12} color="#38bdf8" />
              <Text style={styles.navalTopBadgeText}>MANDO NAVAL • RADAR 10×10</Text>
            </View>

            <View style={styles.radarEmblemOuterRing}>
              <Animated.View
                style={[
                  styles.radarEmblem,
                  {
                    marginBottom: 0,
                    transform: [
                      {
                        scale: radarPulseAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.12],
                        }),
                      },
                    ],
                  },
                ]}
              >
                {bs.phase === 'invited' && bs.invitedBy && getAvatarUri(bs.invitedBy) ? (
                  <Image
                    source={{ uri: getAvatarUri(bs.invitedBy)! }}
                    style={styles.inviteAvatarImg}
                  />
                ) : (
                  <Ionicons name="boat" size={36} color="#38bdf8" />
                )}
              </Animated.View>
            </View>

            <Text style={styles.oceanCardTitle}>Batalla Naval Táctica</Text>
            <Text style={styles.oceanCardSubtitle}>
              {bs.phase === 'invited'
                ? `${bs.invitedBy ? getDisplayName(bs.invitedBy) : partnerDisplayName} te desafió a un duelo naval en alta mar.`
                : `Despliega tus 5 buques de guerra y hunde la flota de ${partnerDisplayName}.`}
            </Text>

            <View style={styles.navalSpecsRow}>
              <View style={styles.navalSpecPill}>
                <Ionicons name="shield-checkmark-outline" size={13} color="#7dd3fc" />
                <Text style={styles.navalSpecText}>5 Buques</Text>
              </View>
              <View style={styles.navalSpecPill}>
                <Ionicons name="grid-outline" size={13} color="#7dd3fc" />
                <Text style={styles.navalSpecText}>Radar 10×10</Text>
              </View>
              <View style={styles.navalSpecPill}>
                <Ionicons name="locate" size={13} color="#7dd3fc" />
                <Text style={styles.navalSpecText}>En Vivo</Text>
              </View>
            </View>

            {bs.phase === 'invited' && bs.invitedBy !== currentProfile ? (
              <GameButton
                label="Aceptar Desafío Naval"
                icon="checkmark-done"
                variant="primary"
                onPress={onAcceptInvite}
              />
            ) : (
              <GameButton
                label={bs.phase === 'invited' ? 'Esperando Respuesta...' : 'Desafiar a mi Pareja'}
                icon="radio"
                variant="primary"
                onPress={onSendInvite}
                disabled={bs.phase === 'invited'}
              />
            )}
          </LinearGradient>
        </View>
      )}

      {/* ================= FASE 2: PREPARACIÓN DE FLOTA (SETUP) ================= */}
      {bs.phase === 'setup' && (
        <Animated.View
          style={[styles.setupWrap, { transform: [{ translateX: shakeAnim }] }]}
        >
          {/* Barra Superior Táctica con Controles */}
          <LinearGradient
            colors={['#082f49', '#0f172a']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.setupConsoleCard, { width: exactFrameWidth }]}
          >
            <View style={styles.setupInfoTextGroup}>
              <View style={styles.setupTitleRow}>
                <Ionicons name="compass" size={14} color="#38bdf8" />
                <Text style={styles.setupConsoleTitle}>DESPLIEGUE DE FLOTA</Text>
              </View>
              {/* Línea de ayuda interactiva dinámica */}
              <View
                style={[
                  styles.helpBannerPillTactical,
                  helpBanner?.isError && styles.helpBannerPillTacticalError,
                ]}
              >
                <Ionicons
                  name={
                    helpBanner?.isError
                      ? 'alert-circle'
                      : selectedSetupShipId
                      ? 'move'
                      : 'information-circle'
                  }
                  size={12}
                  color={helpBanner?.isError ? '#fca5a5' : '#7dd3fc'}
                />
                <Text
                  style={[
                    styles.helpBannerTextTactical,
                    helpBanner?.isError && { color: '#fecaca' },
                  ]}
                  numberOfLines={1}
                >
                  {helpBanner?.text ||
                    (selectedSetupShipId
                      ? 'Arrastra el buque o toca Rotar'
                      : 'Toca un barco para acomodarlo')}
                </Text>
              </View>
            </View>

            <View style={styles.setupActionsRow}>
              <TouchableOpacity
                onPress={handleRandomizeFleet}
                style={styles.tacticalActionBtn}
                accessibilityLabel="Posición aleatoria de barcos"
                activeOpacity={0.75}
              >
                <Ionicons name="shuffle" size={14} color="#7dd3fc" />
                <Text style={styles.tacticalActionText}>Azar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleSmartRotate(selectedSetupShipId)}
                style={[styles.tacticalActionBtn, styles.tacticalActionBtnPrimary]}
                accessibilityLabel="Rotar barco seleccionado"
                activeOpacity={0.75}
              >
                <Ionicons name="sync" size={14} color="#ffffff" />
                <Text style={[styles.tacticalActionText, { color: '#ffffff' }]}>Rotar</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* Tablero Océano 10x10 con Coordenadas Exactas */}
          <LinearGradient
            colors={['#020617', '#06243b', '#0a3a5c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.boardOceanFrame,
              { width: exactFrameWidth, padding: framePadding, borderWidth: frameBorder },
              GAMES_THEME.shadows.boardDepth,
            ]}
          >
            {/* Encabezado A-J */}
            <View style={styles.coordsLettersRow}>
              <View style={{ width: coordsHeaderPx }} />
              {COLS_LETTERS.map((l) => (
                <View key={l} style={{ width: cellSize, alignItems: 'center' }}>
                  <Text style={styles.coordLetterText}>{l}</Text>
                </View>
              ))}
            </View>

            {/* Filas 1-10 (memorizadas para fluidez 60fps al arrastrar barcos) */}
            <View style={{ flexDirection: 'column', position: 'relative' }}>
              {setupGridRows}

              {/* Radar de sonar concéntrico y ondas oceánicas */}
              <OceanSonarOverlay gridWidth={gridWidth} coordsHeaderPx={coordsHeaderPx} />

              {/* Sombra Fantasma impulsada 100% por Animated (0 re-renders durante el arrastre) */}
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ghostShipContainer,
                  {
                    left: 0,
                    top: 0,
                    width: ghostWAnim,
                    height: ghostHAnim,
                    opacity: ghostValidOpacity,
                    transform: [{ translateX: ghostXAnim }, { translateY: ghostYAnim }],
                    zIndex: 40,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderStyle: 'dashed',
                    borderColor: '#22c55e',
                    backgroundColor: 'rgba(34, 197, 94, 0.28)',
                  },
                ]}
              />
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.ghostShipContainer,
                  {
                    left: 0,
                    top: 0,
                    width: ghostWAnim,
                    height: ghostHAnim,
                    opacity: ghostInvalidOpacity,
                    transform: [{ translateX: ghostXAnim }, { translateY: ghostYAnim }],
                    zIndex: 40,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderStyle: 'dashed',
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.28)',
                  },
                ]}
              />

              {/* Capa de Barcos Interactivos con PanResponder */}
              <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                {myFleet.map((ship) => {
                  const isHoriz =
                    (ship.orientation ||
                      (ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === 1
                        ? 'H'
                        : 'V')) === 'H';

                  const minR = Math.min(...ship.cells.map((c) => Math.floor(c / 10)));
                  const minC = Math.min(...ship.cells.map((c) => c % 10));

                  const visualW = isHoriz ? ship.size * cellSize : cellSize;
                  const visualH = isHoriz ? cellSize : ship.size * cellSize;
                  const visualLeft = minC * cellSize + coordsHeaderPx;
                  const visualTop = minR * cellSize;

                  const isSelected = ship.id === selectedSetupShipId;
                  const isBeingDragged = ship.id === draggedShipId;

                  const panResponder = getShipPanResponder(ship.id);

                  // Atenuar barcos no seleccionados cuando hay uno activo
                  const shipOpacity = isBeingDragged ? 0.92 : selectedSetupShipId ? (isSelected ? 1 : 0.65) : 1;

                  return (
                    <Animated.View
                      key={ship.id}
                      {...panResponder.panHandlers}
                      renderToHardwareTextureAndroid
                      shouldRasterizeIOS
                      style={[
                        styles.touchableShipBox,
                        {
                          left: visualLeft,
                          top: visualTop,
                          width: visualW,
                          height: visualH,
                          zIndex: isBeingDragged ? 50 : isSelected ? 20 : 10,
                          opacity: shipOpacity,
                        },
                        isSelected && styles.shipSpriteSelectedGlow,
                        isBeingDragged && {
                          transform: [
                            { translateX: dragPan.x },
                            { translateY: dragPan.y },
                            { scale: 1.05 },
                          ],
                        },
                      ]}
                    >
                      <NavalShipSprite
                        shipId={ship.id}
                        size={ship.size}
                        orientation={isHoriz ? 'H' : 'V'}
                        cellSize={cellSize}
                        isSelected={isSelected}
                      />
                    </Animated.View>
                  );
                })}
              </View>
            </View>
          </LinearGradient>

          {/* Hangar de Flota Táctico: Tarjetas con silueta e indicador de bloques */}
          <LinearGradient
            colors={['#0f172a', '#082f49']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.fleetHangarCard, { width: exactFrameWidth }]}
          >
            <View style={styles.fleetHangarHeader}>
              <Text style={styles.fleetHangarTitle}>
                HANGAR DE FLOTA ({myFleet.length} BUQUES)
              </Text>
              <Text style={styles.fleetHangarHint}>Toca para girar</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.fleetCardsScrollContent}
            >
              {myFleet.map((s) => {
                const conf = SHIP_CONFIG[s.id] || { name: s.id, size: s.size, bg: '#0284c7' };
                const isSel = s.id === selectedSetupShipId;
                const fleetCardWidth = Math.max(96, Math.round((exactFrameWidth - 36) / 3.25));

                return (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      void triggerGameHaptic('selection');
                      if (amIReady) {
                        handleUnlockFleet();
                      }
                      if (isSel) {
                        handleSmartRotate(s.id);
                      } else {
                        setSelectedSetupShipId(s.id);
                      }
                    }}
                    style={[
                      styles.fleetTacticalCard,
                      { width: fleetCardWidth },
                      isSel && styles.fleetTacticalCardSelected,
                    ]}
                    activeOpacity={0.8}
                    accessibilityLabel={`Barco ${conf.name}, tamaño ${conf.size}`}
                  >
                    {/* Nombre arriba + ícono ✓ pequeño */}
                    <View style={styles.fleetCardHeaderRow}>
                      <Text
                        style={[
                          styles.fleetTacticalName,
                          isSel && { color: '#38bdf8' },
                        ]}
                        numberOfLines={1}
                      >
                        {conf.name}
                      </Text>
                      <Ionicons name="checkmark-circle" size={13} color={isSel ? '#38bdf8' : '#22c55e'} />
                    </View>

                    {/* Mini silueta legible */}
                    <View style={styles.miniShipSpriteWrap}>
                      <NavalShipSprite
                        shipId={s.id}
                        size={s.size}
                        orientation="H"
                        cellSize={14}
                        isMini={true}
                        miniW={s.size * 14}
                        miniH={14}
                      />
                    </View>

                    {/* Bloques de tamaño tácticos */}
                    <View style={styles.shipSizeBlocksRow}>
                      {Array.from({ length: conf.size }).map((_, bIdx) => (
                        <View
                          key={bIdx}
                          style={[
                            styles.shipSizeBlock,
                            isSel && { backgroundColor: '#38bdf8' },
                          ]}
                        />
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </LinearGradient>

          {/* Dock Inferior: Confirmar Flota o Modificar Flota */}
          <View style={[styles.setupDockContainer, { width: exactFrameWidth }]}>
            {!amIReady ? (
              <GameButton
                label="Confirmar Flota"
                icon="shield-checkmark"
                variant="primary"
                disabled={!isFleetValid}
                onPress={handleConfirmReady}
              />
            ) : (
              <View style={{ width: '100%', gap: 8 }}>
                <View
                  style={[
                    styles.waitingPartnerBadge,
                    isDark && {
                      backgroundColor: 'rgba(2, 132, 199, 0.16)',
                      borderColor: 'rgba(56, 189, 248, 0.35)',
                    },
                  ]}
                >
                  <Ionicons name="time-outline" size={16} color={isDark ? '#7dd3fc' : '#0284c7'} />
                  <Text style={[styles.waitingPartnerText, isDark && { color: '#7dd3fc' }]}>
                    {isPartnerReady
                      ? '¡Ambos listos! Iniciando radar naval...'
                      : 'Esperando a que tu pareja confirme su flota...'}
                  </Text>
                </View>
                <GameButton
                  label="Modificar Flota"
                  icon="create-outline"
                  variant="secondary"
                  onPress={handleUnlockFleet}
                />
              </View>
            )}
          </View>
        </Animated.View>
      )}

      {/* ================= FASE 3: COMBATE NAVAL EN VIVO ================= */}
      {(bs.phase === 'battle' || bs.phase === 'finished') && (
        <View style={styles.battleWrap}>
          {/* HUD Superior de Almirantes (Consola de Telemetría Naval) */}
          <LinearGradient
            colors={['#082f49', '#0f172a']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.battleHudConsole,
              { width: exactFrameWidth },
              GAMES_THEME.shadows.card,
            ]}
          >
            {/* Almirante Local */}
            <View
              style={[
                styles.hudPlayerChip,
                isMyTurn && styles.hudPlayerChipTacticalActive,
              ]}
            >
              <View
                style={[
                  styles.hudAvatarCircle,
                  {
                    backgroundColor: 'rgba(56, 189, 248, 0.18)',
                    borderWidth: 1.5,
                    borderColor: isMyTurn ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)',
                  },
                ]}
              >
                {myAvatarUri ? (
                  <Image source={{ uri: myAvatarUri }} style={styles.hudAvatarImg} />
                ) : (
                  <Text style={[styles.hudAvatarInitial, { color: '#7dd3fc' }]}>{myDisplayName.charAt(0).toUpperCase()}</Text>
                )}
              </View>
              <View style={{ flexShrink: 1 }}>
                <Text style={[styles.hudPlayerName, { color: '#ffffff' }]} numberOfLines={1}>{myDisplayName}</Text>
                <View style={styles.hudIntegrityRow}>
                  {Array.from({ length: 5 }).map((_, i) => {
                    const alive = i < (currentProfile === 'Karla' ? remainingShipsKarla : remainingShipsJavier);
                    return (
                      <View
                        key={i}
                        style={[
                          styles.hudIntegrityPip,
                          { backgroundColor: alive ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)' },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            </View>

            {/* Telemetría Central de Último Disparo */}
            <View
              style={[
                styles.lastShotBanner,
                bs.lastShot?.sunkShipName
                  ? styles.lastShotTacticalSunk
                  : bs.lastShot?.hit
                  ? styles.lastShotTacticalHit
                  : styles.lastShotTacticalWater,
              ]}
            >
              <Text
                style={[
                  styles.lastShotText,
                  bs.lastShot?.hit ? { color: '#fecaca' } : { color: '#bae6fd' },
                ]}
                numberOfLines={2}
              >
                {bs.lastShot
                  ? `${formatShotCoord(bs.lastShot.cell)} · ${
                      bs.lastShot.sunkShipName
                        ? `💥 ${bs.lastShot.sunkShipName}`
                        : bs.lastShot.hit
                        ? '🔥 IMPACTO'
                        : '💧 AGUA'
                    }`
                  : '⚓ RADAR ACTIVO'}
              </Text>
            </View>

            {/* Almirante Rival */}
            <View
              style={[
                styles.hudPlayerChip,
                !isMyTurn && bs.phase === 'battle' && styles.hudPlayerChipTacticalActive,
                { flexDirection: 'row-reverse' },
              ]}
            >
              <View
                style={[
                  styles.hudAvatarCircle,
                  {
                    backgroundColor: 'rgba(56, 189, 248, 0.18)',
                    borderWidth: 1.5,
                    borderColor: !isMyTurn && bs.phase === 'battle' ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)',
                  },
                ]}
              >
                {partnerAvatarUri ? (
                  <Image source={{ uri: partnerAvatarUri }} style={styles.hudAvatarImg} />
                ) : (
                  <Text style={[styles.hudAvatarInitial, { color: '#7dd3fc' }]}>{partnerDisplayName.charAt(0).toUpperCase()}</Text>
                )}
              </View>
              <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
                <Text style={[styles.hudPlayerName, { color: '#ffffff' }]} numberOfLines={1}>{partnerDisplayName}</Text>
                <View style={styles.hudIntegrityRow}>
                  {Array.from({ length: 5 }).map((_, i) => {
                    const alive = i < (currentProfile === 'Karla' ? remainingShipsJavier : remainingShipsKarla);
                    return (
                      <View
                        key={i}
                        style={[
                          styles.hudIntegrityPip,
                          { backgroundColor: alive ? '#f43f5e' : 'rgba(148, 163, 184, 0.25)' },
                        ]}
                      />
                    );
                  })}
                </View>
              </View>
            </View>
          </LinearGradient>

          {/* Tracker Visual de Flota Enemiga (5 siluetas con estado flotando/hundido) */}
          <View style={[styles.enemyFleetTrackerCard, { width: exactFrameWidth }]}>
            <Text style={styles.enemyFleetLabel}>Flota de {partnerDisplayName}:</Text>
            <View style={styles.enemyFleetShipsRow}>
              {enemyFleet.map((ship) => {
                const sunk = isShipSunk(ship, myShots);
                return (
                  <View
                    key={ship.id}
                    style={[
                      styles.enemyShipTrackerPill,
                      sunk && styles.enemyShipTrackerPillSunk,
                    ]}
                  >
                    <View style={{ opacity: sunk ? 0.35 : 1 }}>
                      <NavalShipSprite
                        shipId={ship.id}
                        size={ship.size}
                        orientation="H"
                        cellSize={9}
                        isMini
                        miniW={ship.size * 9}
                        miniH={11}
                      />
                    </View>
                    {sunk && <Text style={styles.sunkSkullText}>💀</Text>}
                  </View>
                );
              })}
            </View>
          </View>

          {/* Toggle de Modos Táctico: Radar Ataque vs Mis Barcos */}
          <View
            style={[
              styles.radarToggleTactical,
              { width: exactFrameWidth },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                void triggerGameHaptic('selection');
                setRadarMode('attack');
              }}
              style={[
                styles.radarModeTab,
                radarMode === 'attack' &&
                  (isMyTurn && bs.phase === 'battle'
                    ? styles.radarModeTabAttackActive
                    : styles.radarModeTabActive),
              ]}
            >
              <Ionicons
                name="locate"
                size={14}
                color={radarMode === 'attack' ? '#ffffff' : '#94a3b8'}
              />
              <Text
                style={[
                  styles.radarModeTabText,
                  { color: '#94a3b8' },
                  radarMode === 'attack' && { color: '#ffffff', fontWeight: '800' },
                ]}
              >
                {bs.phase === 'finished' ? 'Tablero Rival' : `Radar Ataque (${currentProfile === 'Karla' ? remainingShipsJavier : remainingShipsKarla}/5)`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                void triggerGameHaptic('selection');
                setRadarMode('fleet');
              }}
              style={[
                styles.radarModeTab,
                radarMode === 'fleet' && styles.radarModeTabActive,
              ]}
            >
              <Ionicons
                name="shield"
                size={14}
                color={radarMode === 'fleet' ? '#ffffff' : '#94a3b8'}
              />
              <Text
                style={[
                  styles.radarModeTabText,
                  { color: '#94a3b8' },
                  radarMode === 'fleet' && { color: '#ffffff', fontWeight: '800' },
                ]}
              >
                Mis Barcos ({currentProfile === 'Karla' ? remainingShipsKarla : remainingShipsJavier}/5)
              </Text>
            </TouchableOpacity>
          </View>

          {/* Tablero de Combate */}
          <LinearGradient
            colors={['#020617', '#06243b', '#0a3a5c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.boardOceanFrame,
              { width: exactFrameWidth, padding: framePadding, borderWidth: frameBorder },
              GAMES_THEME.shadows.boardDepth,
            ]}
          >
            {/* Encabezado A-J */}
            <View style={styles.coordsLettersRow}>
              <View style={{ width: coordsHeaderPx }} />
              {COLS_LETTERS.map((l) => (
                <View key={l} style={{ width: cellSize, alignItems: 'center' }}>
                  <Text style={styles.coordLetterText}>{l}</Text>
                </View>
              ))}
            </View>

            {/* Filas 1-10 */}
            <View style={{ flexDirection: 'column', position: 'relative' }}>
              {Array.from({ length: 10 }).map((_, r) => (
                <View key={r} style={{ flexDirection: 'row' }}>
                  <View
                    style={[styles.coordNumberCell, { height: cellSize, width: coordsHeaderPx }]}
                  >
                    <Text style={styles.coordNumberText}>{ROWS_NUMBERS[r]}</Text>
                  </View>

                  {Array.from({ length: 10 }).map((_, c) => {
                    const idx = r * 10 + c;
                    const isAlternate = (r + c) % 2 === 0;

                    if (radarMode === 'attack') {
                      const hasShot = myShots.includes(idx);
                      const hitShip = hasShot && enemyFleet.find((s) => s.cells.includes(idx));
                      const isSunk = Boolean(hitShip && isShipSunk(hitShip, myShots));
                      const isLastShotCell =
                        bs.lastShot?.shooter === currentProfile && bs.lastShot?.cell === idx;

                      return (
                        <TouchableOpacity
                          key={idx}
                          disabled={!isMyTurn || hasShot}
                          onPress={() => handleFireAtCell(idx)}
                          style={[
                            styles.oceanCell,
                            {
                              width: cellSize,
                              height: cellSize,
                              backgroundColor: isSunk
                                ? 'rgba(185, 28, 28, 0.36)'
                                : hitShip
                                ? 'rgba(234, 88, 12, 0.34)'
                                : hasShot
                                ? 'rgba(14, 116, 144, 0.25)'
                                : isAlternate
                                ? 'rgba(15, 45, 72, 0.56)'
                                : 'rgba(6, 28, 49, 0.76)',
                            },
                            isLastShotCell && {
                              borderColor: hitShip ? '#fde047' : '#38bdf8',
                              borderWidth: 1.5,
                            },
                          ]}
                          activeOpacity={0.65}
                        >
                          {isSunk ? (
                            <View style={styles.sunkCellOverlay}>
                              <Ionicons
                                name="skull"
                                size={Math.max(10, cellSize * 0.48)}
                                color="#fecaca"
                              />
                            </View>
                          ) : hitShip ? (
                            <View style={styles.hitBlastRing}>
                              <Ionicons
                                name="flame"
                                size={Math.max(10, cellSize * 0.48)}
                                color="#fef08a"
                              />
                            </View>
                          ) : hasShot ? (
                            <View style={styles.waterSplashOuter}>
                              <View style={styles.waterSplashInner} />
                            </View>
                          ) : isMyTurn ? (
                            <View style={styles.crosshairDot} />
                          ) : null}
                        </TouchableOpacity>
                      );
                    } else {
                      const hasShot = enemyShots.includes(idx);
                      const ship = myFleet.find((s) => s.cells.includes(idx));
                      const isHitOnMe = Boolean(ship && hasShot);
                      const isSunkOnMe = Boolean(ship && isHitOnMe && isShipSunk(ship, enemyShots));
                      const isMiss = !ship && hasShot;
                      const isLastShotCell =
                        bs.lastShot?.shooter !== currentProfile && bs.lastShot?.cell === idx;

                      return (
                        <View
                          key={idx}
                          style={[
                            styles.oceanCell,
                            {
                              width: cellSize,
                              height: cellSize,
                              backgroundColor: isSunkOnMe
                                ? 'rgba(185, 28, 28, 0.40)'
                                : isHitOnMe
                                ? 'rgba(234, 88, 12, 0.36)'
                                : isMiss
                                ? 'rgba(14, 116, 144, 0.25)'
                                : isAlternate
                                ? 'rgba(15, 45, 72, 0.56)'
                                : 'rgba(6, 28, 49, 0.76)',
                            },
                            isLastShotCell && {
                              borderColor: isHitOnMe ? '#fde047' : '#38bdf8',
                              borderWidth: 1.5,
                            },
                          ]}
                        >
                          {isSunkOnMe ? (
                            <View style={styles.sunkCellOverlay}>
                              <Ionicons
                                name="skull"
                                size={Math.max(10, cellSize * 0.48)}
                                color="#fecaca"
                              />
                            </View>
                          ) : isHitOnMe ? (
                            <View style={styles.hitBlastRing}>
                              <Ionicons
                                name="flame"
                                size={Math.max(10, cellSize * 0.48)}
                                color="#fef08a"
                              />
                            </View>
                          ) : isMiss ? (
                            <View style={styles.waterSplashOuter}>
                              <View style={styles.waterSplashInner} />
                            </View>
                          ) : null}
                        </View>
                      );
                    }
                  })}
                </View>
              ))}

              {/* Overlay táctico de sonar sobre el tablero de combate */}
              <OceanSonarOverlay gridWidth={gridWidth} coordsHeaderPx={coordsHeaderPx} />

              {/* En 'Mis Barcos' muestra toda tu flota; en ataque revela barcos enemigos hundidos en vivo (y todos al terminar) */}
              {(radarMode === 'fleet'
                ? myFleet
                : bs.phase === 'finished'
                ? enemyFleet
                : enemyFleet.filter((s) => isShipSunk(s, myShots))
              ).map(
                (ship) => {
                  const relevantShots = radarMode === 'fleet' ? enemyShots : myShots;
                  const isHoriz =
                    (ship.orientation ||
                      (ship.cells.length > 1 && ship.cells[1] - ship.cells[0] === 1
                        ? 'H'
                        : 'V')) === 'H';

                  const minR = Math.min(...ship.cells.map((c) => Math.floor(c / 10)));
                  const minC = Math.min(...ship.cells.map((c) => c % 10));

                  const visualW = isHoriz ? ship.size * cellSize : cellSize;
                  const visualH = isHoriz ? cellSize : ship.size * cellSize;
                  const visualLeft = minC * cellSize + coordsHeaderPx;
                  const visualTop = minR * cellSize;

                  const isSunk = isShipSunk(ship, relevantShots);

                  return (
                    <View
                      key={ship.id}
                      pointerEvents="none"
                      style={[
                        styles.shipSpriteWrapper,
                        {
                          left: visualLeft,
                          top: visualTop,
                          width: visualW,
                          height: visualH,
                          zIndex: 10,
                        },
                      ]}
                    >
                      <NavalShipSprite
                        shipId={ship.id}
                        size={ship.size}
                        orientation={isHoriz ? 'H' : 'V'}
                        cellSize={cellSize}
                        isSunk={isSunk}
                      />

                      {/* Marcadores de impacto en combate */}
                      {ship.cells.map((cellIdx) => {
                        const hasShot = relevantShots.includes(cellIdx);
                        if (!hasShot) return null;
                        const rOffset = Math.floor(cellIdx / 10) - minR;
                        const cOffset = (cellIdx % 10) - minC;

                        return (
                          <View
                            key={cellIdx}
                            style={[
                              styles.hitMarkerOverlay,
                              {
                                left: cOffset * cellSize,
                                top: rOffset * cellSize,
                                width: cellSize,
                                height: cellSize,
                              },
                            ]}
                          >
                            {isSunk ? (
                              <Ionicons
                                name="skull"
                                size={Math.max(10, cellSize * 0.5)}
                                color="#ffffff"
                              />
                            ) : (
                              <Ionicons
                                name="flame"
                                size={Math.max(11, cellSize * 0.52)}
                                color="#fef08a"
                              />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
            </View>
          </LinearGradient>

          {/* Dock Inferior de Combate */}
          <View style={[styles.battleDockContainer, { width: exactFrameWidth }]}>
            <GameButton
              label={bs.phase === 'finished' ? 'Jugar de Nuevo' : 'Rendirse / Reiniciar'}
              icon={bs.phase === 'finished' ? 'refresh' : 'flag-outline'}
              variant={bs.phase === 'finished' ? 'primary' : 'destructive'}
              onPress={onReset}
            />
          </View>
        </View>
      )}
    </View>
  );
};

// ============================================================================
// ESTILOS
// ============================================================================
const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    flex: 1,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    overflow: 'hidden',
  },
  oceanCard: {
    padding: 24,
    borderRadius: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  radarEmblem: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(8, 47, 73, 0.9)',
    borderWidth: 2,
    borderColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    overflow: 'hidden',
  },
  inviteAvatarImg: {
    width: '100%' as const,
    height: '100%' as const,
  },
  oceanCardTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 8,
    textAlign: 'center',
  },
  oceanCardSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
  },

  // Setup
  setupWrap: {
    width: '100%',
    alignItems: 'center',
  },
  setupToolsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  setupInfoTextGroup: {
    flex: 1,
    marginRight: 8,
  },
  setupHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  helpBannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#f0f9ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bae6fd',
    marginTop: 2,
    alignSelf: 'flex-start',
  },
  helpBannerPillError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  helpBannerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0369a1',
  },
  helpBannerTextError: {
    color: '#dc2626',
  },
  setupActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  actionChipRotate: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  actionChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0284c7',
  },

  // Tablero Océano
  boardOceanFrame: {
    borderRadius: 16,
    borderColor: 'rgba(56, 189, 248, 0.55)',
    overflow: 'hidden',
  },
  coordsLettersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 18,
    marginBottom: 2,
  },
  coordLetterText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#bae6fd',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  coordNumberCell: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coordNumberText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#bae6fd',
  },
  oceanCell: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(56, 189, 248, 0.22)',
  },

  // Barcos interactivos
  touchableShipBox: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipSpriteWrapper: {
    position: 'absolute',
  },
  shipSpriteSelectedGlow: {
    shadowColor: '#facc15',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
    elevation: 5,
  },
  ghostShipContainer: {
    position: 'absolute',
  },

  // Flota disponible (Cards)
  fleetRosterCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
  },
  fleetRosterTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 8,
  },
  fleetCardsScrollContent: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  fleetUniformCard: {
    width: 104,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1.2,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    gap: 4,
  },
  fleetMiniCardSelected: {
    backgroundColor: '#f0fdf4',
    borderColor: '#0284c7',
    borderWidth: 1.6,
  },
  fleetCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  fleetCardNameText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1e293b',
    flex: 1,
    marginRight: 2,
  },
  miniShipSpriteWrap: {
    height: 18,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
  },
  fleetCardSizeText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#64748b',
    alignSelf: 'flex-start',
  },
  fleetMiniCardName: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  fleetMiniCardSize: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748b',
  },

  // Docks
  setupDockContainer: {
    marginTop: 12,
  },
  waitingPartnerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#f0f9ff',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#bae6fd',
  },
  waitingPartnerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0369a1',
    textAlign: 'center',
  },

  // Combate
  battleWrap: {
    width: '100%',
    alignItems: 'center',
  },
  radarToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 3,
    marginBottom: 10,
  },
  radarModeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  radarModeTabActive: {
    backgroundColor: '#0284c7',
  },
  radarModeTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  battleDockContainer: {
    marginTop: 12,
  },
  hitMarkerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  sunkCellOverlay: {
    width: '100%' as const,
    height: '100%' as const,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(127, 29, 29, 0.55)',
  },
  waterSplashOuter: {
    width: '66%' as const,
    height: '66%' as const,
    borderRadius: 99,
    borderWidth: 1.4,
    borderColor: 'rgba(56, 189, 248, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(14, 116, 144, 0.22)',
  },
  waterSplashInner: {
    width: '44%' as const,
    height: '44%' as const,
    borderRadius: 99,
    backgroundColor: 'rgba(125, 211, 252, 0.85)',
  },
  hitBlastRing: {
    width: '78%' as const,
    height: '78%' as const,
    borderRadius: 99,
    borderWidth: 1.5,
    borderColor: 'rgba(253, 224, 71, 0.85)',
    backgroundColor: 'rgba(234, 88, 12, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  crosshairDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(56, 189, 248, 0.42)',
  },
  battleHudCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 6,
  },
  hudPlayerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
    maxWidth: 112,
  },
  hudPlayerChipActive: {
    borderColor: '#0284c7',
    backgroundColor: '#f0f9ff',
  },
  hudAvatarCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hudAvatarImg: {
    width: '100%' as const,
    height: '100%' as const,
  },
  hudAvatarInitial: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0369a1',
  },
  hudPlayerName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
  },
  hudPlayerFleetText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748b',
  },
  lastShotBanner: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lastShotWater: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  lastShotHit: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
  },
  lastShotSunk: {
    backgroundColor: '#fee2e2',
    borderColor: '#ef4444',
  },
  lastShotText: {
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },
  enemyFleetTrackerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#082f49',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
  },
  enemyFleetLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#bae6fd',
  },
  enemyFleetShipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  enemyShipTrackerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderRadius: 6,
  },
  enemyShipTrackerPillSunk: {
    backgroundColor: 'rgba(239, 68, 68, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.6)',
  },
  sunkSkullText: {
    fontSize: 9,
  },
  // Nuevos estilos tácticos profesionales (Centro de Mando Naval)
  navalTopBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99,
    marginBottom: 18,
  },
  navalTopBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#7dd3fc',
    letterSpacing: 1,
  },
  radarEmblemOuterRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    backgroundColor: 'rgba(14, 165, 233, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  navalSpecsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  navalSpecPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  navalSpecText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#e0f2fe',
  },
  setupConsoleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    marginBottom: 8,
  },
  setupTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  setupConsoleTitle: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#e0f2fe',
    letterSpacing: 0.7,
  },
  helpBannerPillTactical: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    alignSelf: 'flex-start',
  },
  helpBannerPillTacticalError: {
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    borderColor: 'rgba(248, 113, 113, 0.55)',
  },
  helpBannerTextTactical: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#bae6fd',
  },
  tacticalActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
  },
  tacticalActionBtnPrimary: {
    backgroundColor: '#0284c7',
    borderColor: '#38bdf8',
  },
  tacticalActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#7dd3fc',
  },
  fleetHangarCard: {
    borderRadius: 16,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
  },
  fleetHangarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  fleetHangarTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#7dd3fc',
    letterSpacing: 0.7,
  },
  fleetHangarHint: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
  },
  fleetTacticalCard: {
    backgroundColor: 'rgba(2, 6, 23, 0.65)',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    alignItems: 'center',
    gap: 5,
  },
  fleetTacticalCardSelected: {
    backgroundColor: 'rgba(2, 132, 199, 0.25)',
    borderColor: '#38bdf8',
    borderWidth: 1.5,
  },
  fleetTacticalName: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#f1f5f9',
    flex: 1,
    marginRight: 2,
  },
  shipSizeBlocksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
  },
  shipSizeBlock: {
    width: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(125, 211, 252, 0.45)',
  },
  battleHudConsole: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    marginBottom: 6,
  },
  hudPlayerChipTacticalActive: {
    borderColor: '#38bdf8',
    backgroundColor: 'rgba(14, 165, 233, 0.18)',
  },
  hudIntegrityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
  hudIntegrityPip: {
    width: 9,
    height: 4,
    borderRadius: 2,
  },
  lastShotTacticalWater: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  lastShotTacticalHit: {
    backgroundColor: 'rgba(234, 88, 12, 0.24)',
    borderColor: 'rgba(251, 146, 60, 0.65)',
  },
  lastShotTacticalSunk: {
    backgroundColor: 'rgba(220, 38, 38, 0.3)',
    borderColor: 'rgba(248, 113, 113, 0.75)',
  },
  radarToggleTactical: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 3,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
  },
  radarModeTabAttackActive: {
    backgroundColor: '#dc2626',
  },
});
