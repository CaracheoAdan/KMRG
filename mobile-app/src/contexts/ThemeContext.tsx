import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useProfile } from './ProfileContext';
import {
  buildPalette,
  ThemePalette,
  ThemeMaterialId,
  ThemeTextureId,
} from '../theme/designSystem';
import { syncWidgetData } from '../services/WidgetSyncService';

export type ThemeCategoryId = 'romantico' | 'calido' | 'naturaleza' | 'galaxia' | 'lujo';

export interface ThemeColorPreset {
  id: string;
  name: string;
  category: ThemeCategoryId;
  hex: string;
  lightHex: string;
  bgLight: string;
  bgDark: string;
  paperLight: string;
  emoji: string;
}

export interface ThemeMaterialPreset {
  id: ThemeMaterialId;
  name: string;
  desc: string;
  icon: string;
}

export interface ThemeTexturePreset {
  id: ThemeTextureId;
  name: string;
  desc: string;
  icon: string;
}

export interface ThemeComboPreset {
  id: string;
  name: string;
  subtitle: string;
  colorId: string;
  materialId: ThemeMaterialId;
  textureId: ThemeTextureId;
  dark: boolean;
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  // ===== ROMÁNTICOS & PASTEL (10) =====
  { id: 'granada', name: 'Granada Velada', category: 'romantico', hex: '#C2415B', lightHex: '#F7E3E6', bgLight: '#FAF7F2', bgDark: '#0F0D0C', paperLight: '#FFFFFF', emoji: '🕯️' },
  { id: 'coral', name: 'Rosa Coral', category: 'romantico', hex: '#f43f5e', lightHex: '#ffe4e6', bgLight: '#fff1f2', bgDark: '#1c0d13', paperLight: '#fffafa', emoji: '💖' },
  { id: 'pink', name: 'Sakura Pastel', category: 'romantico', hex: '#ec4899', lightHex: '#fce7f3', bgLight: '#fdf2f8', bgDark: '#1b0d17', paperLight: '#fffafd', emoji: '🌸' },
  { id: 'strawberry', name: 'Fresa Crema', category: 'romantico', hex: '#fb7185', lightHex: '#ffe4e6', bgLight: '#fff5f7', bgDark: '#1f0f15', paperLight: '#fffbfc', emoji: '🍓' },
  { id: 'peach', name: 'Durazno Suave', category: 'romantico', hex: '#fb923c', lightHex: '#ffedd5', bgLight: '#fff6ed', bgDark: '#1f120b', paperLight: '#fffcf7', emoji: '🍑' },
  { id: 'mauve', name: 'Malva Romántico', category: 'romantico', hex: '#c084fc', lightHex: '#f3e8ff', bgLight: '#f8f2ff', bgDark: '#181024', paperLight: '#fdfaff', emoji: '💐' },
  { id: 'purple', name: 'Morado Karlita', category: 'romantico', hex: '#9333ea', lightHex: '#f3e8ff', bgLight: '#f5ecff', bgDark: '#160d24', paperLight: '#fcfaff', emoji: '💜' },
  { id: 'lavender', name: 'Lavanda Mágica', category: 'romantico', hex: '#a855f7', lightHex: '#f3e8ff', bgLight: '#f6f0ff', bgDark: '#170e24', paperLight: '#fcfaff', emoji: '✨' },
  { id: 'magenta', name: 'Fucsia Orquídea', category: 'romantico', hex: '#d946ef', lightHex: '#fae8ff', bgLight: '#fcf0ff', bgDark: '#1e0d22', paperLight: '#fffaff', emoji: '🌺' },
  { id: 'cotton_candy', name: 'Algodón Dulce', category: 'romantico', hex: '#f472b6', lightHex: '#fce7f3', bgLight: '#fef3fa', bgDark: '#1e0e1b', paperLight: '#fffbfe', emoji: '🍭' },

