import React, { useMemo, useState } from 'react';
import type { ThemePalette } from '../theme/designSystem';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './ui/Icon';
import { PrimaryButton } from './ui/Kit';
import { IconButton } from './ui/IconButton';
import {
  useTheme,
  THEME_COLOR_PRESETS,
  THEME_MATERIAL_PRESETS,
  THEME_TEXTURE_PRESETS,
  THEME_COMBO_PRESETS,
  ThemeCategoryId,
} from '../contexts/ThemeContext';
import { ThemeBackdrop } from './ThemeBackdrop';
import {
  FONT_FAMILY,
  RADII,
  TYPE_SCALE,
  buildPalette,
  elevation,
} from '../theme/designSystem';

type StudioTab = 'colores' | 'materiales' | 'texturas' | 'combos';

const CATEGORY_CHIPS: Array<{ id: 'todos' | ThemeCategoryId; label: string }> = [
  { id: 'todos', label: `Todos (${THEME_COLOR_PRESETS.length})` },
  { id: 'romantico', label: 'Romántico' },
  { id: 'calido', label: 'Cálido' },
  { id: 'naturaleza', label: 'Naturaleza' },
  { id: 'galaxia', label: 'Galaxia' },
  { id: 'lujo', label: 'Lujo & Neón' },
];

