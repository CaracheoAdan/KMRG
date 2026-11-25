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

  return trimmed;
}

/**
 * Búsqueda inteligente multi-fuente: TMDB -> IMDb Oficial -> TVMaze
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
    try {
      const tmdbRes = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&query=${encodeURIComponent(q)}&language=es-MX`,
      );
      const tmdbData = await tmdbRes.json();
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
    } catch {
      // Continuar con IMDb si falla
    }
  }

  // 2. Búsqueda oficial global con IMDb Suggestion API (gratuita, sin API key)
  try {
    const clean = q
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    if (clean) {
      const firstChar = clean[0];
      const imdbRes = await fetch(
        `https://v3.sg.media-imdb.com/suggestion/${firstChar}/${clean}.json`,
      );
      const imdbData = await imdbRes.json();

      if (Array.isArray(imdbData?.d)) {
        const titles = imdbData.d.filter(
          (item: any) => item.id && String(item.id).startsWith('tt'),
        );
        if (titles.length > 0) {
          return titles.slice(0, 8).map((item: any) => ({
            title: item.l || q,
            year: item.y ? String(item.y) : '',
            director: item.s || '',
            genre:
              preferredGenre ||
              (item.q === 'TV series' || item.q === 'tvMiniSeries' ? 'Serie' : 'Película'),
            posterUrl: optimizePosterUrl(item.i?.imageUrl) || '',
            synopsis: item.s ? `Reparto: ${item.s}` : '',
          }));
        }
      }
    }
  } catch {
    // Continuar con TVMaze si falla
  }

  // 3. Fallback adicional con TVMaze
  try {
    const tvRes = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(q)}`);
    const tvData = await tvRes.json();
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
  } catch {
    // Sin resultados
  }

  return [];
}
