import { PetAccessoryType } from '../../types';

export interface PochitoAchievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number; // 0..1
  rewardAccessory?: PetAccessoryType;
}

export interface PochitoProgressionInput {
  daysTogether: number;
  streakCount: number;
  heartsFedTotal: number;
  totalGamePoints: number;
  watchedMoviesCount: number;
  answeredQuestionsCount: number;
}

export interface PochitoProgressionSummary {
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressRatio: number; // 0..1
  title: string;
  achievements: PochitoAchievement[];
  unlockedAchievementsCount: number;
  recommendedAccessories: PetAccessoryType[];
}

const LEVEL_TITLES: Array<{ minLevel: number; title: string }> = [
  { minLevel: 20, title: 'Guardián Eterno del Amor' },
  { minLevel: 15, title: 'Osito Legendario' },
  { minLevel: 10, title: 'Compañero Inseparable' },
  { minLevel: 6, title: 'Cómplice de Aventuras' },
  { minLevel: 3, title: 'Osito Consentido' },
  { minLevel: 1, title: 'Pochito Bebé' },
];

export function getPochitoTitleForLevel(level: number): string {
  for (const tier of LEVEL_TITLES) {
    if (level >= tier.minLevel) return tier.title;
  }
  return 'Pochito Bebé';
}

/**
 * Calcula la progresión unificada de Pochito a partir de la actividad real de la pareja
 * en toda la app (días juntos, racha, corazones alimentados, juegos, cine y preguntas).
 */
export function computePochitoProgression(
  input: PochitoProgressionInput,
): PochitoProgressionSummary {
  const safeDays = Math.max(0, Math.floor(input.daysTogether || 0));
  const safeStreak = Math.max(0, Math.floor(input.streakCount || 0));
  const safeHearts = Math.max(0, Math.floor(input.heartsFedTotal || 0));
  const safeGames = Math.max(0, Math.floor(input.totalGamePoints || 0));
  const safeMovies = Math.max(0, Math.floor(input.watchedMoviesCount || 0));
  const safeQuestions = Math.max(0, Math.floor(input.answeredQuestionsCount || 0));

  const totalXp =
    safeHearts * 15 +
    safeStreak * 20 +
    safeGames * 10 +
    safeMovies * 25 +
    safeQuestions * 15 +
    Math.min(safeDays, 3650) * 2;

  const xpForNextLevel = 250;
  const level = Math.max(1, Math.floor(totalXp / xpForNextLevel) + 1);
  const xpInLevel = totalXp % xpForNextLevel;
  const progressRatio = Math.min(1, xpInLevel / xpForNextLevel);

  const achievements: PochitoAchievement[] = [
    {
      id: 'streak_7',
      title: 'Llama Constante',
      description: 'Alcanza una racha de 7 días juntos',
      icon: 'flame',
      unlocked: safeStreak >= 7,
      progress: Math.min(1, safeStreak / 7),
      rewardAccessory: 'scarf',
    },
    {
      id: 'hearts_50',
      title: 'Panzón Consentido',
      description: 'Alimenta a Pochito 50 veces con corazones',
      icon: 'heart',
      unlocked: safeHearts >= 50,
      progress: Math.min(1, safeHearts / 50),
      rewardAccessory: 'crown',
    },
    {
      id: 'games_20',
      title: 'Dúo Gamer',
      description: 'Acumula 20 puntos en los juegos de pareja',
      icon: 'game-controller',
      unlocked: safeGames >= 20,
      progress: Math.min(1, safeGames / 20),
      rewardAccessory: 'headphones',
    },
    {
      id: 'movies_10',
      title: 'Cinéfilos de Sofá',
      description: 'Vean 10 películas juntos en su lista de Cine',
      icon: 'film',
      unlocked: safeMovies >= 10,
      progress: Math.min(1, safeMovies / 10),
      rewardAccessory: 'sunglasses',
    },
    {
      id: 'questions_15',
      title: 'Almas Curiosas',
      description: 'Respondan 15 preguntas del día',
      icon: 'help-circle',
      unlocked: safeQuestions >= 15,
      progress: Math.min(1, safeQuestions / 15),
      rewardAccessory: 'wizard',
    },
    {
      id: 'days_365',
      title: 'Un Año de Historia',
      description: 'Celebrar al menos 365 días juntos',
      icon: 'sparkles',
      unlocked: safeDays >= 365,
      progress: Math.min(1, safeDays / 365),
      rewardAccessory: 'halo',
    },
  ];

  const unlockedAchievements = achievements.filter((a) => a.unlocked);
  const recommendedAccessories = unlockedAchievements
    .map((a) => a.rewardAccessory)
    .filter((acc): acc is PetAccessoryType => Boolean(acc));

  return {
    totalXp,
    level,
    xpInLevel,
    xpForNextLevel,
    progressRatio,
    title: getPochitoTitleForLevel(level),
    achievements,
    unlockedAchievementsCount: unlockedAchievements.length,
    recommendedAccessories,
  };
}
