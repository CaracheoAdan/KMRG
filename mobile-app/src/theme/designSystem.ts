import { Platform, TextStyle, ViewStyle } from 'react-native';

export const FONTS = {
  serif: Platform.select({
    ios: 'Fraunces_600SemiBold',
    android: 'Fraunces_600SemiBold',
    default: 'Fraunces_600SemiBold, Georgia, serif',
  }),
  sans: Platform.select({
    ios: 'Inter_400Regular',
    android: 'Inter_400Regular',
    default: 'Inter_400Regular, system-ui, sans-serif',
  }),
};

export const FONT_FAMILY = {
  display: Platform.select({
    ios: 'Fraunces_700Bold',
    android: 'Fraunces_700Bold',
    default: 'Fraunces_700Bold, Georgia, serif',
  }),
  displaySemi: Platform.select({
    ios: 'Fraunces_600SemiBold',
    android: 'Fraunces_600SemiBold',
    default: 'Fraunces_600SemiBold, Georgia, serif',
  }),
  serifItalic: Platform.select({
    ios: 'Fraunces_400Regular_Italic',
    android: 'Fraunces_400Regular_Italic',
    default: 'Fraunces_400Regular_Italic, Georgia, serif',
  }),
  sans: Platform.select({
    ios: 'Inter_400Regular',
    android: 'Inter_400Regular',
    default: 'Inter_400Regular, system-ui, sans-serif',
  }),
  sansMedium: Platform.select({
    ios: 'Inter_500Medium',
    android: 'Inter_500Medium',
    default: 'Inter_500Medium, system-ui, sans-serif',
  }),
  sansSemi: Platform.select({
    ios: 'Inter_600SemiBold',
    android: 'Inter_600SemiBold',
    default: 'Inter_600SemiBold, system-ui, sans-serif',
  }),
  sansBold: Platform.select({
    ios: 'Inter_700Bold',
    android: 'Inter_700Bold',
    default: 'Inter_700Bold, system-ui, sans-serif',
  }),
};

/**
 * @deprecated Usa `useTheme().colors` (`ThemePalette`) para soportar modo claro y oscuro dinámicamente.
 * Se conserva únicamente por compatibilidad temporal con vistas legadas.
 */
export const COLORS = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceSubtle: '#F3EDE6',
  border: '#E8DFD6',
  borderSubtle: '#F3EDE6',
  textPrimary: '#1C1714',
  textSecondary: '#5E544D',
  textMuted: '#8F857D',
  danger: '#C2415B',
  dangerLight: '#FBEAEF',
  success: '#6E8B74',
  successLight: '#EAF2EC',
  warning: '#D9895B',
  warningLight: '#FDF1EA',
  karlaAccent: '#7A5A8C',
  karlaLight: '#F3ECF7',
  javierAccent: '#4B7B9C',
  javierLight: '#EAF2F7',
};

// ================= SISTEMA DE DISEÑO KMRG "VELADA" =================
// Espaciado base de 8px (legado) y escala modular en múltiplos de 4px
export const SPACING = { xs: 8, sm: 16, md: 24, lg: 32 } as const;

export const SPACE = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

// Radios de borde consistentes
export const RADII = { xs: 8, sm: 12, md: 16, lg: 24, xl: 28, pill: 999 } as const;

// Escala tipográfica editorial "Velada": Fraunces para display/títulos, Inter para UI
export const TYPE_SCALE = {
  display: {
    fontSize: 34,
    lineHeight: 40,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.8,
  },
  largeTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.6,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.4,
  },
  subtitle: {
    fontSize: 18,
    lineHeight: 24,
    fontFamily: FONT_FAMILY.displaySemi,
    letterSpacing: -0.2,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: FONT_FAMILY.sans,
  },
  callout: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FONT_FAMILY.sansMedium,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONT_FAMILY.sansMedium,
    letterSpacing: 0.1,
  },
  overline: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: FONT_FAMILY.sansSemi,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  numeric: {
    fontFamily: FONT_FAMILY.sansSemi,
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  },
} as const;

