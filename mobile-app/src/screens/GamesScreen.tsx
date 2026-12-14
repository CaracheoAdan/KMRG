import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
  type ThemePalette,
} from '../theme/designSystem';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Pressable,
  TextInput,
  Modal,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Dimensions,
  Animated,
  ScrollView,
  Image,
  AppState,
  ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/ui/Icon';
import { PressableScale } from '../components/ui/Kit';
import { useProfile } from '../contexts/ProfileContext';
import { getCurrentCoupleId, isSupabaseAuthEnabled } from '../services/SupabaseAuthService';
import {
  subscribeRealtimeCoupleStates,
  subscribeRealtimeInteractions,
} from '../services/RealtimeHub';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeBackdrop } from '../components/ThemeBackdrop';
import { AppHeader } from '../components/AppHeader';
import { TicTacToeArena } from '../components/games/TicTacToeArena';
import { SudokuArena } from '../components/games/SudokuArena';
import { ChessArena } from '../components/games/ChessArena';
import { HangmanArena } from '../components/games/HangmanArena';
import { BattleshipArena } from '../components/games/BattleshipArena';
import { DrawGuessArena } from '../components/games/DrawGuessArena';
import { DominoArena } from '../components/games/DominoArena';
import { UnoArena } from '../components/games/UnoArena';
import { applyTicTacToeMove } from '../components/games/tictactoe/ticTacToeLogic';
import {
  clearSudokuPeerNotes,
  createSudokuSession as buildSudokuSession,
  isSudokuBoardComplete,
  applySudokuDigit,
  MAX_SUDOKU_MISTAKES,
} from '../components/games/sudoku/sudokuLogic';
import {
  getValidChessMoves,
  isKingCurrentlyInCheck,
  calculateChessMaterialAdvantage,
  applyChessMove,
} from '../components/games/chess/chessLogic';
import {
  MAX_HANGMAN_WRONG,
  sanitizeCustomHangmanWord,
  pickRandomHangmanWord,
  evaluateHangmanGuess,
  countHangmanWrongGuesses,
} from '../components/games/hangman/hangmanLogic';
import {
  applyBattleshipShot,
} from '../components/games/battleship/battleshipLogic';
import {
  startNewDominoGame,
  pickInitialDominoTile,
  placeTileOnBoard,
  calculateHandPips,
  canPlayTile,
  getPlayableTiles,
  DOMINO_TARGET_SCORE,
  DOMINO_INITIAL_HAND_SIZE,
} from '../components/games/domino/dominoLogic';
import {
  startNewUnoGame,
  processCardEffect,
  canPlayUnoCard,
  getPlayableUnoCards,
  shuffleDeck,
  penalizeMissedUno,
  drawCardsWithRecycle,
  calculateUnoHandPoints,
  UNO_TARGET_SCORE,
} from '../components/games/uno/unoLogic';
import { GameVectorIcon } from '../components/games/common/GameCustomIcons';
import { DominoTile, UnoCard, UserProfile, DominoState, UnoState, PetAccessoryType } from '../types';
import { MoodMascot } from '../components/MoodMascot';
import { PochitoBear } from '../components/PochitoBear';
import { GameHeader } from '../components/games/common/GameHeader';
import { playGameSound, preloadGameSounds } from '../services/gameSoundService';
import { notifyPartnerPushByProfile } from '../services/NotificationService';
import { GameButton } from '../components/games/common/GameButton';
import { CelebrationOverlay } from '../components/games/common/CelebrationOverlay';
import { GameScoreBreakdownModal } from '../components/games/common/GameScoreBreakdownModal';
import { GAMES_THEME, triggerGameHaptic } from '../theme/gamesTheme';
import {
  getGamesState,
  saveGamesState,
  applyIncomingRealtimeGamesState,
  sealGamesPayloadForNetwork,
  flushCoupleSyncOutbox,
  DEFAULT_GAMES_STATE,
  GamesState,
  SudokuSessionState,
  ChessPiece,
  createInitialChessBoard,
  createRandomBattleshipFleet,
  BattleshipShip,
  GameScoreBreakdown,
  UNIFIED_GAME_REWARDS,
  getWeeklyResetKey,
  createDefaultBreakdown,
  createDefaultGameScoreItem,
  getHomeState,
  subscribeHomeState,
  DEFAULT_HOME_STATE,
} from '../services/CoupleSyncService';
import { supabase } from '../config/supabase';

const SERIF_FONT = FONT_FAMILY.displaySemi;

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// Tamaños calibrados para que TODO quepa en una sola pantalla SIN scroll
const COMPACT_BOARD_SIZE = Math.min(SCREEN_W - 56, Math.floor(SCREEN_H * 0.31), 252);
const FULL_BOARD_SIZE = Math.min(SCREEN_W - 32, Math.floor(SCREEN_H * 0.42), 336);

const pickRandomStarter = (): UserProfile => (Math.random() < 0.5 ? 'Karla' : 'Javier');

type GameTab = 'tictactoe' | 'sudoku' | 'chess' | 'hangman' | 'battleship' | 'drawguess' | 'domino' | 'uno';

interface VictoryCelebration {
  winnerName: string;
  gameTitle: string;
  pointsEarned: number;
  subtitle: string;
  color: string;
  onPlayAgain: () => void;
}

const ALL_GAMES: Array<{
  id: GameTab;
  label: string;
  icon: string;
  description: string;
  bgTint: string;
  iconColor: string;
}> = [
  { id: 'tictactoe', label: '3 en Raya', icon: 'grid', description: 'Clásico duelo en parejas', bgTint: '#ede9fe', iconColor: '#7c3aed' },
  { id: 'sudoku', label: 'Sudoku', icon: 'apps', description: 'Rompecabezas colaborativo', bgTint: '#e0f2fe', iconColor: '#0284c7' },
  { id: 'chess', label: 'Ajedrez', icon: 'trophy', description: 'Estrategia y jaque mate', bgTint: '#fef3c7', iconColor: '#d97706' },
  { id: 'battleship', label: 'Battleship', icon: 'boat', description: 'Hunde la flota enemiga', bgTint: '#cffafe', iconColor: '#0891b2' },
  { id: 'hangman', label: 'Ahorcado', icon: 'extension-puzzle', description: 'Adivina la palabra oculta', bgTint: '#ffe4e6', iconColor: '#e11d48' },
  { id: 'drawguess', label: 'Dibuja y Adivina', icon: 'brush', description: 'Pictionary en tiempo real', bgTint: '#ecfdf5', iconColor: '#10b981' },
  { id: 'domino', label: 'Dominó', icon: 'apps', description: 'Mesa clásica de 28 fichas', bgTint: '#eef2ff', iconColor: '#6366f1' },
  { id: 'uno', label: 'UNO', icon: 'flame', description: 'Colores, +2, +4 y comodines', bgTint: '#fef2f2', iconColor: '#ef4444' },
];

type SavedSudokuSession = SudokuSessionState;

function createGameUid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createSudokuSession(difficulty: 'easy' | 'medium' | 'hard'): SavedSudokuSession {
  return buildSudokuSession(difficulty, createGameUid('sud'));
}