export const ThemeSelectorModal: React.FC = () => {
  const {
    colors: themeColors,
    isDark,
    toggleDark,
    isThemeModalOpen,
    closeThemeModal,
    currentTheme,
    setThemeById,
    currentMaterial,
    setMaterialById,
    currentTexture,
    setTextureById,
    applyThemeCombo,
    primaryColor,
  } = useTheme();

  const [activeTab, setActiveTab] = useState<StudioTab>('colores');
  const [selectedCategory, setSelectedCategory] = useState<'todos' | ThemeCategoryId>('todos');

  const styles = useMemo(() => makeStyles(themeColors), [themeColors]);

  const filteredColors = useMemo(
    () =>
      selectedCategory === 'todos'
        ? THEME_COLOR_PRESETS
        : THEME_COLOR_PRESETS.filter((p) => p.category === selectedCategory),
    [selectedCategory],
  );

  const activeMaterialObj = THEME_MATERIAL_PRESETS.find((m) => m.id === currentMaterial);
  const activeTextureObj = THEME_TEXTURE_PRESETS.find((t) => t.id === currentTexture);

  return (
    <Modal
      visible={isThemeModalOpen}
      transparent={true}
      animationType="fade"
      onRequestClose={closeThemeModal}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            elevation(3, themeColors),
            { borderWidth: StyleSheet.hairlineWidth, borderColor: themeColors.hairline },
          ]}
        >
          {/* Cabecera Editorial con Degradado */}
          <LinearGradient
            colors={
              isDark
                ? [themeColors.surfaceElevated, themeColors.surfaceAlt]
                : [primaryColor, themeColors.primaryDark]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroHeader}
          >
            <View style={styles.titleRow}>
              <View style={styles.paletteIcon}>
                <Ionicons name="color-palette-outline" size={20} color="#ffffff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroEyebrow}>ESTUDIO VISUAL KMRG</Text>
                <Text style={styles.title}>Temas, Materiales y Texturas</Text>
              </View>
              <IconButton
                icon="close"
                onPress={closeThemeModal}
                variant="glass"
                size={44}
                iconSize={18}
                iconColor="#ffffff"
                accessibilityLabel="Cerrar selector de temas"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderColor: 'rgba(255,255,255,0.28)',
                }}
              />
            </View>

            {/* Switch rápido Modo Claro / Modo Oscuro */}
            <TouchableOpacity
              onPress={toggleDark}
              style={[
                styles.darkModeTogglePill,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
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
            {/* Previsualización EN VIVO con fondo, textura real y tarjeta del material */}
            <View
              style={[
                styles.livePreviewShell,
                { borderColor: themeColors.hairline },
              ]}
            >
              <ThemeBackdrop />
              <View
                style={[
                  styles.livePreviewCard,
                  elevation(1, themeColors),
                  {
                    backgroundColor: themeColors.surface,
                    borderColor: themeColors.hairline,
                  },
                ]}
              >
                <View style={styles.previewLeft}>
                  <View style={[styles.previewSwatch, { backgroundColor: primaryColor }]} />
                  <View style={{ marginLeft: 10, flex: 1 }}>
                    <Text
                      style={[styles.previewName, { color: themeColors.text }]}
                      numberOfLines={1}
                    >
                      {currentTheme.name}
                    </Text>
                    <Text style={styles.previewHint} numberOfLines={1}>
                      {activeMaterialObj?.name || 'Velada'} · {activeTextureObj?.name || 'Liso'}
                    </Text>
                  </View>
                </View>
                <View style={[styles.previewBadge, { backgroundColor: primaryColor }]}>
                  <Text style={[styles.previewBadgeText, { color: themeColors.primaryOn }]}>
                    En vivo
                  </Text>
                </View>
              </View>
            </View>

            {/* Pestañas del Estudio: Colores · Materiales · Texturas · Combos */}
            <View style={[styles.tabsRow, { backgroundColor: themeColors.surfaceAlt, borderColor: themeColors.hairline }]}>
              {(
                [
                  { id: 'colores', label: 'Colores' },
                  { id: 'materiales', label: 'Materiales' },
                  { id: 'texturas', label: 'Texturas' },
                  { id: 'combos', label: 'Combos' },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <TouchableOpacity
                    key={tab.id}
                    onPress={() => setActiveTab(tab.id)}
                    style={[
                      styles.tabPill,
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                      active && { backgroundColor: primaryColor },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.tabPillText,
                        { color: active ? themeColors.primaryOn : themeColors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Filtro de categorías solo en Colores */}
            {activeTab === 'colores' && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.catScroll}
                contentContainerStyle={styles.catScrollContent}
              >
                {CATEGORY_CHIPS.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setSelectedCategory(cat.id)}
                      style={[
                        styles.catChip,
                        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                        {
                          backgroundColor: active ? themeColors.accentSoft : themeColors.surfaceAlt,
                          borderColor: active ? primaryColor : themeColors.hairline,
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          { color: active ? primaryColor : themeColors.textSecondary },
                        ]}
                      >
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* Contenido deslizable */}
            <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false}>
              {/* TAB 1: 36 COLORES */}
              {activeTab === 'colores' && (
                <View style={styles.presetsGrid}>
                  {filteredColors.map((preset) => {
                    const isSelected = preset.id === currentTheme.id;
                    const samplePal = buildPalette(
                      preset.hex,
                      isDark,
                      {
                        bgLight: preset.bgLight,
                        bgDark: preset.bgDark,
                        paperLight: preset.paperLight,
                      },
                      currentMaterial,
                    );
                    return (
                      <TouchableOpacity
                        key={preset.id}
                        onPress={() => void setThemeById(preset.id)}
                        style={[
                          styles.colorItem,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                          {
                            backgroundColor: samplePal.background,
                            borderColor: isSelected ? preset.hex : samplePal.hairline,
                          },
                        ]}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.colorCircle, { backgroundColor: preset.hex }]}>
                          {isSelected ? (
                            <Ionicons name="checkmark" size={15} color="#ffffff" />
                          ) : (
                            <View style={[styles.innerDot, { backgroundColor: samplePal.paper }]} />
                          )}
                        </View>
                        <View style={styles.colorInfo}>
                          <Text
                            style={[
                              styles.colorName,
                              { color: isSelected ? preset.hex : samplePal.text },
                              isSelected && { fontFamily: FONT_FAMILY.sansBold },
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
              )}

              {/* TAB 2: 10 MATERIALES DE SUPERFICIE */}
              {activeTab === 'materiales' && (
                <View style={styles.presetsGrid}>
                  {THEME_MATERIAL_PRESETS.map((mat) => {
                    const isSelected = mat.id === currentMaterial;
                    const samplePal = buildPalette(
                      currentTheme.hex,
                      isDark,
                      {
                        bgLight: currentTheme.bgLight,
                        bgDark: currentTheme.bgDark,
                        paperLight: currentTheme.paperLight,
                      },
                      mat.id,
                    );
                    return (
                      <TouchableOpacity
                        key={mat.id}
                        onPress={() => void setMaterialById(mat.id)}
                        style={[
                          styles.materialCard,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                          {
                            backgroundColor: samplePal.background,
                            borderColor: isSelected ? primaryColor : samplePal.hairline,
                            overflow: 'hidden',
                            position: 'relative',
                          },
                        ]}
                        activeOpacity={0.8}
                      >
                        <ThemeBackdrop
                          textureOverride="ninguna"
                          materialOverride={mat.id}
                          colorOverride={currentTheme.hex}
                          bgOverride={samplePal.background}
                          isDarkOverride={isDark}
                        />
                        <View
                          style={[
                            styles.materialSampleBar,
                            {
                              backgroundColor: samplePal.surface,
                              borderColor: samplePal.border,
                            },
                          ]}
                        >
                          <Ionicons
                            name={mat.icon as any}
                            size={15}
                            color={isSelected ? primaryColor : samplePal.textSecondary}
                          />
                          {isSelected ? (
                            <View style={[styles.miniCheck, { backgroundColor: primaryColor }]}>
                              <Ionicons name="checkmark" size={11} color="#ffffff" />
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.materialTitle,
                            { color: isSelected ? primaryColor : samplePal.text },
                          ]}
                          numberOfLines={1}
                        >
                          {mat.name}
                        </Text>
                        <Text
                          style={[styles.materialDesc, { color: samplePal.textSecondary }]}
                          numberOfLines={1}
                        >
                          {mat.desc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* TAB 3: 12 TEXTURAS VECTORIALES DE FONDO */}
              {activeTab === 'texturas' && (
                <View style={styles.presetsGrid}>
                  {THEME_TEXTURE_PRESETS.map((tex) => {
                    const isSelected = tex.id === currentTexture;
                    return (
                      <TouchableOpacity
                        key={tex.id}
                        onPress={() => void setTextureById(tex.id)}
                        style={[
                          styles.textureCard,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                          {
                            borderColor: isSelected ? primaryColor : themeColors.hairline,
                          },
                        ]}
                        activeOpacity={0.8}
                      >
                        <View style={styles.textureSwatchBox}>
                          <ThemeBackdrop textureOverride={tex.id} />
                          <View
                            style={[
                              styles.textureBadgeIcon,
                              {
                                backgroundColor: isSelected ? primaryColor : themeColors.surface,
                                borderColor: isSelected ? primaryColor : themeColors.border,
                              },
                            ]}
                          >
                            <Ionicons
                              name={(isSelected ? 'checkmark' : tex.icon) as any}
                              size={13}
                              color={isSelected ? '#ffffff' : primaryColor}
                            />
                          </View>
                        </View>
                        <View style={[styles.textureFooter, { backgroundColor: themeColors.surface }]}>
                          <Text
                            style={[
                              styles.materialTitle,
                              { color: isSelected ? primaryColor : themeColors.text },
                            ]}
                            numberOfLines={1}
                          >
                            {tex.name}
                          </Text>
                          <Text
                            style={[styles.materialDesc, { color: themeColors.textMuted }]}
                            numberOfLines={1}
                          >
                            {tex.desc}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* TAB 4: COMBOS COMPLETOS EN 1 TOQUE */}
              {activeTab === 'combos' && (
                <View style={styles.combosList}>
                  {THEME_COMBO_PRESETS.map((combo) => {
                    const colorObj =
                      THEME_COLOR_PRESETS.find((c) => c.id === combo.colorId) ||
                      THEME_COLOR_PRESETS[0];
                    const comboPal = buildPalette(
                      colorObj.hex,
                      combo.dark,
                      {
                        bgLight: colorObj.bgLight,
                        bgDark: colorObj.bgDark,
                        paperLight: colorObj.paperLight,
                      },
                      combo.materialId,
                    );
                    const isExactMatch =
                      currentTheme.id === combo.colorId &&
                      currentMaterial === combo.materialId &&
                      currentTexture === combo.textureId &&
                      isDark === combo.dark;
                    return (
                      <TouchableOpacity
                        key={combo.id}
                        onPress={() => void applyThemeCombo(combo)}
                        style={[
                          styles.comboCard,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                          {
                            borderColor: isExactMatch ? colorObj.hex : comboPal.hairline,
                          },
                        ]}
                        activeOpacity={0.85}
                      >
                        <ThemeBackdrop
                          textureOverride={combo.textureId}
                          materialOverride={combo.materialId}
                          colorOverride={colorObj.hex}
                          bgOverride={comboPal.background}
                          isDarkOverride={combo.dark}
                        />
                        <View
                          style={[
                            styles.comboInner,
                            {
                              backgroundColor: comboPal.surface,
                              borderColor: comboPal.border,
                            },
                          ]}
                        >
                          <View style={[styles.colorCircle, { backgroundColor: colorObj.hex }]}>
                            {isExactMatch ? (
                              <Ionicons name="checkmark" size={15} color="#ffffff" />
                            ) : (
                              <Ionicons
                                name={combo.dark ? 'moon' : 'sunny'}
                                size={13}
                                color="#ffffff"
                              />
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.comboTitle, { color: comboPal.text }]}>
                              {combo.name}
                            </Text>
                            <Text style={[styles.comboSub, { color: comboPal.textSecondary }]}>
                              {combo.subtitle}
                            </Text>
                          </View>
                          <View style={[styles.comboPill, { backgroundColor: `${colorObj.hex}20` }]}>
                            <Text style={[styles.comboPillText, { color: colorObj.hex }]}>
                              {isExactMatch ? 'Activo' : 'Probar'}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>

            {/* Botón aplicar con degradado */}
            <PrimaryButton
              label="Aplicar Diseño"
              icon="checkmark-circle-outline"
              onPress={closeThemeModal}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const makeStyles = (c: ThemePalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 16,
    },
    card: {
      width: '100%',
      maxWidth: 420,
      maxHeight: '88%',
      backgroundColor: c.surface,
      borderRadius: RADII.xl,
      overflow: 'hidden',
    },
    heroHeader: {
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      gap: 10,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    paletteIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: 'rgba(255,255,255,0.2)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.35)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    heroEyebrow: {
      fontSize: 9.5,
      fontFamily: FONT_FAMILY.sansBold,
      letterSpacing: 1.1,
      color: 'rgba(255,255,255,0.82)',
      marginBottom: 1,
    },
    title: {
      ...TYPE_SCALE.subtitle,
      color: '#ffffff',
      fontFamily: FONT_FAMILY.display,
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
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
      borderRadius: 13,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    darkModeToggleText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '700',
    },
    darkModeChip: {
      backgroundColor: 'rgba(255,255,255,0.24)',
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 99,
    },
    darkModeChipText: {
      color: '#ffffff',
      fontSize: 10.5,
      fontWeight: '800',
    },
    body: {
      padding: 14,
      flexShrink: 1,
    },
    livePreviewShell: {
      borderRadius: 16,
      borderWidth: 1.5,
      overflow: 'hidden',
      padding: 10,
      marginBottom: 10,
      position: 'relative',
    },
    livePreviewCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderRadius: 12,
      borderWidth: 1,
    },
    previewLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: 8,
    },
    previewSwatch: {
      width: 24,
      height: 24,
      borderRadius: 12,
    },
    previewName: {
      fontSize: 13.5,
      fontFamily: FONT_FAMILY.sansBold,
    },
    previewHint: {
      fontSize: 10.5,
      color: c.textMuted,
      fontFamily: FONT_FAMILY.sansMedium,
      marginTop: 1,
    },
    previewBadge: {
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    previewBadgeText: {
      fontSize: 10,
      fontFamily: FONT_FAMILY.sansBold,
    },
    tabsRow: {
      flexDirection: 'row',
      borderRadius: RADII.sm,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 3,
      gap: 3,
      marginBottom: 10,
    },
    tabPill: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: RADII.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabPillText: {
      fontSize: 11.5,
      fontFamily: FONT_FAMILY.sansBold,
    },
    catScroll: {
      maxHeight: 36,
      marginBottom: 8,
    },
    catScrollContent: {
      gap: 6,
      paddingRight: 6,
    },
    catChip: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      borderWidth: 1,
    },
    catChipText: {
      fontSize: 11,
      fontFamily: FONT_FAMILY.sansSemi,
    },
    scrollList: {
      maxHeight: 270,
      marginBottom: 12,
    },
    presetsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingBottom: 6,
    },
    colorItem: {
      width: '48.5%',
      flexDirection: 'row',
      alignItems: 'center',
      padding: 9,
      borderRadius: 13,
      borderWidth: 1.5,
      gap: 8,
    },
    colorCircle: {
      width: 26,
      height: 26,
      borderRadius: 13,
      justifyContent: 'center',
      alignItems: 'center',
    },
    innerDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    colorInfo: {
      flex: 1,
    },
    colorName: {
      fontSize: 12,
      fontFamily: FONT_FAMILY.sansMedium,
    },
    materialCard: {
      width: '48.5%',
      borderRadius: RADII.sm,
      borderWidth: 1.5,
      padding: 9,
      gap: 5,
    },
    materialSampleBar: {
      height: 30,
      borderRadius: RADII.xs,
      borderWidth: 1.2,
      paddingHorizontal: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    miniCheck: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    materialTitle: {
      fontSize: 12,
      fontFamily: FONT_FAMILY.sansBold,
    },
    materialDesc: {
      fontSize: 10,
      fontFamily: FONT_FAMILY.sans,
    },
    textureCard: {
      width: '48.5%',
      borderRadius: RADII.sm,
      borderWidth: 1.5,
      overflow: 'hidden',
    },
    textureSwatchBox: {
      height: 46,
      position: 'relative',
      alignItems: 'flex-end',
      justifyContent: 'flex-start',
      padding: 6,
    },
    textureBadgeIcon: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textureFooter: {
      paddingHorizontal: 9,
      paddingVertical: 7,
      gap: 1,
    },
    combosList: {
      gap: 9,
      paddingBottom: 6,
    },
    comboCard: {
      borderRadius: 16,
      borderWidth: 1.5,
      overflow: 'hidden',
      padding: 8,
      position: 'relative',
    },
    comboInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 9,
      borderRadius: 12,
      borderWidth: 1,
    },
    comboTitle: {
      fontSize: 13.5,
      fontFamily: FONT_FAMILY.sansBold,
    },
    comboSub: {
      fontSize: 10.5,
      fontFamily: FONT_FAMILY.sansMedium,
      marginTop: 1,
    },
    comboPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    comboPillText: {
      fontSize: 11,
      fontFamily: FONT_FAMILY.sansBold,
    },
  });
