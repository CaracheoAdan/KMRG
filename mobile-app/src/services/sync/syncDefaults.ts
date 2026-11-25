import {
  DominoState,
  DrawGuessState,
  HomeState,
  MoviesAndPlansState,
  SpecialPlace,
  UnoState,
  UserProfile,
} from '../../types';

export const DEFAULT_SPECIAL_PLACES: SpecialPlace[] = [
  {
    id: 'place-1792771302670',
    title: 'Primer beso 💜',
    category: 'Primera Vez',
    address: '20.51399, -100.82658',
    date: '2026-10-23',
    notes:
      'Desde este día, supe que quería estar contigo el resto de mi vida, sin importar qué pasara.',
    rating: 5,
    latitude: 20.513986925980635,
    longitude: -100.8265775063644,
    mapX: 50,
    mapY: 50,
    addedBy: 'Javier',
    favorite: true,
  },
];

export const DEFAULT_HOME_STATE: HomeState = {
  anniversaryDate: '2024-02-14',
  nextEventTitle: '',
  nextEventDate: '',
  nextEventTime: '',
  nextEventUpdatedAt: '1970-01-01T00:00:00.000Z',
  streakCount: 1,
  lastInteractionDate: '1970-01-01',
  moods: {
    Javier: {
      emoji: 'Enamorado/a',
      status: '',
      song: '',
      updatedAt: '1970-01-01T00:00:00.000Z',
    },
    Karla: {
      emoji: 'Enamorado/a',
      status: '',
      song: '',
      updatedAt: '1970-01-01T00:00:00.000Z',
    },
  },
  stickyNote: {
    author: 'Javier',
    text: '',
    updatedAt: '1970-01-01T00:00:00.000Z',
  },
  loveReasons: [],
  timeCapsules: [],
  couplePet: {
    name: 'Pochito',
    happiness: 100,
    xp: 0,
    level: 1,
    heartsFedTotal: 0,
    heartsFedKarla: 0,
    heartsFedJavier: 0,
    lastFedAt: '1970-01-01T00:00:00.000Z',
    lastFedBy: 'Javier',
  },
  partnerProfiles: {
    Karla: {
      id: 'Karla',
      displayName: 'Karlita',
      avatarUri: null,
      updatedAt: '1970-01-01T00:00:00.000Z',
    },
    Javier: {
      id: 'Javier',
      displayName: 'Javier',
      avatarUri: null,
      updatedAt: '1970-01-01T00:00:00.000Z',
    },
  },
};

export const DEFAULT_MOVIES_STATE: MoviesAndPlansState = {
  movies: [],
  bucketList: [],
  foodOptions: [
    'Taquitos',
    'Sushi',
    'Pizza en pijama',
    'Hamburguesas y papas',
    'Alitas y Boneless',
    'Cafecito y Postre',
    'Cine con Nachos y Palomitas',
    'Ida por helado',
  ],
};

export interface ChessPiece {
  type: 'p' | 'r' | 'n' | 'b' | 'q' | 'k';
  color: 'w' | 'b'; // 'w' = Karlita, 'b' = Javier
}

export interface BattleshipShip {
  id: string;
  name: string;
  size: number;
  orientation: 'H' | 'V';
  cells: number[]; // Índices 0..99 en cuadrícula naval oficial 10x10
}

export const BATTLESHIP_FLEET_TEMPLATE: Array<{ id: string; name: string; size: number }> = [
  { id: 'carrier', name: 'Portaaviones', size: 5 },
  { id: 'battleship', name: 'Acorazado', size: 4 },
  { id: 'cruiser', name: 'Crucero', size: 3 },
  { id: 'submarine', name: 'Submarino', size: 3 },
  { id: 'destroyer', name: 'Destructor', size: 2 },
];

export const createRandomBattleshipFleet = (): BattleshipShip[] => {
  const occupied = new Set<number>();
  const fleet: BattleshipShip[] = [];

  for (const spec of BATTLESHIP_FLEET_TEMPLATE) {
    let placed = false;
    let attempts = 0;
    while (!placed && attempts < 300) {
      attempts++;
      const horizontal = Math.random() < 0.5;
      const maxR = horizontal ? 10 : 10 - spec.size + 1;
      const maxC = horizontal ? 10 - spec.size + 1 : 10;
      const r = Math.floor(Math.random() * maxR);
      const c = Math.floor(Math.random() * maxC);

      const candidate: number[] = [];
      let collision = false;
      for (let i = 0; i < spec.size; i++) {
        const nr = horizontal ? r : r + i;
        const nc = horizontal ? c + i : c;
        const idx = nr * 10 + nc;
        if (
          nr < 0 ||
          nr >= 10 ||
          nc < 0 ||
          nc >= 10 ||
          idx < 0 ||
          idx >= 100 ||
          occupied.has(idx)
        ) {
          collision = true;
          break;
        }
        candidate.push(idx);
      }

      if (!collision) {
        candidate.forEach((idx) => occupied.add(idx));
        fleet.push({
          id: spec.id,
          name: spec.name,
          size: spec.size,
          orientation: horizontal ? 'H' : 'V',
          cells: candidate,
        });
        placed = true;
      }
    }
  }
  return fleet;
};