  // ===== CÁLIDOS & VINTAGE (7) =====
  { id: 'wine', name: 'Vino Borgoña', category: 'calido', hex: '#9f1239', lightHex: '#ffe4e6', bgLight: '#fbeff2', bgDark: '#1c0a11', paperLight: '#fff9fa', emoji: '🍷' },
  { id: 'red', name: 'Rojo Pasión', category: 'calido', hex: '#dc2626', lightHex: '#fee2e2', bgLight: '#fef2f2', bgDark: '#1c0b0c', paperLight: '#fffafa', emoji: '❤️' },
  { id: 'sunset', name: 'Atardecer', category: 'calido', hex: '#ea580c', lightHex: '#ffedd5', bgLight: '#fff3e6', bgDark: '#1d1008', paperLight: '#fffbf5', emoji: '🌅' },
  { id: 'gold', name: 'Miel Dorada', category: 'calido', hex: '#d97706', lightHex: '#fef3c7', bgLight: '#fef7e0', bgDark: '#1b1408', paperLight: '#fffdf4', emoji: '🍯' },
  { id: 'terracotta', name: 'Terracota', category: 'calido', hex: '#c2410c', lightHex: '#ffedd5', bgLight: '#f9efe7', bgDark: '#1c100a', paperLight: '#fffaf5', emoji: '🏺' },
  { id: 'brown', name: 'Café Moka', category: 'calido', hex: '#78350f', lightHex: '#fef3c7', bgLight: '#f6eee4', bgDark: '#18100a', paperLight: '#fdf9f3', emoji: '☕' },
  { id: 'cinnamon', name: 'Canela Vintage', category: 'calido', hex: '#b45309', lightHex: '#fef3c7', bgLight: '#faf2e6', bgDark: '#1a1209', paperLight: '#fefaf2', emoji: '🥐' },

  // ===== NATURALEZA & ZEN (7) =====
  { id: 'matcha', name: 'Bosque Matcha', category: 'naturaleza', hex: '#16a34a', lightHex: '#dcfce7', bgLight: '#ecfbf0', bgDark: '#0a1a10', paperLight: '#f8fff9', emoji: '🍵' },
  { id: 'sage', name: 'Esmeralda', category: 'naturaleza', hex: '#059669', lightHex: '#d1fae5', bgLight: '#e8fbf4', bgDark: '#081a15', paperLight: '#f6fffc', emoji: '🌿' },
  { id: 'botanical', name: 'Salvia Botánica', category: 'naturaleza', hex: '#4d7c0f', lightHex: '#ecfccb', bgLight: '#f3fae8', bgDark: '#111909', paperLight: '#fafdf5', emoji: '🪴' },
  { id: 'pistachio', name: 'Pistache Suave', category: 'naturaleza', hex: '#65a30d', lightHex: '#ecfccb', bgLight: '#f4fce9', bgDark: '#111a0a', paperLight: '#fbfff6', emoji: '🥑' },
  { id: 'turquoise', name: 'Turquesa', category: 'naturaleza', hex: '#0d9488', lightHex: '#ccfbf1', bgLight: '#e7faf7', bgDark: '#08191a', paperLight: '#f5fffe', emoji: '🏝️' },
  { id: 'olive', name: 'Oliva Toscana', category: 'naturaleza', hex: '#3f6212', lightHex: '#ecfccb', bgLight: '#f4f7ec', bgDark: '#11160a', paperLight: '#fafcf6', emoji: '🫒' },
  { id: 'bamboo', name: 'Bambú Fresco', category: 'naturaleza', hex: '#10b981', lightHex: '#d1fae5', bgLight: '#ecfdf5', bgDark: '#081a14', paperLight: '#f7fffb', emoji: '🎋' },

  // ===== CIELO, MAR & GALAXIA (7) =====
  { id: 'cyan', name: 'Cielo Polar', category: 'galaxia', hex: '#0891b2', lightHex: '#cffafe', bgLight: '#e8f9fc', bgDark: '#08171e', paperLight: '#f5fdff', emoji: '🧊' },
  { id: 'blue', name: 'Azul Océano', category: 'galaxia', hex: '#0284c7', lightHex: '#e0f2fe', bgLight: '#eaf5ff', bgDark: '#081523', paperLight: '#f7fbff', emoji: '💙' },
  { id: 'midnight', name: 'Azul Medianoche', category: 'galaxia', hex: '#1d4ed8', lightHex: '#dbeafe', bgLight: '#ebf2ff', bgDark: '#091026', paperLight: '#f7faff', emoji: '🌃' },
  { id: 'indigo', name: 'Índigo Galaxia', category: 'galaxia', hex: '#4f46e5', lightHex: '#e0e7ff', bgLight: '#eef0ff', bgDark: '#0d0e24', paperLight: '#f8f9ff', emoji: '🌌' },
  { id: 'nebula', name: 'Nebulosa Cósmica', category: 'galaxia', hex: '#7c3aed', lightHex: '#ede9fe', bgLight: '#f3eeff', bgDark: '#120b26', paperLight: '#faf8ff', emoji: '🪐' },
  { id: 'aurora', name: 'Aurora Boreal', category: 'galaxia', hex: '#06b6d4', lightHex: '#cffafe', bgLight: '#e6fcff', bgDark: '#071820', paperLight: '#f4feff', emoji: '🌠' },
  { id: 'sapphire', name: 'Zafiro Real', category: 'galaxia', hex: '#2563eb', lightHex: '#dbeafe', bgLight: '#edf4ff', bgDark: '#091224', paperLight: '#f8fbff', emoji: '💎' },

