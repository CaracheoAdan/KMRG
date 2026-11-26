import React from 'react';
import type { ThemePalette } from '../theme/designSystem';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './ui/Icon';
import { useTheme, THEME_COLOR_PRESETS } from '../contexts/ThemeContext';
import { FONTS, buildPalette } from '../theme/designSystem';

export const ThemeSelectorModal: React.FC = () => {
  const {
    colors: themeColors,
    isDark,
    toggleDark,
    isThemeModalOpen,
    closeThemeModal,
    currentTheme,
    setThemeById,
    primaryColor,
  } = useTheme();
  const styles = React.useMemo(() => makeStyles(themeColors), [themeColors]);

  return (
    <Modal
      visible={isThemeModalOpen}
      transparent={true}
      animationType="fade"
      onRequestClose={closeThemeModal}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, { borderWidth: 1, borderColor: themeColors.border }]}>
          {/* Cabecera Editorial con Degradado */}
          <LinearGradient
            colors={isDark ? ['#231a32', '#141020'] : [primaryColor, themeColors.primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroHeader}
          >
            <View style={styles.titleRow}>
              <View style={styles.paletteIcon}>
                <Ionicons name="color-palette-outline" size={20} color="#ffffff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroEyebrow}>ATMÓSFERA KMRG</Text>
                <Text style={styles.title}>Personalizar Tema</Text>
              </View>
              <TouchableOpacity onPress={closeThemeModal} style={styles.closeBtn}>
                <Ionicons name="close" size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* Switch rápido Modo Claro / Modo Oscuro */}
            <TouchableOpacity
              onPress={toggleDark}
              style={styles.darkModeTogglePill}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name={isDark ? 'moon' : 'sunny'} size={15} color="#ffffff" />
                <Text style={styles.darkModeToggleText}>
                  {isDark ? 'Modo Oscuro activo' : 'Modo Claro activo'}
                </Text>
              </View>
              <View style={styles.darkModeChip}>
                <Text style={styles.darkModeChipText}>Cambiar</Text>
              </View>
            </TouchableOpacity>
          </LinearGradient>

          <View style={styles.body}>
            {/* Tarjeta de previsualización de los 3 tonos de la atmósfera */}
            <View
              style={[
                styles.previewBox,
                { borderColor: `${primaryColor}35`, backgroundColor: themeColors.surfaceAlt },
              ]}
            >
              <View style={styles.previewLeft}>
                <View style={styles.swatchTriplet}>
                  <View style={[styles.previewSwatch, { backgroundColor: primaryColor }]} />
                  <View style={[styles.previewSwatchMini, { backgroundColor: themeColors.background, borderColor: themeColors.border }]} />
                  <View style={[styles.previewSwatchMini, { backgroundColor: themeColors.paper, borderColor: themeColors.border }]} />
                </View>
                <View style={{ marginLeft: 10 }}>
                  <Text style={[styles.previewName, { color: themeColors.text }]}>
                    {currentTheme.name}
                  </Text>
                  <Text style={styles.previewHint}>Acento · Fondo · Papel de cartas</Text>
                </View>
              </View>
              <View style={[styles.previewBadge, { backgroundColor: primaryColor }]}>
                <Text style={styles.previewBadgeText}>Activa</Text>
              </View>
            </View>

            {/* Lista de atmósferas disponibles */}
            <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false}>
              <View style={styles.presetsGrid}>
                {THEME_COLOR_PRESETS.map((preset) => {
                  const isSelected = preset.id === currentTheme.id;
                  const samplePal = buildPalette(preset.hex, isDark, {
                    bgLight: preset.bgLight,
                    bgDark: preset.bgDark,
                    paperLight: preset.paperLight,
                  });
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      onPress={() => void setThemeById(preset.id)}
                      style={[
                        styles.colorItem,
                        {
                          backgroundColor: samplePal.background,
                          borderColor: isSelected ? preset.hex : samplePal.border,
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.colorCircle, { backgroundColor: preset.hex }]}>
                        {isSelected ? (
                          <Ionicons name="checkmark" size={16} color="#ffffff" />
                        ) : (
                          <View style={[styles.innerDot, { backgroundColor: samplePal.paper }]} />
                        )}
                      </View>
                      <View style={styles.colorInfo}>
                        <Text
                          style={[
                            styles.colorName,
                            { color: isSelected ? preset.hex : samplePal.text },
                            isSelected && { fontWeight: '800' },
                          ]}
                          numberOfLines={1}
                        >
                          {preset.name}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            {/* Botón aplicar con degradado */}
            <TouchableOpacity onPress={closeThemeModal} activeOpacity={0.88}>
              <LinearGradient
                colors={[primaryColor, themeColors.primaryDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.doneBtn}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color="#ffffff" />
                <Text style={styles.doneBtnText}>Aplicar Atmósfera</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (c: ThemePalette) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '86%',
    backgroundColor: c.surface,
    borderRadius: 26,
    overflow: 'hidden',
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 10,
  },
  heroHeader: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paletteIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: 'rgba(255,255,255,0.82)',
    marginBottom: 1,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#ffffff',
    fontFamily: FONTS.serif,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  darkModeTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  darkModeToggleText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
  darkModeChip: {
    backgroundColor: 'rgba(255,255,255,0.24)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  darkModeChipText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  body: {
    padding: 18,
  },
  previewBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  previewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  swatchTriplet: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewSwatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    zIndex: 3,
  },
  previewSwatchMini: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    marginLeft: -6,
  },
  previewName: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: FONTS.sans,
  },
  previewHint: {
    fontSize: 10.5,
    color: c.textMuted,
    fontFamily: FONTS.sans,
    marginTop: 1,
  },
  previewBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  previewBadgeText: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: '800',
    fontFamily: FONTS.sans,
  },
  scrollList: {
    maxHeight: 280,
    marginBottom: 14,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  colorItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 9,
  },
  colorCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  colorInfo: {
    flex: 1,
  },
  colorName: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: FONTS.sans,
  },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
    fontFamily: FONTS.sans,
  },
});
