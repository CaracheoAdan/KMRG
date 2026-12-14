import { MovieItem } from '../types';
import { toLocalDateString } from './StorageService';

export interface CatalogMovieResult {
  title: string;
  year: string;
  director: string;
  genre: string;
  posterUrl: string;
  synopsis: string;
}

export const BUCKET_IDEAS = [
  'Viaje a la playa juntos',
  'Picnic al atardecer',
  'Acampar bajo las estrellas',
  'Cocinar una cena especial',
  'Ir a un concierto juntos',
  'Maratón de pelis con palomitas',
];

export function getMovieCreatedTs(movie: MovieItem, originalIndex: number, total: number): number {
  if (movie.id && movie.id.startsWith('mov-')) {
    const parsed = Number(movie.id.slice(4));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return total - originalIndex;
}

export function getMovieWatchedDateKey(movie: MovieItem): string {
  return movie.watchedDate ? toLocalDateString(movie.watchedDate) : '';
}

export function getMovieNumericAvg(movie: MovieItem): number {
  if (movie.ratingJavier && movie.ratingKarla) {
    return (movie.ratingJavier + movie.ratingKarla) / 2;
  }
  return movie.ratingJavier || movie.ratingKarla || 0;
}

export function getDreamVisual(title: string): { icon: string; accent: string; label: string } {
  const t = title.toLowerCase();
  if (/(viaj|playa|mar|par[ií]s|jap[oó]n|europa|avi[oó]n|vuelo|conocer|ciudad|pueblo|caba[ñn]a|bosque|monta[ñn]a|hotel|ruta|carretera)/.test(t)) {
    return { icon: 'airplane', accent: '#0ea5e9', label: 'Viaje' };
  }
  if (/(cen|comer|cocinar|picnic|caf[eé]|vino|restaurante|postre|tacos|sushi|brunch|desayuno)/.test(t)) {
    return { icon: 'restaurant', accent: '#f97316', label: 'Antojo' };
  }
  if (/(casa|depto|departamento|hogar|vivir|mascota|perr|gat|boda|casar|anillo|familia|cuarto)/.test(t)) {
    return { icon: 'home', accent: '#ec4899', label: 'Hogar' };
  }
  if (/(concierto|festival|cine|acampar|estrella|nieve|tatuaje|foto|bailar|museo|parque|show|marat[oó]n)/.test(t)) {
    return { icon: 'sparkles', accent: '#8b5cf6', label: 'Aventura' };
  }
  return { icon: 'heart', accent: '#f43f5e', label: 'Sueño' };
}

/**
 * Optimiza en tiempo real las URLs de pósters (IMDb, TMDB, TVMaze) para que pesen ~12KB en vez de ~3MB
 * sin borrar ni alterar ninguna película guardada.
 */
export function optimizePosterUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  if (trimmed.includes('media-amazon.com/images/') || trimmed.includes('media-imdb.com/images/')) {
    return trimmed.replace(/\._V1_.*?\.(jpg|jpeg|png)$/i, '._V1_QL75_UX180_.jpg');
  }

  if (trimmed.includes('image.tmdb.org/t/p/')) {
    return trimmed.replace(/\/t\/p\/(w500|w780|original)\//, '/t/p/w185/');
  }

  if (trimmed.includes('static.tvmaze.com/uploads/images/original_untouched/')) {
    return trimmed.replace('/original_untouched/', '/medium_portrait/');
  }

  if (trimmed.includes('mzstatic.com/image/thumb/')) {
    return trimmed.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/300x450bb.jpg');
  }

  return trimmed;
}

function isSafeHttpsPosterUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://')) {
    return `https://${trimmed.slice(7)}`;
  }
  return trimmed.startsWith('https://') ? trimmed : '';
}

async function fetchJsonWithTimeout(
  url: string,
  timeoutMs = 5500,
  externalSignal?: AbortSignal,
): Promise<unknown | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onExternalAbort = () => controller?.abort();
  if (externalSignal && controller) {
    if (externalSignal.aborted) return null;
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
    if (externalSignal && controller) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

function cleanImdbSlug(query: string): string {
  return query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
}

function mapImdbResults(
  rawItems: unknown[],
  fallbackQuery: string,
  preferredGenre?: string | null,
): CatalogMovieResult[] {
  const titles = rawItems.filter((item): item is Record<string, unknown> => {
    if (!item || typeof item !== 'object') return false;
    const id = (item as Record<string, unknown>).id;
    return Boolean(id && String(id).startsWith('tt'));
  });
  return titles.slice(0, 8).map((item) => {
    const imgField = item.i;
    const rawPoster = Array.isArray(imgField)
      ? typeof imgField[0] === 'string'
        ? imgField[0]
        : undefined
      : imgField && typeof imgField === 'object' && 'imageUrl' in imgField
        ? String((imgField as { imageUrl?: unknown }).imageUrl || '')
        : undefined;
    const typeHint = String(item.qid || item.q || '').toLowerCase();
    const isSeries =
      typeHint.includes('tv') || typeHint.includes('series') || typeHint.includes('mini');
    return {
      title: typeof item.l === 'string' && item.l ? item.l : fallbackQuery,
      year: item.y ? String(item.y) : '',
      director: typeof item.s === 'string' ? item.s : '',
      genre: preferredGenre || (isSeries ? 'Serie' : 'Película'),
      posterUrl: isSafeHttpsPosterUrl(optimizePosterUrl(rawPoster)),
      synopsis: typeof item.s === 'string' && item.s ? `Reparto: ${item.s}` : '',
    };
  });
}

function isRealBrowserDom(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof document.createElement === 'function' &&
    Boolean(document.head)
  );
}

