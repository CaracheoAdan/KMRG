import { MovieItem, MovieMatchSession, MovieMatchVote, UserProfile } from '../../types';

export function createEmptyMovieMatchSession(): MovieMatchSession {
  return {
    sessionId: `mm-${Date.now()}`,
    votesKarla: {},
    votesJavier: {},
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Normaliza una sesión de Match de Películas asegurando que ambos mapas de votos existan.
 */
export function normalizeMovieMatchSession(
  raw?: Partial<MovieMatchSession> | null,
): MovieMatchSession {
  if (!raw || typeof raw !== 'object') {
    return createEmptyMovieMatchSession();
  }
  return {
    sessionId: typeof raw.sessionId === 'string' && raw.sessionId.trim() ? raw.sessionId : `mm-${Date.now()}`,
    votesKarla: raw.votesKarla && typeof raw.votesKarla === 'object' ? { ...raw.votesKarla } : {},
    votesJavier: raw.votesJavier && typeof raw.votesJavier === 'object' ? { ...raw.votesJavier } : {},
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

/**
 * Registra el voto ('yes' | 'no') de un perfil para una película en la sesión actual.
 */
export function castMovieMatchVote(
  session: MovieMatchSession,
  profile: UserProfile,
  movieId: string,
  vote: MovieMatchVote,
): MovieMatchSession {
  const normalized = normalizeMovieMatchSession(session);
  if (profile === 'Karla') {
    return {
      ...normalized,
      votesKarla: {
        ...normalized.votesKarla,
        [movieId]: vote,
      },
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    ...normalized,
    votesJavier: {
      ...normalized.votesJavier,
      [movieId]: vote,
    },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Deshace el voto de un perfil para una película específica (Control y libertad del usuario).
 */
export function undoMovieMatchVote(
  session: MovieMatchSession,
  profile: UserProfile,
  movieId: string,
): MovieMatchSession {
  const normalized = normalizeMovieMatchSession(session);
  if (profile === 'Karla') {
    const nextVotes = { ...normalized.votesKarla };
    delete nextVotes[movieId];
    return {
      ...normalized,
      votesKarla: nextVotes,
      updatedAt: new Date().toISOString(),
    };
  }
  const nextVotes = { ...normalized.votesJavier };
  delete nextVotes[movieId];
  return {
    ...normalized,
    votesJavier: nextVotes,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Combina dos sesiones de Match de Películas (local y remota) sin perder votos concurrentes.
 * Si tienen distinto `sessionId`, gana la sesión reiniciada más recientemente (`updatedAt`).
 */
export function mergeMovieMatchSessions(
  local?: MovieMatchSession | null,
  remote?: MovieMatchSession | null,
): MovieMatchSession | undefined {
  if (!local && !remote) return undefined;
  if (!local) return normalizeMovieMatchSession(remote);
  if (!remote) return normalizeMovieMatchSession(local);

  const l = normalizeMovieMatchSession(local);
  const r = normalizeMovieMatchSession(remote);

  if (l.sessionId !== r.sessionId) {
    return l.updatedAt >= r.updatedAt ? l : r;
  }

  return {
    sessionId: l.sessionId,
    votesKarla: { ...r.votesKarla, ...l.votesKarla },
    votesJavier: { ...r.votesJavier, ...l.votesJavier },
    updatedAt: l.updatedAt >= r.updatedAt ? l.updatedAt : r.updatedAt,
  };
}

/**
 * Devuelve todas las películas pendientes en las que ambos votaron 'yes'.
 */
export function getMatchedMovies(
  movies: MovieItem[],
  session?: MovieMatchSession | null,
): MovieItem[] {
  if (!session) return [];
  return movies.filter(
    (m) =>
      !m.watched &&
      session.votesKarla?.[m.id] === 'yes' &&
      session.votesJavier?.[m.id] === 'yes',
  );
}

/**
 * Devuelve las películas pendientes que el perfil activo todavía no ha votado en la sesión.
 */
export function getUnvotedPendingMovies(
  movies: MovieItem[],
  session: MovieMatchSession,
  profile: UserProfile,
): MovieItem[] {
  const myVotes = profile === 'Karla' ? session.votesKarla : session.votesJavier;
  return movies.filter((m) => !m.watched && !myVotes?.[m.id]);
}

/**
 * Verifica si el último voto recién emitido provocó un nuevo match instantáneo.
 */
export function isInstantMovieMatch(
  session: MovieMatchSession,
  profile: UserProfile,
  movieId: string,
  vote: MovieMatchVote,
): boolean {
  if (vote !== 'yes') return false;
  const partnerVotes = profile === 'Karla' ? session.votesJavier : session.votesKarla;
  return partnerVotes?.[movieId] === 'yes';
}
