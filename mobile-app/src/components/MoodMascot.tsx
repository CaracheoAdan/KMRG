import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { PetAccessoryType } from '../types';

export type CoreVisualMood =
  | 'enamorado'
  | 'mimitos'
  | 'feliz'
  | 'emocionado'
  | 'tranquilo'
  | 'divertido'
  | 'agradecido'
  | 'antojo'
  | 'sueno'
  | 'cansado'
  | 'estresado'
  | 'triste'
  | 'enojado';

export type MoodFeelingType =
  | CoreVisualMood
  | 'extranandote'
  | 'chismoso'
  | 'musical'
  | 'productivo'
  | 'inspirado'
  | 'orgulloso'
  | 'nostalgico'
  | 'pensativo'
  | 'ansioso'
  | 'aburrido'
  | 'fiestero'
  | 'gamer'
  | 'estudioso'
  | 'trabajando'
  | 'hambriento'
  | 'cafecito'
  | 'frio'
  | 'calor'
  | 'enfermo'
  | 'celoso'
  | 'caliente';

interface MoodMascotProps {
  feeling?: string;
  emoji?: string;
  size?: 'sm' | 'md' | 'lg';
  accentColor?: string;
  accessory?: PetAccessoryType;
}

/**
 * Retorna la etiqueta con el género correcto según el perfil ('Karla' -> 'Enamorada', 'Javier' -> 'Enamorado')
 */
export function getFeelingLabel(
  feeling: MoodFeelingType | string,
  profile?: string | null
): string {
  const isFemale = profile === 'Karla';
  switch (feeling) {
    case 'enamorado':
      return isFemale ? 'Enamorada' : 'Enamorado';
    case 'mimitos':
      return isFemale ? 'Consentida' : 'Consentido';
    case 'feliz':
      return 'Feliz';
    case 'emocionado':
      return isFemale ? 'Emocionada' : 'Emocionado';
    case 'tranquilo':
      return isFemale ? 'Tranquila' : 'Tranquilo';
    case 'divertido':
      return isFemale ? 'Juguetona' : 'Juguetón';
    case 'agradecido':
      return isFemale ? 'Agradecida' : 'Agradecido';
    case 'antojo':
      return 'Con Antojo';
    case 'sueno':
      return 'Con sueño';
    case 'cansado':
      return isFemale ? 'Cansada' : 'Cansado';
    case 'estresado':
      return isFemale ? 'Abrumada' : 'Abrumado';
    case 'triste':
      return 'Triste';
    case 'enojado':
      return isFemale ? 'Enojada' : 'Enojado';
    case 'extranandote':
      return 'Extrañándote';
    case 'chismoso':
      return isFemale ? 'Chismosa' : 'Chismoso';
    case 'musical':
      return 'Modo Música';
    case 'productivo':
      return isFemale ? 'Productiva' : 'Productivo';
    case 'inspirado':
      return isFemale ? 'Inspirada' : 'Inspirado';
    case 'orgulloso':
      return isFemale ? 'Orgullosa' : 'Orgulloso';
    case 'nostalgico':
      return isFemale ? 'Nostálgica' : 'Nostálgico';
    case 'pensativo':
      return isFemale ? 'Pensativa' : 'Pensativo';
    case 'ansioso':
      return isFemale ? 'Ansiosa' : 'Ansioso';
    case 'aburrido':
      return isFemale ? 'Aburrida' : 'Aburrido';
    case 'fiestero':
      return 'De Fiesta';
    case 'gamer':
      return 'Modo Gamer';
    case 'estudioso':
      return 'Estudiando';
    case 'trabajando':
      return 'En chamba';
    case 'hambriento':
      return 'Con Hambre';
    case 'cafecito':
      return 'Quiero Café';
    case 'frio':
      return 'Con Frío';
    case 'calor':
      return 'Con Calor';
    case 'enfermo':
      return isFemale ? 'Enferma' : 'Enfermo';
    case 'celoso':
      return isFemale ? 'Celosita' : 'Celosito';
    case 'caliente':
      return 'Caliente';
    default:
      return String(feeling);
  }
}

