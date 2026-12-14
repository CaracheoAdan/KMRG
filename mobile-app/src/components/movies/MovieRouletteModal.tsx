import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Badge } from '../ui/Chip';
import { PrimaryButton } from '../ui/Kit';
import { optimizePosterUrl } from '../../services/movieCatalogService';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import { triggerSoftSuccess } from '../../utils/haptics';
import type { MovieItem, UserProfile } from '../../types';

export interface MovieRouletteModalProps {
  rouletteMovie: MovieItem | null;
  onClose: () => void;
  onWatchAndRate: (movie: MovieItem) => void;
  onSpinAgain: () => void;
  canSpinAgain: boolean;
  getDisplayName: (role: UserProfile) => string;
  colors: ThemePalette;
  styles: Record<string, any>;
}

export const MovieRouletteModal: React.FC<MovieRouletteModalProps> = React.memo(
  ({
    rouletteMovie,
    onClose,
    onWatchAndRate,
    onSpinAgain,
    canSpinAgain,
    getDisplayName,
    colors,
    styles,
  }) => {
    return (
      <BottomSheet
        visible={Boolean(rouletteMovie)}
        onClose={onClose}
        title="Función Elegida"
        subtitle="La ruleta eligió su película para hoy"
        icon="shuffle"
        maxHeightRatio={0.86}
      >
        {rouletteMovie ? (
          <View style={localStyles.content}>
            <Badge
              tone="accent"
              icon="sparkles"
              label="FUNCIÓN AL AZAR"
              numeric={false}
            />

            {rouletteMovie.posterUrl ? (
              <Image
                source={{ uri: optimizePosterUrl(rouletteMovie.posterUrl) }}
                style={styles.roulettePosterLarge}
                resizeMode="cover"
              />
            ) : (
              <LinearGradient
                colors={[colors.accentSoft, colors.surfaceAlt]}
                style={[styles.roulettePosterLarge, localStyles.fallbackPoster]}
              >
                <Ionicons name="film" size={42} color={colors.primary} />
              </LinearGradient>
            )}

            <Text
              style={[
                localStyles.title,
                { color: colors.text, fontFamily: FONT_FAMILY.display },
              ]}
              numberOfLines={2}
            >
              {rouletteMovie.title}
            </Text>

            <View style={localStyles.metaRow}>
              <Badge tone="accent" label={rouletteMovie.genre} numeric={false} />
              {rouletteMovie.year ? (
                <Text style={[TYPE_SCALE.caption, TYPE_SCALE.numeric, { color: colors.textSecondary }]}>
                  {rouletteMovie.year}
                </Text>
              ) : null}
              <Text style={[TYPE_SCALE.caption, { color: colors.textMuted }]}>
                · De {getDisplayName(rouletteMovie.addedBy)}
              </Text>
            </View>

            {rouletteMovie.synopsis ? (
              <View
                style={[
                  localStyles.synopsisBox,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Text
                  style={[TYPE_SCALE.caption, { color: colors.textSecondary, lineHeight: 18 }]}
                  numberOfLines={4}
                >
                  {rouletteMovie.synopsis}
                </Text>
              </View>
            ) : null}

            <PrimaryButton
              icon="star"
              label="¡Ver y Calificar!"
              onPress={() => {
                triggerSoftSuccess();
                onWatchAndRate(rouletteMovie);
              }}
              style={{ width: '100%', marginTop: SPACE[1] }}
            />

            <View style={localStyles.secondaryRow}>
              {canSpinAgain ? (
                <PrimaryButton
                  variant="secondary"
                  size="sm"
                  icon="shuffle"
                  label="Girar otra vez"
                  onPress={onSpinAgain}
                  style={{ flex: 1 }}
                />
              ) : null}
              <PrimaryButton
                variant="ghost"
                size="sm"
                label="Cerrar"
                onPress={onClose}
                style={{ flex: canSpinAgain ? 0 : 1 }}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  content: {
    alignItems: 'center',
    gap: SPACE[3],
  },
  fallbackPoster: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  synopsisBox: {
    width: '100%',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACE[3],
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    width: '100%',
  },
});