  // ===== NEÓN, LUJO & OSCUROS (6) =====
  { id: 'black', name: 'Obsidiana', category: 'lujo', hex: '#18181b', lightHex: '#f4f4f5', bgLight: '#f1f2f5', bgDark: '#09090b', paperLight: '#fafafa', emoji: '🖤' },
  { id: 'champagne', name: 'Champán Dorado', category: 'lujo', hex: '#ca8a04', lightHex: '#fef9c3', bgLight: '#fcf9ec', bgDark: '#171409', paperLight: '#fffef7', emoji: '🥂' },
  { id: 'silver', name: 'Plata Lunar', category: 'lujo', hex: '#475569', lightHex: '#e2e8f0', bgLight: '#f1f5f9', bgDark: '#0e131b', paperLight: '#f8fafc', emoji: '🌙' },
  { id: 'cyber', name: 'Neón Ciber', category: 'lujo', hex: '#e11d48', lightHex: '#ffe4e6', bgLight: '#fff0f5', bgDark: '#140812', paperLight: '#fff9fb', emoji: '⚡' },
  { id: 'night_emerald', name: 'Jade Nocturno', category: 'lujo', hex: '#047857', lightHex: '#d1fae5', bgLight: '#eaf8f3', bgDark: '#061511', paperLight: '#f5fcf9', emoji: '🐉' },
  { id: 'velvet_ruby', name: 'Rubí Terciopelo', category: 'lujo', hex: '#be123c', lightHex: '#ffe4e6', bgLight: '#fdf0f3', bgDark: '#19080e', paperLight: '#fff9fa', emoji: '👑' },
];

export const THEME_MATERIAL_PRESETS: ThemeMaterialPreset[] = [
  { id: 'clasico', name: 'Velada', desc: 'Cálido, íntimo y editorial', icon: 'layers-outline' },
  { id: 'cristal', name: 'Cristal', desc: 'Vidrio translúcido (Glass)', icon: 'sparkles-outline' },
  { id: 'papel', name: 'Papel', desc: 'Algodón editorial cálido', icon: 'document-text-outline' },
  { id: 'terciopelo', name: 'Terciopelo', desc: 'Profundo y envolvente', icon: 'heart-outline' },
  { id: 'ceramica', name: 'Cerámica', desc: 'Porcelana mate suave', icon: 'ellipse-outline' },
  { id: 'neon', name: 'Neón Glow', desc: 'Bordes luminosos vibrantes', icon: 'flash-outline' },
  { id: 'pergamino', name: 'Pergamino', desc: 'Carta antigua dorada', icon: 'book-outline' },
  { id: 'madera', name: 'Madera', desc: 'Tonos cálidos orgánicos', icon: 'cafe-outline' },
  { id: 'marmol', name: 'Mármol', desc: 'Piedra elegante y nítida', icon: 'diamond-outline' },
  { id: 'acrilico', name: 'Acrílico', desc: 'Pastel vivo y saturado', icon: 'color-palette-outline' },
];