export const GamesScreen: React.FC = () => {
  const { colors, isDark, primaryColor } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { profile, getDisplayName, getAvatarUri } = useProfile();
  const currentProfile = profile || 'Karla';
  const partnerProfile: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';

  const [activeGame, setActiveGame] = useState<GameTab | null>(null);
  const activeGameRef = useRef<GameTab | null>(null);
  activeGameRef.current = activeGame;
  const [partnerPresence, setPartnerPresence] = useState<{ online: boolean; activeGame: GameTab | null }>({
    online: false,
    activeGame: null,
  });
  const gamesChannelRef = useRef<any>(null);
  const isChannelSubscribedRef = useRef<boolean>(false);
  const [isReloadingGames, setIsReloadingGames] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const syncQueueRef = useRef<Promise<void>>(Promise.resolve());
  const incomingQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [pendingGameToLaunch, setPendingGameToLaunch] = useState<GameTab | null>(null);
  const isDraggingShipRef = useRef<boolean>(false);
  const [gamesState, setGamesState] = useState<GamesState>(DEFAULT_GAMES_STATE);
  const gamesStateRef = useRef<GamesState>(gamesState);
  gamesStateRef.current = gamesState;
  const [petMeta, setPetMeta] = useState<{ name: string; accessory: PetAccessoryType }>({
    name: DEFAULT_HOME_STATE.couplePet?.name || 'Pochito',
    accessory: DEFAULT_HOME_STATE.couplePet?.accessory || 'none',
  });
  const [isFullScreenGame, setIsFullScreenGame] = useState<boolean>(false);

  // Modal de desglose de puntos por juego y torneo semanal
  const [isBreakdownModalOpen, setIsBreakdownModalOpen] = useState(false);
  const [breakdownPlayer, setBreakdownPlayer] = useState<'all' | 'Karla' | 'Javier'>('all');

  const handleOpenScoreBreakdown = (player: 'all' | 'Karla' | 'Javier' = 'all') => {
    void triggerGameHaptic('light');
    setBreakdownPlayer(player);
    setIsBreakdownModalOpen(true);
  };

  // Estado de Celebración Grande y Alegre al Ganar
  const [victoryCelebration, setVictoryCelebration] = useState<VictoryCelebration | null>(null);
  const victoryScale = useRef(new Animated.Value(0.5)).current;

  // --- Estado de Sudoku Cooperativo (compartido en tiempo real) ---
  const fallbackSudokuRef = useRef<SavedSudokuSession | null>(null);
  if (!fallbackSudokuRef.current) {
    fallbackSudokuRef.current = createSudokuSession('easy');
  }
  const sudoku: SavedSudokuSession = gamesState.sudoku?.session || fallbackSudokuRef.current;
  const isSudokuSyncedRef = useRef<boolean>(false);
  const [selectedSudokuCell, setSelectedSudokuCell] = useState<[number, number] | null>(null);
  const [isNoteMode, setIsNoteMode] = useState(false);
  const sudokuInputRef = useRef<any>(null);

  // --- Estado de Ajedrez ---
  const [selectedChessPos, setSelectedChessPos] = useState<[number, number] | null>(null);
  const [chessHistory, setChessHistory] = useState<Array<GamesState['chess']>>([]);

  // --- Estado de Ahorcado ---
  const [isCustomWordModalOpen, setIsCustomWordModalOpen] = useState(false);
  const [customWordInput, setCustomWordInput] = useState('');
  const [customHintInput, setCustomHintInput] = useState('');
  const [customCatInput, setCustomCatInput] = useState('Reto Especial');

  // --- Estado local de preparación para Battleship 10x10 ---
  const [localSetupFleet, setLocalSetupFleet] = useState<BattleshipShip[] | null>(null);
  const isFiringBattleshipRef = useRef<boolean>(false);

  const triggerVictoryCelebration = useCallback(
    (data: VictoryCelebration) => {
      void playGameSound('victory');
      setVictoryCelebration(data);
      victoryScale.setValue(0.4);
      Animated.spring(victoryScale, {
        toValue: 1,
        friction: 4,
        tension: 95,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    },
    [victoryScale]
  );

  const hasLoadedGamesRef = useRef<boolean>(false);
  const lastLocalMutationAtRef = useRef<number>(0);
  const lastGamePushAtRef = useRef<number>(0);

  const loadAll = useCallback(async (forceRefresh: boolean = false, bypassLocalGuard: boolean = false) => {
    const startedAt = Date.now();
    // Si hubo una mutación/reset local hace menos de 1.5s, evitar pisarla con una lectura en vuelo vieja
    if (!bypassLocalGuard && startedAt - lastLocalMutationAtRef.current < 1500) {
      return;
    }
    const loaded = await getGamesState(forceRefresh);
    if (!bypassLocalGuard && lastLocalMutationAtRef.current > startedAt) {
      return;
    }
    hasLoadedGamesRef.current = true;
    gamesStateRef.current = loaded;
    setGamesState(loaded);
    setLastSyncedAt(Date.now());
  }, []);

  const handleManualReloadGames = useCallback(async () => {
    if (isReloadingGames) return;
    void triggerGameHaptic('light');
    setIsReloadingGames(true);
    try {
      await flushCoupleSyncOutbox();
      await loadAll(true, true);
      void gamesChannelRef.current?.track?.({
        profile: currentProfile,
        activeGame: activeGameRef.current,
      });
    } finally {
      setIsReloadingGames(false);
    }
  }, [isReloadingGames, loadAll, currentProfile]);

  useFocusEffect(
    useCallback(() => {
      void loadAll(true);
    }, [loadAll])
  );

  useEffect(() => {
    if (activeGame) {
      void loadAll(true);
    }
  }, [activeGame, loadAll]);

  // Respaldo de sincronización en vivo (polling ligero mientras hay partida activa o en lobby)
  // Garantiza comunicación fluida incluso si Realtime WebSocket se desconecta o falla postgres_changes
  useEffect(() => {
    const intervalMs = activeGame ? 2500 : 10000;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active' && !isDraggingShipRef.current) {
        void loadAll(true);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [activeGame, loadAll]);

  // Re-sincronizar inmediatamente al volver a primer plano
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadAll(true);
        void gamesChannelRef.current?.track?.({
          profile: currentProfile,
          activeGame: activeGameRef.current,
        });
      }
    });
    return () => sub.remove();
  }, [loadAll, currentProfile]);

  useEffect(() => {
    void loadAll(true);
    void getHomeState().then((home) => {
      if (home?.couplePet) {
        setPetMeta({
          name: home.couplePet.name || 'Pochito',
          accessory: home.couplePet.accessory || 'none',
        });
      }
    });
    const unsubHome = subscribeHomeState((home) => {
      if (home?.couplePet) {
        setPetMeta({
          name: home.couplePet.name || 'Pochito',
          accessory: home.couplePet.accessory || 'none',
        });
      }
    });

    const handleIncomingGames = (incomingPayload: any, sender?: string) => {
      if (incomingPayload && sender !== currentProfile) {
        incomingQueueRef.current = incomingQueueRef.current
          .then(async () => {
            const merged = await applyIncomingRealtimeGamesState(
              gamesStateRef.current,
              incomingPayload as GamesState
            );
            gamesStateRef.current = merged;
            setGamesState(merged);
            setLastSyncedAt(Date.now());
          })
          .catch(() => {
            // Ignorar error aislado de paquete entrante
          });
      }
    };

    const syncPartnerPresence = (ch: any) => {
      try {
        const state = ch.presenceState?.() || {};
        const partnerEntries = Object.values(state)
          .flat()
          .filter((entry: any) => entry?.profile === partnerProfile);
        if (partnerEntries.length > 0) {
          const latest: any = partnerEntries[partnerEntries.length - 1];
          setPartnerPresence({
            online: true,
            activeGame: (latest?.activeGame as GameTab | null) || null,
          });
        } else {
          setPartnerPresence({ online: false, activeGame: null });
        }
      } catch {
        // Ignorar si presence no está disponible en mock/offline
      }
    };

    preloadGameSounds();
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let activeCoupleId: string | null = null;

    const unsubInteractions = subscribeRealtimeInteractions((row) => {
      if (row.type === 'sync_games_state') {
        handleIncomingGames(row.payload, typeof row.sender === 'string' ? row.sender : undefined);
      }
    });
    const unsubCoupleStates = subscribeRealtimeCoupleStates((row) => {
      if (row.state_key === 'sync_games_state') {
        handleIncomingGames(row.payload, typeof row.sender === 'string' ? row.sender : undefined);
      }
    });

    void (async () => {
      const coupleId = await getCurrentCoupleId();
      if (disposed) return;
      if (isSupabaseAuthEnabled() && !coupleId) return;
      activeCoupleId = coupleId;
      const topic = coupleId ? `kmrg-games-sync:${coupleId}` : 'kmrg-games-sync';

      const ch = supabase
        .channel(topic, {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: currentProfile },
          },
        })
        .on('broadcast', { event: 'games_state_update' }, ({ payload }: { payload?: Record<string, unknown> }) => {
          if (activeCoupleId && payload?.coupleId && payload.coupleId !== activeCoupleId) {
            return;
          }
          if (payload?.state) {
            handleIncomingGames(payload.state, typeof payload.sender === 'string' ? payload.sender : undefined);
          }
        })
        .on('presence', { event: 'sync' }, () => syncPartnerPresence(ch))
        .on('presence', { event: 'join' }, () => syncPartnerPresence(ch))
        .on('presence', { event: 'leave' }, () => syncPartnerPresence(ch))
        .subscribe((status: string) => {
          if (status === 'SUBSCRIBED') {
            isChannelSubscribedRef.current = true;
            void ch.track?.({ profile: currentProfile, activeGame: activeGameRef.current });
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            isChannelSubscribedRef.current = false;
          }
        });

      channel = ch;
      gamesChannelRef.current = ch;
    })();

    return () => {
      disposed = true;
      unsubHome();
      unsubInteractions();
      unsubCoupleStates();
      isChannelSubscribedRef.current = false;
      gamesChannelRef.current = null;
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [loadAll, currentProfile, partnerProfile]);

  useEffect(() => {
    void gamesChannelRef.current?.track?.({ profile: currentProfile, activeGame });
  }, [activeGame, currentProfile]);

  const updateAndSyncGames = useCallback(
    async (nextOrUpdater: GamesState | ((prev: GamesState) => GamesState)) => {
      lastLocalMutationAtRef.current = Date.now();
      const base = gamesStateRef.current;
      const next =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(base) : nextOrUpdater;
      gamesStateRef.current = next;
      setGamesState(next);

      // Broadcast inmediato para latencia mínima entre dispositivos
      if (isChannelSubscribedRef.current && gamesChannelRef.current?.send) {
        try {
          void gamesChannelRef.current.send({
            type: 'broadcast',
            event: 'games_state_update',
            payload: {
              sender: currentProfile,
              state: sealGamesPayloadForNetwork(next),
            },
          });
        } catch {
          // Ignorar si falla broadcast puntual; la persistencia y polling respaldan
        }
      }

      const task = syncQueueRef.current
        .then(async () => {
          const saved = await saveGamesState(currentProfile, next);
          lastLocalMutationAtRef.current = Date.now();
          gamesStateRef.current = saved;
          setGamesState(saved);
          setLastSyncedAt(Date.now());

          // Notificar por push a la pareja si no está viendo ya el mismo juego (throttled a 18s para evitar spam)
          const nowMs = Date.now();
          const currentGameId = activeGameRef.current;
          if (
            currentGameId &&
            partnerPresence.activeGame !== currentGameId &&
            nowMs - lastGamePushAtRef.current >= 18_000
          ) {
            lastGamePushAtRef.current = nowMs;
            const gameMeta = ALL_GAMES.find((g) => g.id === currentGameId);
            const gameTitle = gameMeta?.label || 'Juegos';
            void notifyPartnerPushByProfile(
              currentProfile,
              `🎮 ${getDisplayName(currentProfile)} jugó en ${gameTitle}`,
              'Entra a Juegos para ver su jugada o tomar tu turno.',
              { type: 'GAME_UPDATE', game: currentGameId }
            );
          }

          // Re-difundir estado ya fusionado con el servidor (ej. ambos listos en Battleship o celdas de Sudoku)
          if (isChannelSubscribedRef.current && gamesChannelRef.current?.send) {
            try {
              void gamesChannelRef.current.send({
                type: 'broadcast',
                event: 'games_state_update',
                payload: {
                  sender: currentProfile,
                  state: sealGamesPayloadForNetwork(saved),
                },
              });
            } catch {
              // Ignorar
            }
          }
        })
        .catch(() => {
          // Ignorar error de red; saveGamesState ya guardó local y encoló outbox
        });

      syncQueueRef.current = task;
      await task;
    },
    [currentProfile]
  );

  const persistSudoku = useCallback(
    async (nextSudoku: SavedSudokuSession) => {
      await updateAndSyncGames((curr) => {
        const prevSess = curr.sudoku?.session;
        const stamped: SavedSudokuSession = {
          ...nextSudoku,
          updatedAt: Math.max(Date.now(), (Number(prevSess?.updatedAt) || 0) + 1),
          version: (prevSess?.version || 0) + 1,
        };
        return {
          ...curr,
          sudoku: {
            ...curr.sudoku,
            session: stamped,
          },
        };
      });
    },
    [updateAndSyncGames]
  );

  const addLeaderboardReward = (
    baseState: GamesState,
    winner: 'Karla' | 'Javier',
    points: number = UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
    trophy: number = UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
    gameKey?: keyof GameScoreBreakdown
  ): GamesState['leaderboard'] => {
    const lb = baseState.leaderboard || DEFAULT_GAMES_STATE.leaderboard;
    const currentWeek = getWeeklyResetKey();

    const nextPointsKarla = winner === 'Karla' ? lb.pointsKarla + points : lb.pointsKarla;
    const nextPointsJavier = winner === 'Javier' ? lb.pointsJavier + points : lb.pointsJavier;
    const nextTrophiesKarla = winner === 'Karla' ? lb.trophiesKarla + trophy : lb.trophiesKarla;
    const nextTrophiesJavier = winner === 'Javier' ? lb.trophiesJavier + trophy : lb.trophiesJavier;

    const breakdown: GameScoreBreakdown = { ...(lb.breakdown || createDefaultBreakdown()) };
    if (gameKey) {
      const prev = breakdown[gameKey] || createDefaultGameScoreItem();
      breakdown[gameKey] = {
        winsKarla: winner === 'Karla' ? prev.winsKarla + 1 : prev.winsKarla,
        winsJavier: winner === 'Javier' ? prev.winsJavier + 1 : prev.winsJavier,
        pointsKarla: winner === 'Karla' ? prev.pointsKarla + points : prev.pointsKarla,
        pointsJavier: winner === 'Javier' ? prev.pointsJavier + points : prev.pointsJavier,
        trophiesKarla: winner === 'Karla' ? prev.trophiesKarla + trophy : prev.trophiesKarla,
        trophiesJavier: winner === 'Javier' ? prev.trophiesJavier + trophy : prev.trophiesJavier,
      };
    }

    return {
      pointsKarla: nextPointsKarla,
      pointsJavier: nextPointsJavier,
      trophiesKarla: nextTrophiesKarla,
      trophiesJavier: nextTrophiesJavier,
      weekKey: currentWeek,
      breakdown,
      lastWeekSummary: lb.lastWeekSummary || null,
    };
  };

  const addLeaderboardTie = (
    baseState: GamesState,
    gameKey?: keyof GameScoreBreakdown
  ): GamesState['leaderboard'] => {
    const lb = baseState.leaderboard || DEFAULT_GAMES_STATE.leaderboard;
    const currentWeek = getWeeklyResetKey();
    const tiePts = UNIFIED_GAME_REWARDS.POINTS_PER_TIE;

    const breakdown: GameScoreBreakdown = { ...(lb.breakdown || createDefaultBreakdown()) };
    if (gameKey) {
      const prev = breakdown[gameKey] || createDefaultGameScoreItem();
      breakdown[gameKey] = {
        ...prev,
        pointsKarla: prev.pointsKarla + tiePts,
        pointsJavier: prev.pointsJavier + tiePts,
      };
    }

    return {
      pointsKarla: lb.pointsKarla + tiePts,
      pointsJavier: lb.pointsJavier + tiePts,
      trophiesKarla: lb.trophiesKarla,
      trophiesJavier: lb.trophiesJavier,
      weekKey: currentWeek,
      breakdown,
      lastWeekSummary: lb.lastWeekSummary || null,
    };
  };

  // =========================================================================
  // 1. TRES EN RAYA
  // =========================================================================
  const handleNewTicTacToeRound = useCallback(async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const ttt = curr.ticTacToe;
      return {
        ...curr,
        ticTacToe: {
          ...ttt,
          board: Array(9).fill(null),
          winningLine: null,
          winner: null,
          moveOrder: [],
          turn: pickRandomStarter(),
          round: (ttt.round || 1) + 1,
          version: (ttt.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(ttt.updatedAt) || 0) + 1),
        },
      };
    });
  }, [updateAndSyncGames]);

  const handleToggleTicTacToeMode = async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const ttt = curr.ticTacToe;
      return {
        ...curr,
        ticTacToe: {
          ...ttt,
          infiniteMode: !ttt.infiniteMode,
          board: Array(9).fill(null),
          winningLine: null,
          winner: null,
          moveOrder: [],
          turn: pickRandomStarter(),
          version: (ttt.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(ttt.updatedAt) || 0) + 1),
        },
      };
    });
  };

  const prevTttStateRef = useRef<{ round: number; winner: 'Javier' | 'Karla' | 'Empate' | null; wasActive: boolean }>({
    round: gamesState.ticTacToe.round || 1,
    winner: gamesState.ticTacToe.winner || null,
    wasActive: false,
  });

  useEffect(() => {
    const ttt = gamesState.ticTacToe;
    const prev = prevTttStateRef.current;
    const winner = ttt.winner || null;
    const isActive = activeGame === 'tictactoe';

    if (!winner && prev.winner !== null) {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      (winner === 'Karla' || winner === 'Javier') &&
      (prev.winner !== winner || prev.round !== ttt.round)
    ) {
      triggerVictoryCelebration({
        winnerName: winner === 'Karla' ? 'Karlita' : 'Javier',
        gameTitle: 'Tres en Raya',
        pointsEarned: UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        subtitle: 'Tres en línea impecables. ¡Qué gran jugada!',
        color: winner === 'Karla' ? '#9333ea' : '#0284c7',
        onPlayAgain: () => void handleNewTicTacToeRound(),
      });
    }

    prevTttStateRef.current = { round: ttt.round || 1, winner, wasActive: isActive };
  }, [gamesState.ticTacToe.winner, gamesState.ticTacToe.round, activeGame, handleNewTicTacToeRound, triggerVictoryCelebration]);

  const handleTicTacToePress = async (index: number) => {
    const curr = gamesStateRef.current;
    const ttt = curr.ticTacToe;
    if (ttt.board[index] || ttt.winner) return;
    if (ttt.turn !== currentProfile) {
      Alert.alert(
        'Espera tu turno',
        `Ahora le toca mover a ${getDisplayName(ttt.turn)}.`
      );
      return;
    }
    void playGameSound('tap');

    const res = applyTicTacToeMove({
      board: ttt.board,
      moveOrder: ttt.moveOrder || [],
      turn: ttt.turn,
      index,
      infiniteMode: Boolean(ttt.infiniteMode),
    });
    if (!res.valid) return;

    const winner = res.winner;
    const nextScoreKarla = winner === 'Karla' ? ttt.scoreKarla + 1 : ttt.scoreKarla;
    const nextScoreJavier = winner === 'Javier' ? ttt.scoreJavier + 1 : ttt.scoreJavier;

    let nextLeaderboard = curr.leaderboard;
    if (winner === 'Karla' || winner === 'Javier') {
      nextLeaderboard = addLeaderboardReward(
        curr,
        winner,
        UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        'tictactoe'
      );
    } else if (winner === 'Empate') {
      nextLeaderboard = addLeaderboardTie(curr, 'tictactoe');
    }

    await updateAndSyncGames({
      ...curr,
      leaderboard: nextLeaderboard,
      ticTacToe: {
        ...ttt,
        board: res.board,
        winningLine: res.winningLine,
        moveOrder: res.moveOrder,
        turn: res.nextTurn,
        winner,
        scoreKarla: nextScoreKarla,
        scoreJavier: nextScoreJavier,
        version: (ttt.version || 0) + 1,
        updatedAt: Date.now(),
      },
    });
  };

  // =========================================================================
  // 2. SUDOKU
  // =========================================================================
  const handleNewSudokuGame = useCallback(
    async (diff: 'easy' | 'medium' | 'hard') => {
      const fresh = createSudokuSession(diff);
      fallbackSudokuRef.current = fresh;
      setSelectedSudokuCell(null);
      setVictoryCelebration(null);
      await persistSudoku(fresh);
    },
    [persistSudoku]
  );

  // Publicar tablero cooperativo inicial si todavía no existe uno en la nube
  useEffect(() => {
    if (
      activeGame === 'sudoku' &&
      hasLoadedGamesRef.current &&
      !gamesState.sudoku?.session &&
      !isSudokuSyncedRef.current
    ) {
      isSudokuSyncedRef.current = true;
      void persistSudoku(fallbackSudokuRef.current!);
    }
  }, [activeGame, gamesState.sudoku?.session, persistSudoku]);

  const prevSudokuCompletionRef = useRef<{ sessionId?: string; completed: boolean; wasActive: boolean }>({
    sessionId: sudoku.sessionId,
    completed: sudoku.completed,
    wasActive: false,
  });

  useEffect(() => {
    const prev = prevSudokuCompletionRef.current;
    const isActive = activeGame === 'sudoku';
    if (!sudoku.completed && prev.completed) {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      sudoku.completed &&
      (!prev.completed || prev.sessionId !== sudoku.sessionId)
    ) {
      const finisher = sudoku.completedBy || currentProfile;
      triggerVictoryCelebration({
        winnerName: getDisplayName(finisher),
        gameTitle: 'Sudoku Cooperativo',
        pointsEarned: UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        subtitle: 'Completaron juntos todo el tablero con maestría.',
        color: primaryColor,
        onPlayAgain: () => void handleNewSudokuGame(sudoku.difficulty),
      });
    }
    prevSudokuCompletionRef.current = {
      sessionId: sudoku.sessionId,
      completed: sudoku.completed,
      wasActive: isActive,
    };
  }, [
    sudoku.completed,
    sudoku.sessionId,
    sudoku.completedBy,
    sudoku.difficulty,
    activeGame,
    currentProfile,
    getDisplayName,
    primaryColor,
    handleNewSudokuGame,
    triggerVictoryCelebration,
  ]);

  const isSudokuGameOver = sudoku.mistakes >= MAX_SUDOKU_MISTAKES && !sudoku.completed;

  const handleSelectSudokuCell = (r: number, c: number) => {
    setSelectedSudokuCell([r, c]);
    if (!sudoku.fixed[r][c] && !sudoku.completed && sudoku.mistakes < MAX_SUDOKU_MISTAKES) {
      setTimeout(() => {
        sudokuInputRef.current?.focus();
      }, 20);
    }
  };

  const handleSudokuNumberPress = async (num: number) => {
    const latestSudoku = gamesStateRef.current.sudoku?.session || sudoku;
    if (!selectedSudokuCell || latestSudoku.completed || latestSudoku.mistakes >= MAX_SUDOKU_MISTAKES) return;
    const [r, c] = selectedSudokuCell;

    const result = applySudokuDigit({
      session: latestSudoku,
      row: r,
      col: c,
      num,
      isNoteMode,
      player: currentProfile,
    });
    if (!result.changed) return;

    if (result.hitGameOver) {
      void playGameSound('error');
    } else if (result.justCompleted) {
      void playGameSound('victory');
    } else if (result.nextSession.mistakes > latestSudoku.mistakes) {
      void playGameSound('error');
    } else {
      void playGameSound(isNoteMode ? 'tap' : 'success');
    }

    if (result.hitGameOver || result.justCompleted) {
      sudokuInputRef.current?.blur();
    }

    if (result.justCompleted) {
      await updateAndSyncGames((curr) => {
        const prevSess = curr.sudoku?.session;
        const completedSession: SavedSudokuSession = {
          ...result.nextSession,
          updatedAt: Math.max(Date.now(), (Number(prevSess?.updatedAt) || 0) + 1),
          version: Math.max(result.nextSession.version || 0, prevSess?.version || 0) + 1,
        };
        const finalScore = completedSession.score;
        const bestK =
          currentProfile === 'Karla'
            ? Math.max(curr.sudoku.bestScoreKarla, finalScore)
            : curr.sudoku.bestScoreKarla;
        const bestJ =
          currentProfile === 'Javier'
            ? Math.max(curr.sudoku.bestScoreJavier, finalScore)
            : curr.sudoku.bestScoreJavier;
        const nextLb = addLeaderboardReward(
          curr,
          currentProfile,
          UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
          UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
          'sudoku'
        );

        return {
          ...curr,
          leaderboard: nextLb,
          sudoku: {
            bestScoreKarla: bestK,
            bestScoreJavier: bestJ,
            completedCount: (curr.sudoku.completedCount || 0) + 1,
            session: completedSession,
          },
        };
      });
      return;
    }

    await persistSudoku(result.nextSession);
  };

  const handleSudokuHint = async () => {
    const latestSudoku = gamesStateRef.current.sudoku?.session || sudoku;
    if (!selectedSudokuCell || latestSudoku.completed) {
      Alert.alert('Selecciona una casilla', 'Toca una casilla vacía del tablero para revelar su número.');
      return;
    }
    const [r, c] = selectedSudokuCell;
    if (latestSudoku.fixed[r][c] || latestSudoku.board[r][c] === latestSudoku.solution[r][c]) return;

    const val = latestSudoku.solution[r][c];
    const nextBoard = latestSudoku.board.map((row) => [...row]);
    nextBoard[r][c] = val;
    const nextNotes = clearSudokuPeerNotes(latestSudoku.notes, r, c, val);
    const nextPlacedBy = { ...(latestSudoku.placedBy || {}), [`${r}-${c}`]: currentProfile };
    const isComplete = nextBoard.every((row, ri) =>
      row.every((cell, ci) => cell === latestSudoku.solution[ri][ci])
    );

    if (isComplete) {
      sudokuInputRef.current?.blur();
      const mult = latestSudoku.difficulty === 'easy' ? 1 : latestSudoku.difficulty === 'medium' ? 1.5 : 2;
      const bonus = Math.round(500 * mult);
      const finalScore = Math.max(0, latestSudoku.score - 15) + bonus;
      await updateAndSyncGames((curr) => {
        const prevSess = curr.sudoku?.session;
        const completedSession: SavedSudokuSession = {
          ...latestSudoku,
          board: nextBoard,
          notes: nextNotes,
          placedBy: nextPlacedBy,
          score: finalScore,
          completed: true,
          completedBy: currentProfile,
          updatedAt: Math.max(Date.now(), (Number(prevSess?.updatedAt) || 0) + 1),
          version: Math.max(latestSudoku.version || 0, prevSess?.version || 0) + 1,
        };
        const bestK =
          currentProfile === 'Karla'
            ? Math.max(curr.sudoku.bestScoreKarla, finalScore)
            : curr.sudoku.bestScoreKarla;
        const bestJ =
          currentProfile === 'Javier'
            ? Math.max(curr.sudoku.bestScoreJavier, finalScore)
            : curr.sudoku.bestScoreJavier;
        const nextLb = addLeaderboardReward(
          curr,
          currentProfile,
          UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
          UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
          'sudoku'
        );
        return {
          ...curr,
          leaderboard: nextLb,
          sudoku: {
            bestScoreKarla: bestK,
            bestScoreJavier: bestJ,
            completedCount: (curr.sudoku.completedCount || 0) + 1,
            session: completedSession,
          },
        };
      });
      return;
    }

    await persistSudoku({
      ...latestSudoku,
      board: nextBoard,
      notes: nextNotes,
      placedBy: nextPlacedBy,
      score: Math.max(0, latestSudoku.score - 15),
    });
  };

  const remainingDigitsCount = useMemo(() => {
    const counts: Record<number, number> = { 1: 9, 2: 9, 3: 9, 4: 9, 5: 9, 6: 9, 7: 9, 8: 9, 9: 9 };
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const val = sudoku.board[r][c];
        if (val >= 1 && val <= 9 && val === sudoku.solution[r][c]) {
          counts[val] = Math.max(0, counts[val] - 1);
        }
      }
    }
    return counts;
  }, [sudoku.board, sudoku.solution]);

  // =========================================================================
  // 3. AJEDREZ
  // =========================================================================
  const isKingInCheck = useMemo(
    () => isKingCurrentlyInCheck(gamesState.chess.board, gamesState.chess.turn),
    [gamesState.chess.board, gamesState.chess.turn]
  );

  const materialAdvantage = useMemo(
    () => calculateChessMaterialAdvantage(gamesState.chess.board),
    [gamesState.chess.board]
  );

  const validChessTargets = useMemo(() => {
    if (!selectedChessPos) return [];
    return getValidChessMoves(gamesState.chess.board, selectedChessPos[0], selectedChessPos[1]);
  }, [selectedChessPos, gamesState.chess.board]);

  const handleResetChess = useCallback(
    (skipConfirm = false) => {
      const doReset = async () => {
        setSelectedChessPos(null);
        setChessHistory([]);
        setVictoryCelebration(null);
        await updateAndSyncGames((curr) => ({
          ...curr,
          chess: {
            ...curr.chess,
            matchId: createGameUid('chess'),
            board: createInitialChessBoard(),
            turn: Math.random() < 0.5 ? 'w' : 'b',
            capturedByW: [],
            capturedByB: [],
            lastMove: null,
            winner: null,
            moveHistory: [],
            version: (curr.chess.version || 0) + 1,
            updatedAt: Math.max(Date.now(), (Number(curr.chess.updatedAt) || 0) + 1),
          },
        }));
      };

      if (skipConfirm) {
        void doReset();
        return;
      }

      Alert.alert(
        '¿Reiniciar partida de ajedrez?',
        'Se borrará el tablero actual y se comenzará una partida nueva con Blancas (Karlita).',
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Reiniciar', style: 'destructive', onPress: () => void doReset() },
        ]
      );
    },
    [updateAndSyncGames]
  );

  const prevChessStateRef = useRef<{ matchId?: string; winner: 'w' | 'b' | 'draw' | null; wasActive: boolean }>({
    matchId: gamesState.chess.matchId,
    winner: gamesState.chess.winner || null,
    wasActive: false,
  });

  useEffect(() => {
    const chess = gamesState.chess;
    const prev = prevChessStateRef.current;
    const winner = chess.winner || null;
    const isActive = activeGame === 'chess';

    if (!winner && prev.winner !== null) {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      (winner === 'w' || winner === 'b') &&
      (prev.winner !== winner || prev.matchId !== chess.matchId)
    ) {
      triggerVictoryCelebration({
        winnerName: winner === 'w' ? 'Karlita' : 'Javier',
        gameTitle: '¡Jaque Mate en Ajedrez!',
        pointsEarned: UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        subtitle: 'Victoria magistral en el tablero real.',
        color: winner === 'w' ? '#9333ea' : '#0284c7',
        onPlayAgain: () => handleResetChess(true),
      });
    }

    prevChessStateRef.current = { matchId: chess.matchId, winner, wasActive: isActive };
  }, [gamesState.chess.winner, gamesState.chess.matchId, activeGame, handleResetChess, triggerVictoryCelebration]);

  const handleChessCellPress = async (
    r: number,
    c: number,
    promoteTo?: 'q' | 'r' | 'b' | 'n'
  ) => {
    const curr = gamesStateRef.current;
    const chess = curr.chess;
    if (chess.winner) return;

    const myColor = currentProfile === 'Karla' ? 'w' : 'b';
    const clickedPiece = chess.board[r][c];
    if (chess.turn !== myColor) {
      if (clickedPiece || selectedChessPos) {
        setSelectedChessPos(null);
        Alert.alert(
          'Espera tu turno',
          `Es turno de ${getDisplayName(chess.turn === 'w' ? 'Karla' : 'Javier')}.`
        );
      }
      return;
    }

    if (selectedChessPos) {
      const validTargets = getValidChessMoves(chess.board, selectedChessPos[0], selectedChessPos[1]);
      const isValidTarget = validTargets.some(([tr, tc]) => tr === r && tc === c);
      if (isValidTarget) {
        const [sr, sc] = selectedChessPos;
        const movingPiece = chess.board[sr][sc];
        if (!movingPiece) return;

        setChessHistory((prev) => [...prev.slice(-10), chess]);

        const moveRes = applyChessMove({
          board: chess.board,
          from: [sr, sc],
          to: [r, c],
          capturedByW: chess.capturedByW,
          capturedByB: chess.capturedByB,
          moveHistory: chess.moveHistory || [],
          promoteTo,
        });

        const nextBoard = moveRes.nextBoard;
        const nextCapturedW = moveRes.nextCapturedW;
        const nextCapturedB = moveRes.nextCapturedB;
        const nextMoveHistory = moveRes.nextMoveHistory;
        const nextWinner = moveRes.winner;
        const nextWinsKarla = nextWinner === 'w' ? (chess.winsKarla || 0) + 1 : chess.winsKarla || 0;
        const nextWinsJavier = nextWinner === 'b' ? (chess.winsJavier || 0) + 1 : chess.winsJavier || 0;

        let nextLb = curr.leaderboard;
        if (nextWinner === 'w') {
          nextLb = addLeaderboardReward(
            curr,
            'Karla',
            UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'chess'
          );
        } else if (nextWinner === 'b') {
          nextLb = addLeaderboardReward(
            curr,
            'Javier',
            UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'chess'
          );
        }

        setSelectedChessPos(null);
        void playGameSound('chess');
        await updateAndSyncGames({
          ...curr,
          leaderboard: nextLb,
          chess: {
            ...chess,
            matchId: chess.matchId || createGameUid('chess'),
            board: nextBoard,
            turn: chess.turn === 'w' ? 'b' : 'w',
            capturedByW: nextCapturedW,
            capturedByB: nextCapturedB,
            lastMove: { from: [sr, sc], to: [r, c] },
            winner: nextWinner,
            winsKarla: nextWinsKarla,
            winsJavier: nextWinsJavier,
            moveHistory: nextMoveHistory,
            version: (chess.version || 0) + 1,
            updatedAt: Date.now(),
          },
        });
        return;
      }
    }

    if (clickedPiece && clickedPiece.color === chess.turn) {
      setSelectedChessPos([r, c]);
    } else {
      setSelectedChessPos(null);
    }
  };

  const handleUndoChessMove = async () => {
    if (chessHistory.length === 0) return;
    const prevChess = chessHistory[chessHistory.length - 1];
    setChessHistory((h) => h.slice(0, -1));
    setSelectedChessPos(null);
    await updateAndSyncGames((curr) => ({
      ...curr,
      chess: {
        ...prevChess,
        matchId: prevChess.matchId || curr.chess.matchId || createGameUid('chess'),
        version: (curr.chess.version || 0) + 1,
        updatedAt: Date.now(),
      },
    }));
  };

  // =========================================================================
  // 4. EL AHORCADO
  // =========================================================================
  const hangman = gamesState.hangman;
  const wrongGuessesCount = countHangmanWrongGuesses(hangman.word, hangman.guessed);
  const maxWrong = MAX_HANGMAN_WRONG;

  const handleRandomHangmanWord = useCallback(async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const hm = curr.hangman;
      const pick = pickRandomHangmanWord(hm.word);
      return {
        ...curr,
        hangman: {
          ...hm,
          roundId: createGameUid('hm'),
          word: pick.word.toUpperCase(),
          hint: pick.hint,
          category: pick.category,
          author: 'Diccionario',
          isPartnerChallenge: false,
          guessed: [],
          hintUsed: false,
          status: 'playing',
          winner: null,
          version: (hm.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(hm.updatedAt) || 0) + 1),
        },
      };
    });
  }, [updateAndSyncGames]);

  const prevHangmanStateRef = useRef<{ roundId?: string; status: 'playing' | 'won' | 'lost'; wasActive: boolean }>({
    roundId: hangman.roundId,
    status: hangman.status,
    wasActive: false,
  });

  useEffect(() => {
    const prev = prevHangmanStateRef.current;
    const isActive = activeGame === 'hangman';
    if (hangman.status === 'playing' && (prev.status !== 'playing' || prev.roundId !== hangman.roundId)) {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      hangman.status === 'won' &&
      (prev.status !== 'won' || prev.roundId !== hangman.roundId)
    ) {
      const winnerProfile = hangman.winner || currentProfile;
      const winnerLabel = getDisplayName(winnerProfile);
      triggerVictoryCelebration({
        winnerName: winnerLabel,
        gameTitle: '¡Palabra Descifrada!',
        pointsEarned: UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        subtitle:
          winnerProfile === currentProfile
            ? `Adivinaste "${hangman.word}" y sumaron racha de ${hangman.streak || 1}.`
            : `${winnerLabel} adivinó "${hangman.word}" (racha de ${hangman.streak || 1}).`,
        color: primaryColor,
        onPlayAgain: () => void handleRandomHangmanWord(),
      });
    }
    prevHangmanStateRef.current = {
      roundId: hangman.roundId,
      status: hangman.status,
      wasActive: isActive,
    };
  }, [
    hangman.status,
    hangman.winner,
    hangman.roundId,
    hangman.word,
    hangman.streak,
    activeGame,
    currentProfile,
    getDisplayName,
    primaryColor,
    handleRandomHangmanWord,
    triggerVictoryCelebration,
  ]);

  const handleRevealHangmanLetter = async () => {
    const curr = gamesStateRef.current;
    const hm = curr.hangman;
    if (hm.status !== 'playing' || hm.hintUsed) return;
    const unguessedLetters = Array.from(
      new Set(
        hm.word
          .split('')
          .filter((ch) => ch !== ' ' && !hm.guessed.includes(ch))
      )
    );
    if (unguessedLetters.length === 0) return;

    const pick = unguessedLetters[Math.floor(Math.random() * unguessedLetters.length)];
    const evalRes = evaluateHangmanGuess({
      word: hm.word,
      guessed: hm.guessed,
      letter: pick,
      streak: hm.streak || 0,
      scoreKarla: hm.scoreKarla || 0,
      scoreJavier: hm.scoreJavier || 0,
      player: currentProfile,
    });

    const nextLb =
      evalRes.status === 'won'
        ? addLeaderboardReward(
            curr,
            currentProfile,
            UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'hangman'
          )
        : curr.leaderboard;

    await updateAndSyncGames({
      ...curr,
      leaderboard: nextLb,
      hangman: {
        ...hm,
        roundId: hm.roundId || createGameUid('hm'),
        guessed: evalRes.nextGuessed,
        hintUsed: true,
        status: evalRes.status,
        winner: evalRes.winner,
        scoreKarla: evalRes.scoreKarla,
        scoreJavier: evalRes.scoreJavier,
        streak: evalRes.streak,
        version: (hm.version || 0) + 1,
        updatedAt: Date.now(),
      },
    });
  };

  const handleGuessLetter = async (letter: string) => {
    const curr = gamesStateRef.current;
    const hm = curr.hangman;
    if (hm.status !== 'playing' || hm.guessed.includes(letter)) return;

    const evalRes = evaluateHangmanGuess({
      word: hm.word,
      guessed: hm.guessed,
      letter,
      streak: hm.streak || 0,
      scoreKarla: hm.scoreKarla || 0,
      scoreJavier: hm.scoreJavier || 0,
      player: currentProfile,
    });
    void playGameSound(hm.word.includes(letter) ? 'success' : 'error');

    const nextLb =
      evalRes.status === 'won'
        ? addLeaderboardReward(
            curr,
            currentProfile,
            UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'hangman'
          )
        : curr.leaderboard;

    await updateAndSyncGames({
      ...curr,
      leaderboard: nextLb,
      hangman: {
        ...hm,
        roundId: hm.roundId || createGameUid('hm'),
        guessed: evalRes.nextGuessed,
        status: evalRes.status,
        winner: evalRes.winner,
        scoreKarla: evalRes.scoreKarla,
        scoreJavier: evalRes.scoreJavier,
        streak: evalRes.streak,
        version: (hm.version || 0) + 1,
        updatedAt: Date.now(),
      },
    });
  };

  const handleSaveCustomHangman = async () => {
    const cleaned = sanitizeCustomHangmanWord(customWordInput);

    if (cleaned.length < 2) {
      Alert.alert('Palabra muy corta', 'Escribe una palabra de al menos 2 letras.');
      return;
    }

    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const hm = curr.hangman;
      return {
        ...curr,
        hangman: {
          ...hm,
          roundId: createGameUid('hm'),
          word: cleaned,
          hint: customHintInput.trim() || 'Reto especial de tu pareja',
          category: customCatInput.trim() || 'Reto de Pareja',
          author: getDisplayName(currentProfile),
          isPartnerChallenge: true,
          guessed: [],
          hintUsed: false,
          status: 'playing',
          winner: null,
          version: (hm.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(hm.updatedAt) || 0) + 1),
        },
      };
    });

    setCustomWordInput('');
    setCustomHintInput('');
    setIsCustomWordModalOpen(false);
  };

  // =========================================================================
  // 5. BATTLESHIP PRO 10x10 (BATALLA NAVAL DE MESA CON INVITACIÓN Y DESPLIEGUE)
  // =========================================================================
  const bs = gamesState.battleship || DEFAULT_GAMES_STATE.battleship;

  useEffect(() => {
    if (bs.phase === 'setup') {
      setLocalSetupFleet(currentProfile === 'Karla' ? bs.fleetKarla : bs.fleetJavier);
    } else {
      setLocalSetupFleet(null);
    }
  }, [bs.phase, currentProfile, bs.fleetKarla, bs.fleetJavier]);

  const prevBsStateRef = useRef<{ matchId?: string; winner: 'Karla' | 'Javier' | null; wasActive: boolean }>({
    matchId: bs.matchId,
    winner: bs.winner || null,
    wasActive: false,
  });

  useEffect(() => {
    const prev = prevBsStateRef.current;
    const currentWinner = bs.winner || null;
    const isActive = activeGame === 'battleship';

    if (!currentWinner && prev.winner !== null) {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      currentWinner &&
      (prev.winner === null || prev.matchId !== bs.matchId)
    ) {
      const didIWin = currentWinner === currentProfile;
      triggerVictoryCelebration({
        winnerName: getDisplayName(currentWinner),
        gameTitle: didIWin ? '¡Flota Enemiga Hundida!' : '¡Fin de la Batalla Naval!',
        pointsEarned: didIWin ? UNIFIED_GAME_REWARDS.POINTS_PER_WIN : 0,
        subtitle: didIWin
          ? 'Destruiste los 5 buques de guerra en el radar 10x10.'
          : `${getDisplayName(currentWinner)} hundió toda tu flota. Puedes volver al tablero para ver dónde estaban sus barcos.`,
        color: currentWinner === 'Karla' ? '#9333ea' : '#0284c7',
        onPlayAgain: () => void handleResetBattleship(),
      });
    }
    prevBsStateRef.current = { matchId: bs.matchId, winner: currentWinner, wasActive: isActive };
  }, [bs.winner, bs.matchId, activeGame, currentProfile, getDisplayName, triggerVictoryCelebration]);

  // 1) Enviar invitación de partida en vivo
  const handleSendBattleshipInvite = async () => {
    setVictoryCelebration(null);
    const freshK = createRandomBattleshipFleet();
    const freshJ = createRandomBattleshipFleet();
    setLocalSetupFleet(currentProfile === 'Karla' ? freshK : freshJ);
    await updateAndSyncGames((curr) => {
      const currBs = curr.battleship;
      return {
        ...curr,
        battleship: {
          ...currBs,
          matchId: createGameUid('bs'),
          phase: 'invited',
          invitedBy: currentProfile,
          lastUpdatedBy: currentProfile,
          readyKarla: false,
          readyJavier: false,
          fleetKarla: freshK,
          fleetJavier: freshJ,
          shotsByKarla: [],
          shotsByJavier: [],
          turn: pickRandomStarter(),
          lastShot: null,
          winner: null,
          version: (currBs.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(currBs.updatedAt) || 0) + 1),
        },
      };
    });
  };

  // 2) Aceptar la invitación e ir a la fase de acomodar barcos en 10x10
  const handleAcceptBattleshipInvite = async () => {
    setVictoryCelebration(null);
    const latestBs = gamesStateRef.current.battleship;
    setLocalSetupFleet(currentProfile === 'Karla' ? latestBs.fleetKarla : latestBs.fleetJavier);
    await updateAndSyncGames((curr) => {
      const currBs = curr.battleship;
      return {
        ...curr,
        battleship: {
          ...currBs,
          matchId: currBs.matchId || createGameUid('bs'),
          phase: 'setup',
          lastUpdatedBy: currentProfile,
          readyKarla: false,
          readyJavier: false,
          shotsByKarla: [],
          shotsByJavier: [],
          lastShot: null,
          winner: null,
          version: (currBs.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(currBs.updatedAt) || 0) + 1),
        },
      };
    });
  };

  // 3) Confirmar "¡Flota Lista!" o desbloquear para modificar flota y pasar a batalla cuando ambos estén listos
  const handleConfirmFleetReady = async (fleetToSave?: BattleshipShip[], readyState = true) => {
    const isK = currentProfile === 'Karla';
    await updateAndSyncGames((curr) => {
      const currBs = curr.battleship;
      const latestMyFleet = isK ? currBs.fleetKarla : currBs.fleetJavier;
      const myFleetToPersist =
        fleetToSave && fleetToSave.length === 5
          ? fleetToSave
          : localSetupFleet && localSetupFleet.length === 5
          ? localSetupFleet
          : latestMyFleet;

      const nextReadyK = isK ? readyState : currBs.readyKarla;
      const nextReadyJ = !isK ? readyState : currBs.readyJavier;
      const bothReady = nextReadyK && nextReadyJ;

      return {
        ...curr,
        battleship: {
          ...currBs,
          matchId: currBs.matchId || createGameUid('bs'),
          phase: bothReady ? 'battle' : 'setup',
          lastUpdatedBy: currentProfile,
          readyKarla: nextReadyK,
          readyJavier: nextReadyJ,
          fleetKarla: isK ? myFleetToPersist : currBs.fleetKarla,
          fleetJavier: !isK ? myFleetToPersist : currBs.fleetJavier,
          version: (currBs.version || 0) + 1,
          updatedAt: Date.now(),
        },
      };
    });
  };

  // 4) Reiniciar a nueva sala de preparación 10x10
  const handleResetBattleship = async () => {
    setVictoryCelebration(null);
    const freshK = createRandomBattleshipFleet();
    const freshJ = createRandomBattleshipFleet();
    setLocalSetupFleet(currentProfile === 'Karla' ? freshK : freshJ);
    await updateAndSyncGames((curr) => {
      const currBs = curr.battleship;
      return {
        ...curr,
        battleship: {
          ...currBs,
          matchId: createGameUid('bs'),
          phase: 'setup',
          invitedBy: currentProfile,
          lastUpdatedBy: currentProfile,
          readyKarla: false,
          readyJavier: false,
          fleetKarla: freshK,
          fleetJavier: freshJ,
          shotsByKarla: [],
          shotsByJavier: [],
          turn: pickRandomStarter(),
          lastShot: null,
          winner: null,
          version: (currBs.version || 0) + 1,
          updatedAt: Math.max(Date.now(), (Number(currBs.updatedAt) || 0) + 1),
        },
      };
    });
  };

  // 5) Disparar proyectil en cuadrícula 10x10 sin retardo muerto
  const handleBattleshipFire = async (cellIdx: number) => {
    const startBs = gamesStateRef.current.battleship;
    if (startBs.winner || startBs.phase !== 'battle' || isFiringBattleshipRef.current) return;

    if (startBs.turn !== currentProfile) {
      Alert.alert(
        `Turno de ${getDisplayName(startBs.turn)}`,
        `Espera a que ${getDisplayName(startBs.turn)} realice su disparo naval.`
      );
      return;
    }

    const shooter = currentProfile;
    const isShooterKarla = shooter === 'Karla';
    const currentShots = isShooterKarla ? startBs.shotsByKarla : startBs.shotsByJavier;
    const firingMatchId = startBs.matchId;

    if (currentShots.includes(cellIdx)) return;

    isFiringBattleshipRef.current = true;
    try {
      await updateAndSyncGames((latestState) => {
        const latestBs = latestState.battleship;
        if (latestBs.phase !== 'battle' || latestBs.matchId !== firingMatchId || latestBs.winner) {
          return latestState;
        }

        const latestShots = isShooterKarla ? latestBs.shotsByKarla : latestBs.shotsByJavier;
        const latestTargetFleet = isShooterKarla ? latestBs.fleetJavier : latestBs.fleetKarla;
        const shotRes = applyBattleshipShot({
          shooter,
          cellIdx,
          currentShots: latestShots,
          targetFleet: latestTargetFleet,
        });
        if (!shotRes.valid) {
          return latestState;
        }
        void playGameSound(shotRes.isHit ? 'hit' : 'splash');

        const nextWinner: 'Karla' | 'Javier' | null = shotRes.allEnemySunk ? shooter : null;

        let nextLb = latestState.leaderboard;
        if (nextWinner) {
          nextLb = addLeaderboardReward(
            latestState,
            nextWinner,
            UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'battleship'
          );
        }

        return {
          ...latestState,
          leaderboard: nextLb,
          battleship: {
            ...latestBs,
            matchId: latestBs.matchId || createGameUid('bs'),
            lastUpdatedBy: shooter,
            phase: nextWinner ? 'finished' : 'battle',
            shotsByKarla: isShooterKarla ? shotRes.nextShots : latestBs.shotsByKarla,
            shotsByJavier: !isShooterKarla ? shotRes.nextShots : latestBs.shotsByJavier,
            turn: shotRes.nextTurn,
            lastShot: {
              shooter,
              cell: cellIdx,
              hit: shotRes.isHit,
              sunkShipName: shotRes.sunkShipName,
            },
            winner: nextWinner,
            winsKarla: nextWinner === 'Karla' ? (latestBs.winsKarla || 0) + 1 : latestBs.winsKarla || 0,
            winsJavier: nextWinner === 'Javier' ? (latestBs.winsJavier || 0) + 1 : latestBs.winsJavier || 0,
            version: (latestBs.version || 0) + 1,
            updatedAt: Date.now(),
          },
        };
      });
    } finally {
      isFiringBattleshipRef.current = false;
    }
  };

  const lb = gamesState.leaderboard || DEFAULT_GAMES_STATE.leaderboard;

  const handleUpdateDrawGuessState = useCallback(
    async (nextDg: any) => {
      await updateAndSyncGames((curr) => {
        const currentVersion = curr.drawGuess?.version || 0;
        return {
          ...curr,
          drawGuess: {
            ...nextDg,
            version: Math.max(nextDg?.version || 0, currentVersion + 1),
          },
        };
      });
    },
    [updateAndSyncGames]
  );

  const handleDrawGuessReward = useCallback(
    async (winner: 'Karla' | 'Javier' | 'Empate', points: number) => {
      await updateAndSyncGames((curr) => {
        let nextLb: GamesState['leaderboard'];
        if (winner === 'Empate') {
          nextLb = addLeaderboardTie(curr, 'drawguess');
        } else {
          nextLb = addLeaderboardReward(
            curr,
            winner,
            points,
            UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
            'drawguess'
          );
        }
        return {
          ...curr,
          leaderboard: nextLb,
        };
      });
    },
    [updateAndSyncGames]
  );

  const handleResetDrawGuess = useCallback(async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const currentVersion = curr.drawGuess?.version || 0;
      const firstDrawer = pickRandomStarter();
      const nextDg: GamesState['drawGuess'] = {
        ...DEFAULT_GAMES_STATE.drawGuess,
        phase: 'choosing_word',
        currentRound: 1,
        drawer: firstDrawer,
        guesser: firstDrawer === 'Karla' ? 'Javier' : 'Karla',
        wordChoices: null,
        selectedWord: null,
        drawerWord: null,
        strokes: [],
        strokesUpdatedAt: Date.now(),
        attempts: [],
        revealedIndices: [],
        usedHint: false,
        scoreKarla: 0,
        scoreJavier: 0,
        guesserScoreKarla: 0,
        guesserScoreJavier: 0,
        correctGuessesKarla: 0,
        correctGuessesJavier: 0,
        roundsHistory: [],
        updatedAt: Date.now(),
        version: currentVersion + 1,
      };
      return {
        ...curr,
        drawGuess: nextDg,
      };
    });
  }, [updateAndSyncGames]);

  // =========================================================================
  // 7. DOMINÓ CLÁSICO (DUELO DE 28 FICHAS)
  // =========================================================================
  const handleResetDomino = useCallback(async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const winsK = curr.domino?.winsKarla || 0;
      const winsJ = curr.domino?.winsJavier || 0;
      const prevScoreK = curr.domino?.scoreKarla || 0;
      const prevScoreJ = curr.domino?.scoreJavier || 0;
      // Reiniciar acumulado si alguno ya alcanzó la meta de 100 puntos
      const resetScores = prevScoreK >= DOMINO_TARGET_SCORE || prevScoreJ >= DOMINO_TARGET_SCORE;
      const currentVersion = curr.domino?.version || 0;
      const customNames = {
        Karla: getDisplayName('Karla'),
        Javier: getDisplayName('Javier'),
      };
      // Comienza quien tenga el doble más alto (regla oficial de dominó)
      const nextDom = startNewDominoGame(undefined, customNames);
      return {
        ...curr,
        domino: {
          ...nextDom,
          winsKarla: winsK,
          winsJavier: winsJ,
          scoreKarla: resetScores ? 0 : prevScoreK,
          scoreJavier: resetScores ? 0 : prevScoreJ,
          updatedAt: Math.max(Date.now(), (Number(curr.domino?.updatedAt) || 0) + 1),
          version: currentVersion + 1,
        },
      };
    });
  }, [getDisplayName, updateAndSyncGames]);

  const prevDominoStateRef = useRef<{ phase?: DominoState['phase']; winner?: UserProfile | 'Empate' | null; wasActive: boolean }>({
    phase: gamesState.domino?.phase,
    winner: gamesState.domino?.winner || null,
    wasActive: false,
  });

  useEffect(() => {
    const dom = gamesState.domino;
    const prev = prevDominoStateRef.current;
    if (!dom) return;
    const isActive = activeGame === 'domino';

    if ((dom.phase === 'playing' || dom.phase === 'picking') && prev.phase === 'round_over') {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      dom.phase === 'round_over' &&
      dom.winner &&
      prev.phase !== 'round_over'
    ) {
      const winnerProfile = dom.winner === 'Empate' ? null : dom.winner;
      triggerVictoryCelebration({
        winnerName: winnerProfile ? getDisplayName(winnerProfile) : '¡Empate!',
        gameTitle: winnerProfile ? '¡Dominó!' : '¡Juego Trancado!',
        pointsEarned: winnerProfile
          ? UNIFIED_GAME_REWARDS.POINTS_PER_WIN
          : UNIFIED_GAME_REWARDS.POINTS_PER_TIE,
        subtitle:
          dom.lastAction ||
          (winnerProfile
            ? `${getDisplayName(winnerProfile)} ganó la ronda de dominó.`
            : 'La mesa se cerró en empate.'),
        color: '#6366f1',
        onPlayAgain: () => void handleResetDomino(),
      });
    }

    prevDominoStateRef.current = { phase: dom.phase, winner: dom.winner || null, wasActive: isActive };
  }, [
    gamesState.domino?.phase,
    gamesState.domino?.winner,
    gamesState.domino?.lastAction,
    activeGame,
    getDisplayName,
    handleResetDomino,
    triggerVictoryCelebration,
  ]);

  const handlePickInitialDominoTile = async (tileIndex: number) => {
    const customNames = {
      Karla: getDisplayName('Karla'),
      Javier: getDisplayName('Javier'),
    };
    await updateAndSyncGames((curr) => {
      const dom = curr.domino;
      if (!dom || dom.phase !== 'picking') return curr;
      const nextDom = pickInitialDominoTile(dom, currentProfile, tileIndex, customNames);
      if (!nextDom) return curr;
      void playGameSound('domino');
      return {
        ...curr,
        domino: {
          ...nextDom,
          updatedAt: Math.max(Date.now(), (Number(dom.updatedAt) || 0) + 1),
        },
      };
    });
  };

  const handlePlayDominoTile = async (tile: DominoTile, side: 'left' | 'right') => {
    const curr = gamesStateRef.current;
    const dom = curr.domino;
    if (!dom || dom.turn !== currentProfile || dom.phase !== 'playing') return;

    const myHand = currentProfile === 'Karla' ? dom.handKarla : dom.handJavier;
    if (!myHand.some((t) => t.id === tile.id)) return;

    const playCheck = canPlayTile(tile, dom.openLeft, dom.openRight);
    if (side === 'left' && !playCheck.canPlayLeft) return;
    if (side === 'right' && !playCheck.canPlayRight) return;

    const result = placeTileOnBoard(dom.board, tile, side, dom.openLeft, dom.openRight);
    if (!result.isValid) return;
    void playGameSound('domino');

    const nextHandKarla =
      currentProfile === 'Karla' ? dom.handKarla.filter((t) => t.id !== tile.id) : dom.handKarla;
    const nextHandJavier =
      currentProfile === 'Javier' ? dom.handJavier.filter((t) => t.id !== tile.id) : dom.handJavier;

    const currentHandAfter = currentProfile === 'Karla' ? nextHandKarla : nextHandJavier;
    const opponentHandAfter = currentProfile === 'Karla' ? nextHandJavier : nextHandKarla;
    let nextPhase: DominoState['phase'] = dom.phase;
    let nextWinner = dom.winner;
    let nextWinsKarla = dom.winsKarla || 0;
    let nextWinsJavier = dom.winsJavier || 0;
    let nextScoreKarla = dom.scoreKarla || 0;
    let nextScoreJavier = dom.scoreJavier || 0;
    let nextLeaderboard = curr.leaderboard;
    let actionLabel = `${getDisplayName(currentProfile)} colocó ${tile.left}-${tile.right}`;

    if (currentHandAfter.length === 0) {
      nextPhase = 'round_over';
      nextWinner = currentProfile;
      const roundPips = calculateHandPips(opponentHandAfter);
      if (currentProfile === 'Karla') {
        nextWinsKarla++;
        nextScoreKarla += roundPips;
      } else {
        nextWinsJavier++;
        nextScoreJavier += roundPips;
      }

      nextLeaderboard = addLeaderboardReward(
        curr,
        currentProfile,
        UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        'domino'
      );
      actionLabel = `${getDisplayName(currentProfile)} colocó su última ficha (+${roundPips} pts).`;
    }

    const nextTurn: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';

    await updateAndSyncGames({
      ...curr,
      leaderboard: nextLeaderboard,
      domino: {
        ...dom,
        phase: nextPhase,
        board: result.nextBoard,
        openLeft: result.nextOpenLeft,
        openRight: result.nextOpenRight,
        handKarla: nextHandKarla,
        handJavier: nextHandJavier,
        turn: nextTurn,
        winner: nextWinner,
        winsKarla: nextWinsKarla,
        winsJavier: nextWinsJavier,
        scoreKarla: nextScoreKarla,
        scoreJavier: nextScoreJavier,
        consecutivePasses: 0,
        lastAction: actionLabel,
        updatedAt: Date.now(),
        version: (dom.version || 0) + 1,
      },
    });
  };

  const handleDrawDominoBoneyard = async () => {
    const curr = gamesStateRef.current;
    const dom = curr.domino;
    if (!dom || dom.turn !== currentProfile || dom.phase !== 'playing' || dom.boneyard.length === 0) return;

    // Validar que el jugador no tenga jugadas válidas antes de robar del pozo
    const myHand = currentProfile === 'Karla' ? dom.handKarla : dom.handJavier;
    if (getPlayableTiles(myHand, dom.openLeft, dom.openRight).length > 0) return;

    const nextBoneyard = [...dom.boneyard];
    const drawnTile = nextBoneyard.pop()!;
    void playGameSound('domino');

    const nextHandKarla =
      currentProfile === 'Karla' ? [...dom.handKarla, drawnTile] : dom.handKarla;
    const nextHandJavier =
      currentProfile === 'Javier' ? [...dom.handJavier, drawnTile] : dom.handJavier;

    await updateAndSyncGames({
      ...curr,
      domino: {
        ...dom,
        boneyard: nextBoneyard,
        handKarla: nextHandKarla,
        handJavier: nextHandJavier,
        lastAction: `${getDisplayName(currentProfile)} robó una ficha del pozo`,
        updatedAt: Date.now(),
        version: (dom.version || 0) + 1,
      },
    });
  };

  const handlePassDominoTurn = async () => {
    const curr = gamesStateRef.current;
    const dom = curr.domino;
    if (!dom || dom.turn !== currentProfile || dom.phase !== 'playing') return;

    // Validar que el pozo esté vacío y no tenga jugadas antes de pasar
    const myHand = currentProfile === 'Karla' ? dom.handKarla : dom.handJavier;
    if (dom.boneyard.length > 0 || getPlayableTiles(myHand, dom.openLeft, dom.openRight).length > 0) {
      return;
    }

    const consecutive = (dom.consecutivePasses || 0) + 1;
    const nextTurn: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';

    if (consecutive >= 2) {
      const pipsKarla = calculateHandPips(dom.handKarla);
      const pipsJavier = calculateHandPips(dom.handJavier);

      let winner: UserProfile | 'Empate' = 'Empate';
      let nextLeaderboard = curr.leaderboard;
      let nextWinsK = dom.winsKarla || 0;
      let nextWinsJ = dom.winsJavier || 0;
      let nextScoreK = dom.scoreKarla || 0;
      let nextScoreJ = dom.scoreJavier || 0;

      if (pipsKarla < pipsJavier) {
        winner = 'Karla';
        nextWinsK++;
        nextScoreK += pipsJavier;
        nextLeaderboard = addLeaderboardReward(
          curr,
          'Karla',
          UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
          UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
          'domino'
        );
      } else if (pipsJavier < pipsKarla) {
        winner = 'Javier';
        nextWinsJ++;
        nextScoreJ += pipsKarla;
        nextLeaderboard = addLeaderboardReward(
          curr,
          'Javier',
          UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
          UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
          'domino'
        );
      } else {
        winner = 'Empate';
        nextLeaderboard = addLeaderboardTie(curr, 'domino');
      }

      await updateAndSyncGames({
        ...curr,
        leaderboard: nextLeaderboard,
        domino: {
          ...dom,
          phase: 'round_over',
          winner,
          winsKarla: nextWinsK,
          winsJavier: nextWinsJ,
          scoreKarla: nextScoreK,
          scoreJavier: nextScoreJ,
          consecutivePasses: consecutive,
          lastAction: `¡Tranca! ${getDisplayName('Karla')}: ${pipsKarla} pts vs ${getDisplayName('Javier')}: ${pipsJavier} pts.`,
          updatedAt: Date.now(),
          version: (dom.version || 0) + 1,
        },
      });
      return;
    }

    await updateAndSyncGames({
      ...curr,
      domino: {
        ...dom,
        turn: nextTurn,
        consecutivePasses: consecutive,
        lastAction: `${getDisplayName(currentProfile)} pasó turno`,
        updatedAt: Date.now(),
        version: (dom.version || 0) + 1,
      },
    });
  };

  // =========================================================================
  // 8. UNO (JUEGO DE CARTAS EN PAREJA)
  // =========================================================================
  const handleResetUno = useCallback(async () => {
    setVictoryCelebration(null);
    await updateAndSyncGames((curr) => {
      const winsK = curr.uno?.winsKarla || 0;
      const winsJ = curr.uno?.winsJavier || 0;
      const prevScoreK = curr.uno?.scoreKarla || 0;
      const prevScoreJ = curr.uno?.scoreJavier || 0;
      const resetScores = prevScoreK >= UNO_TARGET_SCORE || prevScoreJ >= UNO_TARGET_SCORE;
      const currentVersion = curr.uno?.version || 0;
      const starter: UserProfile = pickRandomStarter();
      const customNames = {
        Karla: getDisplayName('Karla'),
        Javier: getDisplayName('Javier'),
      };
      const nextUno = startNewUnoGame(starter, customNames);
      return {
        ...curr,
        uno: {
          ...nextUno,
          winsKarla: winsK,
          winsJavier: winsJ,
          scoreKarla: resetScores ? 0 : prevScoreK,
          scoreJavier: resetScores ? 0 : prevScoreJ,
          updatedAt: Math.max(Date.now(), (Number(curr.uno?.updatedAt) || 0) + 1),
          version: currentVersion + 1,
        },
      };
    });
  }, [getDisplayName, updateAndSyncGames]);

  const prevUnoStateRef = useRef<{ phase?: UnoState['phase']; winner?: UserProfile | null; wasActive: boolean }>({
    phase: gamesState.uno?.phase,
    winner: gamesState.uno?.winner || null,
    wasActive: false,
  });

  useEffect(() => {
    const un = gamesState.uno;
    const prev = prevUnoStateRef.current;
    if (!un) return;
    const isActive = activeGame === 'uno';

    if (un.phase === 'playing' && prev.phase === 'round_over') {
      setVictoryCelebration(null);
    } else if (
      hasLoadedGamesRef.current &&
      isActive &&
      prev.wasActive &&
      un.phase === 'round_over' &&
      un.winner &&
      prev.phase !== 'round_over'
    ) {
      triggerVictoryCelebration({
        winnerName: getDisplayName(un.winner),
        gameTitle: '¡VICTORIA EN UNO!',
        pointsEarned: UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        subtitle: un.lastAction || `¡${getDisplayName(un.winner)} se quedó sin cartas!`,
        color: '#ef4444',
        onPlayAgain: () => void handleResetUno(),
      });
    }

    prevUnoStateRef.current = { phase: un.phase, winner: un.winner || null, wasActive: isActive };
  }, [
    gamesState.uno?.phase,
    gamesState.uno?.winner,
    gamesState.uno?.lastAction,
    activeGame,
    getDisplayName,
    handleResetUno,
    triggerVictoryCelebration,
  ]);

  const handlePlayUnoCard = async (
    card: UnoCard,
    chosenColor?: 'red' | 'yellow' | 'green' | 'blue'
  ) => {
    const curr = gamesStateRef.current;
    const un = curr.uno;
    if (!un || un.turn !== currentProfile || un.phase !== 'playing') return;

    const myHand = currentProfile === 'Karla' ? un.handKarla : un.handJavier;
    if (!canPlayUnoCard(card, un.currentCard, un.currentColor, myHand)) return;
    void playGameSound('card');

    const customNames = {
      Karla: getDisplayName('Karla'),
      Javier: getDisplayName('Javier'),
    };
    const effect = processCardEffect(un, card, chosenColor, customNames);

    const currentHandAfter =
      currentProfile === 'Karla' ? effect.nextHandKarla : effect.nextHandJavier;
    const opponentHandAfter =
      currentProfile === 'Karla' ? effect.nextHandJavier : effect.nextHandKarla;
    let nextPhase: UnoState['phase'] = un.phase;
    let nextWinner = un.winner;
    let nextWinsKarla = un.winsKarla || 0;
    let nextWinsJavier = un.winsJavier || 0;
    let nextScoreKarla = un.scoreKarla || 0;
    let nextScoreJavier = un.scoreJavier || 0;
    let nextLeaderboard = curr.leaderboard;
    let finalActionMessage = effect.actionMessage;

    if (currentHandAfter.length === 0) {
      nextPhase = 'round_over';
      nextWinner = currentProfile;
      const roundPoints = calculateUnoHandPoints(opponentHandAfter);
      if (currentProfile === 'Karla') {
        nextWinsKarla++;
        nextScoreKarla += roundPoints;
      } else {
        nextWinsJavier++;
        nextScoreJavier += roundPoints;
      }

      nextLeaderboard = addLeaderboardReward(
        curr,
        currentProfile,
        UNIFIED_GAME_REWARDS.POINTS_PER_WIN,
        UNIFIED_GAME_REWARDS.TROPHIES_PER_WIN,
        'uno'
      );
      finalActionMessage = `¡${getDisplayName(currentProfile)} se quedó sin cartas (+${roundPoints} pts de mano rival)!`;
    }

    await updateAndSyncGames({
      ...curr,
      leaderboard: nextLeaderboard,
      uno: {
        ...un,
        phase: nextPhase,
        deck: effect.nextDeck,
        discardPile: effect.nextDiscardPile,
        currentCard: card,
        currentColor: effect.nextCurrentColor,
        handKarla: effect.nextHandKarla,
        handJavier: effect.nextHandJavier,
        turn: effect.nextTurn,
        hasDrawnThisTurn: false,
        calledUnoKarla: effect.nextCalledUnoKarla,
        calledUnoJavier: effect.nextCalledUnoJavier,
        winner: nextWinner,
        winsKarla: nextWinsKarla,
        winsJavier: nextWinsJavier,
        scoreKarla: nextScoreKarla,
        scoreJavier: nextScoreJavier,
        lastAction: finalActionMessage,
        updatedAt: Date.now(),
        version: (un.version || 0) + 1,
      },
    });
  };

  const handleDrawUnoCard = async () => {
    const curr = gamesStateRef.current;
    const un = curr.uno;
    if (!un || un.turn !== currentProfile || un.phase !== 'playing') return;

    // Si ya tiene una carta jugable en mano, debe tirarla en lugar de seguir comiendo
    const currentHand = currentProfile === 'Karla' ? un.handKarla : un.handJavier;
    if (getPlayableUnoCards(currentHand, un.currentCard, un.currentColor).length > 0) return;

    const drawResult = drawCardsWithRecycle(un.deck, un.discardPile, un.currentCard, 1);
    if (drawResult.drawn.length === 0) return;
    void playGameSound('card');

    const drawnCard = drawResult.drawn[0];
    const nextHandKarla =
      currentProfile === 'Karla' ? [...un.handKarla, drawnCard] : un.handKarla;
    const nextHandJavier =
      currentProfile === 'Javier' ? [...un.handJavier, drawnCard] : un.handJavier;

    const myNextHand = currentProfile === 'Karla' ? nextHandKarla : nextHandJavier;
    const canPlayDrawn = canPlayUnoCard(drawnCard, un.currentCard, un.currentColor, myNextHand);

    await updateAndSyncGames({
      ...curr,
      uno: {
        ...un,
        deck: drawResult.nextDeck,
        discardPile: drawResult.nextDiscardPile,
        handKarla: nextHandKarla,
        handJavier: nextHandJavier,
        // Mantiene siempre el turno hasta que le toque una carta que pueda tirar
        turn: currentProfile,
        hasDrawnThisTurn: true,
        calledUnoKarla: nextHandKarla.length <= 1 ? un.calledUnoKarla : false,
        calledUnoJavier: nextHandJavier.length <= 1 ? un.calledUnoJavier : false,
        lastAction: canPlayDrawn
          ? `${getDisplayName(currentProfile)} comió 1 carta y ya puede tirar`
          : `${getDisplayName(currentProfile)} comió 1 carta`,
        updatedAt: Date.now(),
        version: (un.version || 0) + 1,
      },
    });
  };

  const handlePassUnoTurn = async () => {
    const curr = gamesStateRef.current;
    const un = curr.uno;
    if (!un || un.turn !== currentProfile || un.phase !== 'playing') return;

    // Solo permitir pasar si no tiene jugadas válidas y ya no quedan cartas en mazo ni descarte
    const currentHand = currentProfile === 'Karla' ? un.handKarla : un.handJavier;
    const hasPlayable = getPlayableUnoCards(currentHand, un.currentCard, un.currentColor).length > 0;
    const hasCardsToDraw = un.deck.length > 0 || un.discardPile.length > 0;
    if (hasPlayable || hasCardsToDraw) return;

    const nextTurn: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';
    await updateAndSyncGames({
      ...curr,
      uno: {
        ...un,
        turn: nextTurn,
        hasDrawnThisTurn: false,
        lastAction: `${getDisplayName(currentProfile)} pasó turno (sin cartas en el mazo)`,
        updatedAt: Date.now(),
        version: (un.version || 0) + 1,
      },
    });
  };

  const handleCallUno = async () => {
    const curr = gamesStateRef.current;
    const un = curr.uno;
    if (!un) return;
    void playGameSound('success');

    await updateAndSyncGames({
      ...curr,
      uno: {
        ...un,
        calledUnoKarla: currentProfile === 'Karla' ? true : un.calledUnoKarla,
        calledUnoJavier: currentProfile === 'Javier' ? true : un.calledUnoJavier,
        lastAction: `¡${getDisplayName(currentProfile)} cantó UNO!`,
        updatedAt: Date.now(),
        version: (un.version || 0) + 1,
      },
    });
  };

  const handleCatchUnoMiss = async () => {
    const curr = gamesStateRef.current;
    const un = curr.uno;
    if (!un || un.phase !== 'playing') return;
    const partnerProfile: UserProfile = currentProfile === 'Karla' ? 'Javier' : 'Karla';
    const partnerHand = partnerProfile === 'Karla' ? un.handKarla : un.handJavier;
    const partnerCalledUno = partnerProfile === 'Karla' ? un.calledUnoKarla : un.calledUnoJavier;

    if (partnerHand.length === 1 && !partnerCalledUno) {
      const customNames = {
        Karla: getDisplayName('Karla'),
        Javier: getDisplayName('Javier'),
      };
      const pen = penalizeMissedUno(un, partnerProfile, customNames);
      await updateAndSyncGames({
        ...curr,
        uno: {
          ...un,
          deck: pen.nextDeck,
          discardPile: pen.nextDiscardPile,
          handKarla: pen.nextHandKarla,
          handJavier: pen.nextHandJavier,
          calledUnoKarla: pen.nextCalledUnoKarla,
          calledUnoJavier: pen.nextCalledUnoJavier,
          lastAction: pen.actionMessage,
          updatedAt: Date.now(),
          version: (un.version || 0) + 1,
        },
      });
    }
  };

  // Renderizador adaptable del juego activo (En Pantalla Completa se transforma en Consola Pro Independiente)
  const renderActiveGameArena = (isFull: boolean) => {
    const proMaxBoard = Math.min(SCREEN_W - 24, Math.floor(SCREEN_H * 0.48), 380);
    const boardPx = isFull ? proMaxBoard : COMPACT_BOARD_SIZE;
    const chessCellPx = Math.floor((boardPx - 18) / 8);
    const sudokuCellPx = Math.floor((boardPx - 6) / 9);
    const bsCoordHeaderPx = isFull ? 16 : 12;
    const battleshipCellPx = Math.floor((boardPx - bsCoordHeaderPx - 4) / 10);

    return (
      <View
        style={[
          styles.arenaCard,
          { width: '100%', alignItems: 'center' },
          isFull && { backgroundColor: 'transparent', borderWidth: 0, padding: 0 },
          !isFull && { backgroundColor: colors.surface, borderColor: colors.border },
          (activeGame === 'drawguess' || activeGame === 'domino' || activeGame === 'uno') && {
            flex: 1,
            width: '100%',
            padding: 0,
            margin: 0,
          },
        ]}
      >

        {/* ================= 1. TRES EN RAYA (MODULAR) ================= */}
        {activeGame === 'tictactoe' && (
          <TicTacToeArena
            boardPx={boardPx}
            isFull={isFull}
            primaryColor={primaryColor}
            ticTacToeState={gamesState.ticTacToe}
            onCellPress={(idx) => void handleTicTacToePress(idx)}
            onNewRound={() => void handleNewTicTacToeRound()}
            onToggleInfiniteMode={() => void handleToggleTicTacToeMode()}
          />
        )}

                {/* ================= 2. SUDOKU (MODULAR) ================= */}
        {activeGame === 'sudoku' && (
          <SudokuArena
            sudoku={sudoku}
            isFull={isFull}
            sudokuCellPx={sudokuCellPx}
            primaryColor={primaryColor}
            currentProfile={currentProfile}
            isNoteMode={isNoteMode}
            setIsNoteMode={setIsNoteMode}
            selectedSudokuCell={selectedSudokuCell}
            onSelectCell={handleSelectSudokuCell}
            onNumberPress={(num) => void handleSudokuNumberPress(num)}
            onHint={() => void handleSudokuHint()}
            onNewGame={(diff) => void handleNewSudokuGame(diff)}
            isSudokuGameOver={isSudokuGameOver}
          />
        )}

                {/* ================= 3. AJEDREZ (MODULAR) ================= */}
        {activeGame === 'chess' && (
          <ChessArena
            chess={gamesState.chess}
            isFull={isFull}
            chessCellPx={chessCellPx}
            primaryColor={primaryColor}
            isKingInCheck={isKingInCheck}
            selectedChessPos={selectedChessPos}
            validChessTargets={validChessTargets}
            chessHistoryLength={chessHistory.length}
            onCellPress={(r, c, promoteTo) => void handleChessCellPress(r, c, promoteTo)}
            onUndo={() => void handleUndoChessMove()}
            onReset={() => handleResetChess(false)}
          />
        )}

        {/* ================= 4. AHORCADO ================= */}
        {activeGame === 'hangman' && (
          <HangmanArena
            hangman={hangman}
            isFull={isFull}
            primaryColor={primaryColor}
            wrongGuessesCount={wrongGuessesCount}
            maxWrong={maxWrong}
            petAccessory={petMeta.accessory}
            onGuessLetter={(letter) => void handleGuessLetter(letter)}
            onRandomWord={() => void handleRandomHangmanWord()}
            onChallengePartner={() => setIsCustomWordModalOpen(true)}
            onRevealLetter={() => void handleRevealHangmanLetter()}
          />
        )}

                {/* ================= 5. BATTLESHIP 10x10 (MODULAR) ================= */}
        {activeGame === 'battleship' && (
          <BattleshipArena
            boardPx={boardPx}
            isFull={isFull}
            primaryColor={primaryColor}
            currentProfile={currentProfile}
            battleshipState={bs}
            onSendInvite={() => void handleSendBattleshipInvite()}
            onAcceptInvite={() => void handleAcceptBattleshipInvite()}
            onReadyFleet={(fleet, ready = true) => {
              setLocalSetupFleet(fleet);
              void handleConfirmFleetReady(fleet, ready);
            }}
            onFire={(idx) => void handleBattleshipFire(idx)}
            onReset={() => void handleResetBattleship()}
            onDragStateChange={(dragging) => {
              isDraggingShipRef.current = dragging;
            }}
          />
        )}

        {/* ================= 6. DIBUJA Y ADIVINA (MODULAR) ================= */}
        {activeGame === 'drawguess' && (
          <DrawGuessArena
            currentProfile={currentProfile}
            primaryColor="#10b981"
            gameState={gamesState.drawGuess || DEFAULT_GAMES_STATE.drawGuess}
            onUpdateGameState={handleUpdateDrawGuessState}
            onFinishGameReward={handleDrawGuessReward}
            onBack={() => setActiveGame(null)}
            onOpenScoreBreakdown={(p) => handleOpenScoreBreakdown(p || 'all')}
          />
        )}

        {/* ================= 7. DOMINÓ (MODULAR) ================= */}
        {activeGame === 'domino' && (() => {
          const dom = gamesState.domino || DEFAULT_GAMES_STATE.domino;
          const myHand = currentProfile === 'Karla' ? dom.handKarla : dom.handJavier;
          const partnerTileCount = currentProfile === 'Karla' ? dom.handJavier.length : dom.handKarla.length;
          const myScore = currentProfile === 'Karla' ? (dom.scoreKarla || 0) : (dom.scoreJavier || 0);
          const partnerScore = currentProfile === 'Karla' ? (dom.scoreJavier || 0) : (dom.scoreKarla || 0);

          return (
            <DominoArena
              phase={dom.phase}
              myHand={myHand}
              partnerTileCount={partnerTileCount}
              boneyardCount={dom.boneyard.length}
              board={dom.board}
              openLeft={dom.openLeft}
              openRight={dom.openRight}
              openingTileId={dom.openingTileId}
              myScore={myScore}
              partnerScore={partnerScore}
              partnerName={getDisplayName(currentProfile === 'Karla' ? 'Javier' : 'Karla')}
              isMyTurn={dom.turn === currentProfile}
              isPlaying={dom.phase === 'playing'}
              lastAction={dom.lastAction}
              primaryColor="#6366f1"
              onPickInitialTile={(idx) => void handlePickInitialDominoTile(idx)}
              onPlayTile={(tile, side) => void handlePlayDominoTile(tile, side)}
              onDrawBoneyard={() => void handleDrawDominoBoneyard()}
              onPassTurn={() => void handlePassDominoTurn()}
              onNewRound={() => void handleResetDomino()}
            />
          );
        })()}

        {/* ================= 8. UNO (MODULAR) ================= */}
        {activeGame === 'uno' && (() => {
          const un = gamesState.uno || DEFAULT_GAMES_STATE.uno;
          const myHand = currentProfile === 'Karla' ? un.handKarla : un.handJavier;
          const partnerCardCount = currentProfile === 'Karla' ? un.handJavier.length : un.handKarla.length;
          const calledPartner = currentProfile === 'Karla' ? un.calledUnoJavier : un.calledUnoKarla;
          const calledSelf = currentProfile === 'Karla' ? un.calledUnoKarla : un.calledUnoJavier;
          const myScore = currentProfile === 'Karla' ? (un.scoreKarla || 0) : (un.scoreJavier || 0);
          const partnerScore = currentProfile === 'Karla' ? (un.scoreJavier || 0) : (un.scoreKarla || 0);

          return (
            <UnoArena
              myHand={myHand}
              partnerCardCount={partnerCardCount}
              deckCount={un.deck.length + un.discardPile.length}
              currentCard={un.currentCard}
              currentColor={un.currentColor}
              partnerName={getDisplayName(currentProfile === 'Karla' ? 'Javier' : 'Karla')}
              isMyTurn={un.turn === currentProfile}
              isPlaying={un.phase === 'playing'}
              hasDrawnThisTurn={Boolean(un.hasDrawnThisTurn)}
              myScore={myScore}
              partnerScore={partnerScore}
              calledUnoPartner={calledPartner}
              calledUnoSelf={calledSelf}
              lastAction={un.lastAction}
              primaryColor="#ef4444"
              onPlayCard={(card, color) => void handlePlayUnoCard(card, color)}
              onDrawCard={() => void handleDrawUnoCard()}
              onPassTurn={() => void handlePassUnoTurn()}
              onCallUno={() => void handleCallUno()}
              onCatchUnoMiss={() => void handleCatchUnoMiss()}
              onNewRound={() => void handleResetUno()}
            />
          );
        })()}
      </View>
    );
  };

  const activeMatches = useMemo(() => {
    const list: Array<{
      id: GameTab;
      name: string;
      icon: string;
      statusText: string;
      detail: string;
      isMyTurn: boolean;
    }> = [];

    // TicTacToe
    if (
      !gamesState.ticTacToe.winner &&
      gamesState.ticTacToe.board.some((c) => c !== null)
    ) {
      const isMyTurn = gamesState.ticTacToe.turn === currentProfile;
      list.push({
        id: 'tictactoe',
        name: '3 en Raya',
        icon: 'grid',
        statusText: isMyTurn ? 'Tu turno' : `Turno de ${getDisplayName(gamesState.ticTacToe.turn)}`,
        detail: isMyTurn ? 'Te toca marcar casilla' : 'Esperando tirada',
        isMyTurn,
      });
    }

    // Battleship
    if (!gamesState.battleship.winner && gamesState.battleship.phase === 'battle') {
      const isMyTurn = gamesState.battleship.turn === currentProfile;
      list.push({
        id: 'battleship',
        name: 'Battleship',
        icon: 'boat',
        statusText: isMyTurn ? 'Tu turno' : `Turno de ${getDisplayName(gamesState.battleship.turn)}`,
        detail: isMyTurn ? 'Dispara al radar enemigo' : 'Esperando ataque',
        isMyTurn,
      });
    }

    // Chess
    if (!gamesState.chess.winner && (gamesState.chess.lastMove !== null || gamesState.chess.capturedByW.length > 0 || gamesState.chess.capturedByB.length > 0)) {
      const isWhite = currentProfile === 'Karla';
      const isMyTurn =
        (gamesState.chess.turn === 'w' && isWhite) || (gamesState.chess.turn === 'b' && !isWhite);
      list.push({
        id: 'chess',
        name: 'Ajedrez',
        icon: 'trophy',
        statusText: isMyTurn ? 'Tu turno' : 'Turno de tu pareja',
        detail: isMyTurn ? 'Haz tu próximo movimiento' : 'Pensando jugada',
        isMyTurn,
      });
    }

    // Sudoku
    if (
      !sudoku.completed &&
      sudoku.board.some((row, r) =>
        row.some((v, c) => v !== 0 && !sudoku.fixed[r][c])
      )
    ) {
      list.push({
        id: 'sudoku',
        name: 'Sudoku',
        icon: 'apps',
        statusText: 'En curso',
        detail: `${sudoku.mistakes}/${MAX_SUDOKU_MISTAKES} errores`,
        isMyTurn: true,
      });
    }

    // Hangman
    if (gamesState.hangman.status === 'playing' && gamesState.hangman.guessed.length > 0) {
      const wrongCount = gamesState.hangman.guessed.filter(
        (l) => !gamesState.hangman.word.toUpperCase().includes(l)
      ).length;
      list.push({
        id: 'hangman',
        name: 'Ahorcado',
        icon: 'extension-puzzle',
        statusText: 'En curso',
        detail: `${gamesState.hangman.category} • ${6 - wrongCount} vidas`,
        isMyTurn: true,
      });
    }

    // Draw & Guess
    if (
      gamesState.drawGuess &&
      gamesState.drawGuess.phase !== 'game_over' &&
      gamesState.drawGuess.phase !== 'idle'
    ) {
      const isMeDrawer = gamesState.drawGuess.drawer === currentProfile;
      const drawerName = getDisplayName(gamesState.drawGuess.drawer);
      const isChoosing = gamesState.drawGuess.phase === 'choosing_word';
      list.push({
        id: 'drawguess',
        name: 'Dibuja y Adivina',
        icon: 'brush',
        statusText: isChoosing
          ? (isMeDrawer ? 'Elige palabra' : `${drawerName} elige`)
          : (isMeDrawer ? 'Te toca dibujar' : 'Te toca adivinar'),
        detail: `Ronda ${gamesState.drawGuess.currentRound} de 6`,
        isMyTurn: isChoosing ? isMeDrawer : true,
      });
    }

    // Dominó
    if (gamesState.domino && gamesState.domino.phase === 'playing' && gamesState.domino.board.length > 0) {
      const isMyTurn = gamesState.domino.turn === currentProfile;
      list.push({
        id: 'domino',
        name: 'Dominó',
        icon: 'apps',
        statusText: isMyTurn ? 'Tu turno' : `Turno de ${getDisplayName(gamesState.domino.turn)}`,
        detail: isMyTurn ? 'Coloca una ficha en la mesa' : 'Esperando ficha',
        isMyTurn,
      });
    }

    // UNO
    if (gamesState.uno && gamesState.uno.phase === 'playing') {
      const isMyTurn = gamesState.uno.turn === currentProfile;
      list.push({
        id: 'uno',
        name: 'UNO',
        icon: 'flame',
        statusText: isMyTurn ? 'Tu turno' : `Turno de ${getDisplayName(gamesState.uno.turn)}`,
        detail: isMyTurn ? 'Juega carta o roba del mazo' : 'Esperando jugada',
        isMyTurn,
      });
    }

    return list;
  }, [gamesState, currentProfile, sudoku, getDisplayName]);

  const getGameStatus = useCallback(
    (id: GameTab) => {
      switch (id) {
        case 'tictactoe': {
          if (gamesState.ticTacToe.winner) return { text: 'Nueva partida', isMyTurn: false };
          const hasBoardMoves = gamesState.ticTacToe.board.some((c) => c !== null);
          const hasScores = (gamesState.ticTacToe.scoreKarla || 0) > 0 || (gamesState.ticTacToe.scoreJavier || 0) > 0;
          if (!hasBoardMoves && !hasScores) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          const isMyTurn = gamesState.ticTacToe.turn === currentProfile;
          return {
            text: isMyTurn ? 'Tu turno' : 'Su turno',
            isMyTurn,
          };
        }
        case 'battleship': {
          if (gamesState.battleship.phase === 'idle' || gamesState.battleship.phase === 'finished' || gamesState.battleship.winner) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          if (gamesState.battleship.phase === 'setup') {
            const hasWins = (gamesState.battleship.winsKarla || 0) > 0 || (gamesState.battleship.winsJavier || 0) > 0;
            if (!gamesState.battleship.readyKarla && !gamesState.battleship.readyJavier && !hasWins) {
              return { text: 'Nueva partida', isMyTurn: false };
            }
            const isMyTurn = currentProfile === 'Karla' ? !gamesState.battleship.readyKarla : !gamesState.battleship.readyJavier;
            return { text: isMyTurn ? 'Tu turno' : 'Su turno', isMyTurn };
          }
          const isMyTurn = gamesState.battleship.turn === currentProfile;
          return {
            text: isMyTurn ? 'Tu turno' : 'Su turno',
            isMyTurn,
          };
        }
        case 'chess': {
          if (gamesState.chess.winner) return { text: 'Nueva partida', isMyTurn: false };
          const hasMoves = chessHistory.length > 0 || gamesState.chess.lastMove !== null;
          const hasScores = (gamesState.chess.winsKarla || 0) > 0 || (gamesState.chess.winsJavier || 0) > 0;
          if (!hasMoves && !hasScores) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          const isWhite = currentProfile === 'Karla';
          const isMyTurn =
            (gamesState.chess.turn === 'w' && isWhite) || (gamesState.chess.turn === 'b' && !isWhite);
          return {
            text: isMyTurn ? 'Tu turno' : 'Su turno',
            isMyTurn,
          };
        }
        case 'sudoku': {
          const hasUserInput = sudoku.board.some((row, r) =>
            row.some((v, c) => v !== 0 && !sudoku.fixed[r][c])
          );
          if (sudoku.completed || !hasUserInput) return { text: 'Nueva partida', isMyTurn: false };
          return { text: 'Tu turno', isMyTurn: true };
        }
        case 'hangman': {
          const hasActivity = gamesState.hangman.guessed.length > 0 || Boolean(gamesState.hangman.isPartnerChallenge);
          if (gamesState.hangman.status !== 'playing' || !hasActivity) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          return { text: 'Tu turno', isMyTurn: true };
        }
        case 'drawguess': {
          const dg = gamesState.drawGuess;
          if (!dg || dg.phase === 'game_over' || dg.phase === 'idle') return { text: 'Nueva partida', isMyTurn: false };
          const isDrawer = (dg.drawer || 'Karla') === currentProfile;
          if (dg.phase === 'choosing_word') {
            return {
              text: isDrawer ? 'Tu turno' : 'Su turno',
              isMyTurn: isDrawer,
            };
          }
          return { text: 'Tu turno', isMyTurn: true };
        }
        case 'domino': {
          const dom = gamesState.domino;
          if (!dom || dom.phase === 'round_over' || dom.winner || dom.phase === 'idle') {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          if (dom.phase === 'picking') {
            const myCount = currentProfile === 'Karla' ? dom.handKarla.length : dom.handJavier.length;
            return myCount < DOMINO_INITIAL_HAND_SIZE
              ? { text: `Elige fichas (${myCount}/${DOMINO_INITIAL_HAND_SIZE})`, isMyTurn: true }
              : { text: 'Esperando fichas', isMyTurn: false };
          }
          const hasWins = (dom.winsKarla || 0) > 0 || (dom.winsJavier || 0) > 0;
          if ((dom.board?.length || 0) === 0 && !dom.lastAction && !hasWins) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          const isMyTurn = dom.turn === currentProfile;
          return {
            text: isMyTurn ? 'Tu turno' : 'Su turno',
            isMyTurn,
          };
        }
        case 'uno': {
          const un = gamesState.uno;
          if (!un || un.phase === 'round_over' || un.winner || un.phase === 'idle') {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          const hasWins = (un.winsKarla || 0) > 0 || (un.winsJavier || 0) > 0;
          if ((un.discardPile?.length || 0) <= 1 && !un.lastAction && !hasWins) {
            return { text: 'Nueva partida', isMyTurn: false };
          }
          const isMyTurn = un.turn === currentProfile;
          return {
            text: isMyTurn ? 'Tu turno' : 'Su turno',
            isMyTurn,
          };
        }
      }
    },
    [gamesState, currentProfile, sudoku, chessHistory.length]
  );

  const getGameNaturalStatus = useCallback(
    (id: GameTab) => {
      const partnerName = currentProfile === 'Karla' ? 'Javier' : 'Karlita';
      switch (id) {
        case 'tictactoe': {
          if (gamesState.ticTacToe.winner) {
            if (gamesState.ticTacToe.winner === 'Empate') return 'Ronda empatada';
            return gamesState.ticTacToe.winner === currentProfile
              ? '¡Ganaste la última ronda!'
              : `${partnerName} ganó la última ronda`;
          }
          return gamesState.ticTacToe.turn === currentProfile
            ? '¡Tu turno de marcar!'
            : `Turno de ${partnerName}`;
        }
        case 'battleship': {
          if (gamesState.battleship.winner) {
            return gamesState.battleship.winner === currentProfile
              ? '¡Ganaste la batalla naval!'
              : `${partnerName} ganó la batalla`;
          }
          if (gamesState.battleship.phase === 'setup') {
            const isReady =
              currentProfile === 'Karla'
                ? gamesState.battleship.readyKarla
                : gamesState.battleship.readyJavier;
            return isReady
              ? `Esperando que ${partnerName} acomode su flota`
              : 'Falta acomodar tu flota';
          }
          return gamesState.battleship.turn === currentProfile
            ? '¡Tu turno de disparar!'
            : `Turno de disparar de ${partnerName}`;
        }
        case 'chess': {
          if (gamesState.chess.winner) {
            const winnerProfile = gamesState.chess.winner === 'w' ? 'Karla' : 'Javier';
            return winnerProfile === currentProfile
              ? '¡Ganaste por jaque mate!'
              : `${partnerName} ganó por jaque mate`;
          }
          const isWhite = currentProfile === 'Karla';
          const isMyTurn =
            (gamesState.chess.turn === 'w' && isWhite) ||
            (gamesState.chess.turn === 'b' && !isWhite);
          return isMyTurn ? 'Tu turno de mover' : `Turno de mover de ${partnerName}`;
        }
        case 'sudoku': {
          if (sudoku.completed) return '¡Tablero completado juntos!';
          const filledCount = sudoku.board.flat().filter((v) => v !== 0).length;
          return `Partida en curso (${filledCount}/81 celdas)`;
        }
        case 'hangman': {
          if (gamesState.hangman.status === 'won') return '¡Palabra descifrada!';
          if (gamesState.hangman.status === 'lost') return 'Palabra no descifrada';
          if (gamesState.hangman.isPartnerChallenge) {
            return `${partnerName} te retó una palabra`;
          }
          const lives = 6 - wrongGuessesCount;
          return `Adivina la palabra (${lives} vidas restantes)`;
        }
        case 'drawguess': {
          const dg = gamesState.drawGuess;
          if (!dg || dg.phase === 'game_over') return 'Partida finalizada';
          const isDrawer = dg.drawer === currentProfile;
          if (dg.phase === 'choosing_word') {
            return isDrawer
              ? 'Te toca elegir la palabra'
              : `Esperando que ${partnerName} elija palabra`;
          }
          if (dg.phase === 'drawing') {
            return isDrawer
              ? '¡Dibuja la palabra en el lienzo!'
              : '¡Adivina lo que se está dibujando!';
          }
          return `Ronda ${dg.currentRound} de 6 finalizada`;
        }
        case 'domino': {
          const dom = gamesState.domino;
          if (!dom || dom.phase === 'idle') return 'Mesa clásica de 28 fichas';
          if (dom.winner) {
            return dom.winner === currentProfile
              ? '¡Ganaste la mano de dominó!'
              : dom.winner === 'Empate'
              ? 'Mano trancada en empate'
              : `${partnerName} ganó la mano`;
          }
          return dom.turn === currentProfile
            ? '¡Te toca colocar ficha en la mesa!'
            : `Esperando ficha de ${partnerName}`;
        }
        case 'uno': {
          const un = gamesState.uno;
          if (!un || un.phase === 'idle') return 'Colores, números y comodines';
          if (un.winner) {
            return un.winner === currentProfile
              ? '¡Ganaste la partida de UNO!'
              : `${partnerName} ganó la partida`;
          }
          return un.turn === currentProfile
            ? '¡Tu turno de tirar o robar carta!'
            : `Turno de ${partnerName}`;
        }
      }
    },
    [gamesState, currentProfile, sudoku, wrongGuessesCount]
  );

  const getGameTurnLabel = (id: GameTab) => {
    switch (id) {
      case 'tictactoe': {
        const turn = gamesState.ticTacToe.turn;
        return turn === currentProfile ? 'Tu turno' : `Turno de ${getDisplayName(turn)}`;
      }
      case 'sudoku':
        return 'Colaborativo';
      case 'chess': {
        const isWhite = currentProfile === 'Karla';
        const isMyTurn =
          (gamesState.chess.turn === 'w' && isWhite) || (gamesState.chess.turn === 'b' && !isWhite);
        return isMyTurn
          ? 'Tu turno'
          : `Turno de ${getDisplayName(gamesState.chess.turn === 'w' ? 'Karla' : 'Javier')}`;
      }
      case 'battleship': {
        if (gamesState.battleship.phase === 'setup') return 'Acomodo de Flota';
        const turn = gamesState.battleship.turn;
        return turn === currentProfile ? 'Tu turno de disparar' : `Turno de ${getDisplayName(turn)}`;
      }
      case 'hangman':
        return 'Adivinando palabra';
      case 'drawguess': {
        const dg = gamesState.drawGuess;
        if (!dg) return 'Dibuja y Adivina';
        const drawer = dg.drawer || 'Karla';
        const isDrawer = drawer === currentProfile;
        const drawerName = getDisplayName(drawer);
        if (dg.phase === 'choosing_word') {
          return isDrawer ? 'Elige tu palabra' : `Turno de ${drawerName}`;
        }
        if (dg.phase === 'drawing') {
          return isDrawer ? 'Tú dibujas' : `${drawerName} dibuja`;
        }
        if (dg.phase === 'round_end') {
          return 'Fin de ronda';
        }
        return 'Dibuja y Adivina';
      }
      case 'domino': {
        const dom = gamesState.domino;
        if (dom?.phase === 'picking') {
          const myCount = currentProfile === 'Karla' ? dom.handKarla.length : dom.handJavier.length;
          return myCount < DOMINO_INITIAL_HAND_SIZE
            ? `Recoge tus fichas (${myCount}/${DOMINO_INITIAL_HAND_SIZE})`
            : `Esperando a ${getDisplayName(currentProfile === 'Karla' ? 'Javier' : 'Karla')}`;
        }
        const turn = dom?.turn || 'Karla';
        return turn === currentProfile ? 'Tu turno de tirar' : `Turno de ${getDisplayName(turn)}`;
      }
      case 'uno': {
        const un = gamesState.uno;
        const turn = un?.turn || 'Karla';
        return turn === currentProfile ? 'Tu turno de tirar' : `Turno de ${getDisplayName(turn)}`;
      }
    }
  };

  const handleResetCurrentGame = () => {
    if (!activeGame) return;
    const gameLabel = ALL_GAMES.find((g) => g.id === activeGame)?.label || 'este juego';
    Alert.alert(
      `¿Reiniciar ${gameLabel}?`,
      'Se reiniciará la partida actual para ambos jugadores. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reiniciar',
          style: 'destructive',
          onPress: () => {
            switch (activeGame) {
              case 'tictactoe':
                void handleNewTicTacToeRound();
                break;
              case 'sudoku':
                void handleNewSudokuGame(sudoku.difficulty);
                break;
              case 'chess':
                void handleResetChess(true);
                break;
              case 'battleship':
                void handleResetBattleship();
                break;
              case 'hangman':
                void handleRandomHangmanWord();
                break;
              case 'drawguess':
                void handleResetDrawGuess();
                break;
              case 'domino':
                void handleResetDomino();
                break;
              case 'uno':
                void handleResetUno();
                break;
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: 'transparent' }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppHeader
        onRefresh={() => void handleManualReloadGames()}
        isRefreshing={isReloadingGames}
      />

      {/* ================= VISTA LOBBY ZERO-SCROLL: MARCADOR + GRID 2x4 SIN SCROLL ================= */}
      <View style={styles.lobbyZeroScrollContainer}>
        {/* 1. Marcador Editorial Bento Karlita vs Javier con Pochito ("Panzón") */}
        {(() => {
          const karlaAvatarUri = getAvatarUri('Karla');
          const javierAvatarUri = getAvatarUri('Javier');
          const karlaName = getDisplayName('Karla');
          const javierName = getDisplayName('Javier');
          const karlaLeading = lb.pointsKarla > lb.pointsJavier;
          const javierLeading = lb.pointsJavier > lb.pointsKarla;
          const totalPts = lb.pointsKarla + lb.pointsJavier;
          const karlaRatio = totalPts > 0 ? Math.max(12, Math.min(88, Math.round((lb.pointsKarla / totalPts) * 100))) : 50;
          const javierRatio = 100 - karlaRatio;

          return (
            <LinearGradient
              colors={isDark ? [colors.surfaceElevated, colors.surface] : [colors.primary, colors.primaryDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.lobbyScoreboard,
                {
                  borderColor: isDark ? colors.hairline : colors.primary,
                },
                elevation(2, colors),
              ]}
            >
              <View style={styles.lobbyScoreTopRow}>
                {/* Karlita */}
                <TouchableOpacity
                  style={styles.lobbyPlayer}
                  onPress={() => handleOpenScoreBreakdown('Karla')}
                  activeOpacity={0.75}
                  accessibilityLabel={`Ver desglose de puntos de ${karlaName}`}
                >
                  <View style={styles.lobbyAvatarWrap}>
                    <View
                      style={[
                        styles.lobbyAvatarCircle,
                        {
                          backgroundColor: isDark ? colors.accentSoft : 'rgba(255,255,255,0.22)',
                          borderColor: karlaLeading ? '#fde047' : isDark ? colors.hairline : 'rgba(255,255,255,0.7)',
                          borderWidth: karlaLeading ? 2.4 : 1.5,
                        },
                      ]}
                    >
                      {karlaAvatarUri ? (
                        <Image source={{ uri: karlaAvatarUri }} style={styles.lobbyAvatarImg} />
                      ) : (
                        <Text style={[styles.lobbyAvatarText, { color: isDark ? colors.primary : '#ffffff' }]}>
                          {karlaName.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>
                    {karlaLeading && (
                      <View style={styles.leaderCrownBadge}>
                        <Text style={styles.leaderCrownEmoji}>👑</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.lobbyPlayerName, { color: isDark ? colors.text : '#ffffff' }]} numberOfLines={1}>
                      {karlaName}
                    </Text>
                    <View style={styles.lobbyScorePills}>
                      <Text style={[styles.lobbyPoints, TYPE_SCALE.numeric, { color: isDark ? colors.warning : '#fef08a' }]}>{lb.pointsKarla} pts</Text>
                      <Text style={[styles.lobbyStars, TYPE_SCALE.numeric, { color: isDark ? colors.textSecondary : 'rgba(255,255,255,0.85)' }]}>· {lb.trophiesKarla}★</Text>
                    </View>
                  </View>
                </TouchableOpacity>

                {/* Árbitro Pochito + Pill Duelo de Pareja */}
                <TouchableOpacity
                  style={styles.lobbyCenterMascotBtn}
                  onPress={() => handleOpenScoreBreakdown('all')}
                  activeOpacity={0.75}
                  accessibilityLabel="Ver desglose comparativo de todos los juegos"
                >
                  <View style={styles.lobbyPochitoMiniWrap}>
                    <View style={{ transform: [{ scale: 0.78 }] }}>
                      <PochitoBear mood="feliz" size="sm" accessory={petMeta.accessory} />
                    </View>
                  </View>
                  <View
                    style={[
                      styles.lobbyVsPill,
                      {
                        backgroundColor: isDark ? colors.accentSoft : 'rgba(255,255,255,0.2)',
                        borderColor: isDark ? colors.hairline : 'rgba(255,255,255,0.38)',
                      },
                    ]}
                  >
                    <Text style={[styles.lobbyVsPillText, { color: isDark ? colors.primary : '#ffffff' }]}>DUELO</Text>
                  </View>
                </TouchableOpacity>

                {/* Javier */}
                <TouchableOpacity
                  style={[styles.lobbyPlayer, { justifyContent: 'flex-end', flexDirection: 'row-reverse' }]}
                  onPress={() => handleOpenScoreBreakdown('Javier')}
                  activeOpacity={0.75}
                  accessibilityLabel={`Ver desglose de puntos de ${javierName}`}
                >
                  <View style={styles.lobbyAvatarWrap}>
                    <View
                      style={[
                        styles.lobbyAvatarCircle,
                        {
                          backgroundColor: isDark ? colors.accentSoft : 'rgba(255,255,255,0.22)',
                          borderColor: javierLeading ? '#fde047' : isDark ? colors.hairline : 'rgba(255,255,255,0.7)',
                          borderWidth: javierLeading ? 2.4 : 1.5,
                        },
                      ]}
                    >
                      {javierAvatarUri ? (
                        <Image source={{ uri: javierAvatarUri }} style={styles.lobbyAvatarImg} />
                      ) : (
                        <Text style={[styles.lobbyAvatarText, { color: isDark ? colors.primary : '#ffffff' }]}>
                          {javierName.charAt(0).toUpperCase()}
                        </Text>
                      )}
                    </View>
                    {javierLeading && (
                      <View style={styles.leaderCrownBadge}>
                        <Text style={styles.leaderCrownEmoji}>👑</Text>
                      </View>
                    )}
                  </View>
                  <View style={{ flex: 1, alignItems: 'flex-end' }}>
                    <Text style={[styles.lobbyPlayerName, { color: isDark ? colors.text : '#ffffff' }]} numberOfLines={1}>
                      {javierName}
                    </Text>
                    <View style={styles.lobbyScorePills}>
                      <Text style={[styles.lobbyStars, TYPE_SCALE.numeric, { color: isDark ? colors.textSecondary : 'rgba(255,255,255,0.85)' }]}>{lb.trophiesJavier}★ ·</Text>
                      <Text style={[styles.lobbyPoints, TYPE_SCALE.numeric, { color: isDark ? '#93C5E6' : '#bae6fd' }]}>{lb.pointsJavier} pts</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </View>

              {/* Barra Visual del Duelo */}
              <View style={[styles.duelTrack, { backgroundColor: isDark ? colors.surfaceAlt : 'rgba(255,255,255,0.18)' }]}>
                <LinearGradient
                  colors={['#f9a8d4', '#f472b6']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.duelFillLeft, { flex: karlaRatio }]}
                />
                <View style={{ width: 2, backgroundColor: '#ffffff' }} />
                <LinearGradient
                  colors={['#7dd3fc', '#38bdf8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.duelFillRight, { flex: javierRatio }]}
                />
              </View>
            </LinearGradient>
          );
        })()}

        {/* 2. Grid Bento 2x4 Zero-Scroll */}
        {(() => {
          // Ordenar juegos: donde es el turno del usuario van PRIMERO
          const sortedGames = [...ALL_GAMES].sort((a, b) => {
            const stA = getGameStatus(a.id);
            const stB = getGameStatus(b.id);
            if (stA.isMyTurn && !stB.isMyTurn) return -1;
            if (!stA.isMyTurn && stB.isMyTurn) return 1;
            return 0;
          });

          const renderCard = (g: typeof ALL_GAMES[0]) => {
            const status = getGameStatus(g.id);
            const color = g.iconColor;
            const isMyTurn = status.isMyTurn;

            let miniStats = '';
            if (g.id === 'tictactoe') {
              const winsK = gamesState.ticTacToe.scoreKarla || 0;
              const winsJ = gamesState.ticTacToe.scoreJavier || 0;
              miniStats = winsK > 0 || winsJ > 0 ? `${winsK} - ${winsJ}` : 'Nueva partida';
            } else if (g.id === 'chess') {
              const winsK = gamesState.chess?.winsKarla || 0;
              const winsJ = gamesState.chess?.winsJavier || 0;
              miniStats = winsK > 0 || winsJ > 0 ? `${winsK} - ${winsJ}` : chessHistory.length > 0 ? `${chessHistory.length} jugadas` : 'Nueva partida';
            } else if (g.id === 'battleship') {
              const winsK = gamesState.battleship?.winsKarla || 0;
              const winsJ = gamesState.battleship?.winsJavier || 0;
              miniStats = winsK > 0 || winsJ > 0 ? `${winsK} - ${winsJ}` : 'Nueva partida';
            } else if (g.id === 'sudoku') {
              const diffMap: Record<string, string> = { easy: 'fácil', medium: 'medio', hard: 'difícil' };
              miniStats = sudoku.completed ? 'Completado' : `Nivel ${diffMap[sudoku.difficulty] || sudoku.difficulty}`;
            } else if (g.id === 'hangman') {
              miniStats = `${6 - wrongGuessesCount} vidas`;
            } else if (g.id === 'drawguess') {
              const round = gamesState.drawGuess?.currentRound || 1;
              const phase = gamesState.drawGuess?.phase;
              miniStats = phase === 'game_over' ? 'Terminada' : `Ronda ${round}/6`;
            } else if (g.id === 'domino') {
              const winsK = gamesState.domino?.winsKarla || 0;
              const winsJ = gamesState.domino?.winsJavier || 0;
              miniStats = winsK > 0 || winsJ > 0 ? `${winsK} - ${winsJ}` : 'Nueva partida';
            } else if (g.id === 'uno') {
              const winsK = gamesState.uno?.winsKarla || 0;
              const winsJ = gamesState.uno?.winsJavier || 0;
              miniStats = winsK > 0 || winsJ > 0 ? `${winsK} - ${winsJ}` : 'Nueva partida';
            }

            const cardGradient: readonly [string, string] = isDark
              ? [`${color}26`, colors.surface]
              : ['#ffffff', `${color}18`];

            return (
              <PressableScale
                key={g.id}
                onPress={() => setPendingGameToLaunch(g.id)}
                haptic
                style={[
                  styles.lobbyCardOuter,
                  {
                    borderColor: isMyTurn ? color : colors.hairline,
                    borderWidth: isMyTurn ? 1.5 : 1,
                  },
                  elevation(isMyTurn ? 2 : 1, colors),
                ]}
                scaleTo={0.96}
                accessibilityLabel={`Jugar ${g.label}`}
              >
                <LinearGradient
                  colors={cardGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.lobbyCardCompact}
                >
                  {/* Barra superior de acento en todas las tarjetas */}
                  <View style={[styles.lobbyCardTopStripe, { backgroundColor: color }]} />

                  {/* Marca de agua decorativa en esquina inferior derecha */}
                  <View style={styles.lobbyCardWatermark} pointerEvents="none">
                    <GameVectorIcon
                      gameId={g.id}
                      size={58}
                      color={color}
                    />
                  </View>

                  {/* Fila superior: Ícono ilustrado a la izquierda + Pill de turno a la derecha */}
                  <View style={styles.lobbyCardTopRow}>
                    <View
                      style={[
                        styles.lobbyCardIconCircle,
                        {
                          backgroundColor: isDark ? `${color}2E` : g.bgTint,
                          borderColor: `${color}45`,
                          borderWidth: 1.2,
                        },
                      ]}
                    >
                      <GameVectorIcon
                        gameId={g.id}
                        size={24}
                        color={color}
                      />
                    </View>

                    <View
                      style={[
                        styles.turnBadgePill,
                        isMyTurn
                          ? { backgroundColor: color, borderColor: color }
                          : { backgroundColor: `${color}16`, borderColor: `${color}38` },
                      ]}
                    >
                      {isMyTurn && (
                        <Ionicons name="sparkles" size={9.5} color="#ffffff" style={{ marginRight: 3 }} />
                      )}
                      <Text
                        style={[
                          styles.lobbyBadgeText,
                          { color: isMyTurn ? '#ffffff' : color },
                        ]}
                        numberOfLines={1}
                      >
                        {isMyTurn ? '¡Tu turno!' : status.text}
                      </Text>
                    </View>
                  </View>

                  {/* Bloque inferior alineado a la izquierda: Título editorial + Estadística */}
                  <View style={styles.lobbyCardFooter}>
                    <Text
                      style={[styles.lobbyCardTitle, { color: colors.text }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {g.label}
                    </Text>
                    <View style={styles.lobbyCardStatsRow}>
                      <Text
                        style={[
                          styles.lobbyCardMiniStats,
                          TYPE_SCALE.numeric,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {miniStats}
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={12}
                        color={isMyTurn ? 'rgba(255,255,255,0.9)' : color}
                      />
                    </View>
                  </View>
                </LinearGradient>
              </PressableScale>
            );
          };

          // Emparejar en 4 filas de 2 columnas fijas (Zero-Scroll)
          const gameRows: Array<[typeof ALL_GAMES[0], typeof ALL_GAMES[0] | undefined]> = [];
          for (let i = 0; i < sortedGames.length; i += 2) {
            gameRows.push([sortedGames[i], sortedGames[i + 1]]);
          }

          return (
            <View style={styles.lobbyGamesGridArea}>
              {gameRows.map((row, idx) => (
                <View key={`lobby-row-${idx}`} style={styles.lobbyGridRow}>
                  <View style={styles.lobbyCol}>{renderCard(row[0])}</View>
                  <View style={styles.lobbyCol}>
                    {row[1] ? renderCard(row[1]) : <View style={{ flex: 1 }} />}
                  </View>
                </View>
              ))}
            </View>
          );
        })()}
      </View>

      {/* ================= MODAL DE CONFIRMACIÓN: INICIAR PARTIDA (BOTTOM SHEET) ================= */}
      <Modal
        visible={Boolean(pendingGameToLaunch)}
        transparent
        animationType="slide"
        onRequestClose={() => setPendingGameToLaunch(null)}
      >
        <Pressable
          style={styles.launchModalOverlay}
          onPress={() => setPendingGameToLaunch(null)}
        >
          {pendingGameToLaunch && (() => {
            const gameInfo = ALL_GAMES.find((g) => g.id === pendingGameToLaunch);
            const status = getGameStatus(pendingGameToLaunch);
            const naturalStatus = getGameNaturalStatus(pendingGameToLaunch);
            if (!gameInfo) return null;

            return (
              <Pressable
                style={[
                  styles.launchModalCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: `${gameInfo.iconColor}45`,
                  },
                ]}
                onPress={(e: any) => e?.stopPropagation?.()}
              >
                {/* Hero Banner Superior con Color Temático del Juego */}
                <LinearGradient
                  colors={[gameInfo.iconColor, `${gameInfo.iconColor}D8`]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.launchHeroBanner}
                >
                  {/* Tirador sutil translúcido */}
                  <View style={[styles.sheetHandle, { backgroundColor: 'rgba(255,255,255,0.45)', marginBottom: 10 }]} />

                  {/* Botón cerrar en esquina superior derecha */}
                  <TouchableOpacity
                    onPress={() => setPendingGameToLaunch(null)}
                    style={styles.launchHeroCloseBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityLabel="Cerrar"
                  >
                    <Ionicons name="close" size={18} color="#ffffff" />
                  </TouchableOpacity>

                  {/* Marca de agua gigante del ícono del juego */}
                  <View style={styles.launchHeroWatermark} pointerEvents="none">
                    <GameVectorIcon gameId={gameInfo.id} size={112} color="#ffffff" />
                  </View>

                  <View style={styles.launchHeroHeaderRow}>
                    <View style={styles.launchHeroIconPill}>
                      <GameVectorIcon gameId={gameInfo.id} size={34} color="#ffffff" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.launchHeroStatusChip}>
                        <Ionicons
                          name={status.isMyTurn ? 'sparkles' : 'time-outline'}
                          size={11}
                          color="#ffffff"
                        />
                        <Text style={styles.launchHeroStatusText} numberOfLines={1}>
                          {naturalStatus}
                        </Text>
                      </View>
                      <Text style={styles.launchHeroTitle} numberOfLines={1}>
                        {gameInfo.label}
                      </Text>
                      <Text style={styles.launchHeroSubtitle} numberOfLines={2}>
                        {gameInfo.description}
                      </Text>
                    </View>
                  </View>
                </LinearGradient>

                {/* Cuerpo del Sheet: Historial Cara a Cara + Botones */}
                <View style={styles.launchModalBody}>
                  {(() => {
                    const bdKey = pendingGameToLaunch as keyof GameScoreBreakdown;
                    const item = gamesState.leaderboard?.breakdown?.[bdKey];
                    const winsK = item?.winsKarla ?? 0;
                    const winsJ = item?.winsJavier ?? 0;
                    const ptsK = item?.pointsKarla ?? 0;
                    const ptsJ = item?.pointsJavier ?? 0;
                    const karlaAvatarUri = getAvatarUri('Karla');
                    const javierAvatarUri = getAvatarUri('Javier');
                    const karlaName = getDisplayName('Karla');
                    const javierName = getDisplayName('Javier');
                    const karlaWinsLead = winsK > winsJ;
                    const javierWinsLead = winsJ > winsK;
                    const totalWins = winsK + winsJ;
                    const karlaWinRatio = totalWins > 0 ? Math.max(12, Math.min(88, Math.round((winsK / totalWins) * 100))) : 50;

                    return (
                      <View
                        style={[
                          styles.launchModalScoreBox,
                          {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={styles.launchModalScoreTopRow}>
                          <View style={styles.launchModalPlayerScore}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <View style={{ position: 'relative' }}>
                                <View
                                  style={[
                                    styles.launchMiniAvatar,
                                    {
                                      backgroundColor: '#fdf2f8',
                                      borderColor: karlaWinsLead ? '#f59e0b' : '#f472b6',
                                      borderWidth: karlaWinsLead ? 2 : 1.5,
                                    },
                                  ]}
                                >
                                  {karlaAvatarUri ? (
                                    <Image source={{ uri: karlaAvatarUri }} style={styles.launchMiniAvatarImg} />
                                  ) : (
                                    <Text style={[styles.launchMiniAvatarText, { color: '#be185d' }]}>
                                      {karlaName.charAt(0).toUpperCase()}
                                    </Text>
                                  )}
                                </View>
                                {karlaWinsLead && (
                                  <Text style={styles.launchMiniCrown}>👑</Text>
                                )}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.launchModalPlayerName, { color: colors.text }]} numberOfLines={1}>
                                  {karlaName}
                                </Text>
                                <Text style={[styles.launchModalPlayerPts, { color: '#ec4899' }]}>
                                  {ptsK} pts
                                </Text>
                              </View>
                            </View>
                            <Text style={[styles.launchBigWins, { color: colors.text }]}>
                              {winsK}{' '}
                              <Text style={[styles.launchModalPlayerWins, { color: colors.textMuted }]}>
                                {winsK === 1 ? 'victoria' : 'victorias'}
                              </Text>
                            </Text>
                          </View>

                          <View style={styles.launchModalVsDivider}>
                            <View style={[styles.launchModalVsCircle, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
                              <Text style={[styles.launchModalVsText, { color: gameInfo.iconColor }]}>VS</Text>
                            </View>
                            <Ionicons name="trophy" size={14} color="#f59e0b" style={{ marginTop: 4 }} />
                          </View>

                          <View style={[styles.launchModalPlayerScore, { alignItems: 'flex-end' }]}>
                            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                              <View style={{ position: 'relative' }}>
                                <View
                                  style={[
                                    styles.launchMiniAvatar,
                                    {
                                      backgroundColor: '#f0f9ff',
                                      borderColor: javierWinsLead ? '#f59e0b' : '#38bdf8',
                                      borderWidth: javierWinsLead ? 2 : 1.5,
                                    },
                                  ]}
                                >
                                  {javierAvatarUri ? (
                                    <Image source={{ uri: javierAvatarUri }} style={styles.launchMiniAvatarImg} />
                                  ) : (
                                    <Text style={[styles.launchMiniAvatarText, { color: '#0369a1' }]}>
                                      {javierName.charAt(0).toUpperCase()}
                                    </Text>
                                  )}
                                </View>
                                {javierWinsLead && (
                                  <Text style={styles.launchMiniCrown}>👑</Text>
                                )}
                              </View>
                              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                <Text style={[styles.launchModalPlayerName, { color: colors.text }]} numberOfLines={1}>
                                  {javierName}
                                </Text>
                                <Text style={[styles.launchModalPlayerPts, { color: '#0284c7' }]}>
                                  {ptsJ} pts
                                </Text>
                              </View>
                            </View>
                            <Text style={[styles.launchBigWins, { color: colors.text }]}>
                              {winsJ}{' '}
                              <Text style={[styles.launchModalPlayerWins, { color: colors.textMuted }]}>
                                {winsJ === 1 ? 'victoria' : 'victorias'}
                              </Text>
                            </Text>
                          </View>
                        </View>

                        <View style={[styles.duelTrack, { backgroundColor: isDark ? '#1e293b' : '#e2e8f0', marginTop: 10 }]}>
                          <LinearGradient
                            colors={['#f472b6', '#ec4899']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[styles.duelFillLeft, { flex: karlaWinRatio }]}
                          />
                          <View style={{ width: 2, backgroundColor: colors.surface }} />
                          <LinearGradient
                            colors={['#38bdf8', '#0284c7']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={[styles.duelFillRight, { flex: 100 - karlaWinRatio }]}
                          />
                        </View>
                      </View>
                    );
                  })()}

                  {/* Botón Principal Temático + Cancelar Pill */}
                  <View style={styles.launchActionsRow}>
                    <PressableScale
                      onPress={async () => {
                        const toLaunch = pendingGameToLaunch;
                        setPendingGameToLaunch(null);
                        setVictoryCelebration(null);
                        if (!toLaunch) return;

                        if (toLaunch === 'tictactoe') {
                          if (gamesState.ticTacToe?.winner) {
                            await handleNewTicTacToeRound();
                          }
                        } else if (toLaunch === 'sudoku') {
                          if (sudoku.completed) {
                            await handleNewSudokuGame(sudoku.difficulty);
                          }
                        } else if (toLaunch === 'chess') {
                          if (gamesState.chess?.winner) {
                            handleResetChess(true);
                          }
                        } else if (toLaunch === 'hangman') {
                          if (gamesState.hangman?.status && gamesState.hangman.status !== 'playing') {
                            await handleRandomHangmanWord();
                          }
                        } else if (toLaunch === 'battleship') {
                          const bState = gamesState.battleship;
                          if (bState?.winner || bState?.phase === 'finished') {
                            await handleResetBattleship();
                          }
                        } else if (toLaunch === 'drawguess') {
                          const dg = gamesState.drawGuess;
                          if (!dg || !dg.phase || dg.phase === 'idle' || dg.phase === 'game_over') {
                            await handleResetDrawGuess();
                          }
                        } else if (toLaunch === 'domino') {
                          const dom = gamesState.domino;
                          if (!dom || !dom.phase || dom.phase === 'idle' || dom.phase === 'round_over') {
                            await handleResetDomino();
                          }
                        } else if (toLaunch === 'uno') {
                          const un = gamesState.uno;
                          if (!un || !un.phase || un.phase === 'idle' || un.phase === 'round_over') {
                            await handleResetUno();
                          }
                        }
                        setActiveGame(toLaunch);
                      }}
                      haptic
                      scaleTo={0.97}
                      style={[styles.launchPlayBtnWrap, { shadowColor: gameInfo.iconColor }]}
                      accessibilityLabel={`Iniciar partida de ${gameInfo.label}`}
                    >
                      <LinearGradient
                        colors={[gameInfo.iconColor, `${gameInfo.iconColor}DD`]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.launchPlayBtn}
                      >
                        <Ionicons name="play" size={18} color="#ffffff" />
                        <Text style={styles.launchPlayBtnText}>
                          {status.isMyTurn ? 'Jugar mi Turno' : 'Iniciar Partida'}
                        </Text>
                      </LinearGradient>
                    </PressableScale>

                    <TouchableOpacity
                      style={[
                        styles.launchCancelBtn,
                        { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                      ]}
                      onPress={() => setPendingGameToLaunch(null)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.launchCancelText, { color: colors.textSecondary }]}>
                        Cancelar
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Pressable>
            );
          })()}
        </Pressable>
      </Modal>

      {/* ================= PANTALLA COMPLETA DEL JUEGO ACTIVO (HEADER MÍNIMO + BARRA INFERIOR OCULTA) ================= */}
      <Modal
        visible={Boolean(activeGame)}
        animationType="slide"
        onRequestClose={() => setActiveGame(null)}
      >
        <SafeAreaView style={[styles.gameFullScreenContainer, { backgroundColor: colors.background }]}>
          <ThemeBackdrop />
          <StatusBar style={isDark ? 'light' : 'dark'} />

          {/* Header Unificado Premium del Juego */}
          {activeGame && (
            <GameHeader
              gameId={activeGame}
              title={ALL_GAMES.find((g) => g.id === activeGame)?.label || 'Juego'}
              icon={(ALL_GAMES.find((g) => g.id === activeGame)?.icon as any) || 'game-controller'}
              turnLabel={getGameTurnLabel(activeGame)}
              isMyTurn={getGameStatus(activeGame).isMyTurn}
              currentTurnPlayer={
                activeGame === 'tictactoe'
                  ? gamesState.ticTacToe.turn
                  : activeGame === 'chess'
                  ? gamesState.chess.turn
                  : activeGame === 'battleship'
                  ? bs.turn
                  : activeGame === 'drawguess'
                  ? (gamesState.drawGuess?.drawer || 'Karla')
                  : activeGame === 'domino'
                  ? gamesState.domino?.turn
                  : activeGame === 'uno'
                  ? gamesState.uno?.turn
                  : null
              }
              onBack={() => setActiveGame(null)}
              onReset={() => handleResetCurrentGame()}
              onRefresh={() => void handleManualReloadGames()}
              isRefreshing={isReloadingGames}
              onPressScore={(p) => handleOpenScoreBreakdown(p || 'all')}
              primaryColor={primaryColor}
              partnerOnline={partnerPresence.online}
              partnerInSameGame={partnerPresence.online && partnerPresence.activeGame === activeGame}
            />
          )}

          {/* Arena del Juego Montada con Scroll Adaptable que Centra Verticalmente */}
          {activeGame === 'drawguess' || activeGame === 'domino' || activeGame === 'uno' ? (
            <View style={{ flex: 1, width: '100%' }}>
              {renderActiveGameArena(true)}
            </View>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              scrollEnabled={activeGame !== 'battleship'}
              contentContainerStyle={styles.gameActiveScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {activeGame && renderActiveGameArena(true)}
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>

      {/* ================= GRAN MODAL DE CELEBRACIÓN DE VICTORIA ALEGRE ================= */}
      <CelebrationOverlay
        visible={Boolean(victoryCelebration)}
        winnerName={victoryCelebration?.winnerName || ''}
        gameTitle={victoryCelebration?.gameTitle || ''}
        pointsEarned={victoryCelebration?.pointsEarned || 100}
        subtitle={victoryCelebration?.subtitle || ''}
        petName={petMeta.name}
        petAccessory={petMeta.accessory}
        onPlayAgain={() => {
          if (victoryCelebration) {
            const cb = victoryCelebration.onPlayAgain;
            setVictoryCelebration(null);
            cb();
          }
        }}
        onViewBoard={() => setVictoryCelebration(null)}
        onClose={() => {
          setVictoryCelebration(null);
          setActiveGame(null);
        }}
      />

      {/* Modal Retar a mi Pareja en el Ahorcado */}
      <Modal
        visible={isCustomWordModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCustomWordModalOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Retar a mi Pareja</Text>
              <TouchableOpacity onPress={() => setIsCustomWordModalOpen(false)}>
                <Ionicons name="close" size={22} color="#6c757d" />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.inputLabel}>Palabra Secreta</Text>
              <TextInput
                value={customWordInput}
                onChangeText={setCustomWordInput}
                placeholder="Ej. GUITARRA, DINOSAURIO, PIZZA..."
                placeholderTextColor="#adb5bd"
                autoCapitalize="characters"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Categoría</Text>
              <TextInput
                value={customCatInput}
                onChangeText={setCustomCatInput}
                placeholder="Ej. Películas, Comida, Objetos..."
                placeholderTextColor="#adb5bd"
                style={styles.modalInput}
              />

              <Text style={styles.inputLabel}>Pista para que la adivine</Text>
              <TextInput
                value={customHintInput}
                onChangeText={setCustomHintInput}
                placeholder="Ej. Instrumento de seis cuerdas..."
                placeholderTextColor="#adb5bd"
                style={styles.modalInput}
              />

              <TouchableOpacity
                onPress={() => void handleSaveCustomHangman()}
                style={[styles.primaryGameBtn, { backgroundColor: primaryColor, marginTop: 16 }]}
              >
                <Ionicons name="send" size={16} color="#ffffff" />
                <Text style={styles.primaryGameBtnText}>Lanzar Reto (+100 pts)</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ================= MODAL DE DESGLOSE DE PUNTOS Y TORNEO SEMANAL ================= */}
      <GameScoreBreakdownModal
        visible={isBreakdownModalOpen}
        onClose={() => setIsBreakdownModalOpen(false)}
        leaderboard={gamesState.leaderboard}
        initialPlayer={breakdownPlayer}
        primaryColor={primaryColor}
        petAccessory={petMeta.accessory}
      />
    </SafeAreaView>
  );
};

const makeStyles = (c: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  lobbyZeroScrollContainer: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 2,
    paddingBottom: 10,
    gap: 6,
  },
  lobbyGamesGridArea: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  lobbyGridRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  lobbyCol: {
    flex: 1,
  },
  lobbyCardMiniStats: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  gameActiveScrollContent: {
    flexGrow: 1,
    width: '100%',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingBottom: 24,
  },
  lobbyCardOuter: {
    flex: 1,
    width: '100%',
    borderRadius: 22,
  },
  lobbyCardCompact: {
    flex: 1,
    width: '100%' as const,
    borderRadius: 21,
    paddingTop: 10,
    paddingBottom: 9,
    paddingHorizontal: 11,
    justifyContent: 'space-between' as const,
    overflow: 'hidden' as const,
    position: 'relative' as const,
  },
  lobbyCardTopStripe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
    opacity: 0.85,
  },
  lobbyCardWatermark: {
    position: 'absolute',
    right: -10,
    bottom: -10,
    opacity: 0.08,
    transform: [{ rotate: '-12deg' }],
  },
  lobbyCardTopRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  lobbyCardIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lobbyCardTitle: {
    fontSize: 15.5,
    fontFamily: FONT_FAMILY.displaySemi,
    textAlign: 'left',
  },
  lobbyCardFooter: {
    width: '100%',
    alignItems: 'flex-start',
    gap: 2,
  },
  lobbyCardStatsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  lobbyCardDesc: {
    fontSize: 10,
    textAlign: 'center',
    lineHeight: 12,
    paddingHorizontal: 2,
  },
  turnBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  lobbyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  launchModalOverlay: {
    flex: 1,
    backgroundColor: c.overlay,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  launchModalCard: {
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
    ...elevation(3, c),
  },
  launchHeroBanner: {
    width: '100%' as const,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    position: 'relative' as const,
    overflow: 'hidden' as const,
  },
  launchHeroCloseBtn: {
    position: 'absolute',
    top: 14,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  launchHeroWatermark: {
    position: 'absolute',
    right: -18,
    bottom: -24,
    opacity: 0.14,
    transform: [{ rotate: '-14deg' }],
  },
  launchHeroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingRight: 28,
  },
  launchHeroIconPill: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchHeroStatusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
    marginBottom: 5,
  },
  launchHeroStatusText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  launchHeroTitle: {
    fontSize: 24,
    fontFamily: FONT_FAMILY.display,
    color: '#ffffff',
    lineHeight: 28,
  },
  launchHeroSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
    lineHeight: 16,
  },
  launchModalBody: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    gap: 14,
  },
  launchModalScoreBox: {
    width: '100%' as const,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  launchModalScoreTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  launchModalPlayerScore: {
    flex: 1,
    gap: 6,
  },
  launchMiniAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  launchMiniCrown: {
    position: 'absolute',
    top: -8,
    right: -4,
    fontSize: 11,
  },
  launchMiniAvatarImg: {
    width: '100%',
    height: '100%',
  },
  launchMiniAvatarText: {
    fontSize: 13,
    fontWeight: '900',
  },
  launchModalPlayerName: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  launchBigWins: {
    fontSize: 20,
    fontFamily: FONT_FAMILY.display,
  },
  launchModalPlayerWins: {
    fontSize: 11,
    fontWeight: '600',
  },
  launchModalPlayerPts: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  launchModalVsDivider: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  launchModalVsCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchModalVsText: {
    fontSize: 9.5,
    fontWeight: '900',
  },
  launchActionsRow: {
    width: '100%',
    gap: 8,
  },
  launchPlayBtnWrap: {
    width: '100%',
    borderRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 6,
  },
  launchPlayBtn: {
    width: '100%' as const,
    height: 52,
    borderRadius: 18,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
  },
  launchPlayBtnText: {
    color: '#ffffff',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  launchCancelBtn: {
    width: '100%',
    height: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  launchCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  lobbyScoreboard: {
    borderRadius: 20,
    paddingVertical: SPACE[2],
    paddingHorizontal: SPACE[3],
    borderWidth: 1,
    marginTop: 2,
  },
  lobbyScoreTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  lobbyPlayer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  lobbyAvatarWrap: {
    position: 'relative',
  },
  lobbyAvatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  lobbyAvatarImg: {
    width: '100%',
    height: '100%',
  },
  leaderCrownBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  leaderCrownEmoji: {
    fontSize: 9,
    lineHeight: 11,
  },
  lobbyAvatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
  lobbyPlayerName: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.displaySemi,
  },
  lobbyScorePills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  lobbyPoints: {
    fontSize: 11,
    fontWeight: '800',
  },
  lobbyStars: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  lobbyCenterMascotBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  lobbyPochitoMiniWrap: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -2,
  },
  lobbyVsPill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  lobbyVsPillText: {
    fontSize: 8.5,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  duelTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    flexDirection: 'row',
    marginTop: 6,
  },
  duelFillLeft: {
    height: '100%' as const,
  },
  duelFillRight: {
    height: '100%' as const,
  },
  gameFullScreenContainer: {
    flex: 1,
  },
  arenaCard: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: 20,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
    justifyContent: 'space-between',
  },
  primaryGameBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  primaryGameBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: c.primaryOn,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: c.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE[5],
  },
  modalCard: {
    width: '100%',
    maxWidth: 370,
    backgroundColor: c.surface,
    borderRadius: RADII.lg,
    padding: SPACE[5],
    ...elevation(3, c),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 19,
    color: c.text,
    fontFamily: FONT_FAMILY.display,
  },
  inputLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.sansSemi,
    color: c.textSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: c.text,
  },
});
