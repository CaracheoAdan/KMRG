import { Message, Milestone, UserProfile } from '../../types';
import { toLocalDateString, parseLetterContentAndPhoto } from '../StorageService';

export type OnThisDayKind = 'letter' | 'milestone' | 'gratitude' | 'first_time';

export interface OnThisDayMemory {
  id: string;
  kind: OnThisDayKind;
  title: string;
  snippet: string;
  originalDate: string; // YYYY-MM-DD
  label: string; // Ej: "Hace 1 año", "Hace 6 meses", "Hace 1 mes"
  imageUrl?: string;
  author?: string;
}

export interface OnThisDayInput {
  todayDate?: Date | string;
  currentProfile: UserProfile;
  messages?: Message[];
  milestones?: Milestone[];
  gratitudeEntries?: Array<{
    id?: string;
    entry_date: string;
    profile: string;
    text: string;
  }>;
  firstTimes?: Array<{
    id: string;
    title: string;
    event_date?: string;
    happened_date?: string;
    notes?: string | null;
    note?: string;
    created_by?: string;
  }>;
}

function parseYmd(dateStr: string): { year: number; month: number; day: number } | null {
  const direct = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || '').trim());
  if (direct) {
    return {
      year: Number(direct[1]),
      month: Number(direct[2]),
      day: Number(direct[3]),
    };
  }
  const normalized = toLocalDateString(dateStr);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

/**
 * Determina si una fecha pasada coincide con "Un día como hoy" (mismo día del mes)
 * hace 1+ años, hace exactamente 6 meses o hace exactamente 1 mes.
 */
export function getOnThisDayLabel(
  itemDateStr: string,
  todayStr: string,
): string | null {
  const item = parseYmd(itemDateStr);
  const today = parseYmd(todayStr);
  if (!item || !today) return null;

  // Nunca mostrar recuerdos de hoy ni del futuro
  if (toLocalDateString(itemDateStr) >= toLocalDateString(todayStr)) {
    return null;
  }

  // Mismo día del mes
  if (item.day !== today.day) {
    return null;
  }

  const totalMonthsDiff = (today.year - item.year) * 12 + (today.month - item.month);
  if (totalMonthsDiff <= 0) return null;

  if (totalMonthsDiff % 12 === 0) {
    const years = totalMonthsDiff / 12;
    return years === 1 ? 'Hace 1 año' : `Hace ${years} años`;
  }
  if (totalMonthsDiff === 6) {
    return 'Hace 6 meses';
  }
  if (totalMonthsDiff === 1) {
    return 'Hace 1 mes';
  }
  return null;
}

/**
 * Recopila todos los recuerdos elegibles para "Un día como hoy",
 * garantizando privacidad estricta (solo cartas con scheduled_date <= hoy).
 */
export function buildOnThisDayMemories(input: OnThisDayInput): OnThisDayMemory[] {
  const todayStr = toLocalDateString(input.todayDate ?? new Date());
  const memories: OnThisDayMemory[] = [];

  // 1. Cartas pasadas ya desbloqueadas
  for (const msg of input.messages ?? []) {
    const sched = toLocalDateString(msg.scheduled_date);
    if (sched > todayStr) continue; // Privacidad: jamás exponer cartas futuras
    const label = getOnThisDayLabel(sched, todayStr);
    if (!label) continue;

    const parsed = parseLetterContentAndPhoto(msg.content);
    const cleanText = parsed.text.replace(/\s+/g, ' ').trim();
    const senderLabel = msg.sender === 'Karla' || msg.sender === 'Ella' ? 'Karlita' : (msg.sender || 'Javier');

    memories.push({
      id: `letter:${msg.id}`,
      kind: 'letter',
      title: `Carta de ${senderLabel}`,
      snippet: cleanText.length > 140 ? `${cleanText.slice(0, 137)}...` : cleanText,
      originalDate: sched,
      label,
      imageUrl: parsed.photoUrl || undefined,
      author: senderLabel,
    });
  }

  // 2. Fotos y recuerdos (milestones)
  for (const m of input.milestones ?? []) {
    const dateStr = toLocalDateString(m.date);
    const label = getOnThisDayLabel(dateStr, todayStr);
    if (!label) continue;

    memories.push({
      id: `milestone:${m.id}`,
      kind: 'milestone',
      title: m.title,
      snippet: 'Recuerdo guardado en nuestro álbum',
      originalDate: dateStr,
      label,
      imageUrl: m.image_url,
      author: m.author,
    });
  }

  // 3. Primeras Veces
  for (const ft of input.firstTimes ?? []) {
    const rawDate = ft.event_date || ft.happened_date;
    if (!rawDate) continue;
    const dateStr = toLocalDateString(rawDate);
    const label = getOnThisDayLabel(dateStr, todayStr);
    if (!label) continue;

    memories.push({
      id: `first_time:${ft.id}`,
      kind: 'first_time',
      title: ft.title,
      snippet: (ft.notes || ft.note || '').trim() || 'Una de nuestras primeras veces juntos',
      originalDate: dateStr,
      label,
      author: ft.created_by,
    });
  }

  // 4. Diario de Gratitud
  for (const g of input.gratitudeEntries ?? []) {
    const dateStr = toLocalDateString(g.entry_date);
    const label = getOnThisDayLabel(dateStr, todayStr);
    if (!label) continue;

    const authorLabel = g.profile === 'Karla' ? 'Karlita' : 'Javier';
    memories.push({
      id: `gratitude:${g.id || `${dateStr}-${g.profile}`}`,
      kind: 'gratitude',
      title: `Gratitud de ${authorLabel}`,
      snippet: g.text.length > 140 ? `${g.text.slice(0, 137)}...` : g.text,
      originalDate: dateStr,
      label,
      author: authorLabel,
    });
  }

  // Ordenar: los más antiguos (aniversarios anuales) primero
  return memories.sort((a, b) => a.originalDate.localeCompare(b.originalDate));
}
