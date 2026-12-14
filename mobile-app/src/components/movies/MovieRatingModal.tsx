import React from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Badge } from '../ui/Chip';
import { AvatarCircle, PressableScale, PrimaryButton } from '../ui/Kit';
import { formatDisplayDate } from '../../services/StorageService';
import { optimizePosterUrl } from '../../services/movieCatalogService';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import { triggerSelection, triggerSoftSuccess } from '../../utils/haptics';
import type { MovieItem, UserProfile } from '../../types';

export interface MovieRatingModalProps {
  selectedMovie: MovieItem | null;
  onClose: () => void;
  tempRatingKarla: number;
  setTempRatingKarla: (v: number) => void;
  tempRatingJavier: number;
  setTempRatingJavier: (v: number) => void;
  tempNotes: string;
  setTempNotes: (v: string) => void;
  onSaveRating: () => Promise<void>;
  onRemoveReview: (movie: MovieItem) => void;
  onDeleteMovie: (movie: MovieItem) => void;
  getDisplayName: (role: UserProfile) => string;
  getAvatarUri: (role: UserProfile) => string | null;
  colors: ThemePalette;
  isDark: boolean;
  styles: Record<string, any>;
}

export const MovieRatingModal: React.FC<MovieRatingModalProps> = React.memo(
  ({
    selectedMovie,
    onClose,
    tempRatingKarla,
    setTempRatingKarla,
    tempRatingJavier,
    setTempRatingJavier,
    tempNotes,
    setTempNotes,
    onSaveRating,
    onRemoveReview,
    onDeleteMovie,
    getDisplayName,
    getAvatarUri,
    colors,
    isDark,
    styles,
  }) => {
    const avg = ((tempRatingKarla + tempRatingJavier) / 2).toFixed(1);

    return (
      <BottomSheet
        visible={Boolean(selectedMovie)}
        onClose={onClose}
        title={selectedMovie?.title || 'Calificar Película'}
        subtitle={
          selectedMovie
            ? `Propuesta por ${getDisplayName(selectedMovie.addedBy)}`
            : undefined
        }
        icon="film"
        maxHeightRatio={0.92}
      >
        {selectedMovie ? (
          <View style={localStyles.wrap}>
            <View style={localStyles.movieTopRow}>
              {selectedMovie.posterUrl ? (
                <Image
                  source={{ uri: optimizePosterUrl(selectedMovie.posterUrl) }}
                  style={styles.modalPosterThumb}
                  resizeMode="cover"
                  resizeMethod="resize"
                />
              ) : (
                <LinearGradient
                  colors={[colors.accentSoft, colors.surfaceAlt]}
                  style={[
                    styles.modalPosterThumb,
                    { alignItems: 'center', justifyContent: 'center' },
                  ]}
                >
                  <Ionicons name="film" size={26} color={colors.primary} />
                </LinearGradient>
              )}

              <View style={localStyles.movieMetaCol}>
                <View style={localStyles.badgesRow}>
                  <Badge tone="accent" label={selectedMovie.genre} numeric={false} />
                  {selectedMovie.year ? (
                    <Badge tone="neutral" label={`${selectedMovie.year}`} numeric />
                  ) : null}
                </View>

                {selectedMovie.director ? (
                  <Text
                    style={[TYPE_SCALE.caption, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    Dir. {selectedMovie.director}
                  </Text>
                ) : null}

                <View style={localStyles.proposerRow}>
                  <AvatarCircle
                    uri={getAvatarUri(selectedMovie.addedBy)}
                    name={getDisplayName(selectedMovie.addedBy)}
                    size={18}
                    bgColor={colors.accentSoft}
                    textColor={colors.primary}
                  />
                  <Text
                    style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    Propuesta por {getDisplayName(selectedMovie.addedBy)}
                  </Text>
                </View>

                {selectedMovie.watchedDate ? (
                  <View style={localStyles.watchedRow}>
                    <Ionicons name="calendar-outline" size={13} color={colors.primary} />
                    <Text style={[TYPE_SCALE.caption, TYPE_SCALE.numeric, { color: colors.textSecondary }]}>
                      Vista el {formatDisplayDate(selectedMovie.watchedDate)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {selectedMovie.synopsis ? (
              <View
                style={[
                  localStyles.synopsisBox,
                  { backgroundColor: colors.surfaceAlt, borderColor: colors.hairline },
                ]}
              >
                <Text style={[TYPE_SCALE.overline, { color: colors.textMuted }]}>
                  Sinopsis
                </Text>
                <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary, lineHeight: 18 }]}>
                  {selectedMovie.synopsis}
                </Text>
              </View>
            ) : null}

            <View style={localStyles.ratingsGrid}>
              <View
                style={[
                  localStyles.partnerCard,
                  {
                    backgroundColor: isDark ? 'rgba(194, 65, 91, 0.12)' : '#FDF1F4',
                    borderColor: isDark ? 'rgba(244, 114, 182, 0.25)' : 'rgba(194, 65, 91, 0.2)',
                  },
                ]}
              >
                <View style={styles.partnerRatingHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AvatarCircle
                      uri={getAvatarUri('Karla')}
                      name={getDisplayName('Karla')}
                      size={24}
                      bgColor="#F7E3E6"
                      textColor="#9F2B44"
                    />
                    <Text style={[styles.partnerRatingName, { color: colors.text }]}>
                      {getDisplayName('Karla')}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.partnerRatingValue,
                      TYPE_SCALE.numeric,
                      { color: isDark ? '#F9A8B8' : '#9F2B44' },
                    ]}
                  >
                    {tempRatingKarla}/5 ★
                  </Text>
                </View>
                <View style={styles.starsPickerRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <PressableScale
                      key={star}
                      onPress={() => {
                        triggerSelection();
                        setTempRatingKarla(star);
                      }}
                      hitSlop={6}
                    >
                      <Ionicons
                        name={star <= tempRatingKarla ? 'star' : 'star-outline'}
                        size={28}
                        color={isDark ? '#F9A8B8' : '#C2415B'}
                      />
                    </PressableScale>
                  ))}
                </View>
              </View>

              <View
                style={[
                  localStyles.partnerCard,
                  {
                    backgroundColor: isDark ? 'rgba(75, 123, 156, 0.14)' : '#EFF5F9',
                    borderColor: isDark ? 'rgba(147, 197, 230, 0.25)' : 'rgba(75, 123, 156, 0.22)',
                  },
                ]}
              >
                <View style={styles.partnerRatingHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AvatarCircle
                      uri={getAvatarUri('Javier')}
                      name={getDisplayName('Javier')}
                      size={24}
                      bgColor="#DCEAF3"
                      textColor="#355E7A"
                    />
                    <Text style={[styles.partnerRatingName, { color: colors.text }]}>
                      {getDisplayName('Javier')}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.partnerRatingValue,
                      TYPE_SCALE.numeric,
                      { color: isDark ? '#93C5E6' : '#355E7A' },
                    ]}
                  >
                    {tempRatingJavier}/5 ★
                  </Text>
                </View>
                <View style={styles.starsPickerRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <PressableScale
                      key={star}
                      onPress={() => {
                        triggerSelection();
                        setTempRatingJavier(star);
                      }}
                      hitSlop={6}
                    >
                      <Ionicons
                        name={star <= tempRatingJavier ? 'star' : 'star-outline'}
                        size={28}
                        color={isDark ? '#93C5E6' : '#4B7B9C'}
                      />
                    </PressableScale>
                  ))}
                </View>
              </View>
            </View>

            <View
              style={[
                localStyles.avgBanner,
                {
                  backgroundColor: isDark ? 'rgba(217, 137, 91, 0.16)' : '#FDF4E7',
                  borderColor: `${colors.warning}38`,
                },
              ]}
            >
              <Ionicons name="star" size={15} color={colors.warning} />
              <Text
                style={[
                  TYPE_SCALE.callout,
                  TYPE_SCALE.numeric,
                  { color: colors.warning, fontFamily: FONT_FAMILY.sansSemi },
                ]}
              >
                Calificación de pareja: {avg} ★
              </Text>
            </View>

            <View style={localStyles.notesBlock}>
              <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
                Nuestra reseña o momento favorito
              </Text>
              <TextInput
                value={tempNotes}
                onChangeText={setTempNotes}
                placeholder="¿Qué les pareció o cómo la pasaron viéndola?"
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={[
                  localStyles.notesInput,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.hairline,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <PrimaryButton
              icon="checkmark-circle"
              label="Guardar Reseña"
              onPress={() => {
                triggerSoftSuccess();
                void onSaveRating();
              }}
            />

            <View style={localStyles.footerActions}>
              {selectedMovie.watched ? (
                <PrimaryButton
                  variant="danger"
                  size="sm"
                  icon="arrow-undo-outline"
                  label="Volver a Por Ver"
                  onPress={() => onRemoveReview(selectedMovie)}
                  style={{ flex: 1 }}
                />
              ) : null}
              <PrimaryButton
                variant="secondary"
                size="sm"
                icon="trash-outline"
                label="Eliminar"
                onPress={() => onDeleteMovie(selectedMovie)}
                style={{ flex: selectedMovie.watched ? 0 : 1 }}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  wrap: {
    gap: SPACE[3],
  },
  movieTopRow: {
    flexDirection: 'row',
    gap: SPACE[3],
    alignItems: 'center',
  },
  movieMetaCol: {
    flex: 1,
    gap: 5,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  proposerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  watchedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  synopsisBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACE[3],
    gap: 4,
  },
  ratingsGrid: {
    gap: SPACE[2],
  },
  partnerCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: SPACE[3],
    gap: SPACE[2],
  },
  avgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: SPACE[2],
    paddingHorizontal: SPACE[3],
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  notesBlock: {
    gap: SPACE[1],
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: FONT_FAMILY.sans,
    minHeight: 80,
  },
  footerActions: {
    flexDirection: 'row',
    gap: SPACE[2],
  },
});
