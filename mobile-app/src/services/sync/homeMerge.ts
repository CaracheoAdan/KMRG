import {
  HomeState,
  LetterExtraData,
  LoveReason,
  QuickNoteMessage,
  TimeCapsuleItem,
} from '../../types';
import { sanitizeInput } from '../../theme/designSystem';
import { DEFAULT_HOME_STATE } from './syncDefaults';

/**
 * Limpia emojis residuales de etiquetas heredadas para mantener una tipografía limpia.
 */
export const stripLegacyEmoji = (value: string): string =>
  value
    .replace(
      /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/gu,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();

export function normalizeHomeState(state: HomeState): HomeState {
  const safeMoods = {
    ...DEFAULT_HOME_STATE.moods,
    ...(state.moods || {}),
  };
  return {
    ...DEFAULT_HOME_STATE,
    ...state,
    nextEventTitle: stripLegacyEmoji(
      sanitizeInput(state.nextEventTitle || DEFAULT_HOME_STATE.nextEventTitle, 100),
    ),
    nextEventDate: sanitizeInput(state.nextEventDate || '', 20),
    nextEventTime: sanitizeInput(state.nextEventTime || '', 10),
    nextEventUpdatedAt: state.nextEventUpdatedAt || '1970-01-01T00:00:00.000Z',
    moods: {
      Javier: {
        ...DEFAULT_HOME_STATE.moods.Javier,
        ...(safeMoods.Javier || {}),
        feeling: safeMoods.Javier?.feeling,
        emoji: sanitizeInput(safeMoods.Javier?.emoji || DEFAULT_HOME_STATE.moods.Javier.emoji, 40),
        status: sanitizeInput(safeMoods.Javier?.status || '', 120),
        song: sanitizeInput(safeMoods.Javier?.song || '', 80),
        updatedAt: safeMoods.Javier?.updatedAt || DEFAULT_HOME_STATE.moods.Javier.updatedAt,
      },
      Karla: {
        ...DEFAULT_HOME_STATE.moods.Karla,
        ...(safeMoods.Karla || {}),
        feeling: safeMoods.Karla?.feeling,
        emoji: sanitizeInput(safeMoods.Karla?.emoji || DEFAULT_HOME_STATE.moods.Karla.emoji, 40),
        status: sanitizeInput(safeMoods.Karla?.status || '', 120),
        song: sanitizeInput(safeMoods.Karla?.song || '', 80),
        updatedAt: safeMoods.Karla?.updatedAt || DEFAULT_HOME_STATE.moods.Karla.updatedAt,
      },
    },
    stickyNote: {
      author: state.stickyNote?.author === 'Karla' ? 'Karla' : 'Javier',
      text: sanitizeInput(state.stickyNote?.text || '', 500),
      updatedAt: state.stickyNote?.updatedAt || '1970-01-01T00:00:00.000Z',
    },
    loveReasons: Array.isArray(state.loveReasons)
      ? state.loveReasons.slice(-60).map((r) => ({
          ...r,
          text: sanitizeInput(r.text || '', 300),
        }))
      : DEFAULT_HOME_STATE.loveReasons,
    timeCapsules: Array.isArray(state.timeCapsules)
      ? state.timeCapsules.slice(0, 30)
      : DEFAULT_HOME_STATE.timeCapsules,
    quickNotes: Array.isArray(state.quickNotes)
      ? state.quickNotes.slice(-25)
      : undefined,
    letterExtras: state.letterExtras
      ? Object.fromEntries(
          Object.entries(state.letterExtras)
            .slice(-40)
            .map(([k, v]) => [
              k,
              {
                ...v,
                photoUrl: v?.photoUrl && !v.photoUrl.startsWith('data:') ? v.photoUrl : undefined,
              },
            ]),
        )
      : undefined,
    todaySong: state.todaySong
      ? {
          ...state.todaySong,
          title: sanitizeInput(state.todaySong.title || '', 120),
          artist: sanitizeInput(state.todaySong.artist || '', 120),
          dedication: state.todaySong.dedication
            ? sanitizeInput(state.todaySong.dedication, 300)
            : undefined,
          url:
            state.todaySong.url && /^https?:\/\//i.test(state.todaySong.url.trim())
              ? state.todaySong.url.trim()
              : undefined,
        }
      : undefined,
    couplePet: {
      ...DEFAULT_HOME_STATE.couplePet!,
      ...(state.couplePet || {}),
      name: sanitizeInput(state.couplePet?.name || 'Pochito', 24) || 'Pochito',
      heartsFedTotal: Number(state.couplePet?.heartsFedTotal) || 0,
      heartsFedKarla: Number(state.couplePet?.heartsFedKarla) || 0,
      heartsFedJavier: Number(state.couplePet?.heartsFedJavier) || 0,
    },
    partnerProfiles: {
      Karla: {
        id: 'Karla',
        displayName:
          sanitizeInput(state.partnerProfiles?.Karla?.displayName || 'Karlita', 24) || 'Karlita',
        avatarUri: state.partnerProfiles?.Karla?.avatarUri ?? null,
        updatedAt: state.partnerProfiles?.Karla?.updatedAt,
      },
      Javier: {
        id: 'Javier',
        displayName:
          sanitizeInput(state.partnerProfiles?.Javier?.displayName || 'Javier', 24) || 'Javier',
        avatarUri: state.partnerProfiles?.Javier?.avatarUri ?? null,
        updatedAt: state.partnerProfiles?.Javier?.updatedAt,
      },
    },
  };
}

function isDefaultUntouchedMood(m?: {
  emoji?: string;
  status?: string;
  feeling?: string;
  song?: string;
  updatedAt?: string;
}): boolean {
  if (!m) return true;
  if (m.updatedAt && m.updatedAt !== '1970-01-01T00:00:00.000Z') {
    return false;
  }
  return !m.status?.trim() && !m.feeling && !m.song?.trim() && (!m.emoji || m.emoji === 'Enamorado/a');
}

function pickBestMood<
  T extends { emoji: string; status: string; feeling?: string; song?: string; updatedAt: string },
>(baseMood: T, incMood: T): T {
  const baseIsDefault = isDefaultUntouchedMood(baseMood);
  const incIsDefault = isDefaultUntouchedMood(incMood);

  // Nunca permitir que un estado default vacío sobreescriba un estado de ánimo real personalizado
  if (incIsDefault && !baseIsDefault) return baseMood;
  if (baseIsDefault && !incIsDefault) return incMood;

  const baseTime = new Date(baseMood.updatedAt || 0).getTime();
  const incTime = new Date(incMood.updatedAt || 0).getTime();
  return incTime >= baseTime ? incMood : baseMood;
}

export function mergeHomeStates(base: HomeState, incoming: HomeState): HomeState {
  const normBase = normalizeHomeState(base);
  const normIncoming = normalizeHomeState(incoming);

  // Preservar fecha de aniversario personalizada (el default '2024-02-14' nunca pisa una fecha real)
  const anniversaryDate =
    normIncoming.anniversaryDate && normIncoming.anniversaryDate !== DEFAULT_HOME_STATE.anniversaryDate
      ? normIncoming.anniversaryDate
      : normBase.anniversaryDate || DEFAULT_HOME_STATE.anniversaryDate;

  // Preservar próximo evento agendado usando timestamp cuando exista
  const nextEventBaseTime = new Date(normBase.nextEventUpdatedAt || 0).getTime();
  const nextEventIncTime = new Date(normIncoming.nextEventUpdatedAt || 0).getTime();
  let nextEventSource = normIncoming;
  if (nextEventBaseTime > 0 || nextEventIncTime > 0) {
    nextEventSource = nextEventIncTime >= nextEventBaseTime ? normIncoming : normBase;
  } else {
    nextEventSource = normIncoming.nextEventDate?.trim()
      ? normIncoming
      : normBase.nextEventDate?.trim()
        ? normBase
        : normIncoming;
  }
  const nextEventTitle = nextEventSource.nextEventTitle || '';
  const nextEventDate = nextEventSource.nextEventDate || '';
  const nextEventTime = nextEventSource.nextEventTime || '';
  const nextEventUpdatedAt =
    nextEventSource.nextEventUpdatedAt || '1970-01-01T00:00:00.000Z';

  // Notita fija: una notita vacía por defecto nunca pisa una notita con texto real
  const stickyBaseHasText = Boolean(normBase.stickyNote?.text?.trim());
  const stickyIncHasText = Boolean(normIncoming.stickyNote?.text?.trim());
  const stickyBaseTime = new Date(normBase.stickyNote?.updatedAt || 0).getTime();
  const stickyIncTime = new Date(normIncoming.stickyNote?.updatedAt || 0).getTime();
  const stickyNote =
    stickyIncHasText && !stickyBaseHasText
      ? normIncoming.stickyNote
      : !stickyIncHasText && stickyBaseHasText
        ? normBase.stickyNote
        : stickyIncTime >= stickyBaseTime
          ? normIncoming.stickyNote
          : normBase.stickyNote;

  // Razones para amar: unión por ID sin perder ninguna
  const reasonsMap = new Map<string, LoveReason>();
  (normBase.loveReasons || []).forEach((r) => reasonsMap.set(r.id, r));
  (normIncoming.loveReasons || []).forEach((r) => reasonsMap.set(r.id, r));

  // Cápsulas de tiempo: unión por ID sin perder ninguna
  const capsulesMap = new Map<string, TimeCapsuleItem>();
  (normBase.timeCapsules || []).forEach((c) => capsulesMap.set(c.id, c));
  (normIncoming.timeCapsules || []).forEach((c) => capsulesMap.set(c.id, c));

  // Mascota de pareja Pochito: retener mayor nivel, xp, corazones y accesorios
  const basePet = normBase.couplePet || DEFAULT_HOME_STATE.couplePet!;
  const incPet = normIncoming.couplePet || DEFAULT_HOME_STATE.couplePet!;
  const unlockedAccs = Array.from(
    new Set([
      ...(basePet.unlockedAccessories || ['none']),
      ...(incPet.unlockedAccessories || ['none']),
    ]),
  );

  const basePetTime = new Date(basePet.lastFedAt || 0).getTime();
  const incPetTime = new Date(incPet.lastFedAt || 0).getTime();
  const isIncPetDefault =
    incPetTime <= 0 &&
    (incPet.heartsFedTotal || 0) === 0 &&
    (incPet.level || 1) === 1 &&
    (!incPet.accessory || incPet.accessory === 'none') &&
    (!incPet.name || incPet.name === 'Pochito');

  const couplePet = {
    name:
      !isIncPetDefault && incPetTime >= basePetTime
        ? incPet.name || basePet.name || 'Pochito'
        : basePet.name !== 'Pochito'
          ? basePet.name
          : incPet.name || 'Pochito',
    level: Math.max(basePet.level || 1, incPet.level || 1),
    xp: Math.max(basePet.xp || 0, incPet.xp || 0),
    happiness: Math.max(basePet.happiness || 50, incPet.happiness || 50),
    heartsFedTotal: Math.max(basePet.heartsFedTotal || 0, incPet.heartsFedTotal || 0),
    heartsFedKarla: Math.max(basePet.heartsFedKarla || 0, incPet.heartsFedKarla || 0),
    heartsFedJavier: Math.max(basePet.heartsFedJavier || 0, incPet.heartsFedJavier || 0),
    lastFedAt: incPetTime >= basePetTime ? incPet.lastFedAt : basePet.lastFedAt,
    lastFedBy:
      incPetTime >= basePetTime
        ? incPet.lastFedBy || basePet.lastFedBy
        : basePet.lastFedBy || incPet.lastFedBy,
    accessory:
      !isIncPetDefault && incPetTime >= basePetTime
        ? incPet.accessory || basePet.accessory || 'none'
        : basePet.accessory && basePet.accessory !== 'none'
          ? basePet.accessory
          : incPet.accessory || 'none',
    unlockedAccessories: unlockedAccs,
  };

  // Perfiles de pareja: conservar avatares y nombres según timestamp individual de cada uno
  const karlaProfileBaseTime = new Date(normBase.partnerProfiles?.Karla?.updatedAt || 0).getTime();
  const karlaProfileIncTime = new Date(normIncoming.partnerProfiles?.Karla?.updatedAt || 0).getTime();
  const javierProfileBaseTime = new Date(normBase.partnerProfiles?.Javier?.updatedAt || 0).getTime();
  const javierProfileIncTime = new Date(normIncoming.partnerProfiles?.Javier?.updatedAt || 0).getTime();

  const karlaWinner =
    karlaProfileIncTime >= karlaProfileBaseTime
      ? normIncoming.partnerProfiles?.Karla || normBase.partnerProfiles?.Karla
      : normBase.partnerProfiles?.Karla || normIncoming.partnerProfiles?.Karla;

  const javierWinner =
    javierProfileIncTime >= javierProfileBaseTime
      ? normIncoming.partnerProfiles?.Javier || normBase.partnerProfiles?.Javier
      : normBase.partnerProfiles?.Javier || normIncoming.partnerProfiles?.Javier;

  const karlaAvatar =
    karlaProfileIncTime !== 0 || karlaProfileBaseTime !== 0
      ? karlaWinner?.avatarUri ?? null
      : normIncoming.partnerProfiles?.Karla?.avatarUri ||
        normBase.partnerProfiles?.Karla?.avatarUri ||
        null;

  const javierAvatar =
    javierProfileIncTime !== 0 || javierProfileBaseTime !== 0
      ? javierWinner?.avatarUri ?? null
      : normIncoming.partnerProfiles?.Javier?.avatarUri ||
        normBase.partnerProfiles?.Javier?.avatarUri ||
        null;

  const partnerProfiles = {
    Karla: {
      id: 'Karla' as const,
      displayName: karlaWinner?.displayName?.trim() || 'Karlita',
      avatarUri: karlaAvatar,
      updatedAt:
        karlaWinner?.updatedAt ||
        (karlaProfileIncTime >= karlaProfileBaseTime
          ? normIncoming.partnerProfiles?.Karla?.updatedAt
          : normBase.partnerProfiles?.Karla?.updatedAt),
    },
    Javier: {
      id: 'Javier' as const,
      displayName: javierWinner?.displayName?.trim() || 'Javier',
      avatarUri: javierAvatar,
      updatedAt:
        javierWinner?.updatedAt ||
        (javierProfileIncTime >= javierProfileBaseTime
          ? normIncoming.partnerProfiles?.Javier?.updatedAt
          : normBase.partnerProfiles?.Javier?.updatedAt),
    },
  };

  // Notitas rápidas: unión por ID ordenadas por fecha
  const quickMap = new Map<string, QuickNoteMessage>();
  (normBase.quickNotes || []).forEach((n) => quickMap.set(n.id, n));
  (normIncoming.quickNotes || []).forEach((n) => quickMap.set(n.id, n));
  const quickNotes = Array.from(quickMap.values())
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    .slice(-50);

  // Canción de hoy: más reciente
  const songBaseTime = new Date(normBase.todaySong?.updatedAt || 0).getTime();
  const songIncTime = new Date(normIncoming.todaySong?.updatedAt || 0).getTime();
  const todaySong =
    songIncTime >= songBaseTime
      ? normIncoming.todaySong
      : normBase.todaySong || normIncoming.todaySong;

  return {
    ...normBase,
    ...normIncoming,
    anniversaryDate,
    nextEventTitle,
    nextEventDate,
    nextEventTime,
    nextEventUpdatedAt,
    streakCount: Math.max(normBase.streakCount || 1, normIncoming.streakCount || 1),
    lastInteractionDate:
      normIncoming.lastInteractionDate && normIncoming.lastInteractionDate > normBase.lastInteractionDate
        ? normIncoming.lastInteractionDate
        : normBase.lastInteractionDate || '1970-01-01',
    moods: {
      Javier: pickBestMood(normBase.moods.Javier, normIncoming.moods.Javier),
      Karla: pickBestMood(normBase.moods.Karla, normIncoming.moods.Karla),
    },
    stickyNote,
    loveReasons: Array.from(reasonsMap.values()).filter(
      (item) =>
        !(normBase.deletedIds || []).includes(item.id) &&
        !(normIncoming.deletedIds || []).includes(item.id),
    ),
    timeCapsules: Array.from(capsulesMap.values()).filter(
      (item) =>
        !(normBase.deletedIds || []).includes(item.id) &&
        !(normIncoming.deletedIds || []).includes(item.id),
    ),
    deletedIds: Array.from(
      new Set([...(normBase.deletedIds || []), ...(normIncoming.deletedIds || [])]),
    ).slice(-200),
    couplePet,
    partnerProfiles,
    pushTokens: {
      ...(normBase.pushTokens || {}),
      ...(normIncoming.pushTokens || {}),
    },
    quickNotes,
    todaySong,
    letterExtras: (() => {
      const mergedExtras: Record<string, LetterExtraData> = {
        ...(normBase.letterExtras || {}),
      };
      for (const [msgId, incExtra] of Object.entries(normIncoming.letterExtras || {})) {
        const existing = mergedExtras[msgId];
        if (!existing) {
          mergedExtras[msgId] = incExtra;
        } else {
          const baseT = new Date(existing.updatedAt || 0).getTime();
          const incT = new Date(incExtra.updatedAt || 0).getTime();
          const winner = incT >= baseT ? incExtra : existing;
          const older = incT >= baseT ? existing : incExtra;
          const rawPhoto = winner.photoUrl || older.photoUrl;
          mergedExtras[msgId] = {
            ...older,
            ...winner,
            photoUrl: rawPhoto && !rawPhoto.startsWith('data:') ? rawPhoto : undefined,
            reaction: winner.reaction || older.reaction,
            replyText: winner.replyText || older.replyText,
            repliedBy: winner.repliedBy || older.repliedBy,
          };
        }
      }
      return mergedExtras;
    })(),
  };
}
