import { HANGMAN_DICTIONARY, HangmanWordItem } from '../hangmanDictionary';
import { UserProfile } from '../../../types';

export const MAX_HANGMAN_WRONG = 6;

export function sanitizeCustomHangmanWord(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-ZÑ ]/g, '');
}

export function pickRandomHangmanWord(currentWord: string): HangmanWordItem {
  const available = HANGMAN_DICTIONARY.filter((d) => d.word !== currentWord);
  return available[Math.floor(Math.random() * available.length)] || HANGMAN_DICTIONARY[0];
}

export function countHangmanWrongGuesses(word: string, guessed: string[]): number {
  const upper = word.toUpperCase();
  return guessed.filter((l) => !upper.includes(l)).length;
}

export function evaluateHangmanGuess(params: {
  word: string;
  guessed: string[];
  letter: string;
  streak: number;
  scoreKarla: number;
  scoreJavier: number;
  player: UserProfile;
}): {
  nextGuessed: string[];
  status: 'playing' | 'won' | 'lost';
  winner: UserProfile | null;
  streak: number;
  scoreKarla: number;
  scoreJavier: number;
} {
  const { word, guessed, letter, streak, scoreKarla, scoreJavier, player } = params;
  const upper = (word || '').toUpperCase();
  const nextGuessed = guessed.includes(letter) ? [...guessed] : [...guessed, letter];
  const nextWrong = countHangmanWrongGuesses(upper, nextGuessed);
  const hasPlayableLetters = /[A-ZÑ]/.test(upper);
  const allRevealed =
    hasPlayableLetters &&
    upper.split('').every((ch) => ch === ' ' || nextGuessed.includes(ch));

  let status: 'playing' | 'won' | 'lost' = 'playing';
  let winner: UserProfile | null = null;
  let nextStreak = streak;
  let nextScoreK = scoreKarla;
  let nextScoreJ = scoreJavier;

  if (allRevealed) {
    status = 'won';
    winner = player;
    nextStreak += 1;
    if (player === 'Karla') nextScoreK += 1;
    else nextScoreJ += 1;
  } else if (nextWrong >= MAX_HANGMAN_WRONG) {
    status = 'lost';
    nextStreak = 0;
  }

  return {
    nextGuessed,
    status,
    winner,
    streak: nextStreak,
    scoreKarla: nextScoreK,
    scoreJavier: nextScoreJ,
  };
}
