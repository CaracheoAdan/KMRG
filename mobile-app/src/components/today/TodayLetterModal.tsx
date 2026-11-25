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
  Vibration,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import type { ThemePalette } from '../../theme/designSystem';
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
    styles,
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
    const letterScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { maxHeight: '88%' }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Carta del Día 💌</Text>
                <Text style={styles.modalSubtitle}>
                  Escrita con amor por {message?.sender === 'Karla' ? 'Karlita' : 'Javier'}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={letterScrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <Text style={styles.fullLetterText}>“{parsedText}”</Text>

              {parsedPhotoUrl && (
                <View
                  style={{
                    marginTop: 12,
                    marginBottom: 8,
                    borderRadius: 16,
                    overflow: 'hidden',
                    borderWidth: 1.5,
                    borderColor: colors.border,
                  }}
                >
                  <Image
                    source={{ uri: parsedPhotoUrl }}
                    style={{ width: '100%', height: 210, backgroundColor: colors.surfaceAlt }}
                    resizeMode="cover"
                  />
                </View>
              )}

              {/* Barra de Reacciones Rápidas a la Carta */}
              <View
                style={{
                  marginTop: 14,
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: colors.textSecondary,
                    marginBottom: 8,
                  }}
                >
                  Deja una reacción en esta carta:
                </Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6 }}>
                  {REACTION_EMOJIS.map((emoji) => {
                    const isSelected = (letterReactionDraft ?? currentLetterExtra?.reaction) === emoji;
                    return (
                      <TouchableOpacity
                        key={emoji}
                        onPress={() => {
                          setLetterReactionDraft(emoji);
                          if (Platform.OS !== 'web') Vibration.vibrate(15);
                        }}
                        style={{
                          flex: 1,
                          paddingVertical: 8,
                          borderRadius: 12,
                          alignItems: 'center',
                          backgroundColor: isSelected ? `${primaryColor}22` : colors.surfaceAlt,
                          borderWidth: 1.5,
                          borderColor: isSelected ? primaryColor : colors.border,
                        }}
                        activeOpacity={0.75}
                      >
                        <Text style={{ fontSize: 19 }}>{emoji}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Nota de agradecimiento pegada a la carta */}
              <View
                style={{
                  marginTop: 14,
                  backgroundColor: '#fffbeb',
                  padding: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: '#fde68a',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Ionicons name="bookmark" size={14} color="#d97706" />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#92400e' }}>
                    Nota de agradecimiento pegada a esta carta
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TextInput
                    value={letterReplyDraft}
                    onChangeText={setLetterReplyDraft}
                    onFocus={() =>
                      setTimeout(() => letterScrollRef.current?.scrollToEnd({ animated: true }), 180)
                    }
                    placeholder="Escribe una pequeña nota de agradecimiento..."
                    placeholderTextColor="#b4530988"
                    style={{
                      flex: 1,
                      backgroundColor: '#ffffff',
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      fontSize: 12.5,
                      color: '#78350f',
                      borderWidth: 1,
                      borderColor: '#fcd34d',
                    }}
                    maxLength={160}
                  />
                  <TouchableOpacity
                    onPress={async () => {
                      const finalReaction = letterReactionDraft || currentLetterExtra?.reaction;
                      await onSaveReactionOrReply(finalReaction || undefined, letterReplyDraft);
                      onClose();
                      if (Platform.OS !== 'web') Vibration.vibrate(25);
                    }}
                    style={{
                      backgroundColor: primaryColor,
                      paddingHorizontal: 14,
                      paddingVertical: 9,
                      borderRadius: 10,
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Pegar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
