import {
  BucketItem,
  Message,
  Milestone,
  MovieItem,
  SpecialPlace,
  UserProfile,
} from '../../types';
import { parseLetterContentAndPhoto, toLocalDateString } from '../StorageService';

export type SearchResultKind =
  | 'letter'
  | 'milestone'
  | 'movie'
  | 'dream'
  | 'place'
  | 'first_time'
  | 'gratitude';

export interface GlobalSearchItem {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  date?: string;
  badge: string;
  imageUrl?: string;
}

export interface GlobalSearchDataset {
  currentProfile: UserProfile;
  todayDate?: Date | string;
  messages?: Message[];
  milestones?: Milestone[];
  movies?: MovieItem[];
  bucketList?: BucketItem[];
  places?: SpecialPlace[];
  firstTimes?: Array<{
    id: string;
    title: string;
    event_date?: string;
    happened_date?: string;
    notes?: string | null;
    note?: string;
  }>;
  gratitudeEntries?: Array<{
    id?: string;
    entry_date: string;
    profile: string;
    text: string;
  }>;
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function matchesQuery(fields: Array<string | undefined | null>, normalizedQuery: string): boolean {
  if (!normalizedQuery) return false;
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return false;
  const haystack = normalizeSearchText(fields.filter(Boolean).join(' '));
  return tokens.every((token) => haystack.includes(token));
}

/**
 * Devuelve una lista explorable de recuerdos recientes (respetando la regla de privacidad
 * de cartas futuras selladas) cuando el usuario aún no escribe texto en el buscador.
 */
export function listRecentCoupleMemories(
  dataset: GlobalSearchDataset,
  filterKind?: SearchResultKind | 'all',
  limit = 40,
): GlobalSearchItem[] {
  const todayStr = toLocalDateString(dataset.todayDate ?? new Date());
  const results: GlobalSearchItem[] = [];
  const allow = (k: SearchResultKind) => !filterKind || filterKind === 'all' || filterKind === k;

  if (allow('letter')) {
    for (const msg of dataset.messages ?? []) {
      const sched = toLocalDateString(msg.scheduled_date);
      if (sched > todayStr) continue;
      const parsed = parseLetterContentAndPhoto(msg.content);
      const senderLabel =
        msg.sender === 'Karla' || msg.sender === 'Ella' ? 'Karlita' : msg.sender || 'Javier';
      const clean = parsed.text.replace(/\s+/g, ' ').trim();
      results.push({
        id: `letter:${msg.id}`,
        kind: 'letter',
        title: `Carta de ${senderLabel}`,
        subtitle: clean.length > 110 ? `${clean.slice(0, 107)}...` : clean || 'Carta guardada',
        date: sched,
        badge: 'Carta',
        imageUrl: parsed.photoUrl || undefined,
      });
    }
  }

  if (allow('milestone')) {
    for (const m of dataset.milestones ?? []) {
      results.push({
        id: `milestone:${m.id}`,
        kind: 'milestone',
        title: m.title,
        subtitle: 'Recuerdo en nuestro álbum',
        date: toLocalDateString(m.date),
        badge: 'Álbum',
        imageUrl: m.image_url,
      });
    }
  }

  if (allow('movie')) {
    for (const mov of dataset.movies ?? []) {
      results.push({
        id: `movie:${mov.id}`,
        kind: 'movie',
        title: mov.title,
        subtitle: `${mov.genre}${mov.watched ? ' · Vista' : ' · Pendiente'}`,
        date: mov.watchedDate ? toLocalDateString(mov.watchedDate) : undefined,
        badge: 'Cine',
        imageUrl: mov.posterUrl,
      });
    }
  }

  if (allow('dream')) {
    for (const b of dataset.bucketList ?? []) {
      results.push({
        id: `dream:${b.id}`,
        kind: 'dream',
        title: b.title,
        subtitle: b.completed ? 'Sueño cumplido juntos' : 'Sueño pendiente',
        date: b.completedDate ? toLocalDateString(b.completedDate) : undefined,
        badge: 'Sueño',
      });
    }
  }

  if (allow('place')) {
    for (const p of dataset.places ?? []) {
      results.push({
        id: `place:${p.id}`,
        kind: 'place',
        title: p.title,
        subtitle: p.address || p.category,
        date: p.date ? toLocalDateString(p.date) : undefined,
        badge: 'Lugar',
        imageUrl: p.imageUri,
      });
    }
  }

  if (allow('first_time')) {
    for (const f of dataset.firstTimes ?? []) {
      const fDate = f.event_date || f.happened_date;
      results.push({
        id: `first_time:${f.id}`,
        kind: 'first_time',
        title: f.title,
        subtitle: f.notes || f.note || 'Primera vez juntos',
        date: fDate ? toLocalDateString(fDate) : undefined,
        badge: 'Primera Vez',
      });
    }
  }

  if (allow('gratitude')) {
    for (const g of dataset.gratitudeEntries ?? []) {
      results.push({
        id: `gratitude:${g.id || `${g.entry_date}-${g.profile}`}`,
        kind: 'gratitude',
        title: `Gratitud de ${g.profile === 'Karla' ? 'Karlita' : g.profile}`,
        subtitle: g.text,
        date: toLocalDateString(g.entry_date),
        badge: 'Gratitud',
      });
    }
  }

  return results
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, limit);
}

