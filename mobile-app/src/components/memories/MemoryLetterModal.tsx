import React, { useRef } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import { PressableScale } from '../ui/Kit';
import { formatDisplayDate, parseLetterContentAndPhoto } from '../../services/StorageService';
import { FONTS, type ThemePalette } from '../../theme/designSystem';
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
    letterAnim,
    homeState,
    colors,
    primaryColor,
    styles,
    resolveLetterPersonName,
    selectedReactionDraft,
    setSelectedReactionDraft,
    letterReplyInput,
    setLetterReplyInput,
    onSaveReaction,
  }) => {
    const selectedLetterScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    return (
      <Modal
        visible={Boolean(selectedLetter)}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.letterModalOverlay}
        >
          <Animated.View
            style={[
              styles.letterPaperCard,
              {
                backgroundColor: colors.paper,
                borderColor: colors.border,
                transform: [
                  {
                    scale: letterAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.85, 1],
                    }),
                  },
                  {
                    translateY: letterAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [40, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View
              style={[
                styles.letterModalHeaderFlap,
                { backgroundColor: selectedLetter?.theme_color || primaryColor },
              ]}
            >
              <Ionicons name="mail-open" size={16} color="#ffffff" />
              <Text style={styles.letterModalFlapText}>
                Carta del {selectedLetter ? formatDisplayDate(selectedLetter.scheduled_date) : ''}
              </Text>
            </View>

            <View style={styles.letterModalBody}>
              <View style={styles.letterHeaderDecor}>
                <Ionicons
                  name="heart"
                  size={16}
                  color={selectedLetter?.theme_color || primaryColor}
                />
                <Text style={[styles.letterRecipientText, { color: colors.textSecondary }]}>
                  Para {resolveLetterPersonName(selectedLetter?.recipient)}
                </Text>
              </View>

              <ScrollView
                ref={selectedLetterScrollRef}
                style={styles.letterScrollArea}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {(() => {
                  const extra = selectedLetter
                    ? homeState.letterExtras?.[selectedLetter.id]
                    : undefined;
                  const parsed = parseLetterContentAndPhoto(
                    selectedLetter?.content,
                    extra?.photoUrl,
                  );
                  return (
                    <>
                      <Text
                        style={[
                          styles.letterFullContent,
                          { color: colors.text, fontFamily: FONTS.serif },
                        ]}
                      >
                        {parsed.text}
                      </Text>

                      {parsed.photoUrl && (
                        <View
                          style={{
                            marginTop: 12,
                            borderRadius: 14,
                            overflow: 'hidden',
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                        >
                          <Image
                            source={{ uri: parsed.photoUrl }}
                            style={{ width: '100%', height: 200 }}
                            resizeMode="cover"
                          />
                        </View>
                      )}

                      <View
                        style={{
                          marginTop: 14,
                          paddingTop: 10,
                          borderTopWidth: 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            gap: 6,
                            marginBottom: 10,
                          }}
                        >
                          {REACTION_EMOJIS.map((emoji) => {
                            const active = (selectedReactionDraft ?? extra?.reaction) === emoji;
                            return (
                              <TouchableOpacity
                                key={emoji}
                                onPress={() => {
                                  setSelectedReactionDraft(emoji);
                                  if (Platform.OS !== 'web') Vibration.vibrate(15);
                                }}
                                style={{
                                  flex: 1,
                                  paddingVertical: 6,
                                  borderRadius: 10,
                                  alignItems: 'center',
                                  backgroundColor: active
                                    ? `${primaryColor}22`
                                    : colors.surfaceAlt,
                                  borderWidth: 1,
                                  borderColor: active ? primaryColor : colors.border,
                                }}
                              >
                                <Text style={{ fontSize: 17 }}>{emoji}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <TextInput
                            value={letterReplyInput}
                            onChangeText={setLetterReplyInput}
                            onFocus={() =>
                              setTimeout(
                                () =>
                                  selectedLetterScrollRef.current?.scrollToEnd({ animated: true }),
                                180,
                              )
                            }
                            placeholder="Pegar nota de agradecimiento..."
                            placeholderTextColor={colors.textMuted}
                            style={{
                              flex: 1,
                              backgroundColor: colors.surfaceAlt,
                              borderRadius: 10,
                              paddingHorizontal: 10,
                              paddingVertical: 7,
                              fontSize: 12,
                              color: colors.text,
                              borderWidth: 1,
                              borderColor: colors.border,
                            }}
                            maxLength={160}
                          />
                          <TouchableOpacity
                            onPress={async () => {
                              const finalReaction = selectedReactionDraft || extra?.reaction;
                              await onSaveReaction(finalReaction || undefined, letterReplyInput);
                              onClose();
                              if (Platform.OS !== 'web') Vibration.vibrate(25);
                            }}
                            style={{
                              backgroundColor: selectedLetter?.theme_color || primaryColor,
                              paddingHorizontal: 13,
                              paddingVertical: 8,
                              borderRadius: 10,
                            }}
                          >
                            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 11.5 }}>
                              Pegar
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    </>
                  );
                })()}
              </ScrollView>

              <View style={styles.letterModalFooter}>
                <Text style={[styles.letterAuthorText, { color: colors.textMuted }]}>
                  Con amor, {resolveLetterPersonName(selectedLetter?.sender)}
                </Text>
                <PressableScale
                  onPress={onClose}
                  style={[
                    styles.letterCloseBtn,
                    { backgroundColor: selectedLetter?.theme_color || primaryColor },
                  ]}
                  scaleTo={0.94}
                >
                  <Text style={styles.letterCloseBtnText}>Guardar en Sobre</Text>
                </PressableScale>
              </View>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
