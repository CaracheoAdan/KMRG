import React from 'react';
import { Image, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from './ui/Icon';
import { FadeSection, PressableScale } from './ui/Kit';
import {
  MoodMascot,
  PRESET_FEELINGS,
  resolveFeelingType,
  getFeelingLabel,
} from './MoodMascot';
import type { ThemePalette } from '../theme/designSystem';
import { HomeState, UserProfile } from '../types';

export const getAuraColor = (feelingType: string, defaultColor: string): string => {
  const found = PRESET_FEELINGS.find((f) => f.id === feelingType);
  return found?.auraColor || defaultColor;
};

export const formatRelativeTime = (dateStr?: string): string => {
  if (!dateStr) return '';
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return '';
  const diffSec = Math.floor((now - then) / 1000);
  if (diffSec < 60) return 'Justo ahora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `hace ${diffHrs}h`;
  const diffDays = Math.floor(diffHrs / 24);
  return `hace ${diffDays}d`;
};

export interface TodayMoodsSectionStyles {
  sectionMoodBlock: StyleProp<ViewStyle>;
  sectionHeaderRow: StyleProp<ViewStyle>;
  dsSectionTitle: StyleProp<TextStyle>;
  harmonyBadge: StyleProp<ViewStyle>;
  harmonyBadgeText: StyleProp<TextStyle>;
  dsLinkBtn: StyleProp<ViewStyle>;
  dsLinkText: StyleProp<TextStyle>;
  moodCardsRow: StyleProp<ViewStyle>;
  dsCard: StyleProp<ViewStyle>;
  moodCard: StyleProp<ViewStyle>;
  moodCardHeader: StyleProp<ViewStyle>;
  moodPersonGroup: StyleProp<ViewStyle>;
  moodAvatarInline: StyleProp<any>;
  moodPersonName: StyleProp<TextStyle>;
  meBadge: StyleProp<ViewStyle>;
  meBadgeText: StyleProp<TextStyle>;
  moodRelativeTime: StyleProp<TextStyle>;
  moodHeroStrip: StyleProp<ViewStyle>;
  moodHeroInfo: StyleProp<ViewStyle>;
  feelingChip: StyleProp<ViewStyle>;
  feelingChipText: StyleProp<TextStyle>;
  moodSongRow: StyleProp<ViewStyle>;
  moodSongChipText: StyleProp<TextStyle>;
  thoughtQuoteBox: StyleProp<ViewStyle>;
  thoughtMessageText: StyleProp<TextStyle>;
}

interface TodayMoodsSectionProps {
  moods: HomeState['moods'];
  currentProfile: UserProfile | null;
  emotionalHarmony: { badge: string; icon: any };
  colors: ThemePalette;
  styles: TodayMoodsSectionStyles;
  getAvatarUri: (person: UserProfile) => string | null | undefined;
  getDisplayName: (person: UserProfile) => string;
  onEditMyMood: () => void;
}

/**
 * Sección memoizada "Nuestro estado hoy" para evitar re-renders cuando cambian otras zonas de Hoy.
 */
export const TodayMoodsSection: React.FC<TodayMoodsSectionProps> = React.memo(
  ({
    moods,
    currentProfile,
    emotionalHarmony,
    colors,
    styles,
    getAvatarUri,
    getDisplayName,
    onEditMyMood,
  }) => {
    return (
      <FadeSection index={2} style={styles.sectionMoodBlock}>
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            <Text style={styles.dsSectionTitle} maxFontSizeMultiplier={1.2}>
              Nuestro estado hoy
            </Text>
            <View
              style={[
                styles.harmonyBadge,
                { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}30` },
              ]}
            >
              <Ionicons name={emotionalHarmony.icon} size={10} color={colors.primary} />
              <Text style={[styles.harmonyBadgeText, { color: colors.primary }]} numberOfLines={1}>
                {emotionalHarmony.badge}
              </Text>
            </View>
          </View>
          <PressableScale onPress={onEditMyMood} style={styles.dsLinkBtn} scaleTo={0.94}>
            <Ionicons name="create-outline" size={13} color={colors.primary} />
            <Text style={[styles.dsLinkText, { color: colors.primary }]} maxFontSizeMultiplier={1.2}>
              Editar
            </Text>
          </PressableScale>
        </View>

        <View style={styles.moodCardsRow}>
          {(['Karla', 'Javier'] as const).map((person) => {
            const m = moods[person];
            const isMe = currentProfile === person;
            const feelingType = resolveFeelingType(m?.feeling, m?.emoji, m?.status);
            const feelingObj = PRESET_FEELINGS.find((f) => f.id === feelingType);
            const auraColor = getAuraColor(feelingType, colors.primary);
            const avatarUri = getAvatarUri(person);
            const relativeTime = formatRelativeTime(m?.updatedAt);

            return (
              <PressableScale
                key={person}
                onPress={isMe ? onEditMyMood : undefined}
                disabled={!isMe}
                scaleTo={0.97}
                style={[
                  styles.dsCard,
                  styles.moodCard,
                  { flex: 1 },
                  isMe && { borderWidth: 1.5, borderColor: `${colors.primary}45` },
                ]}
              >
                <View style={styles.moodCardHeader}>
                  <View style={styles.moodPersonGroup}>
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={[styles.moodAvatarInline, { borderColor: auraColor }]}
                      />
                    ) : (
                      <View
                        style={[
                          styles.moodAvatarInline,
                          {
                            borderColor: auraColor,
                            backgroundColor: auraColor,
                            alignItems: 'center',
                            justifyContent: 'center',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: '#ffffff' }}>
                          {person[0]}
                        </Text>
                      </View>
                    )}
                    <Text
                      style={styles.moodPersonName}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                    >
                      {getDisplayName(person)}
                    </Text>
                  </View>
                  {isMe ? (
                    <View style={[styles.meBadge, { backgroundColor: `${colors.primary}18` }]}>
                      <Text style={[styles.meBadgeText, { color: colors.primary }]}>Tú</Text>
                    </View>
                  ) : relativeTime ? (
                    <Text style={styles.moodRelativeTime} numberOfLines={1}>
                      {relativeTime}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.moodHeroStrip,
                    {
                      backgroundColor: `${auraColor}10`,
                      borderColor: `${auraColor}28`,
                    },
                  ]}
                >
                  <MoodMascot feeling={feelingType} size="sm" accentColor={auraColor} />
                  <View style={styles.moodHeroInfo}>
                    <View
                      style={[
                        styles.feelingChip,
                        {
                          backgroundColor: colors.surface,
                          borderColor: `${auraColor}45`,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <Ionicons
                        name={(feelingObj?.icon || 'happy') as any}
                        size={10.5}
                        color={auraColor}
                      />
                      <Text
                        style={[styles.feelingChipText, { color: auraColor }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.15}
                      >
                        {getFeelingLabel(feelingType, person)}
                      </Text>
                    </View>
                    {m?.song ? (
                      <View style={styles.moodSongRow}>
                        <Ionicons name="musical-notes" size={10} color={colors.primary} />
                        <Text style={styles.moodSongChipText} numberOfLines={1}>
                          {m.song}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    styles.thoughtQuoteBox,
                    { backgroundColor: `${colors.surfaceAlt}90`, borderColor: colors.border },
                  ]}
                >
                  <Text
                    style={[styles.thoughtMessageText, { color: colors.text }]}
                    numberOfLines={2}
                    maxFontSizeMultiplier={1.2}
                  >
                    “{m?.status?.trim() || 'Pensando en ti'}”
                  </Text>
                </View>
              </PressableScale>
            );
          })}
        </View>
      </FadeSection>
    );
  }
);

TodayMoodsSection.displayName = 'TodayMoodsSection';