/**
 * Ejecuta búsqueda global insensible a acentos/mayúsculas sobre todos los recuerdos
 * de la pareja, garantizando que las cartas futuras selladas NUNCA se indexen ni se muestren.
 */
export function runGlobalCoupleSearch(
  query: string,
  dataset: GlobalSearchDataset,
  filterKind?: SearchResultKind | 'all',
): GlobalSearchItem[] {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length < 2) return [];

  const todayStr = toLocalDateString(dataset.todayDate ?? new Date());
  const results: GlobalSearchItem[] = [];
  const allow = (k: SearchResultKind) => !filterKind || filterKind === 'all' || filterKind === k;

  // 1. Cartas (estrictamente solo desbloqueadas: scheduled_date <= HOY)
  if (allow('letter')) {
    for (const msg of dataset.messages ?? []) {
      const sched = toLocalDateString(msg.scheduled_date);
      if (sched > todayStr) continue; // Regla de privacidad estricta
      const parsed = parseLetterContentAndPhoto(msg.content);
      const senderLabel =
        msg.sender === 'Karla' || msg.sender === 'Ella' ? 'Karlita' : msg.sender || 'Javier';
      if (matchesQuery([parsed.text, senderLabel, sched], normalizedQuery)) {
        const clean = parsed.text.replace(/\s+/g, ' ').trim();
        results.push({
          id: `letter:${msg.id}`,
          kind: 'letter',
          title: `Carta de ${senderLabel}`,
          subtitle: clean.length > 110 ? `${clean.slice(0, 107)}...` : clean,
          date: sched,
          badge: 'Carta',
          imageUrl: parsed.photoUrl || undefined,
        });
      }
    }
  }

  // 2. Fotos / Recuerdos (milestones)
  if (allow('milestone')) {
    for (const m of dataset.milestones ?? []) {
      if (matchesQuery([m.title, m.author, m.date], normalizedQuery)) {
        results.push({
          id: `milestone:${m.id}`,
          kind: 'milestone',
          title: m.title,
          subtitle: `Recuerdo en nuestro álbum`,
          date: toLocalDateString(m.date),
          badge: 'Álbum',
          imageUrl: m.image_url,
        });
      }
    }
  }

  // 3. Películas
  if (allow('movie')) {
    for (const mov of dataset.movies ?? []) {
      if (
        matchesQuery(
          [mov.title, mov.genre, mov.director, mov.notes, mov.year],
          normalizedQuery,
        )
      ) {
        results.push({
          id: `movie:${mov.id}`,
          kind: 'movie',
          title: mov.title,
          subtitle: `${mov.genre}${mov.watched ? ' · Vista' : ' · Pendiente'}`,
          date: mov.watchedDate ? toLocalDateString(mov.watchedDate) : undefined,
          badge: 'Cine',
          imageUrl: mov.posterUrl,
        });
      }
    }
  }

  // 4. Lista de Sueños (bucketList)
  if (allow('dream')) {
    for (const b of dataset.bucketList ?? []) {
      if (matchesQuery([b.title, b.addedBy], normalizedQuery)) {
        results.push({
          id: `dream:${b.id}`,
          kind: 'dream',
          title: b.title,
          subtitle: b.completed ? 'Sueño cumplido juntos' : 'Sueño pendiente',
          date: b.completedDate ? toLocalDateString(b.completedDate) : undefined,
          badge: 'Sueño',
        });
      }
    }
  }

  // 5. Lugares Especiales
  if (allow('place')) {
    for (const p of dataset.places ?? []) {
      if (matchesQuery([p.title, p.category, p.address, p.notes], normalizedQuery)) {
        results.push({
          id: `place:${p.id}`,
          kind: 'place',
          title: p.title,
          subtitle: `${p.category}${p.address ? ` · ${p.address}` : ''}`,
          date: p.date ? toLocalDateString(p.date) : undefined,
          badge: 'Lugar',
          imageUrl: p.imageUri,
        });
      }
    }
  }

  // 6. Primeras Veces
  if (allow('first_time')) {
    for (const ft of dataset.firstTimes ?? []) {
      const rawDate = ft.event_date || ft.happened_date || '';
      const rawNote = ft.notes || ft.note || '';
      if (matchesQuery([ft.title, rawNote, rawDate], normalizedQuery)) {
        results.push({
          id: `first_time:${ft.id}`,
          kind: 'first_time',
          title: ft.title,
          subtitle: rawNote.trim() || 'Primera vez juntos',
          date: rawDate ? toLocalDateString(rawDate) : undefined,
          badge: 'Primera Vez',
        });
      }
    }
  }

  // 7. Diario de Gratitud
  if (allow('gratitude')) {
    for (const g of dataset.gratitudeEntries ?? []) {
      const authorLabel = g.profile === 'Karla' ? 'Karlita' : 'Javier';
      if (matchesQuery([g.text, authorLabel, g.entry_date], normalizedQuery)) {
        results.push({
          id: `gratitude:${g.id || `${g.entry_date}-${g.profile}`}`,
          kind: 'gratitude',
          title: `Gratitud de ${authorLabel}`,
          subtitle: g.text.length > 110 ? `${g.text.slice(0, 107)}...` : g.text,
          date: toLocalDateString(g.entry_date),
          badge: 'Gratitud',
        });
      }
    }
  }

  return results.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
