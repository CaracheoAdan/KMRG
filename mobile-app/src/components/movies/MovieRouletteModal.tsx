import React from 'react';
import { Image, Modal, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { optimizePosterUrl } from '../../services/movieCatalogService';
import type { ThemePalette } from '../../theme/designSystem';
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
      <Modal
        visible={Boolean(rouletteMovie)}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={styles.modalOverlay}>
          {rouletteMovie && (
            <View
              style={[
                styles.rouletteModalCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rouletteModalTopBar}>
                <View style={[styles.rouletteEyebrowPill, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="shuffle" size={13} color={colors.primary} />
                  <Text style={[styles.rouletteEyebrowText, { color: colors.primary }]}>
                    FUNCIÓN ELEGIDA AL AZAR
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={22} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={{ alignItems: 'center', marginTop: 8 }}>
                {rouletteMovie.posterUrl ? (
                  <Image
                    source={{ uri: optimizePosterUrl(rouletteMovie.posterUrl) }}
                    style={styles.roulettePosterLarge}
                    resizeMode="cover"
                  />
                ) : (
                  <LinearGradient
                    colors={[colors.primaryLight, colors.surfaceAlt]}
                    style={styles.roulettePosterLarge}
                  >
                    <View
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 12,
                      }}
                    >
                      <Ionicons name="film" size={42} color={colors.primary} />
                    </View>
                  </LinearGradient>
                )}

                <Text
                  style={[styles.rouletteMovieTitle, { color: colors.text }]}
                  numberOfLines={2}
                >
                  {rouletteMovie.title}
                </Text>

                <View style={styles.rouletteMetaRow}>
                  <View style={[styles.genreBadge, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.genreBadgeText, { color: colors.primary }]}>
                      {rouletteMovie.genre}
                    </Text>
                  </View>
                  {rouletteMovie.year ? (
                    <Text style={[styles.rouletteMetaText, { color: colors.textSecondary }]}>
                      {rouletteMovie.year}
                    </Text>
                  ) : null}
                  <Text style={[styles.rouletteMetaText, { color: colors.textMuted }]}>
                    • De {getDisplayName(rouletteMovie.addedBy)}
                  </Text>
                </View>

                {rouletteMovie.synopsis ? (
                  <View
                    style={[
                      styles.synopsisBox,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        marginTop: 12,
                        width: '100%',
                      },
                    ]}
                  >
                    <Text
                      style={[styles.synopsisText, { color: colors.textSecondary }]}
                      numberOfLines={4}
                    >
                      {rouletteMovie.synopsis}
                    </Text>
                  </View>
                ) : null}
              </View>

              <TouchableOpacity
                onPress={() => onWatchAndRate(rouletteMovie)}
                style={[styles.modalPrimaryBtn, { backgroundColor: colors.primary, marginTop: 16 }]}
              >
                <Ionicons name="star" size={17} color={colors.primaryOn} />
                <Text style={[styles.modalPrimaryBtnText, { color: colors.primaryOn }]}>
                  ¡Ver y Calificar!
                </Text>
              </TouchableOpacity>

              <View style={styles.rouletteSecondaryRow}>
                {canSpinAgain && (
                  <TouchableOpacity
                    onPress={onSpinAgain}
                    style={[
                      styles.modalSecondaryBtn,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        flex: 1,
                      },
                    ]}
                  >
                    <Ionicons name="shuffle" size={16} color={colors.text} />
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.text }]}>
                      Girar otra vez
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={onClose}
                  style={[
                    styles.modalSecondaryBtn,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.modalSecondaryBtnText, { color: colors.textSecondary }]}>
                    Cerrar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>
    );
  },
);
