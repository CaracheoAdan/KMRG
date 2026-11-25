import React from 'react';
import { Modal, Text, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { PressableScale } from '../ui/Kit';
import { formatDisplayDate } from '../../services/StorageService';
import type { ThemePalette } from '../../theme/designSystem';
import type { Message } from '../../types';

export interface SealedLetterPreviewModalProps {
  sealedLetterPreview: Message | null;
  onClose: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  resolveLetterPersonName: (raw?: string | null) => string;
}

export const SealedLetterPreviewModal: React.FC<SealedLetterPreviewModalProps> = React.memo(
  ({
    sealedLetterPreview,
    onClose,
    colors,
    primaryColor,
    styles,
    resolveLetterPersonName,
  }) => {
    const accent = sealedLetterPreview?.theme_color || primaryColor;

    return (
      <Modal
        visible={Boolean(sealedLetterPreview)}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={styles.letterModalOverlay}>
          <View
            style={[
              styles.sealedPreviewCard,
              {
                backgroundColor: colors.surface,
                borderColor: `${accent}45`,
              },
            ]}
          >
            <View
              style={[
                styles.sealedPreviewHalo,
                {
                  backgroundColor: `${accent}15`,
                  borderColor: `${accent}35`,
                },
              ]}
            >
              <View style={[styles.sealedPreviewInner, { backgroundColor: accent }]}>
                <Ionicons name="lock-closed" size={28} color="#ffffff" />
              </View>
            </View>

            <View
              style={[
                styles.sealedPreviewBadge,
                {
                  backgroundColor: `${accent}18`,
                  borderColor: `${accent}40`,
                },
              ]}
            >
              <Ionicons name="sparkles" size={11} color={accent} />
              <Text style={[styles.sealedPreviewBadgeText, { color: accent }]}>
                CARTA SELLADA CON CANDADO
              </Text>
            </View>

            <Text style={[styles.sealedPreviewTitle, { color: colors.text }]}>
              Sorpresa Especial de Amor
            </Text>

            <Text style={[styles.sealedPreviewSub, { color: colors.textSecondary }]}>
              Esta carta fue escrita por{' '}
              <Text style={{ fontWeight: '800', color: colors.text }}>
                {resolveLetterPersonName(sealedLetterPreview?.sender)}
              </Text>{' '}
              para abrirse el{' '}
              <Text style={{ fontWeight: '800', color: accent }}>
                {sealedLetterPreview ? formatDisplayDate(sealedLetterPreview.scheduled_date) : ''}
              </Text>
              .
            </Text>

            {(() => {
              if (!sealedLetterPreview?.scheduled_date) return null;
              const target = new Date(`${sealedLetterPreview.scheduled_date}T00:00:00`);
              const diffMs = Math.max(0, target.getTime() - Date.now());
              const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
              const label =
                days <= 0
                  ? '¡Se desbloquea hoy mismo!'
                  : days === 1
                    ? '¡Falta solo 1 día para descubrirla!'
                    : `Faltan ${days} días para desbloquearla`;

              return (
                <View
                  style={[
                    styles.sealedCountdownPill,
                    {
                      backgroundColor: `${accent}14`,
                      borderColor: `${accent}30`,
                    },
                  ]}
                >
                  <Ionicons name="time-outline" size={13} color={accent} />
                  <Text style={[styles.sealedCountdownText, { color: accent }]}>{label}</Text>
                </View>
              );
            })()}

            <Text style={[styles.sealedPreviewDesc, { color: colors.textMuted }]}>
              El candado se abrirá automáticamente en la fecha indicada. ¡La magia y la espera
              valdrán la pena!
            </Text>

            <PressableScale
              onPress={onClose}
              style={[styles.sealedCloseBtn, { backgroundColor: accent }]}
              scaleTo={0.96}
            >
              <Text style={styles.sealedCloseBtnText}>Esperar con ilusión 💕</Text>
            </PressableScale>
          </View>
        </View>
      </Modal>
    );
  },
);
