import { BucketItem, MovieItem, MoviesAndPlansState } from '../../types';
import { sanitizeInput } from '../../theme/designSystem';
import {
  mergeMovieMatchSessions,
  normalizeMovieMatchSession,
} from '../feature/movieMatchLogic';
import { DEFAULT_MOVIES_STATE } from './syncDefaults';
import { stripLegacyEmoji } from './homeMerge';

export function normalizeMoviesState(state: MoviesAndPlansState): MoviesAndPlansState {
  const movies = Array.isArray(state.movies)
    ? state.movies.map((m) => ({
        ...m,
        title: sanitizeInput(m.title || '', 120),
        genre: stripLegacyEmoji(m.genre || 'Otro') || 'Otro',
        notes: m.notes ? sanitizeInput(m.notes, 300) : undefined,
      }))
    : DEFAULT_MOVIES_STATE.movies;

  const bucketList = Array.isArray(state.bucketList)
    ? state.bucketList.map((b) => ({
        ...b,
        title: stripLegacyEmoji(sanitizeInput(b.title || '', 160)),
      }))
    : DEFAULT_MOVIES_STATE.bucketList;

  const foodOptions = Array.isArray(state.foodOptions)
    ? state.foodOptions.map((f) => stripLegacyEmoji(sanitizeInput(f, 80))).filter(Boolean)
    : DEFAULT_MOVIES_STATE.foodOptions;

  return {
    movies,
    bucketList,
    foodOptions: foodOptions.length > 0 ? foodOptions : DEFAULT_MOVIES_STATE.foodOptions,
    deletedIds: Array.isArray(state.deletedIds) ? state.deletedIds : [],
    ...(state.movieMatchSession
      ? { movieMatchSession: normalizeMovieMatchSession(state.movieMatchSession) }
      : {}),
  };
}

export function mergeMoviesStates(
  base: MoviesAndPlansState,
  incoming: MoviesAndPlansState,
): MoviesAndPlansState {
  const normBase = normalizeMoviesState(base);
  const normIncoming = normalizeMoviesState(incoming);

  // Unir películas por ID sin perder ninguna calificación ni notas
  const moviesMap = new Map<string, MovieItem>();
  normBase.movies.forEach((m) => moviesMap.set(m.id, m));
  normIncoming.movies.forEach((m) => {
    if (moviesMap.has(m.id)) {
      const existing = moviesMap.get(m.id)!;
      moviesMap.set(m.id, {
        ...existing,
        ...m,
        watched: existing.watched || m.watched,
        ratingJavier: m.ratingJavier ?? existing.ratingJavier,
        ratingKarla: m.ratingKarla ?? existing.ratingKarla,
        notes: m.notes || existing.notes,
      });
    } else {
      moviesMap.set(m.id, m);
    }
  });

  // Unir bucket list por ID sin perder ítems completados
  const bucketMap = new Map<string, BucketItem>();
  normBase.bucketList.forEach((b) => bucketMap.set(b.id, b));
  normIncoming.bucketList.forEach((b) => {
    if (bucketMap.has(b.id)) {
      const existing = bucketMap.get(b.id)!;
      bucketMap.set(b.id, {
        ...existing,
        ...b,
        completed: existing.completed || b.completed,
      });
    } else {
      bucketMap.set(b.id, b);
    }
  });

  // Unir opciones de comida personalizadas
  const foods = Array.from(new Set([...normBase.foodOptions, ...normIncoming.foodOptions]));

  const deletedMovies = new Set([
    ...(normBase.deletedIds || []),
    ...(normIncoming.deletedIds || []),
  ]);
  const mergedMatchSession = mergeMovieMatchSessions(
    normBase.movieMatchSession,
    normIncoming.movieMatchSession,
  );
  return {
    movies: Array.from(moviesMap.values()).filter((m) => !deletedMovies.has(m.id)),
    bucketList: Array.from(bucketMap.values()).filter((b) => !deletedMovies.has(b.id)),
    foodOptions: foods.length > 0 ? foods : DEFAULT_MOVIES_STATE.foodOptions,
    deletedIds: Array.from(deletedMovies).slice(-200),
    ...(mergedMatchSession ? { movieMatchSession: mergedMatchSession } : {}),
  };
}