export const PRESET_FEELINGS: Array<{
  id: MoodFeelingType;
  label: string;
  emoji: string;
  icon: string;
  description: string;
  auraColor: string;
  battery: { icon: string; label: string };
}> = [
  {
    id: 'enamorado',
    label: 'Enamorado/a',
    emoji: '🥰',
    icon: 'heart',
    description: 'Pensando en ti con ojitos de amor',
    auraColor: '#f43f5e',
    battery: { icon: 'heart', label: 'Amor: 100%' },
  },
  {
    id: 'mimitos',
    label: 'Consentido/a',
    emoji: '🥺',
    icon: 'heart-half',
    description: 'Con ganas de abrazos y mimos',
    auraColor: '#ec4899',
    battery: { icon: 'heart-half', label: 'Mimos: 100%' },
  },
  {
    id: 'feliz',
    label: 'Feliz',
    emoji: '😊',
    icon: 'happy',
    description: '¡Radiante y con una sonrisota!',
    auraColor: '#eab308',
    battery: { icon: 'sunny', label: 'Energía: 95%' },
  },
  {
    id: 'emocionado',
    label: 'Emocionado/a',
    emoji: '🤩',
    icon: 'sparkles',
    description: '¡Con toda la emoción y brillo!',
    auraColor: '#f59e0b',
    battery: { icon: 'sparkles', label: 'Energía: 100%' },
  },
  {
    id: 'tranquilo',
    label: 'Tranquilo/a',
    emoji: '😌',
    icon: 'flower-outline',
    description: 'En paz, sereno/a y relajado/a',
    auraColor: '#10b981',
    battery: { icon: 'flower-outline', label: 'Zen: 90%' },
  },
  {
    id: 'divertido',
    label: 'Juguetón/a',
    emoji: '😜',
    icon: 'game-controller',
    description: 'Con ganas de reír y bromear',
    auraColor: '#8b5cf6',
    battery: { icon: 'sparkles', label: 'Pila: 90%' },
  },
  {
    id: 'agradecido',
    label: 'Agradecido/a',
    emoji: '🙏',
    icon: 'star',
    description: 'Agradeciendo por nosotros',
    auraColor: '#06b6d4',
    battery: { icon: 'star', label: 'Plenitud: 95%' },
  },
  {
    id: 'antojo',
    label: 'Con Antojo',
    emoji: '😋',
    icon: 'cake',
    description: 'Pensando en algo rico para comer',
    auraColor: '#f97316',
    battery: { icon: 'cake', label: 'Antojo: 85%' },
  },
  {
    id: 'sueno',
    label: 'Con sueño',
    emoji: '🥱',
    icon: 'moon',
    description: 'Listo/a para mimir y soñar contigo',
    auraColor: '#6366f1',
    battery: { icon: 'moon', label: 'Sueño: 95%' },
  },
  {
    id: 'cansado',
    label: 'Cansado/a',
    emoji: '😴',
    icon: 'hourglass-outline',
    description: 'Con sueñito y sin mucha pila',
    auraColor: '#64748b',
    battery: { icon: 'time-outline', label: 'Batería: 20%' },
  },
  {
    id: 'estresado',
    label: 'Abrumado/a',
    emoji: '😵‍💫',
    icon: 'pulse',
    description: 'Día pesado, necesito un respiro',
    auraColor: '#ea580c',
    battery: { icon: 'pulse', label: 'Pila: 30%' },
  },
  {
    id: 'triste',
    label: 'Triste',
    emoji: '😢',
    icon: 'heart-dislike-outline',
    description: 'Sensible y necesitando contención',
    auraColor: '#0284c7',
    battery: { icon: 'heart-dislike-outline', label: 'Amor: 25%' },
  },
  {
    id: 'enojado',
    label: 'Enojado/a',
    emoji: '😤',
    icon: 'flame',
    description: 'Un poquito molesto/a o frustrado/a',
    auraColor: '#dc2626',
    battery: { icon: 'flame', label: 'Pila: 40%' },
  },
  {
    id: 'extranandote',
    label: 'Extrañándote',
    emoji: '🥹',
    icon: 'heart-outline',
    description: 'Contando los minutos para verte',
    auraColor: '#fb7185',
    battery: { icon: 'heart', label: 'Amor: 100%' },
  },
  {
    id: 'chismoso',
    label: 'Chismoso/a',
    emoji: '👀',
    icon: 'eye-outline',
    description: 'Tengo chisme fresco que contarte',
    auraColor: '#a855f7',
    battery: { icon: 'eye-outline', label: 'Chisme: 100%' },
  },
  {
    id: 'musical',
    label: 'Modo Música',
    emoji: '🎧',
    icon: 'musical-notes',
    description: 'Escuchando música y pensando en ti 🎶',
    auraColor: '#db2777',
    battery: { icon: 'musical-notes', label: 'Ritmo: 100%' },
  },
  {
    id: 'productivo',
    label: 'Productivo/a',
    emoji: '💪',
    icon: 'checkmark-circle',
    description: 'Dándolo todo hoy en mis pendientes',
    auraColor: '#059669',
    battery: { icon: 'checkmark-circle', label: 'Enfoque: 95%' },
  },
  {
    id: 'inspirado',
    label: 'Inspirado/a',
    emoji: '💡',
    icon: 'bulb-outline',
    description: 'Lleno/a de ideas bonitas hoy',
    auraColor: '#eab308',
    battery: { icon: 'bulb-outline', label: 'Ideas: 95%' },
  },
  {
    id: 'orgulloso',
    label: 'Orgulloso/a',
    emoji: '🏆',
    icon: 'trophy-outline',
    description: 'Súper feliz por un logro de hoy',
    auraColor: '#d97706',
    battery: { icon: 'trophy-outline', label: 'Orgullo: 100%' },
  },
  {
    id: 'nostalgico',
    label: 'Nostálgico/a',
    emoji: '🌙',
    icon: 'time-outline',
    description: 'Recordando momentos bonitos nuestros',
    auraColor: '#6366f1',
    battery: { icon: 'time-outline', label: 'Recuerdos: 90%' },
  },
  {
    id: 'pensativo',
    label: 'Pensativo/a',
    emoji: '🤔',
    icon: 'help-circle-outline',
    description: 'Dándole vueltas a algunas ideas',
    auraColor: '#4f46e5',
    battery: { icon: 'help-circle-outline', label: 'Mente: 70%' },
  },
  {
    id: 'ansioso',
    label: 'Ansioso/a',
    emoji: '😰',
    icon: 'pulse',
    description: 'Un poco nervioso/a, necesito tu calma',
    auraColor: '#f59e0b',
    battery: { icon: 'pulse', label: 'Calma: 35%' },
  },
  {
    id: 'aburrido',
    label: 'Aburrido/a',
    emoji: '🫠',
    icon: 'hourglass-outline',
    description: 'Sin nada que hacer, ¡juguemos algo!',
    auraColor: '#64748b',
    battery: { icon: 'hourglass-outline', label: 'Pila: 45%' },
  },
  {
    id: 'fiestero',
    label: 'De Fiesta',
    emoji: '🎉',
    icon: 'sparkles',
    description: 'Con actitud de celebración total',
    auraColor: '#ec4899',
    battery: { icon: 'sparkles', label: 'Fiesta: 100%' },
  },
  {
    id: 'gamer',
    label: 'Modo Gamer',
    emoji: '🎮',
    icon: 'game-controller-outline',
    description: 'Listo/a para unas partidas juntos',
    auraColor: '#7c3aed',
    battery: { icon: 'game-controller-outline', label: 'Pila: 95%' },
  },
  {
    id: 'estudioso',
    label: 'Estudiando',
    emoji: '📚',
    icon: 'book-outline',
    description: 'Concentrado/a estudiando y aprendiendo',
    auraColor: '#2563eb',
    battery: { icon: 'book-outline', label: 'Enfoque: 85%' },
  },
  {
    id: 'trabajando',
    label: 'En chamba',
    emoji: '💼',
    icon: 'calendar-outline',
    description: 'Chambeando duro pero pensando en ti',
    auraColor: '#475569',
    battery: { icon: 'calendar-outline', label: 'Chamba: 80%' },
  },
  {
    id: 'hambriento',
    label: 'Con Hambre',
    emoji: '🍔',
    icon: 'restaurant-outline',
    description: '¡Muero de hambre, vamos a comer!',
    auraColor: '#f97316',
    battery: { icon: 'restaurant-outline', label: 'Hambre: 100%' },
  },
  {
    id: 'cafecito',
    label: 'Quiero Café',
    emoji: '☕',
    icon: 'cafe-outline',
    description: 'Necesito un cafecito contigo ya',
    auraColor: '#92400e',
    battery: { icon: 'cafe-outline', label: 'Café: 30%' },
  },
  {
    id: 'frio',
    label: 'Con Frío',
    emoji: '🥶',
    icon: 'moon',
    description: 'Hace frío, necesito tus abrazos',
    auraColor: '#0284c7',
    battery: { icon: 'moon', label: 'Abrigo: 25%' },
  },
  {
    id: 'calor',
    label: 'Con Calor',
    emoji: '🥵',
    icon: 'sunny',
    description: 'Derritiéndome de calor hoy',
    auraColor: '#ea580c',
    battery: { icon: 'sunny', label: 'Calor: 100%' },
  },
  {
    id: 'enfermo',
    label: 'Enfermo/a',
    emoji: '🤒',
    icon: 'heart-dislike-outline',
    description: 'No me siento al 100, manda apapachos',
    auraColor: '#0d9488',
    battery: { icon: 'heart-dislike-outline', label: 'Salud: 30%' },
  },
  {
    id: 'celoso',
    label: 'Celosito/a',
    emoji: '😒',
    icon: 'eye-outline',
    description: 'Modo celosito/a exigiendo atención',
    auraColor: '#be123c',
    battery: { icon: 'eye-outline', label: 'Atención: 10%' },
  },
  {
    id: 'caliente',
    label: 'Caliente',
    emoji: '🔥',
    icon: 'flame',
    description: 'Con muchas ganas de ti hoy 🔥',
    auraColor: '#e11d48',
    battery: { icon: 'flame', label: 'Fuego: 100%' },
  },
];

const VALID_FEELING_TYPES: ReadonlySet<MoodFeelingType> = new Set<MoodFeelingType>(
  PRESET_FEELINGS.map((f) => f.id)
);

function matchFeelingFromText(raw: string): MoodFeelingType | null {
  const normalized = raw.toLowerCase();
  if (!normalized.trim()) return null;

  if (
    normalized.includes('mimo') ||
    normalized.includes('chiquead') ||
    normalized.includes('consentid') ||
    normalized.includes('apapacho')
  ) {
    return 'mimitos';
  }
  if (
    normalized.includes('emocionad') ||
    normalized.includes('🤩') ||
    normalized.includes('increible') ||
    normalized.includes('genial')
  ) {
    return 'emocionado';
  }
  if (
    normalized.includes('agradecid') ||
    normalized.includes('bendecid') ||
    normalized.includes('🙏') ||
    normalized.includes('gracias')
  ) {
    return 'agradecido';
  }
  if (
    normalized.includes('antoj') ||
    normalized.includes('hambre') ||
    normalized.includes('😋') ||
    normalized.includes('comer') ||
    normalized.includes('pizza') ||
    normalized.includes('postre')
  ) {
    return 'antojo';
  }
  if (
    normalized.includes('sueño') ||
    normalized.includes('sueno') ||
    normalized.includes('🥱') ||
    normalized.includes('mimir') ||
    normalized.includes('dormir') ||
    normalized.includes('sueñito')
  ) {
    return 'sueno';
  }
  if (
    normalized.includes('estres') ||
    normalized.includes('abrumad') ||
    normalized.includes('pesad') ||
    normalized.includes('😵‍💫') ||
    normalized.includes('agobiad')
  ) {
    return 'estresado';
  }
  if (
    normalized.includes('triste') ||
    normalized.includes('🥺') ||
    normalized.includes('😢') ||
    normalized.includes('😭')
  ) {
    return 'triste';
  }
  if (
    normalized.includes('cansad') ||
    normalized.includes('😴') ||
    normalized.includes('flojera') ||
    normalized.includes('agotad')
  ) {
    return 'cansado';
  }
  if (
    normalized.includes('enamorad') ||
    normalized.includes('🥰') ||
    normalized.includes('😍') ||
    normalized.includes('❤️') ||
    normalized.includes('amor')
  ) {
    return 'enamorado';
  }
  if (
    normalized.includes('enojado') ||
    normalized.includes('enojada') ||
    normalized.includes('molest') ||
    normalized.includes('😤') ||
    normalized.includes('😡') ||
    normalized.includes('😠') ||
    normalized.includes('coraje')
  ) {
    return 'enojado';
  }
  if (
    normalized.includes('divertido') ||
    normalized.includes('divertida') ||
    normalized.includes('juguet') ||
    normalized.includes('😜') ||
    normalized.includes('🤪') ||
    normalized.includes('😎') ||
    normalized.includes('broma')
  ) {
    return 'divertido';
  }
  if (
    normalized.includes('tranquil') ||
    normalized.includes('paz') ||
    normalized.includes('😌') ||
    normalized.includes('🌸') ||
    normalized.includes('relajad')
  ) {
    return 'tranquilo';
  }
  if (normalized.includes('feliz') || normalized.includes('😊') || normalized.includes('radiante')) {
    return 'feliz';
  }
  return null;
}

/**
 * Infiere el tipo de sentimiento a partir del ID explícito o texto/emoji previo
 */