export interface GameScoreItem {
  winsKarla: number;
  winsJavier: number;
  pointsKarla: number;
  pointsJavier: number;
  trophiesKarla: number;
  trophiesJavier: number;
}

export interface GameScoreBreakdown {
  tictactoe: GameScoreItem;
  sudoku: GameScoreItem;
  chess: GameScoreItem;
  hangman: GameScoreItem;
  battleship: GameScoreItem;
  drawguess: GameScoreItem;
  domino: GameScoreItem;
  uno: GameScoreItem;
}

export interface WeeklyChampionSummary {
  weekKey: string;
  winner: UserProfile | 'Empate';
  pointsKarla: number;
  pointsJavier: number;
  trophiesKarla: number;
  trophiesJavier: number;
}

export interface GamesLeaderboard {
  pointsKarla: number;
  pointsJavier: number;
  trophiesKarla: number;
  trophiesJavier: number;
  weekKey: string;
  breakdown: GameScoreBreakdown;
  lastWeekSummary?: WeeklyChampionSummary | null;
}

export const UNIFIED_GAME_REWARDS = {
  POINTS_PER_WIN: 100,
  TROPHIES_PER_WIN: 1,
  POINTS_PER_TIE: 30,
  TROPHIES_PER_TIE: 0,
} as const;

export function getWeeklyResetKey(d: Date = new Date()): string {
  const target = new Date(d.getTime());
  const dayNr = (target.getDay() + 6) % 7; // Monday = 0, Sunday = 6
  target.setDate(target.getDate() - dayNr + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + (((4 - target.getDay()) + 7) % 7));
  }
  const weekNumber = 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
  const year = new Date(firstThursday).getFullYear();
  return `${year}-W${String(weekNumber).padStart(2, '0')}`;
}

export function getDaysRemainingInWeek(d: Date = new Date()): number {
  const day = d.getDay();
  if (day === 0) return 0;
  return 7 - day;
}

export const createDefaultGameScoreItem = (): GameScoreItem => ({
  winsKarla: 0,
  winsJavier: 0,
  pointsKarla: 0,
  pointsJavier: 0,
  trophiesKarla: 0,
  trophiesJavier: 0,
});

export const createDefaultBreakdown = (): GameScoreBreakdown => ({
  tictactoe: createDefaultGameScoreItem(),
  sudoku: createDefaultGameScoreItem(),
  chess: createDefaultGameScoreItem(),
  hangman: createDefaultGameScoreItem(),
  battleship: createDefaultGameScoreItem(),
  drawguess: createDefaultGameScoreItem(),
  domino: createDefaultGameScoreItem(),
  uno: createDefaultGameScoreItem(),
});

export interface SudokuSessionState {
  sessionId: string;
  difficulty: 'easy' | 'medium' | 'hard';
  board: number[][];
  fixed: boolean[][];
  solution: number[][];
  notes: Record<string, number[]>;
  score: number;
  mistakes: number;
  completed: boolean;
  completedBy?: UserProfile | null;
  placedBy?: Record<string, UserProfile>;
  updatedAt?: number;
  version?: number;
}

export interface GamesState {
  leaderboard: GamesLeaderboard;
  ticTacToe: {
    board: Array<'Javier' | 'Karla' | null>;
    winningLine: number[] | null;
    turn: UserProfile;
    winner: UserProfile | 'Empate' | null;
    scoreJavier: number;
    scoreKarla: number;
    round: number;
    infiniteMode?: boolean;
    moveOrder?: number[];
    updatedAt?: number;
    version?: number;
  };
  sudoku: {
    bestScoreKarla: number;
    bestScoreJavier: number;
    completedCount: number;
    session?: SudokuSessionState | null;
  };
  hangman: {
    roundId?: string;
    word: string;
    hint: string;
    category: string;
    author: string;
    isPartnerChallenge: boolean;
    guessed: string[];
    status: 'playing' | 'won' | 'lost';
    winner?: UserProfile | null;
    scoreJavier: number;
    scoreKarla: number;
    streak: number;
    hintUsed?: boolean;
    updatedAt?: number;
    version?: number;
  };
  chess: {
    matchId?: string;
    board: Array<Array<ChessPiece | null>>;
    turn: 'w' | 'b';
    capturedByW: string[];
    capturedByB: string[];
    lastMove: { from: [number, number]; to: [number, number] } | null;
    winner: 'w' | 'b' | null;
    winsKarla: number;
    winsJavier: number;
    moveHistory?: string[];
    updatedAt?: number;
    version?: number;
  };
  battleship: {
    matchId?: string;
    phase: 'idle' | 'invited' | 'setup' | 'battle' | 'finished';
    invitedBy: UserProfile | null;
    lastUpdatedBy?: UserProfile | null;
    readyKarla: boolean;
    readyJavier: boolean;
    fleetKarla: BattleshipShip[];
    fleetJavier: BattleshipShip[];
    shotsByKarla: number[];
    shotsByJavier: number[];
    turn: UserProfile;
    lastShot: {
      shooter: UserProfile;
      cell: number;
      hit: boolean;
      sunkShipName?: string;
    } | null;
    winner: UserProfile | null;
    winsKarla: number;
    winsJavier: number;
    updatedAt?: number;
    version?: number;
  };
  drawGuess: DrawGuessState;
  domino: DominoState;
  uno: UnoState;
}

