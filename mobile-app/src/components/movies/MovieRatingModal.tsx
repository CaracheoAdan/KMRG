import React, { useRef } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { AvatarCircle } from '../ui/Kit';
import { formatDisplayDate } from '../../services/StorageService';
import { optimizePosterUrl } from '../../services/movieCatalogService';
import type { ThemePalette } from '../../theme/designSystem';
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
    const rateMovieScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    return (
      <Modal
        visible={Boolean(selectedMovie)}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                maxHeight: '90%',
              },
            ]}
          >
            {selectedMovie && (
              <ScrollView
                ref={rateMovieScrollRef}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.modalHeader}>
                  {selectedMovie.posterUrl ? (
                    <Image
                      source={{ uri: optimizePosterUrl(selectedMovie.posterUrl) }}
                      style={styles.modalPosterThumb}
                      resizeMode="cover"
                      resizeMethod="resize"
                    />
                  ) : (
                    <LinearGradient
                      colors={[colors.primaryLight, colors.surfaceAlt]}
                      style={[
                        styles.modalPosterThumb,
                        { alignItems: 'center', justifyContent: 'center' },
                      ]}
                    >
                      <Ionicons name="film" size={26} color={colors.primary} />
                    </LinearGradient>
                  )}
                  <View style={{ flex: 1 }}>
                    <View style={styles.modalMetaBadgesRow}>
                      <View style={[styles.genreBadge, { backgroundColor: colors.primaryLight }]}>
                        <Text style={[styles.genreBadgeText, { color: colors.primary }]}>
                          {selectedMovie.genre}
                        </Text>
                      </View>
                      {selectedMovie.year ? (
                        <Text style={[styles.modalYearTag, { color: colors.textMuted }]}>
                          {selectedMovie.year}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={2}>
                      {selectedMovie.title}
                    </Text>
                    {selectedMovie.director ? (
                      <Text
                        style={[styles.modalDirectorText, { color: colors.textMuted }]}
                        numberOfLines={1}
                      >
                        Dir. {selectedMovie.director}
                      </Text>
                    ) : null}
                    <View style={styles.modalProposerRow}>
                      <AvatarCircle
                        uri={getAvatarUri(selectedMovie.addedBy)}
                        name={getDisplayName(selectedMovie.addedBy)}
                        size={16}
                        bgColor={colors.primaryLight}
                        textColor={colors.primary}
                      />
                      <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                        Propuesta por {getDisplayName(selectedMovie.addedBy)}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={onClose}
                    style={[styles.modalCloseBtn, { backgroundColor: colors.surfaceAlt }]}
                  >
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {selectedMovie.synopsis ? (
                  <View
                    style={[
                      styles.synopsisBox,
                      { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.synopsisLabel, { color: colors.textMuted }]}>SINOPSIS</Text>
                    <Text style={[styles.synopsisText, { color: colors.textSecondary }]}>
                      {selectedMovie.synopsis}
                    </Text>
                  </View>
                ) : null}

                {selectedMovie.watchedDate ? (
                  <View style={styles.modalWatchedDateBanner}>
                    <Ionicons name="calendar-outline" size={13} color={colors.primary} />
                    <Text style={[styles.modalWatchedDateText, { color: colors.textSecondary }]}>
                      Vista juntos el {formatDisplayDate(selectedMovie.watchedDate)}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.modalRatingsContainer}>
                  <View
                    style={[
                      styles.partnerRatingCard,
                      {
                        backgroundColor: isDark ? 'rgba(219, 39, 119, 0.12)' : '#fdf2f8',
                        borderColor: isDark ? 'rgba(244, 114, 182, 0.25)' : '#fbcfe8',
                      },
                    ]}
                  >
                    <View style={styles.partnerRatingHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <AvatarCircle
                          uri={getAvatarUri('Karla')}
                          name={getDisplayName('Karla')}
                          size={24}
                          bgColor="#fbcfe8"
                          textColor="#be185d"
                        />
                        <Text style={[styles.partnerRatingName, { color: colors.text }]}>
                          {getDisplayName('Karla')}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.partnerRatingValue,
                          { color: isDark ? '#f472b6' : '#be185d' },
                        ]}
                      >
                        {tempRatingKarla}/5 ★
                      </Text>
                    </View>
                    <View style={styles.starsPickerRow}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <TouchableOpacity key={star} onPress={() => setTempRatingKarla(star)}>
                          <Ionicons
                            name={star <= tempRatingKarla ? 'star' : 'star-outline'}
                            size={28}
                            color={isDark ? '#f472b6' : '#db2777'}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>

                  <View
                    style={[
                      styles.partnerRatingCard,
                      {
                        backgroundColor: isDark ? 'rgba(2, 132, 199, 0.12)' : '#f0f9ff',
                        borderColor: isDark ? 'rgba(56, 189, 248, 0.25)' : '#bae6fd',
                      },
                    ]}
                  >
                    <View style={styles.partnerRatingHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <AvatarCircle
                          uri={getAvatarUri('Javier')}
                          name={getDisplayName('Javier')}
                          size={24}
                          bgColor="#bae6fd"
                          textColor="#0369a1"
                        />
                        <Text style={[styles.partnerRatingName, { color: colors.text }]}>
                          {getDisplayName('Javier')}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.partnerRatingValue,
                          { color: isDark ? '#38bdf8' : '#0369a1' },
                        ]}
                      >
                        {tempRatingJavier}/5 ★
                      </Text>
                    </View>
                    <View style={styles.starsPickerRow}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <TouchableOpacity key={star} onPress={() => setTempRatingJavier(star)}>
                          <Ionicons
                            name={star <= tempRatingJavier ? 'star' : 'star-outline'}
                            size={28}
                            color={isDark ? '#38bdf8' : '#0284c7'}
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <View
                  style={[
                    styles.modalLiveAvgBanner,
                    {
                      backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#fef3c7',
                      borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#fcd34d',
                    },
                  ]}
                >
                  <Ionicons name="star" size={15} color="#f59e0b" />
                  <Text
                    style={[styles.modalLiveAvgText, { color: isDark ? '#fbbf24' : '#b45309' }]}
                  >
                    Calificación de pareja: {((tempRatingKarla + tempRatingJavier) / 2).toFixed(1)}{' '}
                    ★
                  </Text>
                </View>

                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                  Nuestra reseña o momento favorito
                </Text>
                <TextInput
                  value={tempNotes}
                  onChangeText={setTempNotes}
                  onFocus={() =>
                    setTimeout(
                      () => rateMovieScrollRef.current?.scrollToEnd({ animated: true }),
                      180,
                    )
                  }
                  placeholder="¿Qué les pareció o cómo la pasaron viéndola?"
                  placeholderTextColor={colors.textMuted}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: colors.surfaceAlt,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />

                <TouchableOpacity
                  onPress={() => void onSaveRating()}
                  style={[styles.modalPrimaryBtn, { backgroundColor: colors.primary }]}
                >
                  <Ionicons name="checkmark-circle" size={18} color={colors.primaryOn} />
                  <Text style={[styles.modalPrimaryBtnText, { color: colors.primaryOn }]}>
                    Guardar Reseña
                  </Text>
                </TouchableOpacity>

                <View style={styles.modalFooterActions}>
                  {selectedMovie.watched && (
                    <TouchableOpacity
                      onPress={() => onRemoveReview(selectedMovie)}
                      style={[
                        styles.modalSecondaryBtn,
                        {
                          backgroundColor: isDark ? 'rgba(225, 29, 72, 0.14)' : '#fff1f2',
                          borderColor: isDark ? 'rgba(225, 29, 72, 0.3)' : '#fecdd3',
                          flex: 1,
                        },
                      ]}
                    >
                      <Ionicons name="arrow-undo-outline" size={15} color="#e11d48" />
                      <Text style={[styles.modalSecondaryBtnText, { color: '#e11d48' }]}>
                        Volver a Por Ver
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => onDeleteMovie(selectedMovie)}
                    style={[
                      styles.modalSecondaryBtn,
                      {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                        flex: selectedMovie.watched ? 0 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                    <Text style={[styles.modalSecondaryBtnText, { color: colors.textSecondary }]}>
                      Eliminar
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