export function resolveFeelingType(feeling?: string, emoji?: string, status?: string): MoodFeelingType {
  const cleanFeeling = (feeling || '').trim().toLowerCase();
  if (cleanFeeling === 'travieso') {
    return 'caliente';
  }
  if (VALID_FEELING_TYPES.has(cleanFeeling as MoodFeelingType)) {
    return cleanFeeling as MoodFeelingType;
  }

  return (
    matchFeelingFromText(`${feeling || ''} ${emoji || ''}`) ||
    matchFeelingFromText(status || '') ||
    'feliz'
  );
}

const THEME_MAP: Record<
  MoodFeelingType,
  { bg: string; border: string; earInner: string; snoutBg: string; cheek: string }
> = {
  enamorado: { bg: '#fff1f2', border: '#fb7185', earInner: '#fecdd3', snoutBg: '#ffffff', cheek: '#fda4af' },
  mimitos: { bg: '#fdf2f8', border: '#f472b6', earInner: '#fbcfe8', snoutBg: '#ffffff', cheek: '#f9a8d4' },
  feliz: { bg: '#fefce8', border: '#eab308', earInner: '#fef08a', snoutBg: '#ffffff', cheek: '#fca5a5' },
  emocionado: { bg: '#fffbeb', border: '#f59e0b', earInner: '#fde68a', snoutBg: '#ffffff', cheek: '#fdba74' },
  tranquilo: { bg: '#f0fdf4', border: '#34d399', earInner: '#bbf7d0', snoutBg: '#ffffff', cheek: '#fca5a5' },
  divertido: { bg: '#faf5ff', border: '#a855f7', earInner: '#e9d5ff', snoutBg: '#ffffff', cheek: '#f9a8d4' },
  agradecido: { bg: '#ecfeff', border: '#22d3ee', earInner: '#cffafe', snoutBg: '#ffffff', cheek: '#fda4af' },
  antojo: { bg: '#fff7ed', border: '#fb923c', earInner: '#fed7aa', snoutBg: '#ffffff', cheek: '#fda4af' },
  sueno: { bg: '#eef2ff', border: '#818cf8', earInner: '#c7d2fe', snoutBg: '#ffffff', cheek: '#c4b5fd' },
  cansado: { bg: '#f8fafc', border: '#94a3b8', earInner: '#e2e8f0', snoutBg: '#ffffff', cheek: '#cbd5e1' },
  estresado: { bg: '#fff7ed', border: '#ea580c', earInner: '#fed7aa', snoutBg: '#ffffff', cheek: '#fdba74' },
  triste: { bg: '#f0f9ff', border: '#38bdf8', earInner: '#bae6fd', snoutBg: '#ffffff', cheek: '#93c5fd' },
  enojado: { bg: '#fef2f2', border: '#ef4444', earInner: '#fecaca', snoutBg: '#ffffff', cheek: '#f87171' },
  extranandote: { bg: '#fff1f2', border: '#fb7185', earInner: '#ffe4e6', snoutBg: '#ffffff', cheek: '#fda4af' },
  chismoso: { bg: '#faf5ff', border: '#a855f7', earInner: '#f3e8ff', snoutBg: '#ffffff', cheek: '#d8b4fe' },
  musical: { bg: '#fdf2f8', border: '#db2777', earInner: '#fbcfe8', snoutBg: '#ffffff', cheek: '#f9a8d4' },
  productivo: { bg: '#ecfdf5', border: '#059669', earInner: '#a7f3d0', snoutBg: '#ffffff', cheek: '#6ee7b7' },
  inspirado: { bg: '#fefce8', border: '#eab308', earInner: '#fef08a', snoutBg: '#ffffff', cheek: '#fde047' },
  orgulloso: { bg: '#fffbeb', border: '#d97706', earInner: '#fde68a', snoutBg: '#ffffff', cheek: '#fbbf24' },
  nostalgico: { bg: '#eef2ff', border: '#6366f1', earInner: '#c7d2fe', snoutBg: '#ffffff', cheek: '#a5b4fc' },
  pensativo: { bg: '#eef2ff', border: '#4f46e5', earInner: '#e0e7ff', snoutBg: '#ffffff', cheek: '#c7d2fe' },
  ansioso: { bg: '#fffbeb', border: '#f59e0b', earInner: '#fef3c7', snoutBg: '#ffffff', cheek: '#fcd34d' },
  aburrido: { bg: '#f1f5f9', border: '#64748b', earInner: '#e2e8f0', snoutBg: '#ffffff', cheek: '#cbd5e1' },
  fiestero: { bg: '#fdf2f8', border: '#ec4899', earInner: '#fbcfe8', snoutBg: '#ffffff', cheek: '#f472b6' },
  gamer: { bg: '#f5f3ff', border: '#7c3aed', earInner: '#ddd6fe', snoutBg: '#ffffff', cheek: '#c4b5fd' },
  estudioso: { bg: '#eff6ff', border: '#2563eb', earInner: '#bfdbfe', snoutBg: '#ffffff', cheek: '#93c5fd' },
  trabajando: { bg: '#f8fafc', border: '#475569', earInner: '#cbd5e1', snoutBg: '#ffffff', cheek: '#94a3b8' },
  hambriento: { bg: '#fff7ed', border: '#f97316', earInner: '#ffedd5', snoutBg: '#ffffff', cheek: '#fdba74' },
  cafecito: { bg: '#fef3c7', border: '#92400e', earInner: '#fde68a', snoutBg: '#ffffff', cheek: '#f59e0b' },
  frio: { bg: '#e0f2fe', border: '#0284c7', earInner: '#bae6fd', snoutBg: '#ffffff', cheek: '#7dd3fc' },
  calor: { bg: '#ffedd5', border: '#ea580c', earInner: '#fed7aa', snoutBg: '#ffffff', cheek: '#f87171' },
  enfermo: { bg: '#f0fdfa', border: '#0d9488', earInner: '#ccfbf1', snoutBg: '#ffffff', cheek: '#fca5a5' },
  celoso: { bg: '#fff1f2', border: '#be123c', earInner: '#fecdd3', snoutBg: '#ffffff', cheek: '#fb7185' },
  caliente: { bg: '#ffe4e6', border: '#e11d48', earInner: '#fda4af', snoutBg: '#fff5f7', cheek: '#f43f5e' },
};

/**
 * Componente MoodMascot 100% vectorial en SVG (Osito Mochi Kawaii)
 * con 33 expresiones únicas y nítidas sin emojis del sistema ni repeticiones.
 */