// Área táctil mínima recomendada
export const MIN_TOUCH = 44;

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '').trim();
  if (!clean.startsWith('#')) return [28, 20, 18];
  const h = clean.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [28, 20, 18];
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
  surfaceElevated: string;
  paper: string;
  border: string;
  hairline: string;
  accentSoft: string;
  overlay: string;
  glass: string;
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
  material: ThemeMaterialId = 'clasico',
): ThemePalette {
  const dark = isDark;
  const baseLightBg = atmosphere?.bgLight || mix('#FAF7F2', primary, 0.04);
  const baseDarkBg = atmosphere?.bgDark || mix('#0F0D0C', primary, 0.05);
  const baseLightPaper = atmosphere?.paperLight || mix('#FFFFFF', primary, 0.03);

  let background = dark ? baseDarkBg : baseLightBg;
  let surface = dark ? mix('#1A1716', primary, 0.05) : '#FFFFFF';
  let surfaceAlt = dark ? mix('#231F1D', primary, 0.06) : '#F3EDE6';
  let surfaceElevated = dark ? mix('#282321', primary, 0.06) : '#FFFFFF';
  let paper = dark ? mix('#1F1B1A', primary, 0.05) : baseLightPaper;
  let border = dark ? mix('#332D2A', primary, 0.1) : mix('#E6DDD5', primary, 0.1);
  let hairline = dark ? 'rgba(255, 245, 235, 0.08)' : 'rgba(28, 23, 20, 0.08)';
  let text = dark ? '#F5F0EA' : '#1C1714';
  let textSecondary = dark ? '#C9BFB5' : '#5E544D';
  let textMuted = dark ? '#8A8079' : '#8F857D';
  let glass = dark ? 'rgba(26, 23, 22, 0.72)' : 'rgba(255, 255, 255, 0.72)';

  switch (material) {
    case 'cristal':
      // Vidrio esmerilado realmente translúcido: deja ver claramente el fondo y la textura detrás
      background = dark ? mix('#0b0918', primary, 0.24) : mix('#e9eff8', primary, 0.2);
      surface = dark ? hexToRgba(mix('#1e1938', primary, 0.2), 0.52) : hexToRgba('#ffffff', 0.58);
      surfaceAlt = dark ? hexToRgba(mix('#2c244d', primary, 0.28), 0.44) : hexToRgba('#ffffff', 0.42);
      surfaceElevated = dark ? hexToRgba(mix('#262044', primary, 0.22), 0.64) : hexToRgba('#ffffff', 0.72);
      paper = dark ? hexToRgba(mix('#221c3b', primary, 0.18), 0.65) : hexToRgba('#ffffff', 0.72);
      border = dark ? hexToRgba('#ffffff', 0.28) : hexToRgba('#ffffff', 0.85);
      hairline = dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.65)';
      glass = dark ? hexToRgba(mix('#1a1530', primary, 0.2), 0.68) : hexToRgba('#ffffff', 0.65);
      break;
    case 'papel':
      // Papel algodón editorial cálido con contraste crema bien marcado
      background = dark ? mix('#1c1712', primary, 0.05) : '#efe4d0';
      surface = dark ? '#2a221b' : '#fbf6ea';
      surfaceAlt = dark ? '#352b22' : '#f3e9d6';
      surfaceElevated = dark ? '#312820' : '#fdf9ef';
      paper = dark ? '#2e251d' : '#fdf9ef';
      border = dark ? '#4d3f32' : '#cfbda0';
      hairline = dark ? 'rgba(248, 242, 231, 0.1)' : 'rgba(45, 35, 24, 0.1)';
      text = dark ? '#f8f2e7' : '#2d2318';
      textSecondary = dark ? '#cfc1ad' : '#655543';
      glass = dark ? 'rgba(42, 34, 27, 0.78)' : 'rgba(251, 246, 234, 0.78)';
      break;
    case 'terciopelo':
      // Superficies ricas, saturadas y envolventes teñidas del color principal
      background = dark ? mix('#0a060f', primary, 0.3) : mix(baseLightBg, primary, 0.26);
      surface = dark ? mix('#181024', primary, 0.28) : mix('#ffffff', primary, 0.16);
      surfaceAlt = dark ? mix('#251738', primary, 0.36) : mix('#ffffff', primary, 0.26);
      surfaceElevated = dark ? mix('#221433', primary, 0.3) : mix('#ffffff', primary, 0.1);
      paper = dark ? mix('#1d122b', primary, 0.24) : mix('#ffffff', primary, 0.12);
      border = dark ? mix('#4c2e6b', primary, 0.45) : mix(primary, '#ffffff', 0.48);
      hairline = dark ? hexToRgba(primary, 0.24) : hexToRgba(primary, 0.16);
      glass = dark ? hexToRgba(mix('#181024', primary, 0.28), 0.76) : hexToRgba(mix('#ffffff', primary, 0.14), 0.78);
      break;
    case 'ceramica':
      // Porcelana fría neutra estilo galería minimalista
      background = dark ? '#0d0f13' : '#e6eaef';
      surface = dark ? '#181c24' : '#ffffff';
      surfaceAlt = dark ? '#222733' : '#eff2f6';
      surfaceElevated = dark ? '#1f242f' : '#ffffff';
      paper = dark ? '#1b2029' : '#fbfcfd';
      border = dark ? '#323947' : '#d2d8e2';
      hairline = dark ? 'rgba(248, 250, 252, 0.08)' : 'rgba(17, 24, 39, 0.08)';
      text = dark ? '#f8fafc' : '#111827';
      textSecondary = dark ? '#b8c1cf' : '#4b5563';
      glass = dark ? 'rgba(24, 28, 36, 0.76)' : 'rgba(255, 255, 255, 0.78)';
      break;
    case 'neon':
      // Estética cyber/neón con bordes vibrantes del acento y contraste eléctrico
      background = dark ? '#04030a' : mix('#e8ecff', primary, 0.15);
      surface = dark ? mix('#0d0b1a', primary, 0.14) : '#ffffff';
      surfaceAlt = dark ? mix('#17132e', primary, 0.24) : mix('#ffffff', primary, 0.18);
      surfaceElevated = dark ? mix('#141029', primary, 0.18) : '#ffffff';
      paper = dark ? mix('#110e22', primary, 0.16) : mix('#ffffff', primary, 0.06);
      border = dark ? primary : hexToRgba(primary, 0.72);
      hairline = hexToRgba(primary, dark ? 0.35 : 0.24);
      glass = dark ? hexToRgba(mix('#0d0b1a', primary, 0.14), 0.78) : 'rgba(255, 255, 255, 0.78)';
      break;
    case 'pergamino':
      // Carta antigua dorada / sepia intensa
      background = dark ? '#1a130a' : '#e5d0a6';
      surface = dark ? '#291f12' : '#f6e7c6';
      surfaceAlt = dark ? '#362918' : '#ecd6aa';
      surfaceElevated = dark ? '#302416' : '#faefd6';
      paper = dark ? '#2f2415' : '#faefd6';
      border = dark ? '#5c4629' : '#b8945e';
      hairline = dark ? 'rgba(250, 239, 220, 0.1)' : 'rgba(43, 29, 13, 0.12)';
      text = dark ? '#faefdc' : '#2b1d0d';
      textSecondary = dark ? '#d4bf9a' : '#63492a';
      glass = dark ? 'rgba(41, 31, 18, 0.78)' : 'rgba(246, 231, 198, 0.78)';
      break;
    case 'madera':
      // Tonos nogal y roble cálidos claramente diferenciados
      background = dark ? '#18100a' : '#dcc3a5';
      surface = dark ? '#281b12' : '#f4e6d4';
      surfaceAlt = dark ? '#362519' : '#e7d0b5';
      surfaceElevated = dark ? '#302116' : '#f8eee0';
      paper = dark ? '#2e2015' : '#f8eee0';
      border = dark ? '#593e2b' : '#b38b67';
      hairline = dark ? 'rgba(250, 241, 230, 0.1)' : 'rgba(44, 28, 16, 0.12)';
      text = dark ? '#faf1e6' : '#2c1c10';
      textSecondary = dark ? '#d4beaa' : '#634732';
      glass = dark ? 'rgba(40, 27, 18, 0.78)' : 'rgba(244, 230, 212, 0.78)';
      break;
    case 'marmol':
      // Piedra Carrara gris perla con tarjetas alabastro y bordes plateados
      background = dark ? '#0c0e12' : '#dfe3e8';
      surface = dark ? '#1a1e26' : '#f8f9fb';
      surfaceAlt = dark ? '#252a35' : '#e9edf2';
      surfaceElevated = dark ? '#212630' : '#ffffff';
      paper = dark ? '#1f242e' : '#fcfcfd';
      border = dark ? '#3f4756' : '#aeb7c4';
      hairline = dark ? 'rgba(245, 247, 250, 0.1)' : 'rgba(20, 25, 35, 0.09)';
      text = dark ? '#f5f7fa' : '#141923';
      textSecondary = dark ? '#bcc4d0' : '#4a5568';
      glass = dark ? 'rgba(26, 30, 38, 0.76)' : 'rgba(248, 249, 251, 0.78)';
      break;
    case 'acrilico':
      // Acrílico pop colorido con tarjetas teñidas pastel y bordes vivos
      background = dark ? mix('#120c21', primary, 0.26) : mix('#ffffff', primary, 0.2);
      surface = dark ? mix('#1e1536', primary, 0.28) : mix('#ffffff', primary, 0.12);
      surfaceAlt = dark ? mix('#2c1f4d', primary, 0.34) : mix('#ffffff', primary, 0.2);
      surfaceElevated = dark ? mix('#251a40', primary, 0.3) : mix('#ffffff', primary, 0.08);
      paper = dark ? mix('#23183d', primary, 0.24) : mix('#ffffff', primary, 0.08);
      border = dark ? hexToRgba(primary, 0.6) : hexToRgba(primary, 0.5);
      hairline = hexToRgba(primary, dark ? 0.28 : 0.2);
      glass = dark ? hexToRgba(mix('#1e1536', primary, 0.28), 0.76) : hexToRgba(mix('#ffffff', primary, 0.12), 0.78);
      break;
    case 'clasico':
    default:
      break;
  }

  return {
    primary,
    primaryLight: dark ? mix('#1A1716', primary, 0.3) : mix('#FFFFFF', primary, 0.14),
    primaryDark: mix(primary, '#000000', 0.26),
    primaryOn: getContrastTextColor(primary),
    background,
    surface,
    surfaceAlt,
    surfaceElevated,
    paper,
    border,
    hairline,
    accentSoft: hexToRgba(primary, dark ? 0.18 : 0.12),
    overlay: dark ? 'rgba(0, 0, 0, 0.6)' : 'rgba(15, 13, 12, 0.45)',
    glass,
    text,
    textSecondary,
    textMuted,
    danger: dark ? '#FB7185' : '#C2415B',
    warning: dark ? '#E8A57B' : '#D9895B',
    success: dark ? '#86A98D' : '#6E8B74',
    shadow: dark ? '#000000' : mix('#1C1412', primary, 0.25),
    isDark: dark,
  };
}

