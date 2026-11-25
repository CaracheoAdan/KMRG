import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { useTheme } from '../../contexts/ThemeContext';
import { FeatureButton, FeatureCard, FeatureModalProps, FeatureModalShell } from './FeatureModalShell';
import { PochitoBear } from '../PochitoBear';
import {
  getGamesState,
  getHomeState,
  getMoviesState,
} from '../../services/CoupleSyncService';
import { calculateTimeTogether } from '../../services/StorageService';
import { fetchDailyAnswers } from '../../services/feature/dailyQuestionService';
import {
  computePochitoProgression,
  PochitoProgressionSummary,
} from '../../services/feature/pochitoProgression';
import type { PetAccessoryType } from '../../types';

export const PochitoAchievementsModal: React.FC<FeatureModalProps> = ({
  visible,
  onClose,
}) => {
  const { colors, primaryColor } = useTheme();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accessory, setAccessory] = useState<PetAccessoryType>('none');
  const [summary, setSummary] = useState<PochitoProgressionSummary | null>(null);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [home, games, movies, answers] = await Promise.all([
        getHomeState(),
        getGamesState().catch(() => null),
        getMoviesState().catch(() => null),
        fetchDailyAnswers(false).catch(() => []),
      ]);
      const { totalDays } = calculateTimeTogether(home.anniversaryDate);
      const totalGamePoints = games
        ? (games.leaderboard?.pointsKarla || 0) + (games.leaderboard?.pointsJavier || 0)
        : 0;
      const watchedMoviesCount = movies
        ? movies.movies.filter((m) => m.watched).length
        : 0;
      setAccessory(home.couplePet?.accessory || 'none');
      setSummary(
        computePochitoProgression({
          daysTogether: totalDays,
          streakCount: home.streakCount || 1,
          heartsFedTotal: home.couplePet?.heartsFedTotal || 0,
          totalGamePoints,
          watchedMoviesCount,
          answeredQuestionsCount: answers.length,
        }),
      );
    } catch {
      setLoadError('No pudimos cargar el progreso de Pochito. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    void loadProgress();
  }, [visible, loadProgress]);

  return (
    <FeatureModalShell
      visible={visible}
      onClose={onClose}
      title="Logros de Pochito"
      subtitle="Su progreso combinado de juegos, rachas, cine y cariño"
      icon="trophy"
    >
      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={primaryColor} />
        </View>
      ) : loadError || !summary ? (
        <View style={styles.loadingBox}>
          <Ionicons name="alert-circle" size={28} color={colors.danger} />
          <Text style={[styles.xpText, { color: colors.textSecondary, marginVertical: 8 }]}>
            {loadError || 'No pudimos cargar los logros.'}
          </Text>
          <FeatureButton
            label="Reintentar"
            icon="refresh"
            variant="ghost"
            onPress={() => void loadProgress()}
          />
        </View>
      ) : (
        <>
          <FeatureCard>
            <View style={styles.heroRow}>
              <PochitoBear mood="feliz" size="md" accessory={accessory} isAnimated />
              <View style={styles.heroInfo}>
                <Text style={[styles.levelBadge, { color: primaryColor }]}>
                  NIVEL {summary.level}
                </Text>
                <Text style={[styles.levelTitle, { color: colors.text }]}>
                  {summary.title}
                </Text>
                <Text style={[styles.xpText, { color: colors.textSecondary }]}>
                  {summary.totalXp} XP total · {summary.xpInLevel}/{summary.xpForNextLevel} para subir
                </Text>
                <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        backgroundColor: primaryColor,
                        width: `${Math.round(summary.progressRatio * 100)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            </View>
          </FeatureCard>

          <Text style={[styles.sectionHeader, { color: colors.text }]}>
            Logros desbloqueados ({summary.unlockedAchievementsCount}/{summary.achievements.length})
          </Text>

          {summary.achievements.map((ach) => (
            <FeatureCard key={ach.id}>
              <View style={styles.achRow}>
                <View
                  style={[
                    styles.achIcon,
                    {
                      backgroundColor: ach.unlocked
                        ? `${primaryColor}20`
                        : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Ionicons
                    name={ach.icon as any}
                    size={20}
                    color={ach.unlocked ? primaryColor : colors.textMuted}
                  />
                </View>
                <View style={styles.achBody}>
                  <View style={styles.achTitleRow}>
                    <Text style={[styles.achTitle, { color: colors.text }]}>
                      {ach.title}
                    </Text>
                    {ach.unlocked ? (
                      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                    ) : (
                      <Text style={[styles.pctText, { color: colors.textMuted }]}>
                        {Math.round(ach.progress * 100)}%
                      </Text>
                    )}
                  </View>
                  <Text style={[styles.achDesc, { color: colors.textSecondary }]}>
                    {ach.description}
                  </Text>
                  <View style={[styles.smallTrack, { backgroundColor: colors.surfaceAlt }]}>
                    <View
                      style={[
                        styles.smallFill,
                        {
                          backgroundColor: ach.unlocked ? colors.success : primaryColor,
                          width: `${Math.round(ach.progress * 100)}%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              </View>
            </FeatureCard>
          ))}
        </>
      )}
    </FeatureModalShell>
  );
};

const styles = StyleSheet.create({
  loadingBox: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  levelBadge: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  levelTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  xpText: {
    fontSize: 12,
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 4,
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
    marginTop: 4,
  },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  achIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achBody: {
    flex: 1,
    gap: 4,
  },
  achTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  achTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  pctText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  achDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  smallTrack: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 2,
  },
  smallFill: {
    height: '100%',
    borderRadius: 999,
  },
});