/**
 * Búsqueda inteligente multi-fuente (solo HTTPS JSON, sin inyección <script> JSONP):
 * TMDB (si hay clave) -> IMDb v3 (en nativo) -> iTunes MX -> TVMaze
 */
export async function searchMovieCatalog(
  query: string,
  preferredGenre?: string | null,
  signal?: AbortSignal,
): Promise<CatalogMovieResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // 1. Si hay clave de TMDB configurada en el entorno, intentarla primero
  const tmdbKey = process.env.EXPO_PUBLIC_TMDB_API_KEY;
  if (tmdbKey) {
    const tmdbData = (await fetchJsonWithTimeout(
      `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(tmdbKey)}&query=${encodeURIComponent(q)}&language=es-MX`,
      5500,
      signal,
    )) as { results?: Array<Record<string, unknown>> } | null;
    if (Array.isArray(tmdbData?.results) && tmdbData.results.length > 0) {
      return tmdbData.results.slice(0, 8).map((r) => ({
        title: String(r.title || r.name || q),
        year:
          r.release_date || r.first_air_date
            ? String(r.release_date || r.first_air_date).slice(0, 4)
            : '',
        director: '',
        genre: preferredGenre || (r.media_type === 'tv' ? 'Serie' : 'Película'),
        posterUrl: typeof r.poster_path === 'string' && r.poster_path ? `https://image.tmdb.org/t/p/w185${r.poster_path}` : '',
        synopsis: typeof r.overview === 'string' ? r.overview : '',
      }));
    }
  }

  // 2. Búsqueda oficial global con IMDb Suggestion API en nativo (en Web se salta JSONP para evitar ejecución remota de <script>)
  const clean = cleanImdbSlug(q);
  const isBrowser = isRealBrowserDom();

  if (clean && !isBrowser) {
    const encodedUrl = `https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q)}.json`;
    const slugUrl = `https://v3.sg.media-imdb.com/suggestion/${clean[0]}/${clean}.json`;

    const imdbData = (
      (await fetchJsonWithTimeout(encodedUrl, 5500, signal)) ||
      (await fetchJsonWithTimeout(slugUrl, 5500, signal))
    ) as { d?: unknown[] } | null;

    if (Array.isArray(imdbData?.d)) {
      const mapped = mapImdbResults(imdbData.d, q, preferredGenre);
      if (mapped.length > 0) return mapped;
    }
  }

  // 3. Fallback con Apple iTunes Search (CORS habilitado en HTTPS, títulos y sinopsis en español MX)
  const itunesData = (await fetchJsonWithTimeout(
    `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=MX&limit=25`,
    5500,
    signal,
  )) as { results?: Array<Record<string, unknown>> } | null;
  if (Array.isArray(itunesData?.results) && itunesData.results.length > 0) {
    const movies = itunesData.results.filter(
      (item) => item?.kind === 'feature-movie' && typeof item?.trackName === 'string',
    );
    if (movies.length > 0) {
      return movies.slice(0, 8).map((item) => ({
        title: String(item.trackName),
        year: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
        director: item.artistName ? String(item.artistName) : '',
        genre: preferredGenre || (item.primaryGenreName ? String(item.primaryGenreName) : 'Película'),
        posterUrl: isSafeHttpsPosterUrl(
          optimizePosterUrl(
            typeof item.artworkUrl100 === 'string'
              ? item.artworkUrl100
              : typeof item.artworkUrl60 === 'string'
                ? item.artworkUrl60
                : undefined,
          ),
        ),
        synopsis: String(item.longDescription || item.shortDescription || '').trim(),
      }));
    }
  }

  // 4. Fallback adicional con TVMaze (series y programas de TV)
  const tvData = (await fetchJsonWithTimeout(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
    5500,
    signal,
  )) as Array<{ show?: Record<string, unknown> }> | null;
  if (Array.isArray(tvData) && tvData.length > 0) {
    return tvData.slice(0, 6).map((item) => {
      const show = item.show || {};
      const year = show.premiered ? String(show.premiered).slice(0, 4) : '';
      const cleanSummary = show.summary
        ? String(show.summary).replace(/<[^>]*>/g, '').trim()
        : '';
      const imageObj = show.image && typeof show.image === 'object' ? (show.image as Record<string, unknown>) : null;
      const rawImg =
        typeof imageObj?.medium === 'string'
          ? imageObj.medium
          : typeof imageObj?.original === 'string'
            ? imageObj.original
            : '';
      const genres = Array.isArray(show.genres) ? show.genres : [];
      return {
        title: typeof show.name === 'string' && show.name ? show.name : q,
        year,
        director: '',
        genre: preferredGenre || (typeof genres[0] === 'string' ? genres[0] : 'Serie'),
        posterUrl: isSafeHttpsPosterUrl(rawImg),
        synopsis: cleanSummary,
      };
    });
  }

  return [];
}
