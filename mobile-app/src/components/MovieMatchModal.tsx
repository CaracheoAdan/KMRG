import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from './ui/Icon';
import { useTheme } from '../contexts/ThemeContext';
import { ThemeBackdrop } from './ThemeBackdrop';
import { MovieItem, MovieMatchSession, MovieMatchVote, UserProfile } from '../types';
import {
  castMovieMatchVote,
  createEmptyMovieMatchSession,
  getMatchedMovies,
  getUnvotedPendingMovies,
  isInstantMovieMatch,
  normalizeMovieMatchSession,
  undoMovieMatchVote,
} from '../services/feature/movieMatchLogic';
import { triggerCelebrationHaptic, triggerLightTap } from '../utils/haptics';
import { playGameSound } from '../services/gameSoundService';
import { notifyPartnerPushByProfile } from '../services/NotificationService';

interface MovieMatchModalProps {
  visible: boolean;
  onClose: () => void;
  movies: MovieItem[];
  session?: MovieMatchSession;
  currentProfile: UserProfile;
  partnerDisplayName: string;
  onUpdateSession: (nextSession: MovieMatchSession) => void;
}

export const MovieMatchModal: React.FC<MovieMatchModalProps> = ({
  visible,
  onClose,
  movies,
  session,
  currentProfile,
  partnerDisplayName,
  onUpdateSession,
}) => {
  const { colors, primaryColor } = useTheme();
  const [recentMatch, setRecentMatch] = useState<MovieItem | null>(null);
  const [voteHistory, setVoteHistory] = useState<string[]>([]);

  const activeSession = useMemo(
    () => normalizeMovieMatchSession(session),
    [session],
  );

  const pendingMovies = useMemo(() => movies.filter((m) => !m.watched), [movies]);
  const unvoted = useMemo(
    () => getUnvotedPendingMovies(pendingMovies, activeSession, currentProfile),
    [pendingMovies, activeSession, currentProfile],
  );
  const matches = useMemo(
    () => getMatchedMovies(pendingMovies, activeSession),
    [pendingMovies, activeSession],
  );

  const currentMovie = unvoted[0] ?? null;

  const partnerVotesCount = useMemo(() => {
    const map =
      currentProfile === 'Karla' ? activeSession.votesJavier : activeSession.votesKarla;
    return Object.keys(map || {}).length;
  }, [activeSession, currentProfile]);

  const handleVote = (vote: MovieMatchVote) => {
    if (!currentMovie) return;
    const isMatch = isInstantMovieMatch(
      activeSession,
      currentProfile,
      currentMovie.id,
      vote,
    );
    const next = castMovieMatchVote(activeSession, currentProfile, currentMovie.id, vote);
    setVoteHistory((prev) => [...prev, currentMovie.id]);
    onUpdateSession(next);
    if (isMatch) {
      triggerCelebrationHaptic();
      playGameSound('victory');
      setRecentMatch(currentMovie);
      void notifyPartnerPushByProfile(
        currentProfile,
        '🎬 ¡Match de Película!',
        `¡Ambos eligieron "${currentMovie.title}" para ver juntos!`,
        { type: 'MOVIE_UPDATE', movieId: currentMovie.id }
      );
    } else {
      triggerLightTap();
      playGameSound('tap');
    }
  };

  const handleUndoLastVote = () => {
    const lastId = voteHistory[voteHistory.length - 1];
    if (!lastId) return;
    setVoteHistory((prev) => prev.slice(0, -1));
    if (recentMatch?.id === lastId) {
      setRecentMatch(null);
    }
    onUpdateSession(undoMovieMatchVote(activeSession, currentProfile, lastId));
  };

  const handleReset = () => {
    Alert.alert(
      'Reiniciar ronda de Match',
      'Se borrarán los votos actuales de ambos para empezar una nueva selección. ¿Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reiniciar',
          style: 'destructive',
          onPress: () => {
            setRecentMatch(null);
            setVoteHistory([]);
            onUpdateSession(createEmptyMovieMatchSession());
          },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <ThemeBackdrop />
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.headerIcon, { backgroundColor: `${primaryColor}18` }]}>
              <Ionicons name="film" size={20} color={primaryColor} />
            </View>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>Match de Películas</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {partnerDisplayName} ha votado {partnerVotesCount} de {pendingMovies.length}
              </Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            {voteHistory.length > 0 ? (
              <TouchableOpacity
                onPress={handleUndoLastVote}
                style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
                accessibilityRole="button"
                accessibilityLabel="Deshacer último voto"
              >
                <Ionicons name="arrow-undo-outline" size={18} color={primaryColor} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={handleReset}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
              accessibilityRole="button"
              accessibilityLabel="Reiniciar sesión de Match"
            >
              <Ionicons name="refresh" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceAlt }]}
              accessibilityRole="button"
              accessibilityLabel="Cerrar Match de Películas"
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {recentMatch ? (
            <View
              style={[
                styles.celebrationBanner,
                { backgroundColor: `${primaryColor}18`, borderColor: primaryColor },
              ]}
            >
              <Ionicons name="sparkles" size={22} color={primaryColor} />
              <View style={styles.celebrationTextCol}>
                <Text style={[styles.celebrationTitle, { color: primaryColor }]}>
                  ¡Es un Match de Cine!
                </Text>
                <Text style={[styles.celebrationSub, { color: colors.text }]}>
                  Ambos quieren ver "{recentMatch.title}"
                </Text>
              </View>
              <TouchableOpacity onPress={() => setRecentMatch(null)}>
                <Ionicons name="close" size={18} color={primaryColor} />
              </TouchableOpacity>
            </View>
          ) : null}

          {pendingMovies.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="film-outline" size={36} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No hay películas pendientes
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                Agrega películas en su lista de pendientes para empezar a hacer Match juntos.
              </Text>
            </View>
          ) : currentMovie ? (
            <View style={[styles.deckCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.progressText, { color: colors.textMuted }]}>
                Te faltan {unvoted.length} por votar
              </Text>
              {currentMovie.posterUrl ? (
                <Image
                  source={{ uri: currentMovie.posterUrl }}
                  style={styles.poster}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.posterPlaceholder, { backgroundColor: `${primaryColor}14` }]}>
                  <Ionicons name="film-outline" size={48} color={primaryColor} />
                </View>
              )}

              <Text style={[styles.movieTitle, { color: colors.text }]}>
                {currentMovie.title}
              </Text>
              <Text style={[styles.movieMeta, { color: colors.textSecondary }]}>
                {currentMovie.genre}
                {currentMovie.year ? ` · ${currentMovie.year}` : ''}
              </Text>
              {currentMovie.synopsis ? (
                <Text
                  style={[styles.movieSynopsis, { color: colors.textSecondary }]}
                  numberOfLines={3}
                >
                  {currentMovie.synopsis}
                </Text>
              ) : null}

              <View style={styles.voteRow}>
                <TouchableOpacity
                  onPress={() => handleVote('no')}
                  activeOpacity={0.8}
                  style={[styles.voteBtn, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
                >
                  <Ionicons name="close-circle" size={26} color={colors.danger} />
                  <Text style={[styles.voteLabel, { color: colors.text }]}>Hoy paso</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleVote('yes')}
                  activeOpacity={0.85}
                  style={[styles.voteBtn, { backgroundColor: primaryColor, borderColor: primaryColor }]}
                >
                  <Ionicons name="heart" size={26} color="#ffffff" />
                  <Text style={[styles.voteLabel, { color: '#ffffff' }]}>¡Sí, vamos!</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="checkmark-circle" size={38} color={primaryColor} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                ¡Ya votaste todas las pendientes!
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                {matches.length > 0
                  ? `Tienen ${matches.length} ${matches.length === 1 ? 'película en común' : 'películas en común'} listas para hoy.`
                  : `Esperando los votos de ${partnerDisplayName} o reinicia para una nueva ronda.`}
              </Text>
            </View>
          )}

          {/* Lista de Matches */}
          <View style={styles.matchesSection}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Matches de hoy ({matches.length})
            </Text>
            {matches.length === 0 ? (
              <Text style={[styles.noMatchesText, { color: colors.textMuted }]}>
                Cuando ambos elijan "¡Sí, vamos!" en la misma película, aparecerá aquí al instante.
              </Text>
            ) : (
              matches.map((m) => (
                <View
                  key={m.id}
                  style={[
                    styles.matchRow,
                    { backgroundColor: colors.surface, borderColor: `${primaryColor}40` },
                  ]}
                >
                  <Ionicons name="heart" size={18} color={primaryColor} />
                  <View style={styles.matchBody}>
                    <Text style={[styles.matchTitle, { color: colors.text }]}>{m.title}</Text>
                    <Text style={[styles.matchGenre, { color: colors.textSecondary }]}>
                      {m.genre}
                      {m.year ? ` · ${m.year}` : ''}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  celebrationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  celebrationTextCol: {
    flex: 1,
  },
  celebrationTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  celebrationSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  deckCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 10,
  },
  progressText: {
    fontSize: 11.5,
    fontWeight: '700',
    alignSelf: 'flex-end',
  },
  poster: {
    width: 170,
    height: 245,
    borderRadius: 16,
  },
  posterPlaceholder: {
    width: 170,
    height: 220,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  movieTitle: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  movieMeta: {
    fontSize: 13,
    fontWeight: '600',
  },
  movieSynopsis: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  voteRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 8,
  },
  voteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  voteLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  matchesSection: {
    gap: 8,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  noMatchesText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  matchBody: {
    flex: 1,
  },
  matchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  matchGenre: {
    fontSize: 12,
  },
});
