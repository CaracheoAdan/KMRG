import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
  type ThemePalette,
} from '../theme/designSystem';
import { triggerSelection } from '../utils/haptics';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Platform,
  KeyboardAvoidingView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../components/ui/Icon';
import { PressableScale, EmptyState } from '../components/ui/Kit';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import { AppHeader } from '../components/AppHeader';
import { PochitoBear } from '../components/PochitoBear';
import { MovieMatchModal } from '../components/MovieMatchModal';
import { MovieRouletteModal } from '../components/movies/MovieRouletteModal';
import { MovieRatingModal } from '../components/movies/MovieRatingModal';
import { MovieItem, BucketItem, MoviesAndPlansState, PetAccessoryType } from '../types';
import {
  getMoviesState,
  saveMoviesState,
  DEFAULT_MOVIES_STATE,
  mergeMoviesStates,
  getHomeState,
  subscribeHomeState,
  DEFAULT_HOME_STATE,
} from '../services/CoupleSyncService';
import { toLocalDateString, formatDisplayDate } from '../services/StorageService';
import {
  BUCKET_IDEAS,
  CatalogMovieResult,
  getDreamVisual,
  getMovieCreatedTs,
  getMovieNumericAvg,
  getMovieWatchedDateKey,
  optimizePosterUrl,
  searchMovieCatalog,
} from '../services/movieCatalogService';
import {
  subscribeRealtimeCoupleStates,
  subscribeRealtimeInteractions,
} from '../services/RealtimeHub';
import { playGameSound } from '../services/gameSoundService';
import { notifyPartnerPushByProfile } from '../services/NotificationService';

const SERIF_FONT = FONT_FAMILY.displaySemi;

type SubTab = 'pending' | 'watched' | 'bucket' | 'roulette';
type MovieSortMode = 'recent' | 'oldest' | 'rating' | 'alpha';

interface MovieCardItemProps {
  movie: MovieItem;
  orderNumber?: number;
  colors: ThemePalette;
  isDark: boolean;
  styles: any;
  getDisplayName: (person: 'Javier' | 'Karla') => string;
  getAvatarUri: (person: 'Javier' | 'Karla') => string | null;
  onPressMovie: (movie: MovieItem) => void;
  onRemoveReview: (movie: MovieItem) => void;
  onDeleteMovie: (movie: MovieItem) => void;
}

const MiniAvatar: React.FC<{
  uri?: string | null;
  name: string;
  size?: number;
  bgColor: string;
  textColor: string;
}> = ({ uri, name, size = 16, bgColor, textColor }) => {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bgColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontSize: Math.max(8, Math.round(size * 0.54)), fontWeight: '800', color: textColor }}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
};

