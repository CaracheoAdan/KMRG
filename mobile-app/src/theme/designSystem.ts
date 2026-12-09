import { Platform, TextStyle, ViewStyle } from 'react-native';

export const FONTS = {
  serif: Platform.select({
    ios: 'Georgia',
    android: 'serif',
    default: 'Georgia, serif',
  }),
  sans: Platform.select({
    ios: 'System',
    android: 'sans-serif',
    default: 'System',
  }),
};

/**
 * @deprecated Usa `useTheme().colors` (`ThemePalette`) para soportar modo claro y oscuro dinámicamente.
 * Se conserva únicamente por compatibilidad temporal con vistas legadas.
 */
export const COLORS = {
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceSubtle: '#f1f5f9',
  border: '#e2e8f0',
  borderSubtle: '#f1f5f9',
  textPrimary: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#94a3b8',
  danger: '#e11d48',
  dangerLight: '#fff1f2',
  success: '#059669',
  successLight: '#d1fae5',
  warning: '#d97706',
  warningLight: '#fef3c7',
  karlaAccent: '#9333ea',
  karlaLight: '#f3e8ff',
  javierAccent: '#0284c7',
  javierLight: '#e0f2fe',
};

// ================= SISTEMA DE DISEÑO KMRG =================
// Espaciado base de 8px
export const SPACING = { xs: 8, sm: 16, md: 24, lg: 32 } as const;

// Radios de borde consistentes
export const RADII = { sm: 12, md: 16, lg: 24, pill: 999 } as const;

// Escala tipográfica fija: serif solo para títulos, sans para texto y UI
export const TYPE_SCALE = {
  title: { fontSize: 24, lineHeight: 30, fontFamily: FONTS.serif, fontWeight: '800' as const },
  subtitle: { fontSize: 16, lineHeight: 22, fontFamily: FONTS.serif, fontWeight: '700' as const },
  body: { fontSize: 14, lineHeight: 20, fontFamily: FONTS.sans, fontWeight: '500' as const },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: FONTS.sans, fontWeight: '600' as const },
} as const;

// Área táctil mínima recomendada
export const MIN_TOUCH = 44;

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Calcula la luminancia relativa (WCAG 2.1) de un color hexadecimal `#RRGGBB`.
 */
export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Devuelve `#0f172a` o `#ffffff` garantizando contraste legible sobre `bgHex`.
 */
export function getContrastTextColor(bgHex: string): '#0f172a' | '#ffffff' {
  return getRelativeLuminance(bgHex) > 0.52 ? '#0f172a' : '#ffffff';
}

export interface ThemePalette {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryOn: string;
  background: string;
  surface: string;
  surfaceAlt: string;
  paper: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  danger: string;
  warning: string;
  success: string;
  shadow: string;
  isDark: boolean;
}

export type ThemeMaterialId =
  | 'clasico'
  | 'cristal'
  | 'papel'
  | 'terciopelo'
  | 'ceramica'
  | 'neon'
  | 'pergamino'
  | 'madera'
  | 'marmol'
  | 'acrilico';

export type ThemeTextureId =
  | 'ninguna'
  | 'corazones'
  | 'estrellas'
  | 'lunas'
  | 'nubes'
  | 'flores'
  | 'mariposas'
  | 'huellitas'
  | 'burbujas'
  | 'rayos'
  | 'notas'
  | 'panal'
  | 'zigzag'
  | 'rayas'
  | 'cuadros'
  | 'espirales'
  | 'destellos'
  | 'puntos'
  | 'cuadricula'
  | 'ondas'
  | 'botanica'
  | 'marmol'
  | 'papel_lino'
  | 'aurora'
  | 'confeti'
  | 'rombos';

