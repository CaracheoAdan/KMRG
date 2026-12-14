import React from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { PressableScale, PrimaryButton } from '../ui/Kit';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import { triggerSelection, triggerSoftSuccess } from '../../utils/haptics';
import type { LetterExtraData, Message } from '../../types';

export interface TodayLetterModalProps {
  visible: boolean;
  onClose: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  message: Message | null;
  parsedText: string;
  parsedPhotoUrl?: string | null;
  currentLetterExtra?: LetterExtraData;
  letterReactionDraft: string | null;
  setLetterReactionDraft: (emoji: string | null) => void;
  letterReplyDraft: string;
  setLetterReplyDraft: (text: string) => void;
  onSaveReactionOrReply: (reaction?: string, reply?: string) => Promise<void>;
}

const REACTION_EMOJIS = ['❤️', '🥺', '🥰', '😭', '🔥', '✨'];

export const TodayLetterModal: React.FC<TodayLetterModalProps> = React.memo(
  ({
    visible,
    onClose,
    colors,
    primaryColor,
    message,
    parsedText,
    parsedPhotoUrl,
    currentLetterExtra,
    letterReactionDraft,
    setLetterReactionDraft,
    letterReplyDraft,
    setLetterReplyDraft,
    onSaveReactionOrReply,
  }) => {
    return (
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title="Carta del Día"
        subtitle={`Escrita con amor por ${message?.sender === 'Karla' ? 'Karlita' : 'Javier'}`}
        icon="mail-open"
        maxHeightRatio={0.88}
      >
        <View style={localStyles.letterPaper}>
          <Text
            style={[
              localStyles.fullLetterText,
              { color: colors.text, fontFamily: FONT_FAMILY.displaySemi },
            ]}
          >
            “{parsedText}”
          </Text>

          {parsedPhotoUrl ? (
            <View
              style={[
                localStyles.photoWrap,
                { borderColor: colors.hairline },
              ]}
            >
              <Image
                source={{ uri: parsedPhotoUrl }}
                style={[localStyles.photo, { backgroundColor: colors.surfaceAlt }]}
                resizeMode="cover"
              />
            </View>
          ) : null}
        </View>

        {/* Barra de Reacciones Rápidas a la Carta */}
        <View style={[localStyles.reactionSection, { borderTopColor: colors.hairline }]}>
          <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
            Deja una reacción en esta carta
          </Text>
          <View style={localStyles.reactionRow}>
            {REACTION_EMOJIS.map((emoji) => {
              const isSelected =
                (letterReactionDraft ?? currentLetterExtra?.reaction) === emoji;
              return (
                <PressableScale
                  key={emoji}
                  onPress={() => {
                    triggerSelection();
                    setLetterReactionDraft(emoji);
                  }}
                  style={[
                    localStyles.reactionBtn,
                    {
                      backgroundColor: isSelected ? colors.accentSoft : colors.surfaceAlt,
                      borderColor: isSelected ? primaryColor : colors.hairline,
                    },
                  ]}
                  accessibilityLabel={`Reaccionar con ${emoji}`}
                >
                  <Text style={localStyles.reactionEmoji}>{emoji}</Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        {/* Nota de agradecimiento pegada a la carta */}
        <View
          style={[
            localStyles.noteBox,
            {
              backgroundColor: colors.isDark
                ? 'rgba(217, 137, 91, 0.14)'
                : '#FDF4E7',
              borderColor: colors.isDark
                ? 'rgba(217, 137, 91, 0.3)'
                : 'rgba(217, 137, 91, 0.28)',
            },
          ]}
        >
          <View style={localStyles.noteHeader}>
            <Ionicons name="bookmark" size={14} color={colors.warning} />
            <Text
              style={[
                TYPE_SCALE.caption,
                { color: colors.warning, fontFamily: FONT_FAMILY.sansSemi },
              ]}
            >
              Nota de agradecimiento pegada a esta carta
            </Text>
          </View>
          <View style={localStyles.noteInputRow}>
            <TextInput
              value={letterReplyDraft}
              onChangeText={setLetterReplyDraft}
              placeholder="Escribe una pequeña nota..."
              placeholderTextColor={colors.textMuted}
              style={[
                localStyles.noteInput,
                {
                  backgroundColor: colors.surface,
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
                const finalReaction =
                  letterReactionDraft || currentLetterExtra?.reaction;
                await onSaveReactionOrReply(
                  finalReaction || undefined,
                  letterReplyDraft,
                );
                triggerSoftSuccess();
                onClose();
              }}
            />
          </View>
        </View>
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  letterPaper: {
    gap: SPACE[3],
  },
  fullLetterText: {
    fontSize: 19,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  photoWrap: {
    borderRadius: RADII.md,
    overflow: 'hidden',
    borderWidth: 1,
  },
  photo: {
    width: '100%',
    height: 210,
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
    fontSize: 19,
  },
  noteBox: {
    padding: SPACE[3],
    borderRadius: RADII.md,
    borderWidth: 1,
    gap: SPACE[2],
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  noteInput: {
    flex: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: FONT_FAMILY.sans,
    borderWidth: 1,
    minHeight: 44,
  },
});
