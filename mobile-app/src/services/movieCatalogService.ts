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

async function fetchJsonWithTimeout(url: string, timeoutMs = 5500): Promise<any | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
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
  rawItems: any[],
  fallbackQuery: string,
  preferredGenre?: string | null,
): CatalogMovieResult[] {
  const titles = rawItems.filter(
    (item: any) => item?.id && String(item.id).startsWith('tt'),
  );
  return titles.slice(0, 8).map((item: any) => {
    const rawPoster = Array.isArray(item.i) ? item.i[0] : item.i?.imageUrl;
    const typeHint = String(item.qid || item.q || '').toLowerCase();
    const isSeries =
      typeHint.includes('tv') || typeHint.includes('series') || typeHint.includes('mini');
    return {
      title: item.l || fallbackQuery,
      year: item.y ? String(item.y) : '',
      director: item.s || '',
      genre: preferredGenre || (isSeries ? 'Serie' : 'Película'),
      posterUrl: optimizePosterUrl(rawPoster) || '',
      synopsis: item.s ? `Reparto: ${item.s}` : '',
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

function searchImdbJsonpOnWeb(clean: string, timeoutMs = 5000): Promise<any[] | null> {
  if (!isRealBrowserDom() || !clean) {
    return Promise.resolve(null);
  }
  const firstChar = clean[0];
  const cbName = `imdb$${clean}`;
  const url = `https://sg.media-imdb.com/suggests/${firstChar}/${clean}.json`;

  return new Promise((resolve) => {
    const win = window as unknown as Record<string, any>;
    const prevCb = win[cbName];
    let settled = false;
    const script = document.createElement('script');

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      if (prevCb === undefined) {
        delete win[cbName];
      } else {
        win[cbName] = prevCb;
      }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(null);
    }, timeoutMs);

    win[cbName] = (payload: any) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(Array.isArray(payload?.d) ? payload.d : null);
    };

    script.async = true;
    script.src = url;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

/**
 * Búsqueda inteligente multi-fuente:
 * TMDB (si hay clave) -> IMDb Oficial (JSONP en Web / v3 en Native) -> iTunes MX -> TVMaze
 */
export async function searchMovieCatalog(
  query: string,
  preferredGenre?: string | null,
): Promise<CatalogMovieResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // 1. Si hay clave de TMDB configurada en el entorno, intentarla primero
  const tmdbKey = process.env.EXPO_PUBLIC_TMDB_API_KEY;
  if (tmdbKey) {
    const tmdbData = await fetchJsonWithTimeout(
      `https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&query=${encodeURIComponent(q)}&language=es-MX`,
    );
    if (Array.isArray(tmdbData?.results) && tmdbData.results.length > 0) {
      return tmdbData.results.slice(0, 8).map((r: any) => ({
        title: r.title || r.name || q,
        year:
          r.release_date || r.first_air_date
            ? String(r.release_date || r.first_air_date).slice(0, 4)
            : '',
        director: '',
        genre: preferredGenre || (r.media_type === 'tv' ? 'Serie' : 'Película'),
        posterUrl: r.poster_path ? `https://image.tmdb.org/t/p/w185${r.poster_path}` : '',
        synopsis: r.overview || '',
      }));
    }
  }

  // 2. Búsqueda oficial global con IMDb Suggestion API (gratuita, sin API key)
  const clean = cleanImdbSlug(q);
  const isBrowser = isRealBrowserDom();

  if (clean) {
    if (isBrowser) {
      // En navegador/Web, v3.sg.media-imdb.com no envía CORS; usar el endpoint JSONP oficial de IMDb
      const jsonpItems = await searchImdbJsonpOnWeb(clean);
      if (jsonpItems && jsonpItems.length > 0) {
        const mapped = mapImdbResults(jsonpItems, q, preferredGenre);
        if (mapped.length > 0) return mapped;
      }
    } else {
      // En móvil nativo (iOS/Android), probar primero /x/<query> (mejor soporte de acentos/espacios) y luego /<char>/<slug>
      const encodedUrl = `https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q)}.json`;
      const slugUrl = `https://v3.sg.media-imdb.com/suggestion/${clean[0]}/${clean}.json`;

      const imdbData =
        (await fetchJsonWithTimeout(encodedUrl)) ||
        (await fetchJsonWithTimeout(slugUrl));

      if (Array.isArray(imdbData?.d)) {
        const mapped = mapImdbResults(imdbData.d, q, preferredGenre);
        if (mapped.length > 0) return mapped;
      }
    }
  }

  // 3. Fallback con Apple iTunes Search (CORS habilitado, títulos y sinopsis en español MX)
  const itunesData = await fetchJsonWithTimeout(
    `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=MX&limit=25`,
  );
  if (Array.isArray(itunesData?.results) && itunesData.results.length > 0) {
    const movies = itunesData.results.filter(
      (item: any) => item?.kind === 'feature-movie' && item?.trackName,
    );
    if (movies.length > 0) {
      return movies.slice(0, 8).map((item: any) => ({
        title: String(item.trackName),
        year: item.releaseDate ? String(item.releaseDate).slice(0, 4) : '',
        director: item.artistName ? String(item.artistName) : '',
        genre: preferredGenre || (item.primaryGenreName ? String(item.primaryGenreName) : 'Película'),
        posterUrl: optimizePosterUrl(item.artworkUrl100 || item.artworkUrl60) || '',
        synopsis: String(item.longDescription || item.shortDescription || '').trim(),
      }));
    }
  }

  // 4. Fallback adicional con TVMaze (series y programas de TV)
  const tvData = await fetchJsonWithTimeout(
    `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`,
  );
  if (Array.isArray(tvData) && tvData.length > 0) {
    return tvData.slice(0, 6).map((item: any) => {
      const show = item.show || {};
      const year = show.premiered ? String(show.premiered).slice(0, 4) : '';
      const cleanSummary = show.summary
        ? String(show.summary).replace(/<[^>]*>/g, '').trim()
        : '';
      return {
        title: show.name || q,
        year,
        director: '',
        genre: preferredGenre || (show.genres && show.genres[0]) || 'Serie',
        posterUrl: show.image?.medium || show.image?.original || '',
        synopsis: cleanSummary,
      };
    });
  }

  return [];
}