export const THEME_TEXTURE_PRESETS: ThemeTexturePreset[] = [
  { id: 'ninguna', name: 'Liso', desc: 'Fondo limpio sin patrón', icon: 'square-outline' },
  { id: 'corazones', name: 'Corazones', desc: 'Corazoncitos románticos', icon: 'heart-outline' },
  { id: 'estrellas', name: 'Estrellas', desc: 'Cielo nocturno estrellado', icon: 'sparkles-outline' },
  { id: 'lunas', name: 'Lunas', desc: 'Medias lunas y destellos', icon: 'moon' },
  { id: 'nubes', name: 'Nubes', desc: 'Nubecitas suaves flotando', icon: 'sunny-outline' },
  { id: 'flores', name: 'Flores Sakura', desc: 'Pétalos delicados en flor', icon: 'flower-outline' },
  { id: 'mariposas', name: 'Mariposas', desc: 'Mariposas ligeras', icon: 'sparkles' },
  { id: 'huellitas', name: 'Huellitas', desc: 'Patitas tiernas de Pochito', icon: 'heart' },
  { id: 'burbujas', name: 'Burbujas', desc: 'Burbujas aéreas con brillo', icon: 'ellipse-outline' },
  { id: 'destellos', name: 'Brillos', desc: 'Magia y cruces brillantes', icon: 'star-outline' },
  { id: 'aurora', name: 'Aurora', desc: 'Degradado suave luminoso', icon: 'sunny-outline' },
  { id: 'notas', name: 'Música', desc: 'Notas musicales flotantes', icon: 'musical-notes' },
  { id: 'rayos', name: 'Rayos Pop', desc: 'Relámpagos eléctricos', icon: 'flash-outline' },
  { id: 'panal', name: 'Panal', desc: 'Hexágonos geométricos', icon: 'apps-outline' },
  { id: 'cuadros', name: 'Picnic Vichy', desc: 'Cuadros suaves de mantel', icon: 'grid-outline' },
  { id: 'rayas', name: 'Rayas Chic', desc: 'Líneas diagonales finas', icon: 'layers-outline' },
  { id: 'zigzag', name: 'Zigzag', desc: 'Ondas chevron modernas', icon: 'pulse' },
  { id: 'espirales', name: 'Espirales', desc: 'Remolinos suaves zen', icon: 'refresh-outline' },
  { id: 'puntos', name: 'Lunares', desc: 'Puntos suaves tipo libreta', icon: 'ellipse-outline' },
  { id: 'cuadricula', name: 'Cuadrícula', desc: 'Hojas de cuaderno chic', icon: 'grid-outline' },
  { id: 'ondas', name: 'Ondas', desc: 'Curvas relajantes zen', icon: 'pulse' },
  { id: 'botanica', name: 'Botánica', desc: 'Hojitas delicadas', icon: 'flower-outline' },
  { id: 'marmol', name: 'Vetas', desc: 'Líneas suaves tipo mármol', icon: 'brush-outline' },
  { id: 'papel_lino', name: 'Lino', desc: 'Trama fina de tela/papel', icon: 'layers-outline' },
  { id: 'confeti', name: 'Confeti', desc: 'Destellos festivos sutiles', icon: 'star-outline' },
  { id: 'rombos', name: 'Rombos', desc: 'Geometría elegante', icon: 'diamond-outline' },
];