export const createInitialChessBoard = (): Array<Array<ChessPiece | null>> => {
  const backRow = (color: 'w' | 'b'): ChessPiece[] => [
    { type: 'r', color },
    { type: 'n', color },
    { type: 'b', color },
    { type: 'q', color },
    { type: 'k', color },
    { type: 'b', color },
    { type: 'n', color },
    { type: 'r', color },
  ];
  const pawnRow = (color: 'w' | 'b'): ChessPiece[] =>
    Array.from({ length: 8 }, () => ({ type: 'p', color }));
  const emptyRow = (): Array<ChessPiece | null> => Array.from({ length: 8 }, () => null);

  return [
    backRow('b'),
    pawnRow('b'),
    emptyRow(),
    emptyRow(),
    emptyRow(),
    emptyRow(),
    pawnRow('w'),
    backRow('w'),
  ];
};

export const DEFAULT_GAMES_STATE: GamesState = {
  leaderboard: {
    pointsKarla: 0,
    pointsJavier: 0,
    trophiesKarla: 0,
    trophiesJavier: 0,
    weekKey: getWeeklyResetKey(),
    breakdown: createDefaultBreakdown(),
    lastWeekSummary: null,
  },
  ticTacToe: {
    board: Array(9).fill(null),
    winningLine: null,
    turn: 'Karla',
    winner: null,
    scoreJavier: 0,
    scoreKarla: 0,
    round: 1,
    updatedAt: 0,
    version: 0,
  },
  sudoku: {
    bestScoreKarla: 0,
    bestScoreJavier: 0,
    completedCount: 0,
    session: null,
  },
  hangman: {
    roundId: 'hm_initial',
    word: 'GUITARRA',
    hint: 'Instrumento musical de seis cuerdas con caja de resonancia',
    category: 'Objetos',
    author: 'Juego Normal',
    isPartnerChallenge: false,
    guessed: [],
    status: 'playing',
    winner: null,
    scoreJavier: 0,
    scoreKarla: 0,
    streak: 0,
    updatedAt: 0,
    version: 0,
  },
  chess: {
    matchId: 'chess_initial',
    board: createInitialChessBoard(),
    turn: 'w',
    capturedByW: [],
    capturedByB: [],
    lastMove: null,
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
    updatedAt: 0,
    version: 0,
  },
  battleship: {
    matchId: 'bs_initial',
    phase: 'idle',
    invitedBy: null,
    readyKarla: false,
    readyJavier: false,
    fleetKarla: createRandomBattleshipFleet(),
    fleetJavier: createRandomBattleshipFleet(),
    shotsByKarla: [],
    shotsByJavier: [],
    turn: 'Karla',
    lastShot: null,
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
    updatedAt: 0,
    version: 0,
  },
  drawGuess: {
    phase: 'idle',
    currentRound: 1,
    drawer: 'Karla',
    guesser: 'Javier',
    wordChoices: null,
    selectedWord: null,
    selectedWordDifficulty: null,
    selectedWordCategory: null,
    wordLength: 0,
    roundDeadline: null,
    isPaused: false,
    pausedSecondsRemaining: null,
    lastActiveTimestamp: null,
    strokes: [],
    attempts: [],
    revealedIndices: [],
    usedHint: false,
    roundPoints: 0,
    scoreKarla: 0,
    scoreJavier: 0,
    guesserScoreKarla: 0,
    guesserScoreJavier: 0,
    correctGuessesKarla: 0,
    correctGuessesJavier: 0,
    totalGuessTimeKarla: 0,
    totalGuessTimeJavier: 0,
    usedWords: [],
    roundsHistory: [],
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
  },
  domino: {
    phase: 'idle',
    board: [],
    openLeft: null,
    openRight: null,
    handKarla: [],
    handJavier: [],
    boneyard: [],
    turn: 'Karla',
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
    consecutivePasses: 0,
    lastAction: null,
  },
  uno: {
    phase: 'idle',
    deck: [],
    discardPile: [],
    currentCard: { id: 'red-7-init', color: 'red', value: '7' },
    currentColor: 'red',
    handKarla: [],
    handJavier: [],
    turn: 'Karla',
    calledUnoKarla: false,
    calledUnoJavier: false,
    winner: null,
    winsKarla: 0,
    winsJavier: 0,
    lastAction: null,
  },
};
