export interface Message {
  id: string;
  sender?: string;
  recipient?: string;
  content: string;
  scheduled_date: string;
  theme_color: string;
  is_read: boolean;
  created_at: string;
}

export interface Milestone {
  id: string;
  author?: string;
  title: string;
  date: string;
  image_url: string;
  created_at: string;
}

export interface Interaction {
  id: string;
  sender?: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export type UserProfile = 'Javier' | 'Karla';

export interface PartnerProfileInfo {
  id: UserProfile;
  displayName: string;
  avatarUri?: string | null;
  updatedAt?: string;
}

export type PetAccessoryType =
  | 'none'
  | 'crown'
  | 'bow'
  | 'flower'
  | 'sunglasses'
  | 'party_hat'
  | 'beret'
  | 'headphones'
  | 'scarf'
  | 'halo'
  | 'wizard'
  | 'loincloth';

export interface CouplePetState {
  name: string;
  happiness: number; // 0..100
  xp: number; // 0..100
  level: number;
  heartsFedTotal: number;
  heartsFedKarla?: number;
  heartsFedJavier?: number;
  lastFedAt: string; // ISO string
  lastFedBy?: UserProfile;
  accessory?: PetAccessoryType;
  unlockedAccessories?: string[];
}

export type RootTabParamList = {
  Hoy: undefined;
  Cine: undefined;
  Escribir: undefined;
  Juegos: undefined;
  Nosotros: undefined;
};

export interface UserMood {
  emoji: string;
  status: string;
  feeling?: string;
  song?: string;
  updatedAt: string;
}

export interface LoveReason {
  id: string;
  author: UserProfile;
  text: string;
}

export interface TimeCapsuleItem {
  id: string;
  sender: UserProfile;
  recipient: UserProfile;
  title: string;
  occasion: string;
  content: string;
  unlockDate: string; // YYYY-MM-DD
  themeColor: string;
  createdAt: string;
  openedAt?: string;
  isOpened?: boolean;
  photoUrl?: string;
  audioUri?: string;
}

export type PlaceCategory =
  | 'Restaurante'
  | 'Viaje'
  | 'Primera Vez'
  | 'Cita Especial'
  | 'Mirador'
  | 'Cafetería';

export interface SpecialPlace {
  id: string;
  title: string;
  category: PlaceCategory;
  address: string;
  date: string;
  notes: string;
  rating: number;
  latitude: number;
  longitude: number;
  mapX: number; // 10..90 % en el lienzo cartográfico
  mapY: number; // 12..88 % en el lienzo cartográfico
  imageUri?: string;
  addedBy: UserProfile;
  favorite?: boolean;
}

export interface QuickNoteMessage {
  id: string;
  sender: UserProfile;
  text?: string;
  sticker?: string;
  audioUri?: string;
  audioDurationSeconds?: number;
  photoUrl?: string;
  createdAt: string;
}

export interface TodaySongData {
  title: string;
  artist: string;
  dedication?: string;
  addedBy: UserProfile;
  url?: string;
  updatedAt: string;
}

export interface LetterExtraData {
  messageId: string;
  photoUrl?: string;
  reaction?: string;
  replyText?: string;
  repliedBy?: UserProfile;
  updatedAt: string;
}

export interface HomeState {
  anniversaryDate: string; // YYYY-MM-DD
  nextEventTitle: string;
  nextEventDate: string; // YYYY-MM-DD
  nextEventTime?: string; // HH:mm opcional
  nextEventUpdatedAt?: string;
  streakCount: number;
  lastInteractionDate: string;
  moods: {
    Javier: UserMood;
    Karla: UserMood;
  };
  stickyNote: {
    author: UserProfile;
    text: string;
    updatedAt: string;
  };
  loveReasons: LoveReason[];
  timeCapsules?: TimeCapsuleItem[];
  couplePet?: CouplePetState;
  partnerProfiles?: {
    Karla: PartnerProfileInfo;
    Javier: PartnerProfileInfo;
  };
  pushTokens?: {
    Karla?: string;
    Javier?: string;
  };
  quickNotes?: QuickNoteMessage[];
  todaySong?: TodaySongData;
  letterExtras?: Record<string, LetterExtraData>;
  deletedIds?: string[];
}

export interface MovieItem {
  id: string;
  title: string;
  genre: string;
  addedBy: UserProfile;
  watched: boolean;
  watchedDate?: string;
  ratingJavier?: number;
  ratingKarla?: number;
  notes?: string;
  posterUrl?: string;
  year?: string;
  director?: string;
  synopsis?: string;
}

export interface BucketItem {
  id: string;
  title: string;
  completed: boolean;
  completedDate?: string;
  addedBy: UserProfile;
}

export type MovieMatchVote = 'yes' | 'no';

export interface MovieMatchSession {
  sessionId: string;
  votesKarla: Record<string, MovieMatchVote>;
  votesJavier: Record<string, MovieMatchVote>;
  updatedAt: string;
}

export interface MoviesAndPlansState {
  movies: MovieItem[];
  bucketList: BucketItem[];
  foodOptions: string[];
  deletedIds?: string[];
  movieMatchSession?: MovieMatchSession;
}

// =========================================================================
// DIBUJA Y ADIVINA (PICTIONARY EN TIEMPO REAL)
// =========================================================================

export type DrawGuessPhase =
  | 'idle'
  | 'choosing_word'
  | 'drawing'
  | 'round_end'
  | 'game_over';

export interface DrawGuessPoint {
  x: number;
  y: number;
}

export interface DrawGuessStroke {
  id: string;
  color: string;
  strokeWidth: number;
  points: DrawGuessPoint[];
  isEraser?: boolean;
  isFill?: boolean;
}

export interface DrawGuessRoundRecord {
  roundNumber: number;
  drawer: UserProfile;
  guesser: UserProfile;
  word: string;
  difficulty: 'facil' | 'media' | 'dificil';
  category: string;
  categoryEmoji?: string;
  pointsBase: number;
  pointsBonus: number;
  guessed: boolean;
  guessedAtSecondsLeft?: number;
  usedHint?: boolean;
  strokes: DrawGuessStroke[];
}

export interface DrawGuessState {
  phase: DrawGuessPhase;
  currentRound: number; // 1 a 6
  drawer: UserProfile;
  guesser: UserProfile;
  wordChoices?: {
    easy: { word: string; difficulty: string; category: string; categoryEmoji?: string; points: number };
    medium: { word: string; difficulty: string; category: string; categoryEmoji?: string; points: number };
    hard: { word: string; difficulty: string; category: string; categoryEmoji?: string; points: number };
  } | null;
  selectedWord?: string | null;
  selectedWordDifficulty?: 'facil' | 'media' | 'dificil' | null;
  selectedWordCategory?: string | null;
  categoryEmoji?: string | null;
  wordLength?: number;
  wordMask?: string;
  selectedWordHash?: string | null;
  wordSalt?: string | null;
  almostHashes?: string[];
  drawerWord?: string | null;
  roundDeadline?: number | null; // UNIX timestamp (ms)
  isPaused?: boolean;
  pausedSecondsRemaining?: number | null;
  lastActiveTimestamp?: number | null;
  strokes: DrawGuessStroke[];
  attempts: Array<{ player: UserProfile; guess: string; timestamp: number; isClose?: boolean; isCorrect?: boolean }>;
  revealedIndices: number[];
  usedHint: boolean;
  roundPoints: number;
  scoreKarla: number;
  scoreJavier: number;
  guesserScoreKarla: number;
  guesserScoreJavier: number;
  correctGuessesKarla: number;
  correctGuessesJavier: number;
  totalGuessTimeKarla: number;
  totalGuessTimeJavier: number;
  usedWords: string[];
  roundsHistory: DrawGuessRoundRecord[];
  winner: UserProfile | 'Empate' | null;
  winsKarla: number;
  winsJavier: number;
  updatedAt?: number | string;
  strokesUpdatedAt?: number;
  version?: number;
  isDrawingLive?: boolean;
}

// =========================================================================
// DOMINÓ (DUELO CLÁSICO EN PAREJA - 28 FICHAS)
// =========================================================================

export interface DominoTile {
  id: string;
  left: number;
  right: number;
}

export interface DominoPlacedTile {
  tile: DominoTile;
  placedLeft: number;
  placedRight: number;
}

export interface DominoState {
  phase: 'idle' | 'picking' | 'playing' | 'round_over';
  board: DominoPlacedTile[];
  openLeft: number | null;
  openRight: number | null;
  handKarla: DominoTile[];
  handJavier: DominoTile[];
  boneyard: DominoTile[];
  turn: UserProfile;
  winner: UserProfile | 'Empate' | null;
  winsKarla: number;
  winsJavier: number;
  scoreKarla?: number;
  scoreJavier?: number;
  openingTileId?: string | null;
  consecutivePasses: number;
  lastAction?: string | null;
  updatedAt?: number | string;
  version?: number;
}

// =========================================================================
// UNO (JUEGO DE CARTAS EN PAREJA)
// =========================================================================

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue' | 'wild';
export type UnoValue =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild_draw4';

export interface UnoCard {
  id: string;
  color: UnoColor;
  value: UnoValue;
}

export interface UnoState {
  phase: 'idle' | 'playing' | 'round_over';
  deck: UnoCard[];
  discardPile: UnoCard[];
  currentCard: UnoCard;
  currentColor: 'red' | 'yellow' | 'green' | 'blue';
  handKarla: UnoCard[];
  handJavier: UnoCard[];
  turn: UserProfile;
  hasDrawnThisTurn?: boolean;
  calledUnoKarla: boolean;
  calledUnoJavier: boolean;
  winner: UserProfile | null;
  winsKarla: number;
  winsJavier: number;
  scoreKarla?: number;
  scoreJavier?: number;
  lastAction?: string | null;
  updatedAt?: number | string;
  version?: number;
}