export interface ElevationStyle {
  boxShadow?: string;
  elevation?: number;
}

/**
 * Elevación multicapa cálida (React Native 0.88+ boxShadow) calibrada para claro y oscuro.
 */
export function elevation(level: 0 | 1 | 2 | 3, colors: ThemePalette): ElevationStyle {
  if (level === 0) return {};

  if (colors.isDark) {
    if (level === 1) {
      return {
        boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.28), 0px 4px 12px rgba(0, 0, 0, 0.24)',
        elevation: 1,
      };
    }
    if (level === 2) {
      return {
        boxShadow: '0px 3px 6px rgba(0, 0, 0, 0.36), 0px 10px 26px rgba(0, 0, 0, 0.32)',
        elevation: 2,
      };
    }
    return {
      boxShadow: '0px 6px 12px rgba(0, 0, 0, 0.46), 0px 18px 42px rgba(0, 0, 0, 0.42)',
      elevation: 4,
    };
  }

  const [r, g, b] = hexToRgb(colors.shadow);
  if (level === 1) {
    return {
      boxShadow: `0px 1px 2px rgba(${r}, ${g}, ${b}, 0.06), 0px 2px 8px rgba(${r}, ${g}, ${b}, 0.05)`,
      elevation: 1,
    };
  }
  if (level === 2) {
    return {
      boxShadow: `0px 2px 4px rgba(${r}, ${g}, ${b}, 0.06), 0px 8px 24px rgba(${r}, ${g}, ${b}, 0.08)`,
      elevation: 2,
    };
  }
  return {
    boxShadow: `0px 4px 8px rgba(${r}, ${g}, ${b}, 0.08), 0px 16px 40px rgba(${r}, ${g}, ${b}, 0.12)`,
    elevation: 4,
  };
}

export const SHADOWS: Record<'sm' | 'md' | 'lg', ViewStyle> = {
  sm: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  md: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  lg: {
    shadowColor: '#1C1412',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 5,
  },
};

/**
 * @deprecated Usa `TYPE_SCALE` combinado con `useTheme().colors` para respetar modo oscuro y escala fija.
 */
export const TYPOGRAPHY: Record<string, TextStyle> = {
  brandTitle: {
    fontSize: 20,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: 2.2,
    color: COLORS.textPrimary,
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: FONT_FAMILY.display,
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.displaySemi,
    color: COLORS.textPrimary,
  },
  cardTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.sansSemi,
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.sans,
    lineHeight: 22,
    color: COLORS.textSecondary,
  },
  bodyStrong: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.sansSemi,
    lineHeight: 22,
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    fontFamily: FONT_FAMILY.sansMedium,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  caption: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansMedium,
    color: COLORS.textMuted,
  },
  badge: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansSemi,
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
