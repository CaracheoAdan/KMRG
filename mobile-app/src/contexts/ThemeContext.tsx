import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useProfile } from './ProfileContext';
import { buildPalette, ThemePalette } from '../theme/designSystem';
import { syncWidgetData } from '../services/WidgetSyncService';

export interface ThemeColorPreset {
  id: string;
  name: string;
  hex: string;
  lightHex: string;
  bgLight: string;
  bgDark: string;
  paperLight: string;
  emoji: string;
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  { id: 'coral', name: 'Rosa Coral', hex: '#f43f5e', lightHex: '#ffe4e6', bgLight: '#fff1f2', bgDark: '#1c0d13', paperLight: '#fffafa', emoji: '💖' },
  { id: 'pink', name: 'Sakura Pastel', hex: '#ec4899', lightHex: '#fce7f3', bgLight: '#fdf2f8', bgDark: '#1b0d17', paperLight: '#fffafd', emoji: '🌸' },
  { id: 'purple', name: 'Morado Karlita', hex: '#9333ea', lightHex: '#f3e8ff', bgLight: '#f5ecff', bgDark: '#160d24', paperLight: '#fcfaff', emoji: '💜' },
  { id: 'wine', name: 'Vino Borgoña', hex: '#9f1239', lightHex: '#ffe4e6', bgLight: '#fbeff2', bgDark: '#1c0a11', paperLight: '#fff9fa', emoji: '🍷' },
  { id: 'red', name: 'Rojo Pasión', hex: '#dc2626', lightHex: '#fee2e2', bgLight: '#fef2f2', bgDark: '#1c0b0c', paperLight: '#fffafa', emoji: '❤️' },
  { id: 'sunset', name: 'Atardecer', hex: '#ea580c', lightHex: '#ffedd5', bgLight: '#fff3e6', bgDark: '#1d1008', paperLight: '#fffbf5', emoji: '🌅' },
  { id: 'gold', name: 'Miel Dorada', hex: '#d97706', lightHex: '#fef3c7', bgLight: '#fef7e0', bgDark: '#1b1408', paperLight: '#fffdf4', emoji: '🍯' },
  { id: 'matcha', name: 'Bosque Matcha', hex: '#16a34a', lightHex: '#dcfce7', bgLight: '#ecfbf0', bgDark: '#0a1a10', paperLight: '#f8fff9', emoji: '🍵' },
  { id: 'sage', name: 'Esmeralda', hex: '#059669', lightHex: '#d1fae5', bgLight: '#e8fbf4', bgDark: '#081a15', paperLight: '#f6fffc', emoji: '🌿' },
  { id: 'turquoise', name: 'Turquesa', hex: '#0d9488', lightHex: '#ccfbf1', bgLight: '#e7faf7', bgDark: '#08191a', paperLight: '#f5fffe', emoji: '🏝️' },
  { id: 'cyan', name: 'Cielo Polar', hex: '#0891b2', lightHex: '#cffafe', bgLight: '#e8f9fc', bgDark: '#08171e', paperLight: '#f5fdff', emoji: '🧊' },
  { id: 'blue', name: 'Azul Océano', hex: '#0284c7', lightHex: '#e0f2fe', bgLight: '#eaf5ff', bgDark: '#081523', paperLight: '#f7fbff', emoji: '💙' },
  { id: 'indigo', name: 'Índigo Galaxia', hex: '#4f46e5', lightHex: '#e0e7ff', bgLight: '#eef0ff', bgDark: '#0d0e24', paperLight: '#f8f9ff', emoji: '🌌' },
  { id: 'lavender', name: 'Lavanda Mágica', hex: '#a855f7', lightHex: '#f3e8ff', bgLight: '#f6f0ff', bgDark: '#170e24', paperLight: '#fcfaff', emoji: '✨' },
  { id: 'magenta', name: 'Fucsia Orquídea', hex: '#d946ef', lightHex: '#fae8ff', bgLight: '#fcf0ff', bgDark: '#1e0d22', paperLight: '#fffaff', emoji: '🌺' },
  { id: 'terracotta', name: 'Terracota', hex: '#c2410c', lightHex: '#ffedd5', bgLight: '#f9efe7', bgDark: '#1c100a', paperLight: '#fffaf5', emoji: '🏺' },
  { id: 'brown', name: 'Café Moka', hex: '#78350f', lightHex: '#fef3c7', bgLight: '#f6eee4', bgDark: '#18100a', paperLight: '#fdf9f3', emoji: '☕' },
  { id: 'black', name: 'Obsidiana', hex: '#18181b', lightHex: '#f4f4f5', bgLight: '#f1f2f5', bgDark: '#09090b', paperLight: '#fafafa', emoji: '🖤' },
];

interface ThemeContextType {
  currentTheme: ThemeColorPreset;
  setThemeById: (id: string) => Promise<void>;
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

const ThemeContext = createContext<ThemeContextType>({
  currentTheme: THEME_COLOR_PRESETS[0],
  setThemeById: async () => {},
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
  // Tono cálido por defecto (Rosa Coral Cálido)
  const defaultTheme = THEME_COLOR_PRESETS[0];

  const [currentTheme, setCurrentTheme] = useState<ThemeColorPreset>(defaultTheme);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(DARK_KEY).then((v) => setIsDark(v === '1'));
  }, []);

  const toggleDark = useCallback(() => {
    setIsDark((prev) => {
      void AsyncStorage.setItem(DARK_KEY, prev ? '0' : '1');
      return !prev;
    });
  }, []);

  const colors = useMemo(
    () =>
      buildPalette(currentTheme.hex, isDark, {
        bgLight: currentTheme.bgLight,
        bgDark: currentTheme.bgDark,
        paperLight: currentTheme.paperLight,
      }),
    [currentTheme, isDark],
  );

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedId) => {
      let resolvedTheme = THEME_COLOR_PRESETS[0];
      if (savedId) {
        // Si el usuario tenía guardado el tema antiguo 'black' por defecto heredado, migrar a Rosa Coral cálido
        if (savedId === 'black') {
          resolvedTheme = THEME_COLOR_PRESETS[0];
          void AsyncStorage.setItem(STORAGE_KEY, 'coral');
        } else {
          const found = THEME_COLOR_PRESETS.find((p) => p.id === savedId);
          if (found) resolvedTheme = found;
        }
      }
      setCurrentTheme(resolvedTheme);
      // Sincronizar el color de acento con los widgets nativos
      void syncWidgetData({ accentColor: resolvedTheme.hex });
    });
  }, [profile]);

  const setThemeById = useCallback(async (id: string) => {
    const found = THEME_COLOR_PRESETS.find((p) => p.id === id);
    if (found) {
      setCurrentTheme(found);
      await AsyncStorage.setItem(STORAGE_KEY, id);
      // Actualizar inmediatamente los widgets con el nuevo color de acento
      void syncWidgetData({ accentColor: found.hex });
    }
  }, []);

  const openThemeModal = useCallback(() => setIsThemeModalOpen(true), []);
  const closeThemeModal = useCallback(() => setIsThemeModalOpen(false), []);

  const contextValue = useMemo<ThemeContextType>(
    () => ({
      currentTheme,
      setThemeById,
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