export interface AtmosphereOverrides {
  bgLight?: string;
  bgDark?: string;
  paperLight?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Construye todos los tokens del tema a partir del color primario, la atmósfera y el material elegido.
 * Ningún color de marca se hardcodea: todo se deriva de la paleta seleccionada.
 */
export function buildPalette(
  primary: string,
  isDark: boolean,
  atmosphere?: AtmosphereOverrides,
  material: ThemeMaterialId = 'clasico'
): ThemePalette {
  const dark = isDark;
  const baseLightBg = atmosphere?.bgLight || mix('#faf6f2', primary, 0.12);
  const baseDarkBg = atmosphere?.bgDark || mix('#0c0a12', primary, 0.14);
  const baseLightPaper = atmosphere?.paperLight || mix('#ffffff', primary, 0.05);

  let background = dark ? baseDarkBg : baseLightBg;
  let surface = dark ? mix('#16131f', primary, 0.13) : '#ffffff';
  let surfaceAlt = dark ? mix('#221d2d', primary, 0.17) : mix(baseLightBg, primary, 0.08);
  let paper = dark ? mix('#201b24', primary, 0.13) : baseLightPaper;
  let border = dark ? mix('#2e283a', primary, 0.22) : mix('#e6ddd5', primary, 0.22);
  let text = dark ? '#faf8f5' : mix('#181312', primary, 0.12);
  let textSecondary = dark ? '#ccc6be' : '#574f4a';

  switch (material) {
    case 'cristal':
      // Vidrio esmerilado realmente translúcido: deja ver claramente el fondo y la textura detrás
      background = dark ? mix('#0b0918', primary, 0.28) : mix('#e9eff8', primary, 0.24);
      surface = dark ? hexToRgba(mix('#1e1938', primary, 0.22), 0.48) : hexToRgba('#ffffff', 0.54);
      surfaceAlt = dark ? hexToRgba(mix('#2c244d', primary, 0.3), 0.42) : hexToRgba('#ffffff', 0.38);
      paper = dark ? hexToRgba(mix('#221c3b', primary, 0.2), 0.62) : hexToRgba('#ffffff', 0.68);
      border = dark ? hexToRgba('#ffffff', 0.34) : hexToRgba('#ffffff', 0.88);
      break;
    case 'papel':
      // Papel algodón editorial cálido con contraste crema bien marcado
      background = dark ? mix('#1c1712', primary, 0.06) : '#efe4d0';
      surface = dark ? '#2a221b' : '#fbf6ea';
      surfaceAlt = dark ? '#352b22' : '#f3e9d6';
      paper = dark ? '#2e251d' : '#fdf9ef';
      border = dark ? '#4d3f32' : '#cfbda0';
      text = dark ? '#f8f2e7' : '#2d2318';
      textSecondary = dark ? '#cfc1ad' : '#655543';
      break;
    case 'terciopelo':
      // Superficies ricas, saturadas y envolventes teñidas fuertemente del color principal
      background = dark ? mix('#07040c', primary, 0.36) : mix(baseLightBg, primary, 0.34);
      surface = dark ? mix('#160d24', primary, 0.34) : mix('#ffffff', primary, 0.2);
      surfaceAlt = dark ? mix('#241438', primary, 0.42) : mix('#ffffff', primary, 0.32);
      paper = dark ? mix('#1c102b', primary, 0.3) : mix('#ffffff', primary, 0.14);
      border = dark ? mix('#4c2e6b', primary, 0.55) : mix(primary, '#ffffff', 0.42);
      break;
    case 'ceramica':
      // Porcelana fría neutra estilo galería minimalista (elimina el tinte del fondo)
      background = dark ? '#0d0f13' : '#e2e6ec';
      surface = dark ? '#181c24' : '#ffffff';
      surfaceAlt = dark ? '#222733' : '#eef1f5';
      paper = dark ? '#1b2029' : '#fbfcfd';
      border = dark ? '#323947' : '#cbd2dc';
      text = dark ? '#f8fafc' : '#111827';
      textSecondary = dark ? '#b8c1cf' : '#4b5563';
      break;
    case 'neon':
      // Estética cyber/neón con bordes vibrantes del acento y contraste eléctrico
      background = dark ? '#04030a' : mix('#e8ecff', primary, 0.18);
      surface = dark ? mix('#0d0b1a', primary, 0.16) : '#ffffff';
      surfaceAlt = dark ? mix('#17132e', primary, 0.26) : mix('#ffffff', primary, 0.22);
      paper = dark ? mix('#110e22', primary, 0.18) : mix('#ffffff', primary, 0.08);
      border = dark ? primary : hexToRgba(primary, 0.78);
      break;
    case 'pergamino':
      // Carta antigua dorada / sepia intensa
      background = dark ? '#1a130a' : '#e5d0a6';
      surface = dark ? '#291f12' : '#f6e7c6';
      surfaceAlt = dark ? '#362918' : '#ecd6aa';
      paper = dark ? '#2f2415' : '#faefd6';
      border = dark ? '#5c4629' : '#b8945e';
      text = dark ? '#faefdc' : '#2b1d0d';
      textSecondary = dark ? '#d4bf9a' : '#63492a';
      break;
    case 'madera':
      // Tonos nogal y roble cálidos claramente diferenciados
      background = dark ? '#18100a' : '#dcc3a5';
      surface = dark ? '#281b12' : '#f4e6d4';
      surfaceAlt = dark ? '#362519' : '#e7d0b5';
      paper = dark ? '#2e2015' : '#f8eee0';
      border = dark ? '#593e2b' : '#b38b67';
      text = dark ? '#faf1e6' : '#2c1c10';
      textSecondary = dark ? '#d4beaa' : '#634732';
      break;
    case 'marmol':
      // Piedra Carrara gris perla con tarjetas alabastro y bordes plateados
      background = dark ? '#0c0e12' : '#dfe3e8';
      surface = dark ? '#1a1e26' : '#f8f9fb';
      surfaceAlt = dark ? '#252a35' : '#e9edf2';
      paper = dark ? '#1f242e' : '#fcfcfd';
      border = dark ? '#3f4756' : '#aeb7c4';
      text = dark ? '#f5f7fa' : '#141923';
      textSecondary = dark ? '#bcc4d0' : '#4a5568';
      break;
    case 'acrilico':
      // Acrílico pop colorido con tarjetas teñidas pastel y bordes vivos
      background = dark ? mix('#120c21', primary, 0.3) : mix('#ffffff', primary, 0.24);
      surface = dark ? mix('#1e1536', primary, 0.32) : mix('#ffffff', primary, 0.14);
      surfaceAlt = dark ? mix('#2c1f4d', primary, 0.38) : mix('#ffffff', primary, 0.24);
      paper = dark ? mix('#23183d', primary, 0.28) : mix('#ffffff', primary, 0.1);
      border = dark ? hexToRgba(primary, 0.65) : hexToRgba(primary, 0.55);
      break;
    case 'clasico':
    default:
      break;
  }

  return {
    primary,
    primaryLight: dark ? mix('#14111b', primary, 0.34) : mix('#ffffff', primary, 0.16),
    primaryDark: mix(primary, '#000000', 0.28),
    primaryOn: getContrastTextColor(primary),
    background,
    surface,
    surfaceAlt,
    paper,
    border,
    text,
    textSecondary,
    textMuted: dark ? '#8e8780' : '#8d837c',
    danger: dark ? '#fb7185' : '#e11d48',
    warning: dark ? '#fbbf24' : '#d97706',
    success: dark ? '#34d399' : '#059669',
    shadow: dark ? '#000000' : mix('#1c1412', primary, 0.38),
    isDark: dark,
  };
}

export const SHADOWS: Record<'sm' | 'md' | 'lg', ViewStyle> = {
  sm: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  lg: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
};

/**
 * @deprecated Usa `TYPE_SCALE` combinado con `useTheme().colors` para respetar modo oscuro y escala fija.
 */
export const TYPOGRAPHY: Record<string, TextStyle> = {
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: FONTS.serif,
    letterSpacing: 2.5,
    color: COLORS.textPrimary,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: FONTS.serif,
    color: COLORS.textPrimary,
    letterSpacing: 0.2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: FONTS.serif,
    color: COLORS.textPrimary,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
  bodyStrong: {
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  badge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
};

/**
 * Sanitiza entradas de texto de usuario para prevenir inyección de caracteres
 * de control y limitar longitudes excesivas en cargas útiles de red.
 */
export function sanitizeInput(text: string, maxLength = 500): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}
