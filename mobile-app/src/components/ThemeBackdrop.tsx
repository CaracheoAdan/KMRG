import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, {
  Circle,
  Defs,
  Line,
  Path,
  Pattern,
  Rect,
} from 'react-native-svg';
import { useTheme } from '../contexts/ThemeContext';
import type { ThemeMaterialId, ThemeTextureId } from '../theme/designSystem';

interface ThemeBackdropProps {
  textureOverride?: ThemeTextureId;
  materialOverride?: ThemeMaterialId;
  colorOverride?: string;
  bgOverride?: string;
  isDarkOverride?: boolean;
}

/**
 * Capa de fondo global 100% vectorial (SVG <Pattern> + LinearGradient)
 * que dibuja tanto el acabado del MATERIAL (madera, mármol, cristal, neón, terciopelo, papel, pergamino)
 * como la TEXTURA elegida detrás de todas las pantallas sin bloquear toques.
 */
export const ThemeBackdrop: React.FC<ThemeBackdropProps> = React.memo(
  ({ textureOverride, materialOverride, colorOverride, bgOverride, isDarkOverride }) => {
    const { colors, primaryColor, isDark, currentTexture, currentMaterial } = useTheme();
    const texture = textureOverride ?? currentTexture;
    const material = materialOverride ?? currentMaterial;
    const accent = colorOverride ?? primaryColor;
    const bg = bgOverride ?? colors.background;
    const dark = isDarkOverride ?? isDark;

    const patternOpacity =
      texture === 'papel_lino' || texture === 'cuadricula'
        ? dark
          ? 0.16
          : 0.14
        : dark
        ? 0.2
        : 0.17;

    // Acabado propio del material (siempre visible incluso si la textura está en "Liso")
    const materialGradientColors: [string, string, string] | null =
      material === 'cristal'
        ? dark
          ? [`${accent}55`, '#1e1b4b30', `${accent}44`]
          : [`${accent}45`, '#ffffff50', `${accent}36`]
        : material === 'terciopelo'
        ? dark
          ? [`${accent}48`, 'transparent', `${accent}35`]
          : [`${accent}38`, 'transparent', `${accent}26`]
        : material === 'neon'
        ? dark
          ? [`${accent}42`, 'transparent', `${accent}36`]
          : [`${accent}28`, 'transparent', `${accent}22`]
        : material === 'pergamino'
        ? dark
          ? ['#3b2a1444', 'transparent', '#1a110666']
          : ['#c89b5535', 'transparent', '#b5833e2e']
        : material === 'acrilico'
        ? dark
          ? [`${accent}38`, 'transparent', `${accent}2c`]
          : [`${accent}30`, '#ffffff40', `${accent}28`]
        : texture === 'aurora'
        ? dark
          ? [`${accent}40`, `${accent}14`, 'transparent']
          : [`${accent}32`, `${accent}10`, 'transparent']
        : null;

    const matGrainColor =
      material === 'madera'
        ? dark
          ? '#a67c52'
          : '#8c5e35'
        : material === 'marmol'
        ? dark
          ? '#94a3b8'
          : '#64748b'
        : material === 'papel' || material === 'pergamino'
        ? dark
          ? '#d6b98c'
          : '#8c6d46'
        : accent;

    const showMaterialPattern =
      material === 'madera' ||
      material === 'marmol' ||
      material === 'papel' ||
      material === 'pergamino' ||
      material === 'neon';

    const matPatternId = `kmrg_mat_${material}_${dark ? 'd' : 'l'}`;
    const texPatternId = `kmrg_tex_${texture}_${accent.replace('#', '')}_${dark ? 'd' : 'l'}`;

    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: bg }]}>
        {materialGradientColors && (
          <LinearGradient
            colors={materialGradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}

        {/* Capa 1: Trama / veta física del Material */}
        {showMaterialPattern && (
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              {material === 'madera' && (
                <Pattern id={matPatternId} width="140" height="44" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 0 10 Q 35 6 70 11 T 140 10"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="1.6"
                    opacity={dark ? 0.22 : 0.18}
                  />
                  <Path
                    d="M 0 24 Q 40 29 85 22 T 140 25"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="1.2"
                    opacity={dark ? 0.18 : 0.14}
                  />
                  <Path
                    d="M 0 38 Q 50 34 100 39 T 140 37"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="1.4"
                    opacity={dark ? 0.16 : 0.12}
                  />
                </Pattern>
              )}

              {material === 'marmol' && (
                <Pattern id={matPatternId} width="140" height="140" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 0 32 C 30 22, 54 56, 88 38 S 122 64, 140 48"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="1.8"
                    opacity={dark ? 0.22 : 0.18}
                  />
                  <Path
                    d="M 0 104 C 42 86, 76 124, 114 98 S 130 108, 140 104"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="1.1"
                    opacity={dark ? 0.16 : 0.13}
                  />
                  <Path
                    d="M 28 0 C 38 48, 16 86, 32 140"
                    fill="none"
                    stroke={matGrainColor}
                    strokeWidth="0.9"
                    opacity={dark ? 0.14 : 0.1}
                  />
                </Pattern>
              )}

              {(material === 'papel' || material === 'pergamino') && (
                <Pattern id={matPatternId} width="22" height="22" patternUnits="userSpaceOnUse">
                  <Circle cx="4" cy="5" r="0.8" fill={matGrainColor} opacity={dark ? 0.18 : 0.16} />
                  <Circle cx="15" cy="12" r="0.9" fill={matGrainColor} opacity={dark ? 0.15 : 0.14} />
                  <Circle cx="9" cy="19" r="0.7" fill={matGrainColor} opacity={dark ? 0.14 : 0.12} />
                  <Line
                    x1="0"
                    y1="11"
                    x2="22"
                    y2="11"
                    stroke={matGrainColor}
                    strokeWidth="0.5"
                    opacity={dark ? 0.1 : 0.08}
                  />
                </Pattern>
              )}

              {material === 'neon' && (
                <Pattern id={matPatternId} width="40" height="40" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke={accent}
                    strokeWidth="0.9"
                    opacity={dark ? 0.18 : 0.12}
                  />
                </Pattern>
              )}
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${matPatternId})`} />
          </Svg>
        )}

        {/* Capa 2: Textura decorativa opcional (26 texturas vectoriales) */}
        {texture !== 'ninguna' && texture !== 'aurora' && (
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              {texture === 'corazones' && (
                <Pattern id={texPatternId} width="44" height="44" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 14 19 C 14 19 8.5 15.2 8.5 11.8 C 8.5 9.9 10 8.6 11.7 8.6 C 12.8 8.6 13.6 9.3 14 10.1 C 14.4 9.3 15.2 8.6 16.3 8.6 C 18 8.6 19.5 9.9 19.5 11.8 C 19.5 15.2 14 19 14 19 Z"
                    fill={accent}
                    opacity={patternOpacity}
                  />
                  <Path
                    d="M 35 37 C 35 37 31 34.3 31 31.8 C 31 30.4 32.1 29.5 33.3 29.5 C 34.1 29.5 34.7 30 35 30.6 C 35.3 30 35.9 29.5 36.7 29.5 C 37.9 29.5 39 30.4 39 31.8 C 39 34.3 35 37 35 37 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.75}
                  />
                </Pattern>
              )}

              {texture === 'estrellas' && (
                <Pattern id={texPatternId} width="52" height="52" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 14 7 L 15.6 12.4 L 21 14 L 15.6 15.6 L 14 21 L 12.4 15.6 L 7 14 L 12.4 12.4 Z"
                    fill={accent}
                    opacity={patternOpacity * 1.15}
                  />
                  <Path
                    d="M 39 32 L 40 35 L 43 36 L 40 37 L 39 40 L 38 37 L 35 36 L 38 35 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.9}
                  />
                  <Circle cx="38" cy="11" r="1.4" fill={accent} opacity={patternOpacity * 0.8} />
                  <Circle cx="13" cy="40" r="1.2" fill={accent} opacity={patternOpacity * 0.7} />
                </Pattern>
              )}

              {texture === 'lunas' && (
                <Pattern id={texPatternId} width="56" height="56" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 18 9 A 7 7 0 1 0 18 23 A 5.2 5.2 0 1 1 18 9 Z"
                    fill={accent}
                    opacity={patternOpacity * 1.15}
                  />
                  <Path
                    d="M 42 36 A 5.5 5.5 0 1 0 42 47 A 4 4 0 1 1 42 36 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.9}
                  />
                  <Circle cx="40" cy="14" r="1.6" fill={accent} opacity={patternOpacity * 0.9} />
                  <Circle cx="14" cy="42" r="1.3" fill={accent} opacity={patternOpacity * 0.8} />
                </Pattern>
              )}

              {texture === 'nubes' && (
                <Pattern id={texPatternId} width="64" height="48" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 12 22 C 9 22 7 20 7 17.5 C 7 15.2 8.7 13.4 11 13.1 C 12 10.5 14.5 9 17.5 9 C 20.8 9 23.4 11.2 24 14.2 C 26.2 14.5 28 16.3 28 18.5 C 28 20.6 26.2 22 24 22 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.85}
                  />
                  <Path
                    d="M 42 42 C 39.5 42 38 40.5 38 38.5 C 38 36.7 39.4 35.3 41.2 35 C 42 33 44 31.8 46.2 31.8 C 48.8 31.8 50.8 33.5 51.3 35.8 C 53 36 54.5 37.5 54.5 39.2 C 54.5 41 53 42 51.2 42 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.65}
                  />
                </Pattern>
              )}

              {texture === 'flores' && (
                <Pattern id={texPatternId} width="52" height="52" patternUnits="userSpaceOnUse">
                  <Circle cx="15" cy="11" r="3" fill={accent} opacity={patternOpacity * 0.85} />
                  <Circle cx="19" cy="14" r="3" fill={accent} opacity={patternOpacity * 0.85} />
                  <Circle cx="17.5" cy="18.5" r="3" fill={accent} opacity={patternOpacity * 0.85} />
                  <Circle cx="12.5" cy="18.5" r="3" fill={accent} opacity={patternOpacity * 0.85} />
                  <Circle cx="11" cy="14" r="3" fill={accent} opacity={patternOpacity * 0.85} />
                  <Circle cx="15" cy="15" r="2" fill={bg} opacity={0.8} />

                  <Circle cx="39" cy="34" r="2.4" fill={accent} opacity={patternOpacity * 0.7} />
                  <Circle cx="42.2" cy="36.5" r="2.4" fill={accent} opacity={patternOpacity * 0.7} />
                  <Circle cx="41" cy="40" r="2.4" fill={accent} opacity={patternOpacity * 0.7} />
                  <Circle cx="37" cy="40" r="2.4" fill={accent} opacity={patternOpacity * 0.7} />
                  <Circle cx="35.8" cy="36.5" r="2.4" fill={accent} opacity={patternOpacity * 0.7} />
                  <Circle cx="39" cy="37.4" r="1.6" fill={bg} opacity={0.8} />
                </Pattern>
              )}

              {texture === 'mariposas' && (
                <Pattern id={texPatternId} width="58" height="58" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 18 18 C 11 10, 7 15, 11 20 C 8 23, 12 27, 18 22 C 24 27, 28 23, 25 20 C 29 15, 25 10, 18 18 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.9}
                  />
                  <Path
                    d="M 44 42 C 39 36, 36 40, 39 43.5 C 37 46, 40 48.5, 44 45 C 48 48.5, 51 46, 49 43.5 C 52 40, 49 36, 44 42 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.72}
                  />
                </Pattern>
              )}

              {texture === 'huellitas' && (
                <Pattern id={texPatternId} width="50" height="50" patternUnits="userSpaceOnUse">
                  <Circle cx="15" cy="18" r="4.2" fill={accent} opacity={patternOpacity} />
                  <Circle cx="10" cy="12" r="2" fill={accent} opacity={patternOpacity} />
                  <Circle cx="15" cy="10" r="2" fill={accent} opacity={patternOpacity} />
                  <Circle cx="20" cy="12" r="2" fill={accent} opacity={patternOpacity} />

                  <Circle cx="38" cy="40" r="3.4" fill={accent} opacity={patternOpacity * 0.78} />
                  <Circle cx="34" cy="35" r="1.6" fill={accent} opacity={patternOpacity * 0.78} />
                  <Circle cx="38" cy="33.5" r="1.6" fill={accent} opacity={patternOpacity * 0.78} />
                  <Circle cx="42" cy="35" r="1.6" fill={accent} opacity={patternOpacity * 0.78} />
                </Pattern>
              )}

              {texture === 'burbujas' && (
                <Pattern id={texPatternId} width="54" height="54" patternUnits="userSpaceOnUse">
                  <Circle cx="16" cy="16" r="8" fill="none" stroke={accent} strokeWidth="1.3" opacity={patternOpacity} />
                  <Circle cx="13" cy="13" r="1.6" fill={accent} opacity={patternOpacity * 0.9} />
                  <Circle cx="40" cy="36" r="5.5" fill="none" stroke={accent} strokeWidth="1.1" opacity={patternOpacity * 0.85} />
                  <Circle cx="38" cy="34" r="1.1" fill={accent} opacity={patternOpacity * 0.8} />
                  <Circle cx="42" cy="12" r="3" fill="none" stroke={accent} strokeWidth="1" opacity={patternOpacity * 0.75} />
                </Pattern>
              )}

              {texture === 'rayos' && (
                <Pattern id={texPatternId} width="48" height="48" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 16 6 L 9 18 L 15 18 L 12 28 L 22 15 L 16 15 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.95}
                  />
                  <Path
                    d="M 38 26 L 33 35 L 37.5 35 L 35 43 L 43 33 L 38.5 33 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.75}
                  />
                </Pattern>
              )}

              {texture === 'notas' && (
                <Pattern id={texPatternId} width="54" height="54" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 15 22 L 15 10 L 25 8 L 25 20"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.6"
                    opacity={patternOpacity}
                  />
                  <Circle cx="13" cy="22.5" r="2.6" fill={accent} opacity={patternOpacity} />
                  <Circle cx="23" cy="20.5" r="2.6" fill={accent} opacity={patternOpacity} />

                  <Path
                    d="M 41 44 L 41 34 L 46 36"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.5"
                    opacity={patternOpacity * 0.82}
                  />
                  <Circle cx="39" cy="44.5" r="2.3" fill={accent} opacity={patternOpacity * 0.82} />
                </Pattern>
              )}

              {texture === 'panal' && (
                <Pattern id={texPatternId} width="36" height="32" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 9 1 L 27 1 L 35 16 L 27 31 L 9 31 L 1 16 Z"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.1"
                    opacity={patternOpacity}
                  />
                </Pattern>
              )}

              {texture === 'zigzag' && (
                <Pattern id={texPatternId} width="36" height="22" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 0 14 L 9 5 L 18 14 L 27 5 L 36 14"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.5"
                    opacity={patternOpacity}
                  />
                </Pattern>
              )}

              {texture === 'rayas' && (
                <Pattern id={texPatternId} width="20" height="20" patternUnits="userSpaceOnUse">
                  <Line x1="0" y1="20" x2="20" y2="0" stroke={accent} strokeWidth="1.6" opacity={patternOpacity * 0.85} />
                  <Line x1="-10" y1="10" x2="10" y2="-10" stroke={accent} strokeWidth="1.6" opacity={patternOpacity * 0.85} />
                  <Line x1="10" y1="30" x2="30" y2="10" stroke={accent} strokeWidth="1.6" opacity={patternOpacity * 0.85} />
                </Pattern>
              )}

              {texture === 'cuadros' && (
                <Pattern id={texPatternId} width="32" height="32" patternUnits="userSpaceOnUse">
                  <Rect x="0" y="0" width="16" height="16" fill={accent} opacity={patternOpacity * 0.45} />
                  <Rect x="16" y="16" width="16" height="16" fill={accent} opacity={patternOpacity * 0.45} />
                </Pattern>
              )}

              {texture === 'espirales' && (
                <Pattern id={texPatternId} width="46" height="46" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 16 16 C 16 13, 20 13, 20 16 C 20 20, 13 21, 12 16 C 11 10, 21 8, 24 14"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.3"
                    strokeLinecap="round"
                    opacity={patternOpacity}
                  />
                  <Path
                    d="M 36 36 C 36 34, 39 34, 39 36 C 39 39, 34 40, 33 36 C 32 32, 40 30, 42 35"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    opacity={patternOpacity * 0.78}
                  />
                </Pattern>
              )}

              {texture === 'destellos' && (
                <Pattern id={texPatternId} width="40" height="40" patternUnits="userSpaceOnUse">
                  <Line x1="12" y1="6" x2="12" y2="18" stroke={accent} strokeWidth="1.4" strokeLinecap="round" opacity={patternOpacity * 1.1} />
                  <Line x1="6" y1="12" x2="18" y2="12" stroke={accent} strokeWidth="1.4" strokeLinecap="round" opacity={patternOpacity * 1.1} />
                  <Line x1="31" y1="26" x2="31" y2="34" stroke={accent} strokeWidth="1.2" strokeLinecap="round" opacity={patternOpacity * 0.85} />
                  <Line x1="27" y1="30" x2="35" y2="30" stroke={accent} strokeWidth="1.2" strokeLinecap="round" opacity={patternOpacity * 0.85} />
                  <Circle cx="30" cy="10" r="1.4" fill={accent} opacity={patternOpacity * 0.8} />
                  <Circle cx="10" cy="31" r="1.2" fill={accent} opacity={patternOpacity * 0.75} />
                </Pattern>
              )}

              {texture === 'puntos' && (
                <Pattern id={texPatternId} width="24" height="24" patternUnits="userSpaceOnUse">
                  <Circle cx="6" cy="6" r="2" fill={accent} opacity={patternOpacity} />
                  <Circle cx="18" cy="18" r="1.5" fill={accent} opacity={patternOpacity * 0.75} />
                </Pattern>
              )}

              {texture === 'cuadricula' && (
                <Pattern id={texPatternId} width="28" height="28" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 28 0 L 0 0 0 28"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1"
                    opacity={patternOpacity}
                  />
                </Pattern>
              )}

              {texture === 'ondas' && (
                <Pattern id={texPatternId} width="60" height="32" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 0 16 Q 15 4 30 16 T 60 16"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.6"
                    opacity={patternOpacity}
                  />
                  <Path
                    d="M 0 28 Q 15 16 30 28 T 60 28"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1"
                    opacity={patternOpacity * 0.6}
                  />
                </Pattern>
              )}

              {texture === 'botanica' && (
                <Pattern id={texPatternId} width="56" height="56" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 14 26 Q 14 12 26 12 Q 26 26 14 26 Z"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.4"
                    opacity={patternOpacity}
                  />
                  <Line
                    x1="14"
                    y1="26"
                    x2="24"
                    y2="14"
                    stroke={accent}
                    strokeWidth="1"
                    opacity={patternOpacity * 0.8}
                  />
                  <Path
                    d="M 42 46 Q 42 35 51 35 Q 51 46 42 46 Z"
                    fill={accent}
                    opacity={patternOpacity * 0.55}
                  />
                </Pattern>
              )}

              {texture === 'marmol' && (
                <Pattern id={texPatternId} width="120" height="120" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 0 28 C 28 18, 42 48, 72 34 S 106 58, 120 44"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.5"
                    opacity={patternOpacity}
                  />
                  <Path
                    d="M 0 88 C 35 72, 64 108, 96 86 S 112 96, 120 92"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1"
                    opacity={patternOpacity * 0.7}
                  />
                  <Path
                    d="M 22 0 C 30 40, 12 72, 26 120"
                    fill="none"
                    stroke={accent}
                    strokeWidth="0.9"
                    opacity={patternOpacity * 0.55}
                  />
                </Pattern>
              )}

              {texture === 'papel_lino' && (
                <Pattern id={texPatternId} width="16" height="16" patternUnits="userSpaceOnUse">
                  <Line x1="0" y1="4" x2="16" y2="4" stroke={accent} strokeWidth="0.8" opacity={patternOpacity} />
                  <Line x1="0" y1="12" x2="16" y2="12" stroke={accent} strokeWidth="0.6" opacity={patternOpacity * 0.7} />
                  <Line x1="6" y1="0" x2="6" y2="16" stroke={accent} strokeWidth="0.7" opacity={patternOpacity * 0.8} />
                  <Line x1="14" y1="0" x2="14" y2="16" stroke={accent} strokeWidth="0.5" opacity={patternOpacity * 0.55} />
                </Pattern>
              )}

              {texture === 'confeti' && (
                <Pattern id={texPatternId} width="54" height="54" patternUnits="userSpaceOnUse">
                  <Rect x="8" y="10" width="6" height="3" rx="1.5" fill={accent} opacity={patternOpacity * 1.1} transform="rotate(25 11 11.5)" />
                  <Circle cx="36" cy="14" r="2.2" fill={accent} opacity={patternOpacity * 0.9} />
                  <Rect x="24" y="34" width="6" height="3" rx="1.5" fill={accent} opacity={patternOpacity} transform="rotate(-30 27 35.5)" />
                  <Circle cx="46" cy="42" r="1.8" fill={accent} opacity={patternOpacity * 0.8} />
                  <Path d="M 10 42 L 14 38 L 16 44 Z" fill={accent} opacity={patternOpacity * 0.85} />
                </Pattern>
              )}

              {texture === 'rombos' && (
                <Pattern id={texPatternId} width="36" height="36" patternUnits="userSpaceOnUse">
                  <Path
                    d="M 18 2 L 34 18 L 18 34 L 2 18 Z"
                    fill="none"
                    stroke={accent}
                    strokeWidth="1.1"
                    opacity={patternOpacity}
                  />
                  <Circle cx="18" cy="18" r="1.5" fill={accent} opacity={patternOpacity * 0.8} />
                </Pattern>
              )}
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${texPatternId})`} />
          </Svg>
        )}
      </View>
    );
  },
);

ThemeBackdrop.displayName = 'ThemeBackdrop';