export const THEME_COMBO_PRESETS: ThemeComboPreset[] = [
  {
    id: 'velada',
    name: 'Velada',
    subtitle: 'Granada · Velada · Lino',
    colorId: 'granada',
    materialId: 'clasico',
    textureId: 'ninguna',
    dark: false,
  },
  {
    id: 'sakura_glass',
    name: 'Cristal Sakura',
    subtitle: 'Sakura · Cristal · Flores Sakura',
    colorId: 'pink',
    materialId: 'cristal',
    textureId: 'flores',
    dark: false,
  },
  {
    id: 'galaxy_night',
    name: 'Noche Galaxia',
    subtitle: 'Índigo · Neón · Estrellas',
    colorId: 'indigo',
    materialId: 'neon',
    textureId: 'estrellas',
    dark: true,
  },
  {
    id: 'paris_letter',
    name: 'Carta Vintage',
    subtitle: 'Canela · Pergamino · Lino',
    colorId: 'cinnamon',
    materialId: 'pergamino',
    textureId: 'papel_lino',
    dark: false,
  },
  {
    id: 'matcha_zen',
    name: 'Jardín Matcha',
    subtitle: 'Matcha · Papel · Botánica',
    colorId: 'matcha',
    materialId: 'papel',
    textureId: 'botanica',
    dark: false,
  },
  {
    id: 'velvet_wine',
    name: 'Vino Terciopelo',
    subtitle: 'Vino · Terciopelo · Corazones',
    colorId: 'wine',
    materialId: 'terciopelo',
    textureId: 'corazones',
    dark: true,
  },
  {
    id: 'marble_luxury',
    name: 'Mármol Champán',
    subtitle: 'Champán · Mármol · Vetas',
    colorId: 'champagne',
    materialId: 'marmol',
    textureId: 'marmol',
    dark: false,
  },
  {
    id: 'coffee_cabin',
    name: 'Cabaña de Café',
    subtitle: 'Café Moka · Madera · Picnic Vichy',
    colorId: 'brown',
    materialId: 'madera',
    textureId: 'cuadros',
    dark: false,
  },
  {
    id: 'pochito_corner',
    name: 'Rincón de Pochito',
    subtitle: 'Durazno · Papel · Huellitas',
    colorId: 'peach',
    materialId: 'papel',
    textureId: 'huellitas',
    dark: false,
  },
  {
    id: 'cloud_dream',
    name: 'Sueño de Nubes',
    subtitle: 'Cielo Polar · Cristal · Nubes',
    colorId: 'cyan',
    materialId: 'cristal',
    textureId: 'nubes',
    dark: false,
  },
  {
    id: 'cyber_neon',
    name: 'Ciber Neón',
    subtitle: 'Neón Ciber · Neón · Rayos Pop',
    colorId: 'cyber',
    materialId: 'neon',
    textureId: 'rayos',
    dark: true,
  },
  {
    id: 'half_moon',
    name: 'Media Luna',
    subtitle: 'Medianoche · Terciopelo · Lunas',
    colorId: 'midnight',
    materialId: 'terciopelo',
    textureId: 'lunas',
    dark: true,
  },
  {
    id: 'honey_comb',
    name: 'Panal de Miel',
    subtitle: 'Miel Dorada · Acrílico · Panal',
    colorId: 'gold',
    materialId: 'acrilico',
    textureId: 'panal',
    dark: false,
  },
  {
    id: 'lavender_butterflies',
    name: 'Mariposas Lavanda',
    subtitle: 'Lavanda · Cristal · Mariposas',
    colorId: 'lavender',
    materialId: 'cristal',
    textureId: 'mariposas',
    dark: false,
  },
  {
    id: 'sea_bubbles',
    name: 'Burbujas del Mar',
    subtitle: 'Turquesa · Acrílico · Burbujas',
    colorId: 'turquoise',
    materialId: 'acrilico',
    textureId: 'burbujas',
    dark: false,
  },
  {
    id: 'night_melody',
    name: 'Melodía Nocturna',
    subtitle: 'Nebulosa · Neón · Música',
    colorId: 'nebula',
    materialId: 'neon',
    textureId: 'notas',
    dark: true,
  },
  {
    id: 'fuchsia_party',
    name: 'Fiesta Fucsia',
    subtitle: 'Fucsia · Acrílico · Confeti',
    colorId: 'magenta',
    materialId: 'acrilico',
    textureId: 'confeti',
    dark: false,
  },
  {
    id: 'royal_obsidian',
    name: 'Obsidiana Real',
    subtitle: 'Obsidiana · Mármol · Rombos',
    colorId: 'black',
    materialId: 'marmol',
    textureId: 'rombos',
    dark: true,
  },
  {
    id: 'magic_cotton',
    name: 'Algodón Mágico',
    subtitle: 'Algodón Dulce · Cristal · Brillos',
    colorId: 'cotton_candy',
    materialId: 'cristal',
    textureId: 'destellos',
    dark: false,
  },
];

interface ThemeContextType {
  currentTheme: ThemeColorPreset;
  setThemeById: (id: string) => Promise<void>;
  currentMaterial: ThemeMaterialId;
  setMaterialById: (id: ThemeMaterialId) => Promise<void>;
  currentTexture: ThemeTextureId;
  setTextureById: (id: ThemeTextureId) => Promise<void>;
  applyThemeCombo: (combo: ThemeComboPreset) => Promise<void>;
  primaryColor: string;
  primaryLight: string;
  colors: ThemePalette;
  isDark: boolean;
  toggleDark: () => void;
  isThemeModalOpen: boolean;
  openThemeModal: () => void;
  closeThemeModal: () => void;
}