const MovieCardItem = React.memo<MovieCardItemProps>(
  ({ movie, orderNumber, colors, isDark, styles, getDisplayName, getAvatarUri, onPressMovie, onRemoveReview, onDeleteMovie }) => {
    const avg =
      movie.ratingJavier && movie.ratingKarla
        ? ((movie.ratingJavier + movie.ratingKarla) / 2).toFixed(1)
        : movie.ratingJavier
          ? movie.ratingJavier.toFixed(1)
          : movie.ratingKarla
            ? movie.ratingKarla.toFixed(1)
            : null;
    const thumbUri = optimizePosterUrl(movie.posterUrl);
    const proposerName = getDisplayName(movie.addedBy);
    const proposerAvatar = getAvatarUri(movie.addedBy);
    const karlaName = getDisplayName('Karla');
    const javierName = getDisplayName('Javier');
    const karlaAvatar = getAvatarUri('Karla');
    const javierAvatar = getAvatarUri('Javier');

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onPressMovie(movie)}
        style={[
          styles.movieCard,
          {
            backgroundColor: colors.surface,
            borderColor: movie.watched && avg
              ? (isDark ? 'rgba(245, 158, 11, 0.32)' : '#fde68a')
              : colors.border,
          },
        ]}
      >
        <View style={styles.movieCardTop}>
          <View style={styles.posterFrame}>
            {thumbUri ? (
              <Image
                source={{ uri: thumbUri }}
                style={styles.movieCardPoster}
                resizeMode="cover"
                resizeMethod="resize"
                fadeDuration={0}
              />
            ) : (
              <LinearGradient
                colors={[colors.primaryLight, colors.surfaceAlt]}
                style={styles.moviePosterPlaceholder}
              >
                <Ionicons name="film" size={24} color={colors.primary} />
                <Text
                  style={[styles.posterPlaceholderTitle, { color: colors.primary }]}
                  numberOfLines={2}
                >
                  {movie.title}
                </Text>
              </LinearGradient>
            )}
            {movie.year ? (
              <View style={styles.posterYearPill}>
                <Text style={styles.posterYearText}>{movie.year}</Text>
              </View>
            ) : null}
          </View>

          <View style={{ flex: 1, paddingRight: 4, justifyContent: 'space-between' }}>
            <View>
              <View style={styles.genreRow}>
                {orderNumber !== undefined && (
                  <View style={[styles.orderNumPill, { backgroundColor: colors.primary }]}>
                    <Text style={[styles.orderNumText, { color: colors.primaryOn }]}>
                      #{orderNumber}
                    </Text>
                  </View>
                )}
                <View style={[styles.genreBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text
                    style={[styles.genreBadgeText, { color: colors.primary }]}
                    numberOfLines={1}
                  >
                    {movie.genre}
                  </Text>
                </View>

                <View style={[styles.proposerChip, { backgroundColor: colors.surfaceAlt }]}>
                  <MiniAvatar
                    uri={proposerAvatar}
                    name={proposerName}
                    size={15}
                    bgColor={colors.primaryLight}
                    textColor={colors.primary}
                  />
                  <Text style={[styles.addedByText, { color: colors.textSecondary }]} numberOfLines={1}>
                    {proposerName}
                  </Text>
                </View>
              </View>

              <Text style={[styles.movieTitle, { color: colors.text }]} numberOfLines={2}>
                {movie.title}
              </Text>

              {movie.director ? (
                <Text style={[styles.movieDirectorText, { color: colors.textMuted }]} numberOfLines={1}>
                  Dir. {movie.director}
                </Text>
              ) : null}

              {movie.synopsis ? (
                <Text style={[styles.movieSynopsisPreview, { color: colors.textSecondary }]} numberOfLines={2}>
                  {movie.synopsis}
                </Text>
              ) : null}
            </View>

            {movie.watched && movie.watchedDate ? (
              <View style={styles.watchedDateRow}>
                <Ionicons name="calendar-outline" size={11} color={colors.textMuted} />
                <Text style={[styles.watchedDateText, { color: colors.textMuted }]}>
                  Vista el {formatDisplayDate(movie.watchedDate)}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.cardRightActions}>
            {movie.watched && avg ? (
              <View
                style={[
                  styles.avgBadge,
                  {
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#fef3c7',
                    borderColor: isDark ? 'rgba(245, 158, 11, 0.45)' : '#fcd34d',
                  },
                ]}
              >
                <Ionicons name="star" size={13} color="#f59e0b" />
                <Text style={[styles.avgBadgeText, { color: isDark ? '#fbbf24' : '#b45309' }]}>
                  {avg}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() => onPressMovie(movie)}
                style={[
                  styles.markWatchedBtn,
                  {
                    borderColor: colors.primary,
                    backgroundColor: colors.primaryLight,
                  },
                ]}
              >
                <Ionicons name="star" size={12} color={colors.primary} />
                <Text style={[styles.markWatchedText, { color: colors.primary }]}>
                  {movie.watched ? 'Editar' : 'Calificar'}
                </Text>
              </TouchableOpacity>
            )}

            <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
              {movie.watched && (
                <TouchableOpacity
                  onPress={() => onRemoveReview(movie)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    styles.cardIconActionBtn,
                    { backgroundColor: isDark ? 'rgba(225, 29, 72, 0.16)' : '#fff1f2' },
                  ]}
                >
                  <Ionicons name="arrow-undo-outline" size={14} color="#e11d48" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => onDeleteMovie(movie)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[styles.cardIconActionBtn, { backgroundColor: colors.surfaceAlt }]}
              >
                <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {(movie.watched || movie.notes) && (
          <View style={[styles.watchedReviewSection, { borderTopColor: colors.border }]}>
            {movie.watched && (movie.ratingKarla || movie.ratingJavier) ? (
              <View style={styles.movieRatingPillsRow}>
                {movie.ratingKarla ? (
                  <View
                    style={[
                      styles.miniRatingPill,
                      { backgroundColor: isDark ? 'rgba(219, 39, 119, 0.16)' : '#fdf2f8' },
                    ]}
                  >
                    <MiniAvatar
                      uri={karlaAvatar}
                      name={karlaName}
                      size={16}
                      bgColor={isDark ? 'rgba(244, 114, 182, 0.25)' : '#fbcfe8'}
                      textColor={isDark ? '#f472b6' : '#be185d'}
                    />
                    <Text style={[styles.miniRatingText, { color: isDark ? '#f472b6' : '#be185d' }]}>
                      {karlaName}: ★ {movie.ratingKarla}
                    </Text>
                  </View>
                ) : null}
                {movie.ratingJavier ? (
                  <View
                    style={[
                      styles.miniRatingPill,
                      { backgroundColor: isDark ? 'rgba(2, 132, 199, 0.16)' : '#f0f9ff' },
                    ]}
                  >
                    <MiniAvatar
                      uri={javierAvatar}
                      name={javierName}
                      size={16}
                      bgColor={isDark ? 'rgba(56, 189, 248, 0.25)' : '#bae6fd'}
                      textColor={isDark ? '#38bdf8' : '#0369a1'}
                    />
                    <Text style={[styles.miniRatingText, { color: isDark ? '#38bdf8' : '#0369a1' }]}>
                      {javierName}: ★ {movie.ratingJavier}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {movie.notes ? (
              <View
                style={[
                  styles.movieNotesQuoteBox,
                  { backgroundColor: colors.surfaceAlt, borderLeftColor: colors.primary },
                ]}
              >
                <Text style={[styles.movieNotesInline, { color: colors.textSecondary }]}>
                  “{movie.notes}”
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </TouchableOpacity>
    );
  }
);

export const MoviesScreen: React.FC = () => {
  const { colors, isDark, primaryColor } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);
  const { profile, getDisplayName, getAvatarUri } = useProfile();
  const currentProfile = profile || 'Karla';

  const [state, setState] = useState<MoviesAndPlansState>(DEFAULT_MOVIES_STATE);
  const [subTab, setSubTab] = useState<SubTab>('pending');
  const [movieSort, setMovieSort] = useState<MovieSortMode>('recent');
  const [movieViewMode, setMovieViewMode] = useState<'list' | 'carousel'>('list');
  const [bucketFilter, setBucketFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [rouletteMovie, setRouletteMovie] = useState<MovieItem | null>(null);

  // Paginación para evitar el scroll vertical
  const [moviePage, setMoviePage] = useState(0);
  const [bucketPage, setBucketPage] = useState(0);
  const tabsScrollRef = useRef<any>(null);
  const rouletteScrollRef = useRef<any>(null);
  const rateMovieScrollRef = useRef<any>(null);

  useEffect(() => {
    tabsScrollRef.current?.scrollTo({ x: 0, animated: false });
  }, []);

  // Entrada Rápida de Película con autocompletado en vivo mientras escribes
  const [quickTitle, setQuickTitle] = useState('');
  const [catalogResults, setCatalogResults] = useState<CatalogMovieResult[]>([]);
  const [isSearchingCatalog, setIsSearchingCatalog] = useState(false);

  // Modal calificar / ver detalle de película
  const [selectedMovie, setSelectedMovie] = useState<MovieItem | null>(null);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [tempRatingJavier, setTempRatingJavier] = useState<number>(5);
  const [tempRatingKarla, setTempRatingKarla] = useState<number>(5);
  const [tempNotes, setTempNotes] = useState('');

  // Nuevo sueño en Bucket List
  const [newBucketTitle, setNewBucketTitle] = useState('');
  const [showBucketIdeas, setShowBucketIdeas] = useState(false);

  // Ruleta de comida / cita
  const [newFoodOption, setNewFoodOption] = useState('');
  const [selectedFoodResult, setSelectedFoodResult] = useState<string | null>(null);
  const [isSpinning, setIsSpinning] = useState(false);
  const [petMeta, setPetMeta] = useState<{ name: string; accessory: PetAccessoryType }>({
    name: DEFAULT_HOME_STATE.couplePet?.name || 'Pochito',
    accessory: DEFAULT_HOME_STATE.couplePet?.accessory || 'none',
  });

  const loadData = useCallback(async () => {
    const loaded = await getMoviesState();
    setState(loaded);
  }, []);

  useEffect(() => {
    void loadData();
    void getHomeState().then((home) => {
      if (home?.couplePet) {
        setPetMeta({
          name: home.couplePet.name || 'Pochito',
          accessory: home.couplePet.accessory || 'none',
        });
      }
    });
    const unsubHome = subscribeHomeState((home) => {
      if (home?.couplePet) {
        setPetMeta({
          name: home.couplePet.name || 'Pochito',
          accessory: home.couplePet.accessory || 'none',
        });
      }
    });

    const handleIncomingMovies = (incoming: any, sender?: string) => {
      if (incoming && sender !== currentProfile) {
        setState((prev) => mergeMoviesStates(prev, incoming as MoviesAndPlansState));
      }
    };

    const unsubInteractions = subscribeRealtimeInteractions((row) => {
      if (row.type === 'sync_movies_state') {
        handleIncomingMovies(row.payload, typeof row.sender === 'string' ? row.sender : undefined);
      }
    });
    const unsubCoupleStates = subscribeRealtimeCoupleStates((row) => {
      if (row.state_key === 'sync_movies_state') {
        handleIncomingMovies(row.payload, typeof row.sender === 'string' ? row.sender : undefined);
      }
    });

    return () => {
      unsubHome();
      unsubInteractions();
      unsubCoupleStates();
    };
  }, [loadData, currentProfile]);

  const updateAndSync = async (nextState: MoviesAndPlansState) => {
    setState(nextState);
    await saveMoviesState(currentProfile, nextState);
  };

  // --- Autocompletado en vivo mientras escribes el nombre de la película ---
  useEffect(() => {
    const q = quickTitle.trim();
    if (q.length < 2) {
      setCatalogResults([]);
      setIsSearchingCatalog(false);
      return;
    }

    let cancelled = false;
    setIsSearchingCatalog(true);

    const timer = setTimeout(async () => {
      try {
        const mapped = await searchMovieCatalog(q);
        if (!cancelled) {
          setCatalogResults(mapped);
        }
      } catch {
        if (!cancelled) setCatalogResults([]);
      } finally {
        if (!cancelled) setIsSearchingCatalog(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [quickTitle]);

  const handleSelectCatalogMovie = async (found: {
    title: string;
    year: string;
    director: string;
    genre: string;
    posterUrl: string;
    synopsis: string;
  }) => {
    const item: MovieItem = {
      id: `mov-${Date.now()}`,
      title: found.title,
      genre: found.genre || 'Película',
      addedBy: currentProfile,
      watched: false,
      posterUrl: found.posterUrl,
      year: found.year,
      director: found.director,
      synopsis: found.synopsis,
    };

    const nextState: MoviesAndPlansState = {
      ...state,
      movies: [item, ...state.movies],
    };

    await updateAndSync(nextState);
    void notifyPartnerPushByProfile(
      currentProfile,
      `🎬 Nueva película de ${getDisplayName(currentProfile)}`,
      `Agregó "${item.title}" a su cartelera Por Ver.`,
      { type: 'MOVIE_UPDATE', movieId: item.id }
    );
    setQuickTitle('');
    setCatalogResults([]);
    setMoviePage(0);
    setSubTab('pending');
  };

  const handleQuickAddMovie = async () => {
    const rawTitle = quickTitle.trim();
    if (!rawTitle) {
      Alert.alert('Título requerido', 'Escribe el nombre de la película o serie.');
      return;
    }

    let posterUrl: string | undefined;
    let year: string | undefined;
    let director: string | undefined;
    let synopsis: string | undefined;

    if (catalogResults.length > 0) {
      const top = catalogResults[0];
      posterUrl = top.posterUrl;
      year = top.year;
      director = top.director;
      synopsis = top.synopsis;
    } else {
      try {
        const results = await searchMovieCatalog(rawTitle);
        if (results.length > 0) {
          const top = results[0];
          posterUrl = top.posterUrl;
          year = top.year;
          director = top.director;
          synopsis = top.synopsis;
        }
      } catch {
        // Fallback gracefully without throwing
      }
    }

    const item: MovieItem = {
      id: `mov-${Date.now()}`,
      title: rawTitle,
      genre: 'Película',
      addedBy: currentProfile,
      watched: false,
      posterUrl,
      year,
      director,
      synopsis,
    };

    const nextState: MoviesAndPlansState = {
      ...state,
      movies: [item, ...state.movies],
    };

    await updateAndSync(nextState);
    void notifyPartnerPushByProfile(
      currentProfile,
      `🎬 Nueva película de ${getDisplayName(currentProfile)}`,
      `Agregó "${item.title}" a su cartelera Por Ver.`,
      { type: 'MOVIE_UPDATE', movieId: item.id }
    );
    setQuickTitle('');
    setCatalogResults([]);
    setMoviePage(0);
    setSubTab('pending');
  };

  const openRateModal = (movie: MovieItem) => {
    setSelectedMovie(movie);
    setTempRatingJavier(movie.ratingJavier || 5);
    setTempRatingKarla(movie.ratingKarla || 5);
    setTempNotes(movie.notes || '');

    // Auto-recuperar póster si no lo tenía previamente
    if (!movie.posterUrl) {
      void (async () => {
        try {
          const results = await searchMovieCatalog(movie.title, movie.genre);
          if (results.length > 0 && results[0].posterUrl) {
            const found = results[0];
            setSelectedMovie((prev) =>
              prev && prev.id === movie.id
                ? {
                    ...prev,
                    posterUrl: found.posterUrl,
                    year: prev.year || found.year,
                    director: prev.director || found.director,
                    synopsis: prev.synopsis || found.synopsis,
                  }
                : prev
            );
            const nextMovies = state.movies.map((m) =>
              m.id === movie.id
                ? {
                    ...m,
                    posterUrl: found.posterUrl,
                    year: m.year || found.year,
                    director: m.director || found.director,
                    synopsis: m.synopsis || found.synopsis,
                  }
                : m
            );
            void updateAndSync({ ...state, movies: nextMovies });
          }
        } catch {
          // Ignorar
        }
      })();
    }
  };

  const handleSaveMovieRating = async () => {
    if (!selectedMovie) return;

    const updatedMovies = state.movies.map((m) =>
      m.id === selectedMovie.id
        ? {
            ...m,
            watched: true,
            watchedDate: m.watchedDate || toLocalDateString(new Date()),
            ratingJavier: tempRatingJavier,
            ratingKarla: tempRatingKarla,
            notes: tempNotes.trim(),
          }
        : m
    );

    await updateAndSync({ ...state, movies: updatedMovies });
    void notifyPartnerPushByProfile(
      currentProfile,
      `⭐ ${getDisplayName(currentProfile)} calificó "${selectedMovie.title}"`,
      tempNotes.trim() ? `“${tempNotes.trim()}”` : 'Actualizó calificación en Vistas.',
      { type: 'MOVIE_UPDATE', movieId: selectedMovie.id }
    );
    setSelectedMovie(null);
    setMoviePage(0);
    setSubTab('watched');
  };

  const handleRemoveMovieReview = (movie: MovieItem) => {
    Alert.alert(
      '¿Borrar reseña?',
      `¿Deseas quitar la calificación y notas de "${movie.title}"? Volverá a "Por Ver".`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Borrar Reseña',
          style: 'destructive',
          onPress: async () => {
            const updatedMovies = state.movies.map((m) =>
              m.id === movie.id
                ? {
                    ...m,
                    watched: false,
                    watchedDate: undefined,
                    ratingJavier: undefined,
                    ratingKarla: undefined,
                    notes: undefined,
                  }
                : m
            );
            await updateAndSync({ ...state, movies: updatedMovies });
            setSelectedMovie(null);
            setMoviePage(0);
            setSubTab('pending');
          },
        },
      ]
    );
  };

  const handleDeleteMovie = (movie: MovieItem) => {
    Alert.alert(
      '¿Eliminar película?',
      `¿Seguro que quieres borrar "${movie.title}" de la lista?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const updated = state.movies.filter((m) => m.id !== movie.id);
            await updateAndSync({ ...state, movies: updated });
            setSelectedMovie(null);
          },
        },
      ]
    );
  };

  const handleSpinMovieRoulette = () => {
    const pending = state.movies.filter((m) => !m.watched);
    if (pending.length === 0) {
      Alert.alert(
        'Cartelera vacía',
        'Agreguen películas a su lista de "Por Ver" para elegir una al azar.'
      );
      return;
    }
    const pool =
      rouletteMovie && pending.length > 1
        ? pending.filter((m) => m.id !== rouletteMovie.id)
        : pending;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    playGameSound('tick');
    setTimeout(() => playGameSound('tick'), 90);
    setTimeout(() => playGameSound('success'), 180);
    setRouletteMovie(picked);
  };

  // --- Funciones para Bucket List ---
  const handleAddBucketItem = async (presetTitle?: string) => {
    const candidate = (typeof presetTitle === 'string' ? presetTitle : newBucketTitle).trim();
    if (!candidate) return;
    if (state.bucketList.some((b) => b.title.toLowerCase() === candidate.toLowerCase())) {
      if (typeof presetTitle !== 'string') setNewBucketTitle('');
      return;
    }
    const item: BucketItem = {
      id: `b-${Date.now()}`,
      title: candidate,
      completed: false,
      addedBy: currentProfile,
    };
    await updateAndSync({
      ...state,
      bucketList: [item, ...state.bucketList],
    });
    void notifyPartnerPushByProfile(
      currentProfile,
      `✨ Nuevo sueño de ${getDisplayName(currentProfile)}`,
      `Agregó "${candidate}" a su lista de sueños.`,
      { type: 'MOVIE_UPDATE' }
    );
    if (typeof presetTitle !== 'string') setNewBucketTitle('');
    setBucketPage(0);
  };

  const handleToggleBucketItem = async (id: string) => {
    const target = state.bucketList.find((b) => b.id === id);
    const willComplete = Boolean(target && !target.completed);
    if (willComplete) {
      playGameSound('success');
    }
    const updated = state.bucketList.map((b) =>
      b.id === id
        ? {
            ...b,
            completed: !b.completed,
            completedDate: !b.completed ? toLocalDateString(new Date()) : undefined,
          }
        : b
    );
    await updateAndSync({ ...state, bucketList: updated });
    if (willComplete && target) {
      void notifyPartnerPushByProfile(
        currentProfile,
        '🎉 ¡Sueño cumplido juntos!',
        `${getDisplayName(currentProfile)} marcó "${target.title}" como cumplido.`,
        { type: 'MOVIE_UPDATE' }
      );
    }
  };

  const handleDeleteBucketItem = async (id: string) => {
    await updateAndSync({
      ...state,
      bucketList: state.bucketList.filter((b) => b.id !== id),
    });
  };

  // --- Funciones para Ruleta de Comida ---
  const handleSpinFoodWheel = () => {
    if (state.foodOptions.length === 0 || isSpinning) return;
    setIsSpinning(true);
    let count = 0;
    const interval = setInterval(() => {
      const rand = state.foodOptions[Math.floor(Math.random() * state.foodOptions.length)];
      setSelectedFoodResult(rand);
      count++;
      if (count >= 12) {
        clearInterval(interval);
        setIsSpinning(false);
        playGameSound('success');
      } else {
        playGameSound('tick');
      }
    }, 90);
  };

  const handleAddFoodOption = async (preset?: unknown) => {
    const candidate = (typeof preset === 'string' ? preset : newFoodOption).trim();
    if (!candidate) return;
    const alreadyExists = state.foodOptions.some(
      (o) => o.toLowerCase() === candidate.toLowerCase()
    );
    if (alreadyExists) {
      if (typeof preset !== 'string') setNewFoodOption('');
      return;
    }
    await updateAndSync({
      ...state,
      foodOptions: [...state.foodOptions, candidate],
    });
    void notifyPartnerPushByProfile(
      currentProfile,
      `🍽️ Nuevo antojo en la ruleta`,
      `${getDisplayName(currentProfile)} agregó "${candidate}" a la ruleta de comida.`,
      { type: 'MOVIE_UPDATE' }
    );
    if (typeof preset !== 'string') setNewFoodOption('');
  };

  const handleRemoveFoodOption = async (opt: string) => {
    await updateAndSync({
      ...state,
      foodOptions: state.foodOptions.filter((o) => o !== opt),
    });
  };

  const indexedMovies = useMemo(
    () =>
      state.movies.map((m, idx) => ({
        movie: m,
        createdTs: getMovieCreatedTs(m, idx, state.movies.length),
      })),
    [state.movies]
  );

  const pendingMovies = useMemo(
    () => indexedMovies.filter((x) => !x.movie.watched).map((x) => x.movie),
    [indexedMovies]
  );
  const watchedMovies = useMemo(
    () => indexedMovies.filter((x) => x.movie.watched).map((x) => x.movie),
    [indexedMovies]
  );

  // Mapa ordinal cronológico de vistas (#1 = primera película vista/agregada)
  const watchedOrderMap = useMemo(() => {
    const watchedEntries = indexedMovies.filter((x) => x.movie.watched);
    const chronological = [...watchedEntries].sort((a, b) => {
      const da = getMovieWatchedDateKey(a.movie);
      const db = getMovieWatchedDateKey(b.movie);
      if (da && db && da !== db) return da.localeCompare(db);
      if (da && !db) return -1;
      if (!da && db) return 1;
      return a.createdTs - b.createdTs;
    });
    const map = new Map<string, number>();
    chronological.forEach((entry, i) => map.set(entry.movie.id, i + 1));
    return map;
  }, [indexedMovies]);

  const effectiveMovieSort: MovieSortMode =
    subTab !== 'watched' && movieSort === 'rating' ? 'recent' : movieSort;

  const activeMovieList = useMemo(() => {
    const targetWatched = subTab === 'watched';
    const entries = indexedMovies.filter((x) => Boolean(x.movie.watched) === targetWatched);
    const sorted = [...entries].sort((a, b) => {
      if (effectiveMovieSort === 'oldest') {
        if (targetWatched) {
          const ordA = watchedOrderMap.get(a.movie.id) ?? 0;
          const ordB = watchedOrderMap.get(b.movie.id) ?? 0;
          return ordA - ordB;
        }
        return a.createdTs - b.createdTs;
      }
      if (effectiveMovieSort === 'rating' && targetWatched) {
        const diff = getMovieNumericAvg(b.movie) - getMovieNumericAvg(a.movie);
        if (diff !== 0) return diff;
      }
      if (effectiveMovieSort === 'alpha') {
        return a.movie.title.localeCompare(b.movie.title, 'es');
      }
      // 'recent': más recientes primero (por fecha vista en Vistas, luego creación)
      if (targetWatched) {
        const ordA = watchedOrderMap.get(a.movie.id) ?? 0;
        const ordB = watchedOrderMap.get(b.movie.id) ?? 0;
        return ordB - ordA;
      }
      return b.createdTs - a.createdTs;
    });
    return sorted.map((x) => x.movie);
  }, [indexedMovies, subTab, effectiveMovieSort, watchedOrderMap]);

  const completedBucketCount = state.bucketList.filter((b) => b.completed).length;
  const bucketProgressPercent =
    state.bucketList.length > 0
      ? Math.round((completedBucketCount / state.bucketList.length) * 100)
      : 0;

  const filteredBucketList = state.bucketList.filter((b) => {
    if (bucketFilter === 'pending') return !b.completed;
    if (bucketFilter === 'completed') return b.completed;
    return true;
  });

  const availableBucketIdeas = BUCKET_IDEAS.filter(
    (idea) => !state.bucketList.some((b) => b.title.toLowerCase() === idea.toLowerCase())
  );

  const ratedMoviesScores = watchedMovies
    .map((m) => {
      if (m.ratingJavier && m.ratingKarla) return (m.ratingJavier + m.ratingKarla) / 2;
      return m.ratingJavier || m.ratingKarla || null;
    })
    .filter((s): s is number => s !== null);

  const coupleAvgScore =
    ratedMoviesScores.length > 0
      ? (ratedMoviesScores.reduce((acc, s) => acc + s, 0) / ratedMoviesScores.length).toFixed(1)
      : '—';

  const availableFoodSuggestions = [
    'Sushi',
    'Tacos',
    'Ramen',
    'Alitas',
    'Pizza',
    'Hamburguesas',
    'Pasta',
    'Postre',
  ].filter(
    (s) => !state.foodOptions.some((o) => o.toLowerCase() === s.toLowerCase())
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: 'transparent' }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppHeader />

      {/* Contenedor Fijo con soporte de teclado */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.fixedViewport}
      >
        {/* Selector Editorial de 4 Sub-Pestañas */}
        <View style={styles.tabsWrapper}>
          <View
            style={[
              styles.equalTabsRow,
              { backgroundColor: colors.surface, borderColor: colors.hairline },
              elevation(1, colors),
            ]}
          >
            {[
              { id: 'pending', label: 'Por Ver', icon: 'film-outline', activeIcon: 'film', count: pendingMovies.length },
              { id: 'watched', label: 'Vistas', icon: 'star-outline', activeIcon: 'star', count: watchedMovies.length },
              {
                id: 'bucket',
                label: 'Sueños',
                icon: 'sparkles-outline',
                activeIcon: 'sparkles',
                count: state.bucketList.length,
              },
              {
                id: 'roulette',
                label: 'Comida',
                icon: 'restaurant-outline',
                activeIcon: 'restaurant-outline',
                count: state.foodOptions.length,
              },
            ].map((t) => {
              const active = subTab === t.id;
              return (
                <PressableScale
                  key={t.id}
                  onPress={() => {
                    triggerSelection();
                    setMoviePage(0);
                    setBucketPage(0);
                    setSubTab(t.id as SubTab);
                  }}
                  style={[
                    styles.equalTabBtn,
                    { flex: 1 },
                    active
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : { backgroundColor: colors.surfaceAlt, borderColor: 'transparent' },
                  ]}
                  scaleTo={0.95}
                >
                  <Ionicons
                    name={(active ? t.activeIcon : t.icon) as any}
                    size={15}
                    color={active ? colors.primaryOn : colors.textMuted}
                  />
                  <Text
                    style={[
                      styles.equalTabBtnText,
                      active
                        ? { color: colors.primaryOn, fontFamily: FONT_FAMILY.sansSemi }
                        : { color: colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {t.label}
                  </Text>
                  {t.count > 0 && (
                    <View
                      style={[
                        styles.tabBadge,
                        {
                          backgroundColor: active ? 'rgba(255,255,255,0.22)' : colors.surface,
                          borderColor: active ? 'rgba(255,255,255,0.36)' : colors.hairline,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tabBadgeText,
                          TYPE_SCALE.numeric,
                          { color: active ? colors.primaryOn : colors.textSecondary },
                        ]}
                      >
                        {t.count}
                      </Text>
                    </View>
                  )}
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* ================= VISTAS 1 Y 2: PELÍCULAS POR VER / YA VISTAS ================= */}
        {(subTab === 'pending' || subTab === 'watched') && (
          <View style={styles.contentArea}>
            {/* Banner Hero Editorial de Cartelera */}
            <LinearGradient
              colors={
                isDark
                  ? [colors.surfaceElevated, colors.surface]
                  : [colors.primary, colors.primaryDark]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.cinemaHeroBanner,
                {
                  borderColor: isDark ? colors.hairline : colors.primary,
                  borderRadius: RADII.lg,
                },
                elevation(2, colors),
              ]}
            >
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text
                  style={[
                    styles.cinemaHeroEyebrow,
                    { color: isDark ? colors.primary : 'rgba(255,255,255,0.84)' },
                  ]}
                >
                  {subTab === 'pending' ? 'PRÓXIMAS FUNCIONES' : 'ARCHIVO DE CINE'}
                </Text>
                <Text
                  style={[
                    styles.cinemaHeroTitle,
                    { color: isDark ? colors.text : '#ffffff', fontFamily: FONT_FAMILY.display },
                  ]}
                  numberOfLines={1}
                >
                  {subTab === 'pending'
                    ? pendingMovies.length === 1
                      ? '1 peli en cartelera'
                      : `${pendingMovies.length} pelis por ver`
                    : watchedMovies.length === 1
                      ? '1 historia vista juntos'
                      : `${watchedMovies.length} vistas en pareja`}
                </Text>
                <View style={styles.cinemaStatsRow}>
                  <View
                    style={[
                      styles.cinemaStatPill,
                      {
                        backgroundColor: isDark ? colors.surfaceAlt : 'rgba(255,255,255,0.18)',
                        borderColor: isDark ? colors.hairline : 'rgba(255,255,255,0.3)',
                      },
                    ]}
                  >
                    <Ionicons name="star" size={11} color={isDark ? colors.warning : '#fde047'} />
                    <Text
                      style={[
                        styles.cinemaStatText,
                        TYPE_SCALE.numeric,
                        { color: isDark ? colors.text : '#ffffff' },
                      ]}
                    >
                      Prom. {coupleAvgScore}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.cinemaStatPill,
                      {
                        backgroundColor: isDark ? colors.surfaceAlt : 'rgba(255,255,255,0.18)',
                        borderColor: isDark ? colors.hairline : 'rgba(255,255,255,0.3)',
                      },
                    ]}
                  >
                    <Ionicons name="film-outline" size={11} color={isDark ? colors.text : '#ffffff'} />
                    <Text
                      style={[
                        styles.cinemaStatText,
                        TYPE_SCALE.numeric,
                        { color: isDark ? colors.text : '#ffffff' },
                      ]}
                    >
                      {state.movies.length} totales
                    </Text>
                  </View>
                </View>
              </View>

              {subTab === 'pending' ? (
                <View style={{ gap: 6 }}>
                  <PressableScale
                    onPress={handleSpinMovieRoulette}
                    haptic
                    style={[
                      styles.heroRouletteBtn,
                      { backgroundColor: isDark ? colors.primary : '#ffffff' },
                    ]}
                    scaleTo={0.94}
                    accessibilityLabel="Elegir película al azar"
                  >
                    <Ionicons name="shuffle" size={16} color={isDark ? colors.primaryOn : colors.primary} />
                    <Text
                      style={[
                        styles.heroRouletteBtnText,
                        { color: isDark ? colors.primaryOn : colors.primary },
                      ]}
                    >
                      Al Azar
                    </Text>
                  </PressableScale>
                  <PressableScale
                    onPress={() => setIsMatchModalOpen(true)}
                    haptic
                    style={[
                      styles.heroRouletteBtn,
                      {
                        backgroundColor: isDark ? colors.surfaceAlt : 'rgba(255,255,255,0.2)',
                        borderWidth: 1,
                        borderColor: isDark ? colors.hairline : 'rgba(255,255,255,0.36)',
                      },
                    ]}
                    scaleTo={0.94}
                    accessibilityLabel="Abrir Match de Películas"
                  >
                    <Ionicons name="heart" size={15} color={isDark ? colors.primary : '#ffffff'} />
                    <Text
                      style={[
                        styles.heroRouletteBtnText,
                        { color: isDark ? colors.text : '#ffffff' },
                      ]}
                    >
                      Match
                    </Text>
                  </PressableScale>
                </View>
              ) : (
                <View
                  style={[
                    styles.heroScoreCard,
                    {
                      backgroundColor: isDark ? colors.surfaceAlt : 'rgba(255,255,255,0.2)',
                      borderColor: isDark ? colors.hairline : 'rgba(255,255,255,0.36)',
                    },
                  ]}
                >
                  <Ionicons name="star" size={16} color={isDark ? colors.warning : '#fde047'} />
                  <Text
                    style={[
                      styles.heroScoreValue,
                      TYPE_SCALE.numeric,
                      { color: isDark ? colors.text : '#ffffff' },
                    ]}
                  >
                    {coupleAvgScore}
                  </Text>
                </View>
              )}
            </LinearGradient>

            {/* Barra de Búsqueda + Catálogo en Vivo */}
            <View
              style={[
                styles.quickAddCard,
                { backgroundColor: colors.surface, borderColor: colors.hairline },
                elevation(1, colors),
              ]}
            >
              <View style={[styles.quickAddInputRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.hairline }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} style={{ marginLeft: 4 }} />
                <TextInput
                  value={quickTitle}
                  onChangeText={setQuickTitle}
                  placeholder="Buscar o agregar peli o serie…"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.quickAddInput, { color: colors.text }]}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleQuickAddMovie()}
                />
                {quickTitle.length > 0 && !isSearchingCatalog && (
                  <TouchableOpacity
                    onPress={() => {
                      setQuickTitle('');
                      setCatalogResults([]);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ justifyContent: 'center', paddingHorizontal: 4 }}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
                {isSearchingCatalog && (
                  <View style={{ justifyContent: 'center', paddingHorizontal: 4 }}>
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                )}
                <PressableScale
                  onPress={() => void handleQuickAddMovie()}
                  style={[styles.quickAddSubmitBtn, { backgroundColor: colors.primary }]}
                  scaleTo={0.92}
                  accessibilityLabel="Agregar película"
                >
                  <Ionicons name="add" size={20} color={colors.primaryOn} />
                </PressableScale>
              </View>

              {/* Botón compacto cíclico de orden en lugar de una fila completa */}
              {catalogResults.length === 0 && (() => {
                const sortCycle: Array<{ id: MovieSortMode; label: string }> = [
                  { id: 'recent', label: 'Recientes' },
                  { id: 'oldest', label: '1.ª → Última' },
                  ...(subTab === 'watched' ? [{ id: 'rating' as MovieSortMode, label: 'Mejor nota' }] : []),
                  { id: 'alpha', label: 'A – Z' },
                ];
                const currentIdx = Math.max(0, sortCycle.findIndex((s) => s.id === effectiveMovieSort));
                const currentSort = sortCycle[currentIdx];
                const nextSort = sortCycle[(currentIdx + 1) % sortCycle.length];
                return (
                  <View style={[styles.sortBarRow, { justifyContent: 'space-between' }]}>
                    <Text style={[styles.sortBarLabel, { color: colors.textMuted }]}>
                      {activeMovieList.length} {activeMovieList.length === 1 ? 'título' : 'títulos'}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <PressableScale
                        onPress={() =>
                          setMovieViewMode((prev) => (prev === 'list' ? 'carousel' : 'list'))
                        }
                        style={[
                          styles.sortChip,
                          {
                            backgroundColor:
                              movieViewMode === 'carousel' ? colors.primary : colors.surfaceAlt,
                            borderColor:
                              movieViewMode === 'carousel' ? colors.primary : colors.border,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                          },
                        ]}
                        scaleTo={0.95}
                        accessibilityLabel="Cambiar vista de cartelera"
                      >
                        <Ionicons
                          name={movieViewMode === 'carousel' ? 'list' : 'albums-outline'}
                          size={12}
                          color={movieViewMode === 'carousel' ? '#ffffff' : colors.textSecondary}
                        />
                        <Text
                          style={[
                            styles.sortChipText,
                            {
                              color: movieViewMode === 'carousel' ? '#ffffff' : colors.textSecondary,
                              fontWeight: '800',
                            },
                          ]}
                        >
                          {movieViewMode === 'carousel' ? 'Lista' : 'Cartelera'}
                        </Text>
                      </PressableScale>

                      <PressableScale
                        onPress={() => setMovieSort(nextSort.id)}
                        style={[
                          styles.sortChip,
                          {
                            backgroundColor: `${colors.primary}14`,
                            borderColor: `${colors.primary}35`,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                          },
                        ]}
                        scaleTo={0.95}
                        accessibilityLabel={`Cambiar orden (actual: ${currentSort.label})`}
                      >
                        <Ionicons name="swap-vertical-outline" size={12} color={colors.primary} />
                        <Text style={[styles.sortChipText, { color: colors.primary, fontWeight: '800' }]}>
                          {currentSort.label}
                        </Text>
                      </PressableScale>
                    </View>
                  </View>
                );
              })()}

              {/* Aviso breve si no hubo sugerencias del catálogo */}
              {quickTitle.trim().length >= 2 && !isSearchingCatalog && catalogResults.length === 0 && (
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.textMuted,
                    marginTop: 6,
                    marginHorizontal: 4,
                  }}
                >
                  Sin sugerencias del catálogo — toca + para agregar “{quickTitle.trim()}” manualmente.
                </Text>
              )}

              {/* Tira Flotante de Resultados en Vivo Mientras Escribes */}
              {catalogResults.length > 0 && (
                <View style={[styles.liveCatalogOverlay, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                  <View style={styles.liveCatalogHeader}>
                    <Text style={[styles.liveCatalogTitle, { color: colors.primary }]}>
                      Sugerencias del catálogo (toca para agregar):
                    </Text>
                    <TouchableOpacity onPress={() => setCatalogResults([])}>
                      <Text style={[styles.liveCatalogClose, { color: colors.textMuted }]}>Cerrar</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ gap: 10 }}
                  >
                    {catalogResults.map((item, idx) => (
                      <PressableScale
                        key={`${item.title}-${idx}`}
                        onPress={() => void handleSelectCatalogMovie(item)}
                        style={[styles.posterResultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        scaleTo={0.95}
                      >
                        <View style={styles.posterResultImgWrap}>
                          {item.posterUrl ? (
                            <Image
                              source={{ uri: optimizePosterUrl(item.posterUrl) }}
                              style={styles.posterResultImg}
                              resizeMode="cover"
                              resizeMethod="resize"
                              fadeDuration={0}
                            />
                          ) : (
                            <View
                              style={[
                                styles.posterResultImg,
                                {
                                  backgroundColor: colors.primaryLight,
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                },
                              ]}
                            >
                              <Ionicons name="film-outline" size={24} color={colors.primary} />
                            </View>
                          )}
                          {item.year ? (
                            <View style={styles.posterResultYearPill}>
                              <Text style={styles.posterResultYearText}>{item.year}</Text>
                            </View>
                          ) : null}
                        </View>
                        <View style={styles.posterResultInfo}>
                          <Text style={[styles.posterResultName, { color: colors.text }]} numberOfLines={2}>
                            {item.title}
                          </Text>
                          <Text style={[styles.posterResultMeta, { color: colors.textMuted }]} numberOfLines={1}>
                            {item.genre}
                          </Text>
                        </View>
                      </PressableScale>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Lista Virtualizada o Cartelera Visual "Noche de Película" */}
            {movieViewMode === 'carousel' && activeMovieList.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{
                  paddingHorizontal: 6,
                  paddingVertical: 8,
                  gap: 14,
                  alignItems: 'center',
                }}
              >
                {activeMovieList.map((movie) => (
                  <PressableScale
                    key={movie.id}
                    onPress={() => openRateModal(movie)}
                    scaleTo={0.97}
                    style={{
                      width: 236,
                      borderRadius: 22,
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      overflow: 'hidden',
                      shadowColor: colors.shadow,
                      shadowOffset: { width: 0, height: 6 },
                      shadowOpacity: 0.14,
                      shadowRadius: 14,
                      elevation: 5,
                    }}
                  >
                    <View style={{ width: '100%', height: 240, backgroundColor: colors.surfaceAlt }}>
                      {movie.posterUrl ? (
                        <Image
                          source={{ uri: optimizePosterUrl(movie.posterUrl) }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                        />
                      ) : (
                        <LinearGradient
                          colors={[colors.primary, colors.primaryDark]}
                          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Ionicons name="film" size={44} color="#ffffff" />
                        </LinearGradient>
                      )}
                      <View
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          backgroundColor: 'rgba(15, 23, 42, 0.78)',
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: 99,
                        }}
                      >
                        <Text style={{ color: '#ffffff', fontSize: 10.5, fontWeight: '800' }}>
                          {movie.genre || 'Película'}
                        </Text>
                      </View>
                    </View>
                    <View style={{ padding: 12, gap: 6 }}>
                      <Text
                        style={{
                          fontSize: 15.5,
                          fontWeight: '800',
                          color: colors.text,
                          fontFamily: SERIF_FONT,
                        }}
                        numberOfLines={1}
                      >
                        {movie.title}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={2}>
                        {movie.synopsis || `Agregada por ${getDisplayName(movie.addedBy)}`}
                      </Text>
                      <View
                        style={{
                          marginTop: 4,
                          backgroundColor: colors.primary,
                          borderRadius: 12,
                          paddingVertical: 8,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                        }}
                      >
                        <Ionicons name="play" size={13} color={colors.primaryOn} />
                        <Text style={{ color: colors.primaryOn, fontSize: 12, fontWeight: '800' }}>
                          {subTab === 'pending' ? 'Elegir / Calificar' : 'Ver reseña'}
                        </Text>
                      </View>
                    </View>
                  </PressableScale>
                ))}
              </ScrollView>
            ) : (
              <FlatList
              style={{ flex: 1 }}
              data={activeMovieList}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              initialNumToRender={6}
              maxToRenderPerBatch={6}
              windowSize={5}
              removeClippedSubviews={Platform.OS === 'android'}
              contentContainerStyle={[
                styles.cardsScrollContent,
                activeMovieList.length === 0 && {
                  flexGrow: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                },
              ]}
              ListEmptyComponent={
                <View
                  style={{
                    flex: 1,
                    justifyContent: 'center',
                    alignItems: 'center',
                    width: '100%',
                    paddingVertical: 20,
                  }}
                >
                  <EmptyState
                    icon={subTab === 'pending' ? 'film-outline' : 'sparkles-outline'}
                    title={
                      subTab === 'pending'
                        ? 'Cartelera por ver vacía'
                        : 'Aún no han calificado'
                    }
                    message={
                      subTab === 'pending'
                        ? 'Busca arriba el título para agregar su próxima peli con póster oficial.'
                        : 'Cuando terminen de ver una película, toquen "Calificar" para guardarla.'
                    }
                  />
                </View>
              }
              renderItem={({ item: movie }) => (
                <MovieCardItem
                  movie={movie}
                  orderNumber={subTab === 'watched' ? watchedOrderMap.get(movie.id) : undefined}
                  colors={colors}
                  isDark={isDark}
                  styles={styles}
                  getDisplayName={getDisplayName}
                  getAvatarUri={getAvatarUri}
                  onPressMovie={openRateModal}
                  onRemoveReview={handleRemoveMovieReview}
                  onDeleteMovie={handleDeleteMovie}
                />
              )}
              />
            )}
          </View>
        )}

        {/* ================= VISTA 3: LISTA DE SUEÑOS JUNTOS ================= */}
        {subTab === 'bucket' && (
          <View style={styles.contentArea}>
            {/* Hero Editorial de Progreso de Sueños */}
            <LinearGradient
              colors={
                isDark
                  ? ['#231a32', '#141020']
                  : [colors.primary, colors.primaryDark]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.bucketHeroCard,
                {
                  borderColor: isDark ? `${colors.primary}45` : colors.primary,
                  borderRadius: 22,
                },
              ]}
            >
              <View style={styles.bucketHeroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.cinemaHeroEyebrow, { color: 'rgba(255,255,255,0.82)' }]}>
                    METAS & AVENTURAS EN PAREJA
                  </Text>
                  <Text style={[styles.bucketHeroTitleSerif, { color: '#ffffff' }]} numberOfLines={1}>
                    Nuestros Sueños
                  </Text>
                  <Text style={[styles.bucketHeroSub, { color: 'rgba(255,255,255,0.86)' }]} numberOfLines={1}>
                    {state.bucketList.length === 0
                      ? 'Empiecen a escribir lo que quieren vivir'
                      : state.bucketList.length === completedBucketCount
                        ? `¡Cumplieron sus ${state.bucketList.length} sueños juntos!`
                        : `${completedBucketCount} cumplidos • ${
                            state.bucketList.length - completedBucketCount
                          } por vivir`}
                  </Text>
                </View>

                <View
                  style={[
                    styles.bucketPercentBadge,
                    {
                      backgroundColor: '#ffffff',
                      shadowColor: '#000',
                    },
                  ]}
                >
                  <Ionicons
                    name={bucketProgressPercent === 100 && state.bucketList.length > 0 ? 'trophy' : 'sparkles'}
                    size={13}
                    color={colors.primary}
                  />
                  <Text style={[styles.bucketPercentText, { color: colors.primary }]}>
                    {bucketProgressPercent}%
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.bucketProgressTrack,
                  { backgroundColor: 'rgba(255,255,255,0.22)' },
                ]}
              >
                <View
                  style={[
                    styles.bucketProgressFill,
                    {
                      width: `${bucketProgressPercent}%`,
                      backgroundColor: '#ffffff',
                    },
                  ]}
                />
              </View>

              <View
                style={[
                  styles.bucketSegmentedWrap,
                  {
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    borderColor: 'rgba(255,255,255,0.28)',
                  },
                ]}
              >
                {[
                  { id: 'all', label: `Todos (${state.bucketList.length})` },
                  { id: 'pending', label: `Por cumplir (${state.bucketList.length - completedBucketCount})` },
                  { id: 'completed', label: `Cumplidos (${completedBucketCount})` },
                ].map((f) => {
                  const active = bucketFilter === f.id;
                  return (
                    <PressableScale
                      key={f.id}
                      onPress={() => setBucketFilter(f.id as 'all' | 'pending' | 'completed')}
                      style={[
                        styles.bucketFilterPill,
                        active
                          ? { backgroundColor: '#ffffff', borderColor: '#ffffff' }
                          : { backgroundColor: 'transparent', borderColor: 'transparent' },
                      ]}
                      scaleTo={0.96}
                    >
                      <Text
                        style={[
                          styles.bucketFilterText,
                          active
                            ? { color: colors.primary, fontWeight: '800' }
                            : { color: 'rgba(255,255,255,0.9)' },
                        ]}
                        numberOfLines={1}
                      >
                        {f.label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>
            </LinearGradient>

            {/* Input para Nuevo Sueño + Ideas desplegables */}
            <View style={[styles.quickAddCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.quickAddInputRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <Ionicons name="sparkles-outline" size={16} color={colors.primary} style={{ marginLeft: 4 }} />
                <TextInput
                  value={newBucketTitle}
                  onChangeText={setNewBucketTitle}
                  placeholder="Agregar nuevo plan o sueño juntos..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.quickAddInput, { color: colors.text }]}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleAddBucketItem()}
                />
                {availableBucketIdeas.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setShowBucketIdeas((v) => !v)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 3,
                      paddingHorizontal: 8,
                      height: 30,
                      borderRadius: 999,
                      backgroundColor: showBucketIdeas ? `${colors.primary}20` : colors.surface,
                      borderWidth: 1,
                      borderColor: showBucketIdeas ? colors.primary : colors.border,
                      marginRight: 4,
                    }}
                    activeOpacity={0.75}
                    accessibilityLabel="Ver ideas de sueños"
                  >
                    <Ionicons name="sparkles" size={11} color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>Ideas</Text>
                  </TouchableOpacity>
                )}
                <PressableScale
                  onPress={() => void handleAddBucketItem()}
                  style={[styles.quickAddSubmitBtn, { backgroundColor: colors.primary }]}
                  scaleTo={0.92}
                >
                  <Ionicons name="add" size={20} color={colors.primaryOn} />
                </PressableScale>
              </View>

              {showBucketIdeas && availableBucketIdeas.length > 0 && (
                <View style={styles.bucketIdeasRow}>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 6 }}
                  >
                    {availableBucketIdeas.map((idea) => (
                      <PressableScale
                        key={idea}
                        onPress={() => void handleAddBucketItem(idea)}
                        style={[
                          styles.bucketIdeaChip,
                          {
                            backgroundColor: colors.primaryLight,
                            borderColor: `${colors.primary}30`,
                          },
                        ]}
                        scaleTo={0.95}
                      >
                        <Text style={[styles.bucketIdeaChipText, { color: colors.primary }]}>
                          + {idea}
                        </Text>
                      </PressableScale>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {filteredBucketList.length === 0 ? (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', width: '100%' }}>
                <EmptyState
                  icon="sparkles-outline"
                  title={
                    state.bucketList.length === 0
                      ? 'Sin sueños todavía'
                      : bucketFilter === 'completed'
                        ? 'Aún no marcan cumplidos'
                        : '¡Todo cumplido!'
                  }
                  message={
                    state.bucketList.length === 0
                      ? 'Escriban sus viajes, metas y planes por cumplir juntos.'
                      : 'Cambia el filtro o agreguen un nuevo plan arriba.'
                  }
                />
              </View>
            ) : (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 28, gap: 10 }}
                showsVerticalScrollIndicator={false}
              >
                {filteredBucketList.map((item) => {
                  const creatorName = getDisplayName(item.addedBy);
                  const creatorAvatar = getAvatarUri(item.addedBy);
                  const visual = getDreamVisual(item.title);
                  const accent = item.completed ? colors.primary : visual.accent;

                  return (
                    <PressableScale
                      key={item.id}
                      onPress={() => void handleToggleBucketItem(item.id)}
                      style={[
                        styles.bucketItem,
                        {
                          backgroundColor: colors.surface,
                          borderColor: item.completed ? `${colors.primary}55` : colors.border,
                        },
                        item.completed && {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : `${colors.primaryLight}`,
                        },
                      ]}
                      scaleTo={0.985}
                    >
                      {/* Ícono temático del sueño */}
                      <View
                        style={[
                          styles.dreamIconBox,
                          {
                            backgroundColor: item.completed
                              ? colors.primary
                              : `${accent}16`,
                            borderColor: item.completed
                              ? colors.primary
                              : `${accent}35`,
                          },
                        ]}
                      >
                        <Ionicons
                          name={(item.completed ? 'trophy' : visual.icon) as any}
                          size={19}
                          color={item.completed ? colors.primaryOn : accent}
                        />
                      </View>

                      <View style={{ flex: 1, marginHorizontal: 11 }}>
                        <View style={styles.dreamTagRow}>
                          <View
                            style={[
                              styles.dreamCategoryTag,
                              { backgroundColor: `${accent}15` },
                            ]}
                          >
                            <Text style={[styles.dreamCategoryTagText, { color: accent }]}>
                              {visual.label.toUpperCase()}
                            </Text>
                          </View>

                          {item.completed ? (
                            <View
                              style={[
                                styles.bucketDoneBadge,
                                { backgroundColor: isDark ? 'rgba(16,185,129,0.18)' : '#ecfdf5' },
                              ]}
                            >
                              <Ionicons name="checkmark-circle" size={11} color="#10b981" />
                              <Text style={[styles.bucketDoneBadgeText, { color: '#10b981' }]}>
                                {item.completedDate
                                  ? `Cumplido · ${formatDisplayDate(item.completedDate, {
                                      day: 'numeric',
                                      month: 'short',
                                    })}`
                                  : '¡Cumplido!'}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <Text
                          style={[
                            styles.bucketTitle,
                            { color: colors.text },
                            item.completed && { opacity: 0.78 },
                          ]}
                          numberOfLines={2}
                        >
                          {item.title}
                        </Text>

                        <View style={styles.bucketMetaRow}>
                          <MiniAvatar
                            uri={creatorAvatar}
                            name={creatorName}
                            size={15}
                            bgColor={colors.primaryLight}
                            textColor={colors.primary}
                          />
                          <Text style={[styles.bucketMeta, { color: colors.textMuted }]}>
                            Propuesto por {creatorName}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.dreamRightActions}>
                        <View
                          style={[
                            styles.checkboxCircle,
                            {
                              borderColor: item.completed ? colors.primary : `${accent}60`,
                              backgroundColor: item.completed ? colors.primary : colors.surfaceAlt,
                            },
                          ]}
                        >
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color={item.completed ? colors.primaryOn : colors.textMuted}
                          />
                        </View>
                        <TouchableOpacity
                          onPress={(e: any) => {
                            e?.stopPropagation?.();
                            void handleDeleteBucketItem(item.id);
                          }}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={[styles.cardIconActionBtn, { backgroundColor: colors.surfaceAlt }]}
                          accessibilityLabel="Eliminar sueño"
                        >
                          <Ionicons name="trash-outline" size={13} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </PressableScale>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        {/* ================= VISTA 4: RULETA DE COMIDA ================= */}
        {subTab === 'roulette' && (
          <ScrollView
            ref={rouletteScrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 24, gap: 12 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={[styles.foodWheelCard, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 24, overflow: 'hidden' }]}>
              <LinearGradient
                colors={
                  isDark
                    ? ['#231a32', '#141020']
                    : [colors.primary, colors.primaryDark]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.foodStageHeader}
              >
                <View style={[styles.pochitoStageHalo, { backgroundColor: 'rgba(255,255,255,0.94)', borderColor: 'rgba(255,255,255,0.65)' }]}>
                  <PochitoBear
                    mood="feliz"
                    size="md"
                    accessory={petMeta.accessory}
                    isAnimated={true}
                    isTickled={Boolean(selectedFoodResult) && !isSpinning}
                  />
                </View>
                <Text style={[styles.foodWheelTitle, { color: '#ffffff' }]}>
                  ¿Qué Comemos Hoy?
                </Text>
                <Text style={[styles.foodWheelSub, { color: 'rgba(255,255,255,0.88)' }]}>
                  {selectedFoodResult && !isSpinning
                    ? `¡${petMeta.name} eligió su platillo ganador! 😋`
                    : `${petMeta.name} gira la ruleta gastronómica por ustedes`}
                </Text>
              </LinearGradient>

              <View
                style={[
                  styles.foodResultBox,
                  {
                    borderColor: selectedFoodResult ? colors.primary : colors.border,
                    backgroundColor: selectedFoodResult ? colors.primaryLight : colors.surfaceAlt,
                  },
                ]}
              >
                <Text style={[styles.foodResultLabel, { color: colors.textMuted }]}>
                  {selectedFoodResult ? 'ANTOJO GANADOR DE HOY' : 'LISTO PARA DECIDIR'}
                </Text>
                <Text
                  style={[
                    styles.foodResultValue,
                    { color: selectedFoodResult ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {selectedFoodResult || 'Presiona girar abajo'}
                </Text>
              </View>

              <PressableScale
                onPress={handleSpinFoodWheel}
                disabled={isSpinning || state.foodOptions.length === 0}
                style={[
                  styles.spinWheelBtn,
                  {
                    backgroundColor: state.foodOptions.length === 0 ? colors.border : colors.primary,
                  },
                ]}
                scaleTo={0.96}
              >
                <Ionicons name="sync" size={18} color={colors.primaryOn} />
                <Text style={[styles.spinWheelBtnText, { color: colors.primaryOn }]}>
                  {isSpinning ? 'Eligiendo antojo...' : 'Girar Ruleta de Comida'}
                </Text>
              </PressableScale>
            </View>

            {/* Panel de Antojos en Cuadrícula */}
            <View style={[styles.foodMenuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.foodMenuHeader}>
                <Text style={[styles.foodMenuTitle, { color: colors.text }]}>
                  Opciones en la Ruleta ({state.foodOptions.length})
                </Text>
                <Ionicons name="restaurant-outline" size={16} color={colors.primary} />
              </View>

              <View style={[styles.quickAddInputRow, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <Ionicons name="add-circle-outline" size={16} color={colors.textMuted} style={{ marginLeft: 4 }} />
                <TextInput
                  value={newFoodOption}
                  onChangeText={setNewFoodOption}
                  onFocus={() => setTimeout(() => rouletteScrollRef.current?.scrollToEnd({ animated: true }), 180)}
                  placeholder="Agregar antojo (ej. Ramen, Crepas...)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.quickAddInput, { color: colors.text }]}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleAddFoodOption()}
                />
                <PressableScale
                  onPress={() => void handleAddFoodOption()}
                  style={[styles.quickAddSubmitBtn, { backgroundColor: colors.primary }]}
                  scaleTo={0.92}
                >
                  <Ionicons name="add" size={20} color={colors.primaryOn} />
                </PressableScale>
              </View>

              {availableFoodSuggestions.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6, marginTop: 10 }}
                >
                  {availableFoodSuggestions.map((sug) => (
                    <PressableScale
                      key={sug}
                      onPress={() => void handleAddFoodOption(sug)}
                      style={[
                        styles.foodPresetChip,
                        { backgroundColor: colors.primaryLight, borderColor: colors.border },
                      ]}
                      scaleTo={0.94}
                    >
                      <Text style={[styles.foodPresetText, { color: colors.primary }]}>+ {sug}</Text>
                    </PressableScale>
                  ))}
                </ScrollView>
              )}

              <View style={styles.foodOptionsWrapGrid}>
                {state.foodOptions.map((opt) => {
                  const isWinner = selectedFoodResult === opt && !isSpinning;
                  return (
                    <View
                      key={opt}
                      style={[
                        styles.foodChip,
                        {
                          backgroundColor: isWinner ? colors.primaryLight : colors.surfaceAlt,
                          borderColor: isWinner ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.foodChipText,
                          { color: isWinner ? colors.primary : colors.text },
                          isWinner && { fontWeight: '800' },
                        ]}
                      >
                        {opt}
                      </Text>
                      <TouchableOpacity
                        onPress={() => void handleRemoveFoodOption(opt)}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Ionicons name="close-circle" size={15} color={isWinner ? colors.primary : colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>

      {/* ================= MODALES MODULARES DE CINE ================= */}
      <MovieRouletteModal
        rouletteMovie={rouletteMovie}
        onClose={() => setRouletteMovie(null)}
        onWatchAndRate={(chosen) => {
          setRouletteMovie(null);
          openRateModal(chosen);
        }}
        onSpinAgain={handleSpinMovieRoulette}
        canSpinAgain={pendingMovies.length > 1}
        getDisplayName={getDisplayName}
        colors={colors}
        styles={styles}
      />

      <MovieRatingModal
        selectedMovie={selectedMovie}
        onClose={() => setSelectedMovie(null)}
        tempRatingKarla={tempRatingKarla}
        setTempRatingKarla={setTempRatingKarla}
        tempRatingJavier={tempRatingJavier}
        setTempRatingJavier={setTempRatingJavier}
        tempNotes={tempNotes}
        setTempNotes={setTempNotes}
        onSaveRating={handleSaveMovieRating}
        onRemoveReview={handleRemoveMovieReview}
        onDeleteMovie={handleDeleteMovie}
        getDisplayName={getDisplayName}
        getAvatarUri={getAvatarUri}
        colors={colors}
        isDark={isDark}
        styles={styles}
      />
      <MovieMatchModal
        visible={isMatchModalOpen}
        onClose={() => setIsMatchModalOpen(false)}
        movies={state.movies}
        session={state.movieMatchSession}
        currentProfile={currentProfile}
        partnerDisplayName={getDisplayName(currentProfile === 'Karla' ? 'Javier' : 'Karla')}
        onUpdateSession={(nextSession) => {
          const nextState: MoviesAndPlansState = {
            ...state,
            movieMatchSession: nextSession,
          };
          setState(nextState);
          void saveMoviesState(currentProfile, nextState);
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (c: ThemePalette) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  fixedViewport: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 6,
  },
  tabsWrapper: {
    marginBottom: 8,
  },
  equalTabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  equalTabBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabBadge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginLeft: 1,
  },
  tabBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  equalTabBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: c.textSecondary,
  },
  contentArea: {
    flex: 1,
  },
  cinemaHeroBanner: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cinemaHeroEyebrow: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  cinemaHeroTitle: {
    fontSize: 19,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
  },
  cinemaStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  cinemaStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9,
    borderWidth: 1,
  },
  cinemaStatText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  heroRouletteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 5,
    elevation: 2,
  },
  heroRouletteBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  heroScoreCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: 1,
  },
  heroScoreValue: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.display,
  },
  quickAddCard: {
    backgroundColor: c.surface,
    borderRadius: 18,
    padding: 10,
    borderWidth: 1,
    borderColor: c.border,
    marginBottom: 8,
    zIndex: 30,
  },
  quickAddInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  quickAddInput: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
    fontSize: 13.5,
    color: c.text,
  },
  quickAddSubmitBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveCatalogOverlay: {
    marginTop: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  liveCatalogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  liveCatalogTitle: {
    fontSize: 11,
    fontWeight: '800',
  },
  liveCatalogClose: {
    fontSize: 11,
    fontWeight: '700',
    color: c.textSecondary,
  },
  posterResultCard: {
    width: 104,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  posterResultImgWrap: {
    position: 'relative',
    width: '100%',
    height: 122,
  },
  posterResultImg: {
    width: '100%',
    height: '100%',
  },
  posterResultYearPill: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  posterResultYearText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ffffff',
  },
  posterResultInfo: {
    padding: 6,
  },
  posterResultName: {
    fontSize: 11,
    fontWeight: '700',
    color: c.text,
  },
  posterResultMeta: {
    fontSize: 9.5,
    color: c.textSecondary,
    marginTop: 2,
  },
  cardsScrollContent: {
    gap: 10,
    paddingBottom: 120,
    paddingTop: 2,
    paddingHorizontal: 1,
  },
  watchedReviewSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  movieRatingPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  miniRatingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  miniRatingText: {
    fontSize: 11,
    fontWeight: '800',
  },
  movieNotesQuoteBox: {
    borderLeftWidth: 3,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  movieCard: {
    backgroundColor: c.surface,
    borderRadius: 20,
    padding: SPACE[3],
    borderWidth: 1,
    borderColor: c.hairline,
    ...elevation(1, c),
  },
  movieCardTop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  posterFrame: {
    position: 'relative',
    width: 68,
    height: 100,
    marginRight: 12,
  },
  movieCardPoster: {
    width: 68,
    height: 100,
    borderRadius: 12,
    backgroundColor: c.surfaceAlt,
  },
  moviePosterPlaceholder: {
    width: 68,
    height: 100,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  posterPlaceholderTitle: {
    fontSize: 9.5,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  posterYearPill: {
    position: 'absolute',
    bottom: 5,
    left: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  posterYearText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  genreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  genreBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 7,
  },
  genreBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  proposerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  addedByText: {
    fontSize: 10,
    color: c.textMuted,
    fontWeight: '700',
  },
  movieTitle: {
    fontSize: 16,
    color: c.text,
    fontFamily: FONT_FAMILY.displaySemi,
    lineHeight: 21,
  },
  movieDirectorText: {
    fontSize: 11,
    color: c.textMuted,
    marginTop: 2,
  },
  movieSynopsisPreview: {
    fontSize: 11.5,
    lineHeight: 15.5,
    marginTop: 4,
  },
  watchedDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  watchedDateText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  movieNotesInline: {
    fontSize: 11.5,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  cardRightActions: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: 6,
  },
  cardIconActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avgBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  avgBadgeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  markWatchedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  markWatchedText: {
    fontSize: 11,
    fontWeight: '800',
  },
  orderNumPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  orderNumText: {
    fontSize: 10,
    fontWeight: '900',
  },
  sortBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  sortBarLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sortBarLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  sortChipsScroll: {
    gap: 6,
  },
  sortChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  sortChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bucketHeroCard: {
    borderRadius: 22,
    padding: 15,
    borderWidth: 1,
    marginBottom: 8,
    gap: 11,
  },
  bucketHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  bucketHeroTitleSerif: {
    fontSize: 22,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
    marginTop: 1,
  },
  bucketHeroSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  bucketPercentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 2,
  },
  bucketPercentText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  bucketProgressTrack: {
    height: 9,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  bucketProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  bucketSegmentedWrap: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  bucketFilterPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  bucketFilterText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bucketIdeasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  bucketIdeaChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  bucketIdeaChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bucketItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderRadius: 20,
    padding: SPACE[3],
    borderWidth: 1,
    borderColor: c.hairline,
    ...elevation(1, c),
  },
  dreamIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dreamTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  dreamCategoryTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  dreamCategoryTagText: {
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  dreamRightActions: {
    alignItems: 'center',
    gap: 8,
  },
  checkboxCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.8,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bucketTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontFamily: FONT_FAMILY.displaySemi,
    color: c.text,
  },
  bucketMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
    flexWrap: 'wrap',
  },
  bucketMeta: {
    fontSize: 11,
    color: c.textMuted,
    fontWeight: '600',
  },
  bucketDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 7,
  },
  bucketDoneBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  foodWheelCard: {
    backgroundColor: c.surface,
    borderRadius: RADII.lg,
    padding: SPACE[4],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: c.hairline,
    gap: SPACE[3],
    ...elevation(1, c),
  },
  foodStageHeader: {
    width: '100%' as const,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  pochitoStageHalo: {
    padding: 8,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 4,
  },
  foodWheelTitle: {
    fontSize: 20,
    color: c.text,
    fontFamily: FONT_FAMILY.display,
    marginTop: 6,
  },
  foodWheelSub: {
    fontSize: 12,
    color: c.textSecondary,
    marginTop: 3,
    textAlign: 'center',
  },
  foodResultBox: {
    width: '100%',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  foodResultLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: c.textSecondary,
    letterSpacing: 1,
  },
  foodResultValue: {
    fontSize: 22,
    fontFamily: FONT_FAMILY.display,
    marginTop: 4,
    textAlign: 'center',
  },
  spinWheelBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  spinWheelBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: c.primaryOn,
  },
  foodMenuCard: {
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
  },
  foodMenuHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  foodMenuTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.displaySemi,
  },
  foodPresetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  foodPresetText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  foodOptionsWrapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  foodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.surfaceAlt,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: c.border,
  },
  foodChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: c.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: c.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE[4],
  },
  rouletteModalCard: {
    width: '100%',
    maxWidth: 370,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
  },
  rouletteModalTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rouletteEyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  rouletteEyebrowText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  roulettePosterLarge: {
    width: 140,
    height: 204,
    borderRadius: 16,
    marginTop: 10,
    marginBottom: 12,
  },
  rouletteMovieTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: SERIF_FONT,
    textAlign: 'center',
  },
  rouletteMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  rouletteMetaText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rouletteSecondaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  modalCard: {
    width: '100%',
    maxWidth: 390,
    backgroundColor: c.surface,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  modalPosterThumb: {
    width: 72,
    height: 106,
    borderRadius: 12,
    backgroundColor: c.surfaceAlt,
  },
  modalMetaBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  modalYearTag: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modalDirectorText: {
    fontSize: 11.5,
    color: c.textMuted,
    marginTop: 2,
  },
  modalProposerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: c.text,
    fontFamily: SERIF_FONT,
  },
  modalSubtitle: {
    fontSize: 11.5,
    color: c.textSecondary,
    fontWeight: '600',
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  synopsisBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    marginBottom: 10,
  },
  synopsisLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  synopsisText: {
    fontSize: 12,
    lineHeight: 17,
  },
  modalWatchedDateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  modalWatchedDateText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  modalRatingsContainer: {
    gap: 8,
    marginBottom: 10,
  },
  partnerRatingCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
  },
  partnerRatingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  partnerRatingName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  partnerRatingValue: {
    fontSize: 12,
    fontWeight: '800',
  },
  starsPickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  modalLiveAvgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
  },
  modalLiveAvgText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: c.textSecondary,
    marginBottom: 6,
    marginTop: 4,
  },
  modalInput: {
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    minHeight: 74,
    color: c.text,
  },
  modalPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 12,
  },
  modalPrimaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: c.primaryOn,
  },
  modalFooterActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  modalSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalSecondaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
