import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Celebration } from '../ui/Celebration';
import { Badge } from '../ui/Chip';
import { PrimaryButton } from '../ui/Kit';
import { NumberTicker } from '../ui/NumberTicker';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
  type ThemePalette,
} from '../../theme/designSystem';

export interface MilestoneCelebrationModalProps {
  visible: boolean;
  onClose: () => void;
  onEditAnniversary: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  celebrationInfo: {
    emoji: string;
    badgeText: string;
    title: string;
    subtitle: string;
    totalDays: number;
    isSpecialToday: boolean;
    nextMesarioNumber: number;
    nextMesarioDaysLeft: number;
    nextMilestoneDays: number;
    nextMilestoneDaysLeft: number;
  };
  timeTogether: {
    years: number;
    months: number;
    days: number;
  };
}

export const MilestoneCelebrationModal: React.FC<MilestoneCelebrationModalProps> = React.memo(
  ({
    visible,
    onClose,
    onEditAnniversary,
    colors,
    primaryColor,
    celebrationInfo,
    timeTogether,
  }) => {
    const [celebrationCount, setCelebrationCount] = useState(0);

    useEffect(() => {
      if (visible) {
        setCelebrationCount((c) => c + 1);
      }
    }, [visible]);

    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={[localStyles.overlay, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              localStyles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
              },
              elevation(3, colors),
            ]}
          >
            <Celebration trigger={celebrationCount} />

            <View
              style={[
                localStyles.emojiHalo,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: `${primaryColor}35`,
                },
              ]}
            >
              <Text style={localStyles.emoji}>{celebrationInfo.emoji}</Text>
            </View>

            <Badge label={celebrationInfo.badgeText.toUpperCase()} tone="accent" />

            <Text style={[localStyles.title, { color: colors.text }]}>
              {celebrationInfo.title}
            </Text>

            <View
              style={[
                localStyles.heroCountBox,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: `${primaryColor}28`,
                },
              ]}
            >
              <Text style={[localStyles.heroCount, { color: primaryColor }]}>
                <NumberTicker
                  value={celebrationInfo.totalDays}
                  style={[localStyles.heroCount, { color: primaryColor }]}
                />{' '}
                Días Juntos
              </Text>
              <Text
                style={[
                  TYPE_SCALE.caption,
                  TYPE_SCALE.numeric,
                  { color: colors.textSecondary, marginTop: 2 },
                ]}
              >
                {timeTogether.years > 0 ? `${timeTogether.years}a ` : ''}
                {timeTogether.months > 0 ? `${timeTogether.months}m ` : ''}
                {timeTogether.days}d de amor
              </Text>
            </View>

            <Text style={[localStyles.subtitle, { color: colors.textSecondary }]}>
              {celebrationInfo.subtitle}
            </Text>

            {/* Próximas Metas y Mesarios */}
            <View
              style={[
                localStyles.milestonesCard,
                {
                  backgroundColor: colors.surfaceAlt,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <View style={localStyles.milestoneRow}>
                <View style={localStyles.milestoneLeft}>
                  <Text style={localStyles.milestoneEmoji}>🥂</Text>
                  <View style={localStyles.milestoneTextCol}>
                    <Text
                      style={[
                        localStyles.milestoneTitle,
                        { color: colors.text },
                      ]}
                    >
                      Mesario #{celebrationInfo.nextMesarioNumber}
                    </Text>
                    <Text
                      style={[localStyles.milestoneSub, { color: colors.textMuted }]}
                    >
                      Cada mes en su día especial
                    </Text>
                  </View>
                </View>
                <Badge
                  tone="accent"
                  label={`En ${celebrationInfo.nextMesarioDaysLeft} ${
                    celebrationInfo.nextMesarioDaysLeft === 1 ? 'día' : 'días'
                  }`}
                />
              </View>

              <View style={[localStyles.divider, { backgroundColor: colors.hairline }]} />

              <View style={localStyles.milestoneRow}>
                <View style={localStyles.milestoneLeft}>
                  <Text style={localStyles.milestoneEmoji}>✨</Text>
                  <View style={localStyles.milestoneTextCol}>
                    <Text
                      style={[
                        localStyles.milestoneTitle,
                        { color: colors.text },
                      ]}
                    >
                      Meta de {celebrationInfo.nextMilestoneDays} Días
                    </Text>
                    <Text
                      style={[localStyles.milestoneSub, { color: colors.textMuted }]}
                    >
                      Días redondos (100, 200, 365, 500...)
                    </Text>
                  </View>
                </View>
                <Badge
                  tone="warning"
                  label={`En ${celebrationInfo.nextMilestoneDaysLeft}d`}
                />
              </View>
            </View>

            <View style={localStyles.actionsRow}>
              <PrimaryButton
                variant="secondary"
                size="sm"
                label="Editar fecha"
                onPress={onEditAnniversary}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                variant="primary"
                size="sm"
                label={celebrationInfo.isSpecialToday ? '¡Celebrar Juntos! 💜' : 'Cerrar'}
                onPress={onClose}
                style={{ flex: 1.4 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    );
  },
);

const localStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACE[5],
  },
  card: {
    width: '100%',
    maxWidth: 390,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: SPACE[5],
    alignItems: 'center',
    gap: SPACE[2],
    position: 'relative',
  },
  emojiHalo: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emoji: {
    fontSize: 32,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
    textAlign: 'center',
    marginTop: 4,
  },
  heroCountBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: SPACE[3],
    paddingHorizontal: SPACE[4],
    alignItems: 'center',
    marginTop: 4,
  },
  heroCount: {
    fontSize: 30,
    lineHeight: 36,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.5,
  },
  subtitle: {
    ...TYPE_SCALE.callout,
    textAlign: 'center',
    paddingHorizontal: SPACE[2],
    marginVertical: SPACE[1],
  },
  milestonesCard: {
    width: '100%',
    borderRadius: RADII.md,
    padding: SPACE[3],
    gap: SPACE[2],
    borderWidth: 1,
    marginBottom: SPACE[2],
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  milestoneLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  milestoneEmoji: {
    fontSize: 18,
  },
  milestoneTextCol: {
    flex: 1,
  },
  milestoneTitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  milestoneSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sans,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    width: '100%',
    marginTop: SPACE[1],
  },
});
