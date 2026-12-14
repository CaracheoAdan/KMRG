import React, { useEffect, useState } from 'react';
import { Animated, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Celebration } from '../ui/Celebration';
import { PressableScale, PrimaryButton } from '../ui/Kit';
import { formatDisplayDate, parseLetterContentAndPhoto } from '../../services/StorageService';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import { triggerSelection, triggerSoftSuccess } from '../../utils/haptics';
import type { HomeState, Message } from '../../types';

export interface MemoryLetterModalProps {
  selectedLetter: Message | null;
  onClose: () => void;
  letterAnim: Animated.Value;
  homeState: HomeState;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  resolveLetterPersonName: (raw?: string | null) => string;
  selectedReactionDraft: string | null;
  setSelectedReactionDraft: (emoji: string | null) => void;
  letterReplyInput: string;
  setLetterReplyInput: (text: string) => void;
  onSaveReaction: (reaction?: string, reply?: string) => Promise<void>;
}

const REACTION_EMOJIS = ['❤️', '🥺', '🥰', '😭', '🔥', '✨'];

export const MemoryLetterModal: React.FC<MemoryLetterModalProps> = React.memo(
  ({
    selectedLetter,
    onClose,
    homeState,
    colors,
    primaryColor,
    resolveLetterPersonName,
    selectedReactionDraft,
    setSelectedReactionDraft,
    letterReplyInput,
    setLetterReplyInput,
    onSaveReaction,
  }) => {
    const [openCelebration, setOpenCelebration] = useState(0);
    const accent = selectedLetter?.theme_color || primaryColor;

    useEffect(() => {
      if (selectedLetter) {
        setOpenCelebration((c) => c + 1);
      }
    }, [selectedLetter]);

    const extra = selectedLetter ? homeState.letterExtras?.[selectedLetter.id] : undefined;
    const parsed = parseLetterContentAndPhoto(selectedLetter?.content, extra?.photoUrl);

    return (
      <BottomSheet
        visible={Boolean(selectedLetter)}
        onClose={onClose}
        title={
          selectedLetter
            ? `Carta del ${formatDisplayDate(selectedLetter.scheduled_date)}`
            : 'Carta'
        }
        subtitle={`Para ${resolveLetterPersonName(selectedLetter?.recipient)} · Con amor, ${resolveLetterPersonName(selectedLetter?.sender)}`}
        icon="mail-open"
        maxHeightRatio={0.88}
      >
        <View style={localStyles.wrap}>
          <Celebration trigger={openCelebration} colors={[accent, '#D9895B', '#6E8B74']} />

          <View
            style={[
              localStyles.paperCard,
              {
                backgroundColor: colors.paper,
                borderColor: colors.hairline,
                borderLeftColor: accent,
              },
            ]}
          >
            <Text
              style={[
                localStyles.letterFullContent,
                { color: colors.text, fontFamily: FONT_FAMILY.displaySemi },
              ]}
            >
              “{parsed.text}”
            </Text>

            {parsed.photoUrl ? (
              <View style={[localStyles.photoWrap, { borderColor: colors.hairline }]}>
                <Image
                  source={{ uri: parsed.photoUrl }}
                  style={[localStyles.photo, { backgroundColor: colors.surfaceAlt }]}
                  resizeMode="cover"
                />
              </View>
            ) : null}
          </View>

          <View style={[localStyles.reactionSection, { borderTopColor: colors.hairline }]}>
            <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
              Reacción a este recuerdo
            </Text>
            <View style={localStyles.reactionRow}>
              {REACTION_EMOJIS.map((emoji) => {
                const active = (selectedReactionDraft ?? extra?.reaction) === emoji;
                return (
                  <PressableScale
                    key={emoji}
                    onPress={() => {
                      triggerSelection();
                      setSelectedReactionDraft(emoji);
                    }}
                    style={[
                      localStyles.reactionBtn,
                      {
                        backgroundColor: active ? colors.accentSoft : colors.surfaceAlt,
                        borderColor: active ? primaryColor : colors.hairline,
                      },
                    ]}
                  >
                    <Text style={localStyles.reactionEmoji}>{emoji}</Text>
                  </PressableScale>
                );
              })}
            </View>

            <View style={localStyles.replyRow}>
              <TextInput
                value={letterReplyInput}
                onChangeText={setLetterReplyInput}
                placeholder="Pegar nota de agradecimiento..."
                placeholderTextColor={colors.textMuted}
                style={[
                  localStyles.replyInput,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.hairline,
                    color: colors.text,
                  },
                ]}
                maxLength={160}
              />
              <PrimaryButton
                label="Pegar"
                size="sm"
                onPress={async () => {
                  const finalReaction = selectedReactionDraft || extra?.reaction;
                  await onSaveReaction(finalReaction || undefined, letterReplyInput);
                  triggerSoftSuccess();
                  onClose();
                }}
              />
            </View>
          </View>

          <View style={localStyles.footerRow}>
            <View style={localStyles.authorBadge}>
              <Ionicons name="heart" size={13} color={accent} />
              <Text style={[TYPE_SCALE.caption, { color: colors.textMuted }]}>
                Con amor, {resolveLetterPersonName(selectedLetter?.sender)}
              </Text>
            </View>
            <PrimaryButton
              variant="secondary"
              size="sm"
              label="Guardar en Sobre"
              onPress={onClose}
            />
          </View>
        </View>
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  wrap: {
    position: 'relative',
    gap: SPACE[3],
  },
  paperCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    borderLeftWidth: 3.5,
    padding: SPACE[4],
    gap: SPACE[3],
  },
  letterFullContent: {
    fontSize: 18,
    lineHeight: 27,
  },
  photoWrap: {
    borderRadius: RADII.sm,
    overflow: 'hidden',
    borderWidth: 1,
  },
  photo: {
    width: '100%',
    height: 200,
  },
  reactionSection: {
    paddingTop: SPACE[3],
    borderTopWidth: 1,
    gap: SPACE[2],
  },
  reactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  reactionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  reactionEmoji: {
    fontSize: 18,
  },
  replyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
  replyInput: {
    flex: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: FONT_FAMILY.sans,
    borderWidth: 1,
    minHeight: 44,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACE[2],
  },
  authorBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