export const MoodMascot: React.FC<MoodMascotProps> = ({
  feeling,
  emoji,
  size = 'md',
  accessory,
}) => {
  const mood: MoodFeelingType = resolveFeelingType(feeling, emoji);
  const theme = THEME_MAP[mood] || THEME_MAP.feliz;

  const boxSize = size === 'sm' ? 46 : size === 'lg' ? 88 : 58;
  const noseColor =
    mood === 'enamorado' || mood === 'mimitos' || mood === 'extranandote' || mood === 'musical' || mood === 'caliente'
      ? '#e11d48'
      : mood === 'triste' || mood === 'frio' || mood === 'enfermo'
      ? '#475569'
      : '#573623';

  return (
    <View style={[styles.container, { width: boxSize, height: boxSize }]}>
      <Svg width={boxSize} height={boxSize} viewBox="0 -10 80 84">
        {/* Sombra suave bajo la carita */}
        <Ellipse cx="40" cy="65" rx="21" ry="4" fill="#0f172a" opacity="0.07" />

        {/* Orejitas redondas */}
        <Circle cx="19" cy="17" r="9.5" fill={theme.bg} stroke={theme.border} strokeWidth="2.2" />
        <Circle cx="19" cy="17" r="5" fill={theme.earInner} />
        <Circle cx="61" cy="17" r="9.5" fill={theme.bg} stroke={theme.border} strokeWidth="2.2" />
        <Circle cx="61" cy="17" r="5" fill={theme.earInner} />

        {/* Cabeza redondeada */}
        <Ellipse cx="40" cy="37" rx="28" ry="25" fill={theme.bg} stroke={theme.border} strokeWidth="2.4" />
        {/* Brillo sutil superior */}
        <Ellipse cx="34" cy="19" rx="12" ry="3.5" fill="#ffffff" opacity="0.55" />

        {/* Mejillas sonrojadas */}
        <Ellipse cx="20" cy="41.5" rx={mood === 'celoso' || mood === 'caliente' ? 6.4 : 5.2} ry={mood === 'celoso' || mood === 'caliente' ? 3.9 : 3} fill={theme.cheek} opacity={mood === 'calor' || mood === 'celoso' || mood === 'caliente' ? 0.85 : 0.55} />
        <Ellipse cx="60" cy="41.5" rx={mood === 'celoso' || mood === 'caliente' ? 6.4 : 5.2} ry={mood === 'celoso' || mood === 'caliente' ? 3.9 : 3} fill={theme.cheek} opacity={mood === 'calor' || mood === 'celoso' || mood === 'caliente' ? 0.85 : 0.55} />

        {/* Hociquito */}
        <Ellipse cx="40" cy="45" rx="11.5" ry="8.5" fill={theme.snoutBg} stroke="#e2e8f0" strokeWidth="1.2" />
        {/* Naricita */}
        <Ellipse cx="40" cy="41.2" rx="3.4" ry="2.2" fill={noseColor} />

        {/* ==================== OJOS VECTORIALES ÚNICOS POR EMOCIÓN ==================== */}
        {mood === 'enamorado' && (
          <G>
            <Path
              d="M 28 34.5 C 28 34.5 22.5 31 22.5 27.5 C 22.5 25.5 24.2 24.3 25.9 24.3 C 27.1 24.3 27.8 25.1 28 25.8 C 28.2 25.1 28.9 24.3 30.1 24.3 C 31.8 24.3 33.5 25.5 33.5 27.5 C 33.5 31 28 34.5 28 34.5 Z"
              fill="#f43f5e"
            />
            <Circle cx="25.5" cy="27" r="1.1" fill="#ffffff" opacity="0.85" />
            <Path
              d="M 52 34.5 C 52 34.5 46.5 31 46.5 27.5 C 46.5 25.5 48.2 24.3 49.9 24.3 C 51.1 24.3 51.8 25.1 52 25.8 C 52.2 25.1 52.9 24.3 54.1 24.3 C 55.8 24.3 57.5 25.5 57.5 27.5 C 57.5 31 52 34.5 52 34.5 Z"
              fill="#f43f5e"
            />
            <Circle cx="49.5" cy="27" r="1.1" fill="#ffffff" opacity="0.85" />
          </G>
        )}

        {mood === 'mimitos' && (
          <G>
            <Circle cx="28" cy="30" r="5.2" fill="#0f172a" />
            <Circle cx="26.2" cy="28.2" r="2" fill="#ffffff" />
            <Circle cx="29.8" cy="32" r="1" fill="#ffffff" opacity="0.85" />
            <Circle cx="52" cy="30" r="5.2" fill="#0f172a" />
            <Circle cx="50.2" cy="28.2" r="2" fill="#ffffff" />
            <Circle cx="53.8" cy="32" r="1" fill="#ffffff" opacity="0.85" />
            <Path d="M 23 23.5 Q 27 21.5 31 23" stroke="#9f1239" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            <Path d="M 49 23 Q 53 21.5 57 23.5" stroke="#9f1239" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </G>
        )}

        {(mood === 'feliz' || mood === 'agradecido') && (
          <G>
            <Path
              d="M 23.5 31.5 Q 28 25.5 32.5 31.5"
              stroke={mood === 'agradecido' ? '#0284c7' : '#1e293b'}
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="M 47.5 31.5 Q 52 25.5 56.5 31.5"
              stroke={mood === 'agradecido' ? '#0284c7' : '#1e293b'}
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </G>
        )}

        {mood === 'emocionado' && (
          <G>
            <Path
              d="M 28 23.5 L 29.7 28.3 L 34.5 30 L 29.7 31.7 L 28 36.5 L 26.3 31.7 L 21.5 30 L 26.3 28.3 Z"
              fill="#f59e0b"
              stroke="#b45309"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <Circle cx="28" cy="30" r="1.3" fill="#ffffff" />
            <Path
              d="M 52 23.5 L 53.7 28.3 L 58.5 30 L 53.7 31.7 L 52 36.5 L 50.3 31.7 L 45.5 30 L 50.3 28.3 Z"
              fill="#f59e0b"
              stroke="#b45309"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />
            <Circle cx="52" cy="30" r="1.3" fill="#ffffff" />
          </G>
        )}

        {(mood === 'tranquilo' || mood === 'sueno') && (
          <G>
            <Path
              d="M 23.5 29.5 Q 28 34 32.5 29.5"
              stroke={mood === 'sueno' ? '#4f46e5' : '#059669'}
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
            <Path
              d="M 47.5 29.5 Q 52 34 56.5 29.5"
              stroke={mood === 'sueno' ? '#4f46e5' : '#059669'}
              strokeWidth="2.4"
              fill="none"
              strokeLinecap="round"
            />
          </G>
        )}

        {mood === 'divertido' && (
          <G>
            <Path d="M 24 27 L 31.5 30 L 24 33" stroke="#7c3aed" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx="52" cy="30" r="4.2" fill="#1e293b" />
            <Circle cx="50.7" cy="28.6" r="1.5" fill="#ffffff" />
          </G>
        )}

        {mood === 'antojo' && (
          <G>
            <Path d="M 23.5 31.5 Q 28 26 32.5 31.5" stroke="#c2410c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <Circle cx="52" cy="30" r="4" fill="#1e293b" />
            <Circle cx="50.8" cy="28.7" r="1.4" fill="#ffffff" />
          </G>
        )}

        {mood === 'cansado' && (
          <G>
            <Line x1="23.5" y1="30.5" x2="32.5" y2="30.5" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
            <Line x1="47.5" y1="30.5" x2="56.5" y2="30.5" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
            <Path d="M 23 26.5 L 31.5 25" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
            <Path d="M 57 26.5 L 48.5 25" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
          </G>
        )}

        {mood === 'estresado' && (
          <G>
            <Circle cx="28" cy="30" r="4.8" fill="none" stroke="#c2410c" strokeWidth="1.6" />
            <Circle cx="28" cy="30" r="2" fill="#c2410c" />
            <Circle cx="52" cy="30" r="4.8" fill="none" stroke="#c2410c" strokeWidth="1.6" />
            <Circle cx="52" cy="30" r="2" fill="#c2410c" />
          </G>
        )}

        {mood === 'triste' && (
          <G>
            <Circle cx="28" cy="30.5" r="4.4" fill="#0f172a" />
            <Circle cx="26.7" cy="29" r="1.6" fill="#ffffff" />
            <Circle cx="52" cy="30.5" r="4.4" fill="#0f172a" />
            <Circle cx="50.7" cy="29" r="1.6" fill="#ffffff" />
            <Path d="M 22.5 25.5 L 31.5 23.5" stroke="#0369a1" strokeWidth="1.7" strokeLinecap="round" />
            <Path d="M 57.5 25.5 L 48.5 23.5" stroke="#0369a1" strokeWidth="1.7" strokeLinecap="round" />
            <Path
              d="M 23 34 C 21 37 21 39.5 23 39.5 C 25 39.5 25 37 23 34 Z"
              fill="#38bdf8"
              stroke="#0284c7"
              strokeWidth="0.9"
            />
          </G>
        )}

        {mood === 'enojado' && (
          <G>
            <Circle cx="28" cy="31" r="4" fill="#1e293b" />
            <Circle cx="27" cy="29.8" r="1.2" fill="#ffffff" />
            <Circle cx="52" cy="31" r="4" fill="#1e293b" />
            <Circle cx="51" cy="29.8" r="1.2" fill="#ffffff" />
            <Path d="M 22.5 24 L 33 27.5" stroke="#b91c1c" strokeWidth="2.3" strokeLinecap="round" />
            <Path d="M 57.5 24 L 47 27.5" stroke="#b91c1c" strokeWidth="2.3" strokeLinecap="round" />
          </G>
        )}

        {/* --- 20 EMOCIONES NUEVAS CON CARITAS ÚNICAS --- */}
        {mood === 'extranandote' && (
          <G>
            {/* Ojitos llorosos brillantes mirando arriba */}
            <Circle cx="28" cy="30.5" r="5" fill="#0f172a" />
            <Circle cx="26.5" cy="28.3" r="2.1" fill="#ffffff" />
            <Circle cx="29.7" cy="32.2" r="1.2" fill="#bae6fd" />
            <Circle cx="52" cy="30.5" r="5" fill="#0f172a" />
            <Circle cx="50.5" cy="28.3" r="2.1" fill="#ffffff" />
            <Circle cx="53.7" cy="32.2" r="1.2" fill="#bae6fd" />
            <Path d="M 22 25 Q 27 22 32 24" stroke="#e11d48" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <Path d="M 48 24 Q 53 22 58 25" stroke="#e11d48" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </G>
        )}

        {mood === 'chismoso' && (
          <G>
            {/* Ojos grandes mirando de reojo a la derecha */}
            <Circle cx="28" cy="30" r="4.8" fill="#ffffff" stroke="#6b21a8" strokeWidth="1.5" />
            <Circle cx="30" cy="30" r="2.6" fill="#1e293b" />
            <Circle cx="30.8" cy="29" r="0.9" fill="#ffffff" />
            <Circle cx="52" cy="30" r="4.8" fill="#ffffff" stroke="#6b21a8" strokeWidth="1.5" />
            <Circle cx="54" cy="30" r="2.6" fill="#1e293b" />
            <Circle cx="54.8" cy="29" r="0.9" fill="#ffffff" />
            {/* Una ceja alzada picarona */}
            <Path d="M 23 23.5 Q 28 21 33 23.5" stroke="#7e22ce" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <Path d="M 48 24.5 L 56 24.5" stroke="#7e22ce" strokeWidth="1.7" strokeLinecap="round" />
          </G>
        )}

        {mood === 'musical' && (
          <G>
            {/* Ojitos cerrados felices disfrutando la música */}
            <Path d="M 23.5 31 Q 28 25.5 32.5 31" stroke="#be185d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <Path d="M 47.5 31 Q 52 25.5 56.5 31" stroke="#be185d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </G>
        )}

        {mood === 'productivo' && (
          <G>
            {/* Ojos determinados y enfocados */}
            <Circle cx="28" cy="30.5" r="4.1" fill="#0f172a" />
            <Circle cx="26.8" cy="29.1" r="1.5" fill="#ffffff" />
            <Circle cx="52" cy="30.5" r="4.1" fill="#0f172a" />
            <Circle cx="50.8" cy="29.1" r="1.5" fill="#ffffff" />
            <Path d="M 23 24.5 L 33 26.5" stroke="#047857" strokeWidth="2.1" strokeLinecap="round" />
            <Path d="M 57 24.5 L 47 26.5" stroke="#047857" strokeWidth="2.1" strokeLinecap="round" />
          </G>
        )}

        {mood === 'inspirado' && (
          <G>
            {/* Ojos muy abiertos y brillantes de idea */}
            <Circle cx="28" cy="30" r="4.8" fill="#1e293b" />
            <Circle cx="26.3" cy="28.3" r="1.9" fill="#fef08a" />
            <Circle cx="29.6" cy="31.5" r="0.9" fill="#ffffff" />
            <Circle cx="52" cy="30" r="4.8" fill="#1e293b" />
            <Circle cx="50.3" cy="28.3" r="1.9" fill="#fef08a" />
            <Circle cx="53.6" cy="31.5" r="0.9" fill="#ffffff" />
          </G>
        )}

        {mood === 'orgulloso' && (
          <G>
            {/* Lentes de sol integrados de actitud */}
            <Path d="M 14 28.5 L 18.5 28.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 61.5 28.5 L 66 28.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 35.5 29 Q 40 27.5 44.5 29" stroke="#0f172a" strokeWidth="2.2" fill="none" />
            <Rect x="18.5" y="24.5" width="17" height="11" rx="4.5" fill="#0f172a" stroke="#d97706" strokeWidth="1.5" />
            <Path d="M 21.5 27 L 24.5 33" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
            <Rect x="44.5" y="24.5" width="17" height="11" rx="4.5" fill="#0f172a" stroke="#d97706" strokeWidth="1.5" />
            <Path d="M 47.5 27 L 50.5 33" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" opacity="0.65" />
          </G>
        )}

        {mood === 'nostalgico' && (
          <G>
            {/* Ojitos soñadores mirando suavemente hacia arriba */}
            <Path d="M 23.5 31 Q 28 27 32.5 31" stroke="#4338ca" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <Circle cx="28" cy="31.2" r="2.2" fill="#4338ca" />
            <Path d="M 47.5 31 Q 52 27 56.5 31" stroke="#4338ca" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <Circle cx="52" cy="31.2" r="2.2" fill="#4338ca" />
          </G>
        )}

        {mood === 'pensativo' && (
          <G>
            {/* Ojos mirando hacia arriba a la izquierda + ceja arqueada */}
            <Circle cx="28" cy="30" r="4.5" fill="#ffffff" stroke="#3730a3" strokeWidth="1.5" />
            <Circle cx="26.5" cy="28.5" r="2.3" fill="#1e293b" />
            <Circle cx="52" cy="30" r="4.5" fill="#ffffff" stroke="#3730a3" strokeWidth="1.5" />
            <Circle cx="50.5" cy="28.5" r="2.3" fill="#1e293b" />
            <Path d="M 22.5 23.5 Q 28 20.5 33 23.5" stroke="#4338ca" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <Path d="M 47.5 25 L 56.5 23.5" stroke="#4338ca" strokeWidth="1.8" strokeLinecap="round" />
          </G>
        )}

        {mood === 'ansioso' && (
          <G>
            {/* Ojos muy abiertos con pupila chiquita temblorosa */}
            <Circle cx="28" cy="30" r="5" fill="#ffffff" stroke="#b45309" strokeWidth="1.7" />
            <Circle cx="28" cy="30" r="1.8" fill="#0f172a" />
            <Circle cx="52" cy="30" r="5" fill="#ffffff" stroke="#b45309" strokeWidth="1.7" />
            <Circle cx="52" cy="30" r="1.8" fill="#0f172a" />
            <Path d="M 22 23.5 Q 27 21.5 32 23" stroke="#b45309" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <Path d="M 48 23 Q 53 21.5 58 23.5" stroke="#b45309" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </G>
        )}

        {mood === 'aburrido' && (
          <G>
            {/* Párpados caídos sin ganas */}
            <Circle cx="28" cy="31" r="4" fill="#1e293b" />
            <Rect x="22.5" y="25.5" width="11" height="5" fill={theme.bg} />
            <Line x1="23" y1="30.5" x2="33" y2="30.5" stroke="#475569" strokeWidth="2.1" strokeLinecap="round" />
            <Circle cx="52" cy="31" r="4" fill="#1e293b" />
            <Rect x="46.5" y="25.5" width="11" height="5" fill={theme.bg} />
            <Line x1="47" y1="30.5" x2="57" y2="30.5" stroke="#475569" strokeWidth="2.1" strokeLinecap="round" />
          </G>
        )}

        {mood === 'fiestero' && (
          <G>
            {/* Ojos > < de pura risa y fiesta */}
            <Path d="M 23.5 27 L 31.5 30 L 23.5 33" stroke="#db2777" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M 56.5 27 L 48.5 30 L 56.5 33" stroke="#db2777" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </G>
        )}

        {mood === 'gamer' && (
          <G>
            {/* Ojos súper concentrados con brillo neón */}
            <Circle cx="28" cy="30.5" r="4.3" fill="#0f172a" />
            <Circle cx="26.7" cy="29.1" r="1.6" fill="#c084fc" />
            <Circle cx="52" cy="30.5" r="4.3" fill="#0f172a" />
            <Circle cx="50.7" cy="29.1" r="1.6" fill="#c084fc" />
            <Path d="M 23 24.5 L 33 26.2" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 57 24.5 L 47 26.2" stroke="#6d28d9" strokeWidth="2" strokeLinecap="round" />
          </G>
        )}

        {mood === 'estudioso' && (
          <G>
            {/* Lentes redondos de estudiante + ojitos atentos */}
            <Circle cx="28" cy="30" r="3.2" fill="#0f172a" />
            <Circle cx="27" cy="29" r="1.1" fill="#ffffff" />
            <Circle cx="52" cy="30" r="3.2" fill="#0f172a" />
            <Circle cx="51" cy="29" r="1.1" fill="#ffffff" />
            <Circle cx="28" cy="30" r="7" fill="#ffffff" fillOpacity="0.25" stroke="#1d4ed8" strokeWidth="1.9" />
            <Circle cx="52" cy="30" r="7" fill="#ffffff" fillOpacity="0.25" stroke="#1d4ed8" strokeWidth="1.9" />
            <Line x1="35" y1="30" x2="45" y2="30" stroke="#1d4ed8" strokeWidth="1.9" />
          </G>
        )}

        {mood === 'trabajando' && (
          <G>
            {/* Ojos enfocados con ojeras ligeras de chamba */}
            <Circle cx="28" cy="30" r="3.9" fill="#1e293b" />
            <Circle cx="26.9" cy="28.9" r="1.3" fill="#ffffff" />
            <Path d="M 24 35.5 Q 28 37 32 35.5" stroke="#94a3b8" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <Circle cx="52" cy="30" r="3.9" fill="#1e293b" />
            <Circle cx="50.9" cy="28.9" r="1.3" fill="#ffffff" />
            <Path d="M 48 35.5 Q 52 37 56 35.5" stroke="#94a3b8" strokeWidth="1.2" fill="none" strokeLinecap="round" />
            <Path d="M 23.5 25 L 32.5 25.8" stroke="#334155" strokeWidth="1.7" strokeLinecap="round" />
            <Path d="M 56.5 25 L 47.5 25.8" stroke="#334155" strokeWidth="1.7" strokeLinecap="round" />
          </G>
        )}

        {mood === 'hambriento' && (
          <G>
            {/* Ojotes enormes brillosos viendo comida */}
            <Circle cx="28" cy="29.5" r="5.2" fill="#0f172a" />
            <Circle cx="26" cy="27.5" r="2.1" fill="#ffffff" />
            <Circle cx="30" cy="31.5" r="1.1" fill="#fed7aa" />
            <Circle cx="52" cy="29.5" r="5.2" fill="#0f172a" />
            <Circle cx="50" cy="27.5" r="2.1" fill="#ffffff" />
            <Circle cx="54" cy="31.5" r="1.1" fill="#fed7aa" />
          </G>
        )}

        {mood === 'cafecito' && (
          <G>
            {/* Ojos medio dormidos pidiendo café */}
            <Circle cx="28" cy="31.5" r="3.8" fill="#451a03" />
            <Rect x="23" y="26.5" width="10" height="4.2" fill={theme.bg} />
            <Path d="M 23.5 30.5 Q 28 29 32.5 30.5" stroke="#78350f" strokeWidth="2" fill="none" strokeLinecap="round" />
            <Circle cx="52" cy="31.5" r="3.8" fill="#451a03" />
            <Rect x="47" y="26.5" width="10" height="4.2" fill={theme.bg} />
            <Path d="M 47.5 30.5 Q 52 29 56.5 30.5" stroke="#78350f" strokeWidth="2" fill="none" strokeLinecap="round" />
          </G>
        )}

        {mood === 'frio' && (
          <G>
            {/* Ojos apretados temblando de frío */}
            <Path d="M 23.5 27.5 L 31 30.2 L 23.5 33" stroke="#0369a1" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M 56.5 27.5 L 49 30.2 L 56.5 33" stroke="#0369a1" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </G>
        )}

        {mood === 'calor' && (
          <G>
            {/* Ojos mareados por el calor */}
            <Path d="M 23.5 28 Q 28 32.5 32.5 28" stroke="#c2410c" strokeWidth="2.3" fill="none" strokeLinecap="round" />
            <Path d="M 47.5 28 Q 52 32.5 56.5 28" stroke="#c2410c" strokeWidth="2.3" fill="none" strokeLinecap="round" />
            <Path d="M 23 24.5 L 32 23.5" stroke="#ea580c" strokeWidth="1.6" strokeLinecap="round" />
            <Path d="M 57 24.5 L 48 23.5" stroke="#ea580c" strokeWidth="1.6" strokeLinecap="round" />
          </G>
        )}

        {mood === 'enfermo' && (
          <G>
            {/* Ojitos caídos achacosos */}
            <Path d="M 23.5 32 Q 28 28.5 32.5 32" stroke="#0f766e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <Path d="M 47.5 32 Q 52 28.5 56.5 32" stroke="#0f766e" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <Path d="M 22.5 26.5 L 31 24.5" stroke="#0f766e" strokeWidth="1.6" strokeLinecap="round" />
            <Path d="M 57.5 26.5 L 49 24.5" stroke="#0f766e" strokeWidth="1.6" strokeLinecap="round" />
          </G>
        )}

        {mood === 'celoso' && (
          <G>
            {/* Mirada intensa de reojo a la izquierda + ceño fruncido */}
            <Circle cx="28" cy="30.5" r="4.6" fill="#ffffff" stroke="#9f1239" strokeWidth="1.5" />
            <Circle cx="26" cy="30.5" r="2.4" fill="#1e293b" />
            <Circle cx="52" cy="30.5" r="4.6" fill="#ffffff" stroke="#9f1239" strokeWidth="1.5" />
            <Circle cx="50" cy="30.5" r="2.4" fill="#1e293b" />
            <Path d="M 22 25 L 33 27.5" stroke="#9f1239" strokeWidth="2.2" strokeLinecap="round" />
            <Path d="M 58 25 L 47 27.5" stroke="#9f1239" strokeWidth="2.2" strokeLinecap="round" />
          </G>
        )}

        {mood === 'caliente' && (
          <G>
            {/* Mirada seductora entrecerrada con brillo intenso y ceja coqueta */}
            <Circle cx="28" cy="31.5" r="4.3" fill="#1e293b" />
            <Circle cx="29.1" cy="30.5" r="1.4" fill="#fda4af" />
            <Rect x="22" y="25.5" width="12" height="4.4" fill={theme.bg} />
            <Path d="M 22.5 29.8 Q 28 28.5 33.5 30.2" stroke="#9f1239" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            <Circle cx="52" cy="31.5" r="4.3" fill="#1e293b" />
            <Circle cx="53.1" cy="30.5" r="1.4" fill="#fda4af" />
            <Rect x="46" y="25.5" width="12" height="4.4" fill={theme.bg} />
            <Path d="M 46.5 30.2 Q 52 28.5 57.5 29.8" stroke="#9f1239" strokeWidth="2.2" fill="none" strokeLinecap="round" />

            <Path d="M 22 24.5 Q 27 22 33 25" stroke="#be123c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            <Path d="M 47 25.5 Q 52.5 21 58 24" stroke="#be123c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </G>
        )}

        {/* ==================== BOQUITAS VECTORIALES ==================== */}
        {(mood === 'feliz' || mood === 'inspirado') && (
          <G>
            <Path d="M 34.5 45.5 Q 40 52 45.5 45.5 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="1" />
            <Ellipse cx="40" cy="48.5" rx="3" ry="1.6" fill="#fb7185" />
          </G>
        )}

        {(mood === 'enamorado' || mood === 'tranquilo' || mood === 'agradecido' || mood === 'nostalgico' || mood === 'estudioso') && (
          <Path d="M 35.5 46 Q 40 49.5 44.5 46" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {(mood === 'productivo' || mood === 'orgulloso' || mood === 'gamer') && (
          <Path d="M 35 47.5 Q 40.5 49.5 45.5 45.5" stroke="#1e293b" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}

        {mood === 'musical' && (
          <Ellipse cx="40" cy="47.5" rx="2.8" ry="2.4" fill="#f43f5e" stroke="#9f1239" strokeWidth="1" />
        )}

        {mood === 'mimitos' && (
          <Path d="M 36.5 47.5 Q 40 45 43.5 47.5" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {mood === 'extranandote' && (
          <Path d="M 35 47 Q 37.5 49 40 46.8 Q 42.5 49 45 47" stroke="#be123c" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {(mood === 'emocionado' || mood === 'fiestero') && (
          <G>
            <Path d="M 33.5 45 Q 40 53 46.5 45 Z" fill="#e11d48" stroke="#9f1239" strokeWidth="1" />
            <Ellipse cx="40" cy="48.8" rx="3.4" ry="1.7" fill="#fda4af" />
          </G>
        )}

        {(mood === 'divertido' || mood === 'antojo') && (
          <G>
            <Path d="M 35.5 45.5 Q 40 49 44.5 45.5" stroke="#1e293b" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <Path
              d="M 40.5 46.8 L 40.5 50.2 C 40.5 51.8 44 51.8 44 50.2 L 44 46.4 Z"
              fill="#f43f5e"
              stroke="#be1239"
              strokeWidth="0.9"
            />
          </G>
        )}

        {mood === 'hambriento' && (
          <G>
            <Ellipse cx="40" cy="48" rx="4.5" ry="3.8" fill="#e11d48" stroke="#9f1239" strokeWidth="1" />
            <Ellipse cx="40" cy="49.8" rx="2.6" ry="1.3" fill="#fda4af" />
            {/* Babita de antojo */}
            <Path d="M 44.5 49 C 43.3 51.5 43.3 53.3 44.5 53.3 C 45.7 53.3 45.7 51.5 44.5 49 Z" fill="#38bdf8" />
          </G>
        )}

        {mood === 'calor' && (
          <G>
            <Path d="M 35 46 Q 40 48.5 45 46" stroke="#9a3412" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <Path d="M 37.5 47 L 37.5 51.5 C 37.5 53.5 42.5 53.5 42.5 51.5 L 42.5 47 Z" fill="#fb7185" stroke="#be1239" strokeWidth="1" />
          </G>
        )}

        {mood === 'frio' && (
          <Path d="M 34.5 47 L 36.5 45.5 L 38.5 48 L 40.5 45.5 L 42.5 48 L 44.5 45.5 L 46 47" stroke="#0369a1" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {(mood === 'sueno' || mood === 'chismoso') && (
          <Ellipse cx="40" cy="47.5" rx={mood === 'chismoso' ? 2.4 : 3} ry={mood === 'chismoso' ? 2.6 : 3.4} fill="#fda4af" stroke={mood === 'chismoso' ? '#7e22ce' : '#4f46e5'} strokeWidth="1.3" />
        )}

        {(mood === 'cansado' || mood === 'aburrido' || mood === 'trabajando' || mood === 'cafecito') && (
          <Line x1="36.5" y1="47.2" x2="43.5" y2="47.2" stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />
        )}

        {mood === 'pensativo' && (
          <Path d="M 36.5 47.8 Q 40 46.5 43.5 48.2" stroke="#3730a3" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {(mood === 'estresado' || mood === 'ansioso') && (
          <Path d="M 34.5 47 Q 37.2 45 40 47 Q 42.8 49 45.5 47" stroke="#9a3412" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {(mood === 'triste' || mood === 'enfermo') && (
          <Path d="M 35.5 48.5 Q 40 44.5 44.5 48.5" stroke="#1e293b" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        )}

        {(mood === 'enojado' || mood === 'celoso') && (
          <Path d="M 35.5 48 Q 40 45 44.5 48" stroke="#991b1b" strokeWidth="2" fill="none" strokeLinecap="round" />
        )}

        {mood === 'caliente' && (
          <G>
            {/* Sonrisita coqueta mordiendo el labio */}
            <Path d="M 34.5 46.5 Q 40 50.2 45.5 46" stroke="#9f1239" strokeWidth="1.9" fill="none" strokeLinecap="round" />
            <Path d="M 38.5 47.6 L 42.5 47.2 L 42 49.4 Q 40.3 50.2 38.8 49.4 Z" fill="#ffffff" stroke="#be1239" strokeWidth="0.7" />
          </G>
        )}

        {/* ==================== DETALLES VECTORIALES POR EMOCIÓN ==================== */}
        {(mood === 'enamorado' || mood === 'extranandote') && (
          <Path
            d="M 70 15 C 70 15 65.5 11.8 65.5 9 C 65.5 7.4 66.8 6.4 68.2 6.4 C 69.2 6.4 69.8 7 70 7.6 C 70.2 7 70.8 6.4 71.8 6.4 C 73.2 6.4 74.5 7.4 74.5 9 C 74.5 11.8 70 15 70 15 Z"
            fill={mood === 'extranandote' ? '#fb7185' : '#f43f5e'}
            stroke="#ffffff"
            strokeWidth="1"
          />
        )}

        {mood === 'agradecido' && (
          <Ellipse cx="40" cy="4" rx="13" ry="3.2" fill="none" stroke="#facc15" strokeWidth="2.2" />
        )}

        {mood === 'tranquilo' && (
          <G>
            <Path d="M 40 12 Q 40 6 44 4" stroke="#059669" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <Ellipse cx="45.5" cy="4" rx="4" ry="2.2" fill="#34d399" stroke="#047857" strokeWidth="1" transform="rotate(-20 45.5 4)" />
          </G>
        )}

        {(mood === 'emocionado' || mood === 'orgulloso') && (
          <Path
            d="M 70 4 L 71.3 7.7 L 75 9 L 71.3 10.3 L 70 14 L 68.7 10.3 L 65 9 L 68.7 7.7 Z"
            fill="#facc15"
            stroke="#d97706"
            strokeWidth="0.8"
          />
        )}

        {(mood === 'sueno' || mood === 'cansado') && (
          <SvgText
            x="64"
            y="12"
            fill={mood === 'sueno' ? '#4f46e5' : '#64748b'}
            fontSize="9"
            fontWeight="900"
          >
            zZ
          </SvgText>
        )}

        {(mood === 'estresado' || mood === 'trabajando' || mood === 'calor') && (
          <Path
            d="M 70 8 C 67.5 12 67.5 15 70 15 C 72.5 15 72.5 12 70 8 Z"
            fill="#38bdf8"
            stroke="#0284c7"
            strokeWidth="0.9"
          />
        )}

        {mood === 'ansioso' && (
          <G>
            <Path d="M 69 7 C 67 10.5 67 13 69 13 C 71 13 71 10.5 69 7 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="0.8" />
            <Path d="M 11 11 C 9.3 14 9.3 16 11 16 C 12.7 16 12.7 14 11 11 Z" fill="#38bdf8" stroke="#0284c7" strokeWidth="0.8" />
          </G>
        )}

        {mood === 'enojado' && (
          <G stroke="#dc2626" strokeWidth="1.8" strokeLinecap="round" fill="none">
            <Path d="M 65 8 Q 68 8 68 5" />
            <Path d="M 73 8 Q 70 8 70 5" />
            <Path d="M 65 13 Q 68 13 68 16" />
            <Path d="M 73 13 Q 70 13 70 16" />
          </G>
        )}

        {mood === 'chismoso' && (
          <G>
            <Rect x="59" y="1" width="18" height="11" rx="5.5" fill="#ffffff" stroke="#a855f7" strokeWidth="1.3" />
            <Circle cx="64" cy="6.5" r="1.2" fill="#9333ea" />
            <Circle cx="68" cy="6.5" r="1.2" fill="#9333ea" />
            <Circle cx="72" cy="6.5" r="1.2" fill="#9333ea" />
          </G>
        )}

        {mood === 'musical' && (
          <G>
            {/* Audífonos rosas + nota musical flotando */}
            <Path d="M 9 28 C 9 6, 71 6, 71 28" fill="none" stroke="#be185d" strokeWidth="3" strokeLinecap="round" />
            <Rect x="4.5" y="23" width="7" height="14" rx="3.5" fill="#ec4899" stroke="#831843" strokeWidth="1.2" />
            <Rect x="68.5" y="23" width="7" height="14" rx="3.5" fill="#ec4899" stroke="#831843" strokeWidth="1.2" />
            <Path d="M 67 13 L 67 4 L 73 2.5 L 73 11" fill="none" stroke="#db2777" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx="65.5" cy="13.5" r="2" fill="#db2777" />
            <Circle cx="71.5" cy="11.5" r="2" fill="#db2777" />
          </G>
        )}

        {mood === 'productivo' && (
          <G>
            {/* Banda deportiva en la frente */}
            <Path d="M 16 20 Q 40 15 64 20 L 63 24 Q 40 19 17 24 Z" fill="#059669" />
            <Circle cx="69" cy="10" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.2" />
            <Path d="M 66.8 10 L 68.4 11.6 L 71.5 8.5" stroke="#ffffff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </G>
        )}

        {mood === 'inspirado' && (
          <G>
            {/* Foquito amarillo brillante */}
            <Circle cx="40" cy="0" r="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.4" />
            <Rect x="37.5" y="5.5" width="5" height="2.8" rx="1" fill="#94a3b8" />
            <Line x1="40" y1="-9" x2="40" y2="-7.5" stroke="#eab308" strokeWidth="1.4" strokeLinecap="round" />
            <Line x1="31" y1="-3" x2="32.5" y2="-2" stroke="#eab308" strokeWidth="1.4" strokeLinecap="round" />
            <Line x1="49" y1="-3" x2="47.5" y2="-2" stroke="#eab308" strokeWidth="1.4" strokeLinecap="round" />
          </G>
        )}

        {mood === 'nostalgico' && (
          <Path
            d="M 71 4 A 5.5 5.5 0 1 0 71 15 A 4.2 4.2 0 1 1 71 4 Z"
            fill="#fbbf24"
            stroke="#d97706"
            strokeWidth="0.9"
          />
        )}

        {mood === 'pensativo' && (
          <SvgText x="65" y="13" fill="#4f46e5" fontSize="13" fontWeight="900">
            ?
          </SvgText>
        )}

        {mood === 'aburrido' && (
          <G opacity="0.75">
            <Circle cx="66" cy="11" r="2.2" fill="#cbd5e1" />
            <Circle cx="71" cy="7" r="3.2" fill="#e2e8f0" />
          </G>
        )}

        {mood === 'fiestero' && (
          <G>
            <Path d="M 32 10 L 40 -6 L 48 10 Q 40 12 32 10 Z" fill="#ec4899" stroke="#831843" strokeWidth="1.3" strokeLinejoin="round" />
            <Circle cx="40" cy="-6.5" r="2.5" fill="#fde047" />
            <Circle cx="12" cy="8" r="1.8" fill="#38bdf8" />
            <Circle cx="68" cy="7" r="2" fill="#facc15" />
            <Circle cx="72" cy="15" r="1.6" fill="#a855f7" />
          </G>
        )}

        {mood === 'gamer' && (
          <G>
            {/* Audífonos gamer morados */}
            <Path d="M 9 28 C 9 6, 71 6, 71 28" fill="none" stroke="#4c1d95" strokeWidth="3.2" strokeLinecap="round" />
            <Rect x="4.5" y="23" width="7" height="14" rx="3.5" fill="#7c3aed" stroke="#2e1065" strokeWidth="1.3" />
            <Rect x="68.5" y="23" width="7" height="14" rx="3.5" fill="#7c3aed" stroke="#2e1065" strokeWidth="1.3" />
          </G>
        )}

        {mood === 'trabajando' && (
          <Path d="M 37.5 58 L 42.5 58 L 43.5 67 L 40 70 L 36.5 67 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.1" strokeLinejoin="round" />
        )}

        {mood === 'cafecito' && (
          <G>
            {/* Tacita de café humeante */}
            <Rect x="61" y="42" width="11" height="10" rx="2.5" fill="#ffffff" stroke="#78350f" strokeWidth="1.3" />
            <Path d="M 72 44.5 C 75.5 44.5 75.5 49.5 72 49.5" fill="none" stroke="#78350f" strokeWidth="1.3" />
            <Path d="M 64.5 40 Q 63.5 37.5 65 36" fill="none" stroke="#92400e" strokeWidth="1.1" strokeLinecap="round" />
            <Path d="M 68.5 40 Q 67.5 37.5 69 36" fill="none" stroke="#92400e" strokeWidth="1.1" strokeLinecap="round" />
          </G>
        )}

        {mood === 'frio' && (
          <G>
            {/* Bufanda azul abrigadora + copo de nieve */}
            <Path d="M 19 57 Q 40 64 61 57 C 64 59, 64 64, 59 65 Q 40 70 21 65 C 16 64, 16 59, 19 57 Z" fill="#38bdf8" stroke="#0369a1" strokeWidth="1.3" />
            <Path d="M 47 61 L 54 61 L 55 70 L 48 70 Z" fill="#0284c7" stroke="#0369a1" strokeWidth="1.1" />
            <Line x1="68" y1="5" x2="68" y2="13" stroke="#0284c7" strokeWidth="1.3" strokeLinecap="round" />
            <Line x1="64" y1="9" x2="72" y2="9" stroke="#0284c7" strokeWidth="1.3" strokeLinecap="round" />
          </G>
        )}

        {mood === 'calor' && (
          <G stroke="#f97316" strokeWidth="1.4" fill="none" strokeLinecap="round">
            <Path d="M 10 13 Q 12 10 10 7" />
            <Path d="M 14 14 Q 16 11 14 8" />
          </G>
        )}

        {mood === 'enfermo' && (
          <G>
            {/* Parche frío en la frente + termómetro */}
            <Rect x="30" y="15.5" width="20" height="6" rx="2.5" fill="#bae6fd" stroke="#0284c7" strokeWidth="1.1" />
            <Path d="M 42.5 48 L 57 53" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
            <Path d="M 42.5 48 L 57 53" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
            <Circle cx="57" cy="53" r="2.2" fill="#ef4444" />
          </G>
        )}

        {mood === 'celoso' && (
          <G>
            {/* Nubecita de celos */}
            <Circle cx="65" cy="9" r="3.2" fill="#9f1239" />
            <Circle cx="69" cy="8" r="3.6" fill="#be123c" />
            <Circle cx="72.5" cy="9.5" r="2.8" fill="#9f1239" />
          </G>
        )}

        {mood === 'caliente' && (
          <G>
            {/* Llamitas encendidas alrededor + gotita de sudor */}
            <Path
              d="M 69 16 C 65 16 64 12.5 66 10 C 66.8 9 67.5 7 68.5 5.5 C 70.5 7.5 72.5 9.8 72.5 12.5 C 72.5 14.8 71 16 69 16 Z"
              fill="#f97316"
              stroke="#dc2626"
              strokeWidth="0.9"
            />
            <Path
              d="M 69 15.2 C 67.5 15.2 67 13.5 68 12.2 C 68.5 11.5 69 10.6 69.3 10 C 70.3 11.2 70.8 12.4 70.8 13.6 C 70.8 14.6 70 15.2 69 15.2 Z"
              fill="#fde047"
            />
            <Path
              d="M 11 16 C 8.5 16 7.8 13.6 9 11.8 C 9.5 11 10 9.8 10.7 8.8 C 12 10.2 13.3 11.8 13.3 13.6 C 13.3 15.1 12.3 16 11 16 Z"
              fill="#ef4444"
              stroke="#b91c1c"
              strokeWidth="0.8"
            />
            <Path
              d="M 62 23 C 60.5 25.5 60.5 27.3 62 27.3 C 63.5 27.3 63.5 25.5 62 23 Z"
              fill="#38bdf8"
              stroke="#0284c7"
              strokeWidth="0.7"
            />
          </G>
        )}

        {/* ==================== ACCESORIOS VECTORIALES ==================== */}
        {accessory === 'crown' && (
          <G>
            <Path
              d="M 27 9 L 25 -2 L 34 3 L 40 -5 L 46 3 L 55 -2 L 53 9 Q 40 11.5 27 9 Z"
              fill="#facc15"
              stroke="#92400e"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <Path d="M 27.5 7.5 Q 40 9.5 52.5 7.5" stroke="#e11d48" strokeWidth="2.2" fill="none" />
            <Circle cx="40" cy="4" r="2" fill="#f43f5e" />
            <Circle cx="25" cy="-2" r="1.8" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
            <Circle cx="40" cy="-5" r="2" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
            <Circle cx="55" cy="-2" r="1.8" fill="#fef08a" stroke="#92400e" strokeWidth="1" />
          </G>
        )}

        {accessory === 'party_hat' && (
          <G transform="rotate(6 40 8)">
            <Path
              d="M 31 9 L 40 -8 L 49 9 Q 40 11 31 9 Z"
              fill="#ec4899"
              stroke="#831843"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <Path d="M 34 4 L 45 1.5" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
            <Path d="M 36.5 -1 L 43 -2.5" stroke="#38bdf8" strokeWidth="2" strokeLinecap="round" />
            <Circle cx="40" cy="-8.5" r="3" fill="#fde047" stroke="#831843" strokeWidth="1.2" />
          </G>
        )}

        {accessory === 'flower' && (
          <G>
            <Ellipse cx="57" cy="11" rx="4.2" ry="2.2" fill="#34d399" stroke="#047857" strokeWidth="1" transform="rotate(-20 57 11)" />
            <Circle cx="62" cy="3" r="3.8" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.1" />
            <Circle cx="67.5" cy="7" r="3.8" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.1" />
            <Circle cx="65.5" cy="13" r="3.8" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.1" />
            <Circle cx="58.5" cy="13" r="3.8" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.1" />
            <Circle cx="56.5" cy="7" r="3.8" fill="#f9a8d4" stroke="#be185d" strokeWidth="1.1" />
            <Circle cx="62" cy="8.5" r="3.2" fill="#fde047" stroke="#ca8a04" strokeWidth="1" />
          </G>
        )}

        {accessory === 'sunglasses' && (
          <G>
            <Path d="M 10 27 L 18 27" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 62 27 L 70 27" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" />
            <Path d="M 35 28 Q 40 26.5 45 28" stroke="#1e293b" strokeWidth="2.2" fill="none" />
            <Rect x="17.5" y="23.5" width="18" height="11.5" rx="4.5" fill="#0f172a" stroke="#1e293b" strokeWidth="1.8" />
            <Path d="M 21 26 L 24.5 32.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
            <Rect x="44.5" y="23.5" width="18" height="11.5" rx="4.5" fill="#0f172a" stroke="#1e293b" strokeWidth="1.8" />
            <Path d="M 48 26 L 51.5 32.5" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
          </G>
        )}

        {accessory === 'bow' && (
          <G transform="rotate(-16 18 9)">
            <Path d="M 18 9 C 11 3, 7 6, 8 10 C 9 14, 13 14, 18 10 Z" fill="#fb7185" stroke="#9f1239" strokeWidth="1.3" />
            <Path d="M 19 9 C 26 3, 30 6, 29 10 C 28 14, 24 14, 19 10 Z" fill="#fb7185" stroke="#9f1239" strokeWidth="1.3" />
            <Circle cx="18.5" cy="9.5" r="3" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.3" />
          </G>
        )}

        {accessory === 'beret' && (
          <G transform="rotate(-12 36 8)">
            <Path d="M 21 9 C 20 1, 31 -1, 41 0 C 50 1, 54 5, 52 9 Q 36 12 21 9 Z" fill="#be123c" stroke="#881337" strokeWidth="1.5" />
            <Path d="M 23 9 Q 37 11.5 50 9" stroke="#4c0519" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </G>
        )}

        {accessory === 'headphones' && (
          <G>
            <Path d="M 6 28 C 6 4, 74 4, 74 28" fill="none" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
            <Rect x="2" y="22" width="8" height="16" rx="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
            <Rect x="70" y="22" width="8" height="16" rx="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
          </G>
        )}

        {accessory === 'halo' && (
          <G>
            <Ellipse cx="40" cy="-2" rx="14" ry="4" fill="none" stroke="#fef08a" strokeWidth="4.5" opacity="0.45" />
            <Ellipse cx="40" cy="-2" rx="13" ry="3.5" fill="none" stroke="#facc15" strokeWidth="2.4" />
          </G>
        )}

        {accessory === 'wizard' && (
          <G>
            <Path d="M 18 10 Q 40 14 62 10 Q 54 6 40 6 Q 26 6 18 10 Z" fill="#4338ca" stroke="#1e1b4b" strokeWidth="1.5" />
            <Path d="M 28 8 L 38 -8 Q 42 -10 46 -5 L 44 -3 L 52 8 Q 40 10 28 8 Z" fill="#4338ca" stroke="#1e1b4b" strokeWidth="1.5" />
            <Path d="M 29 6.5 Q 40 8.5 51 6.5" stroke="#facc15" strokeWidth="2.2" fill="none" />
          </G>
        )}

        {accessory === 'scarf' && (
          <G>
            <Path d="M 46 61 L 54 61 L 56 72 L 47 72 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.3" />
            <Path d="M 18 57 Q 40 65 62 57 C 65 59, 65 65, 60 66 Q 40 72 20 66 C 15 65, 15 59, 18 57 Z" fill="#fb7185" stroke="#9f1239" strokeWidth="1.4" />
          </G>
        )}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
});
