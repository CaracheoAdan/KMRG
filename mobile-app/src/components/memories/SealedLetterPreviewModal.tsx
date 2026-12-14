import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Badge } from '../ui/Chip';
import { PrimaryButton } from '../ui/Kit';
import { formatDisplayDate } from '../../services/StorageService';
import {
  FONT_FAMILY,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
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
    resolveLetterPersonName,
  }) => {
    const accent = sealedLetterPreview?.theme_color || primaryColor;

    const countdownLabel = (() => {
      if (!sealedLetterPreview?.scheduled_date) return null;
      const target = new Date(`${sealedLetterPreview.scheduled_date}T00:00:00`);
      const diffMs = Math.max(0, target.getTime() - Date.now());
      const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      return days <= 0
        ? '¡Se desbloquea hoy mismo!'
        : days === 1
          ? '¡Falta solo 1 día para descubrirla!'
          : `Faltan ${days} días para desbloquearla`;
    })();

    return (
      <BottomSheet
        visible={Boolean(sealedLetterPreview)}
        onClose={onClose}
        title="Carta Sellada"
        subtitle="Protegida hasta su fecha especial"
        icon="lock-closed"
        maxHeightRatio={0.78}
      >
        <View style={localStyles.content}>
          <View
            style={[
              localStyles.halo,
              {
                backgroundColor: `${accent}16`,
                borderColor: `${accent}35`,
              },
            ]}
          >
            <View style={[localStyles.inner, { backgroundColor: accent }]}>
              <Ionicons name="lock-closed" size={28} color="#ffffff" />
            </View>
          </View>

          <Badge
            tone="accent"
            icon="sparkles"
            label="SOBRE LACRADO CON AMOR"
            numeric={false}
          />

          <Text style={[localStyles.title, { color: colors.text }]}>
            Sorpresa Especial de Amor
          </Text>

          <Text style={[TYPE_SCALE.callout, localStyles.sub, { color: colors.textSecondary }]}>
            Esta carta fue escrita por{' '}
            <Text style={{ fontFamily: FONT_FAMILY.sansSemi, color: colors.text }}>
              {resolveLetterPersonName(sealedLetterPreview?.sender)}
            </Text>{' '}
            para abrirse el{' '}
            <Text style={{ fontFamily: FONT_FAMILY.sansSemi, color: accent }}>
              {sealedLetterPreview ? formatDisplayDate(sealedLetterPreview.scheduled_date) : ''}
            </Text>
            .
          </Text>

          {countdownLabel ? (
            <Badge tone="warning" icon="time-outline" label={countdownLabel} numeric />
          ) : null}

          <Text style={[TYPE_SCALE.caption, localStyles.desc, { color: colors.textMuted }]}>
            El candado se abrirá automáticamente en la fecha indicada. ¡La magia y la espera
            valdrán la pena!
          </Text>

          <PrimaryButton
            label="Esperar con ilusión 💕"
            onPress={onClose}
            style={{ width: '100%', marginTop: SPACE[2] }}
          />
        </View>
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  content: {
    alignItems: 'center',
    gap: SPACE[3],
    paddingVertical: SPACE[2],
  },
  halo: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  sub: {
    textAlign: 'center',
    paddingHorizontal: SPACE[2],
  },
  desc: {
    textAlign: 'center',
    paddingHorizontal: SPACE[3],
  },
});