const STORAGE_KEY = '@kmrg_user_theme_color';
const DARK_KEY = '@kmrg_dark_mode';
const MATERIAL_KEY = '@kmrg_theme_material';
const TEXTURE_KEY = '@kmrg_theme_texture';

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: THEME_COLOR_PRESETS[0],
  setThemeById: async () => {},
  currentMaterial: 'clasico',
  setMaterialById: async () => {},
  currentTexture: 'ninguna',
  setTextureById: async () => {},
  applyThemeCombo: async () => {},
  primaryColor: THEME_COLOR_PRESETS[0].hex,
  primaryLight: THEME_COLOR_PRESETS[0].lightHex,
  colors: buildPalette(THEME_COLOR_PRESETS[0].hex, false),
  isDark: false,
  toggleDark: () => {},
  isThemeModalOpen: false,
  openThemeModal: () => {},
  closeThemeModal: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useProfile();
  const defaultTheme = THEME_COLOR_PRESETS[0];

  const [currentTheme, setCurrentTheme] = useState<ThemeColorPreset>(defaultTheme);
  const [currentMaterial, setCurrentMaterial] = useState<ThemeMaterialId>('clasico');
  const [currentTexture, setCurrentTexture] = useState<ThemeTextureId>('ninguna');
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    void Promise.all([
      AsyncStorage.getItem(DARK_KEY),
      AsyncStorage.getItem(MATERIAL_KEY),
      AsyncStorage.getItem(TEXTURE_KEY),
    ]).then(([darkVal, matVal, texVal]) => {
      setIsDark(darkVal === '1');
      if (matVal && THEME_MATERIAL_PRESETS.some((m) => m.id === matVal)) {
        setCurrentMaterial(matVal as ThemeMaterialId);
      }
      if (texVal && THEME_TEXTURE_PRESETS.some((t) => t.id === texVal)) {
        setCurrentTexture(texVal as ThemeTextureId);
      }
    });
  }, []);

  const toggleDark = useCallback(() => {
    setIsDark((prev) => {
      const nextDark = !prev;
      void AsyncStorage.setItem(DARK_KEY, nextDark ? '1' : '0');
      void syncWidgetData({ isDark: nextDark });
      return nextDark;
    });
  }, []);

  const colors = useMemo(
    () =>
      buildPalette(
        currentTheme.hex,
        isDark,
        {
          bgLight: currentTheme.bgLight,
          bgDark: currentTheme.bgDark,
          paperLight: currentTheme.paperLight,
        },
        currentMaterial,
      ),
    [currentTheme, isDark, currentMaterial],
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedId) => {
      let resolvedTheme = THEME_COLOR_PRESETS[0];
      if (savedId) {
        const found = THEME_COLOR_PRESETS.find((p) => p.id === savedId);
        if (found) resolvedTheme = found;
      }
      setCurrentTheme(resolvedTheme);
      void syncWidgetData({ accentColor: resolvedTheme.hex });
    });
  }, [profile]);

  const setThemeById = useCallback(async (id: string) => {
    const found = THEME_COLOR_PRESETS.find((p) => p.id === id);
    if (found) {
      setCurrentTheme(found);
      await AsyncStorage.setItem(STORAGE_KEY, id);
      void syncWidgetData({ accentColor: found.hex });
    }
  }, []);

  const setMaterialById = useCallback(async (id: ThemeMaterialId) => {
    setCurrentMaterial(id);
    await AsyncStorage.setItem(MATERIAL_KEY, id);
    void syncWidgetData({ themeMaterial: id });
  }, []);

  const setTextureById = useCallback(async (id: ThemeTextureId) => {
    setCurrentTexture(id);
    await AsyncStorage.setItem(TEXTURE_KEY, id);
  }, []);

  const applyThemeCombo = useCallback(async (combo: ThemeComboPreset) => {
    const found = THEME_COLOR_PRESETS.find((p) => p.id === combo.colorId);
    if (found) {
      setCurrentTheme(found);
    }
    setCurrentMaterial(combo.materialId);
    setCurrentTexture(combo.textureId);
    setIsDark(combo.dark);
    void syncWidgetData({
      accentColor: found?.hex || currentTheme.hex,
      themeMaterial: combo.materialId,
      isDark: combo.dark,
    });
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEY, combo.colorId),
      AsyncStorage.setItem(MATERIAL_KEY, combo.materialId),
      AsyncStorage.setItem(TEXTURE_KEY, combo.textureId),
      AsyncStorage.setItem(DARK_KEY, combo.dark ? '1' : '0'),
    ]);
  }, [currentTheme.hex]);

  const openThemeModal = useCallback(() => setIsThemeModalOpen(true), []);
  const closeThemeModal = useCallback(() => setIsThemeModalOpen(false), []);

  const contextValue = useMemo<ThemeContextType>(
    () => ({
      currentTheme,
      setThemeById,
      currentMaterial,
      setMaterialById,
      currentTexture,
      setTextureById,
      applyThemeCombo,
      primaryColor: currentTheme.hex,
      primaryLight: isDark ? colors.primaryLight : currentTheme.lightHex,
      colors,
      isDark,
      toggleDark,
      isThemeModalOpen,
      openThemeModal,
      closeThemeModal,
    }),
    [
      currentTheme,
      setThemeById,
      currentMaterial,
      setMaterialById,
      currentTexture,
      setTextureById,
      applyThemeCombo,
      isDark,
      colors,
      toggleDark,
      isThemeModalOpen,
      openThemeModal,
      closeThemeModal,
    ],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
