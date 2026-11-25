import React from 'react';
import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { FONTS, type ThemePalette } from '../../theme/designSystem';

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
    styles,
    celebrationInfo,
    timeTogether,
  }) => {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { alignItems: 'center', paddingVertical: 22 }]}>
            <View
              style={{
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: `${primaryColor}18`,
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 10,
                borderWidth: 2,
                borderColor: `${primaryColor}45`,
              }}
            >
              <Text style={{ fontSize: 34 }}>{celebrationInfo.emoji}</Text>
            </View>

            <View
              style={{
                backgroundColor: `${primaryColor}18`,
                paddingHorizontal: 12,
                paddingVertical: 4,
                borderRadius: 999,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: primaryColor }}>
                {celebrationInfo.badgeText.toUpperCase()}
              </Text>
            </View>

            <Text
              style={{
                fontSize: 21,
                fontWeight: '900',
                color: colors.text,
                textAlign: 'center',
                marginBottom: 6,
              }}
            >
              {celebrationInfo.title}
            </Text>

            <View
              style={{
                width: '100%',
                backgroundColor: `${primaryColor}12`,
                borderWidth: 1,
                borderColor: `${primaryColor}30`,
                borderRadius: 16,
                paddingVertical: 10,
                paddingHorizontal: 14,
                alignItems: 'center',
                marginBottom: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 34,
                  fontWeight: '900',
                  fontFamily: FONTS.serif,
                  color: primaryColor,
                  lineHeight: 38,
                }}
              >
                {celebrationInfo.totalDays} Días Juntos
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: colors.textSecondary,
                  marginTop: 2,
                }}
              >
                {timeTogether.years > 0 ? `${timeTogether.years}a ` : ''}
                {timeTogether.months > 0 ? `${timeTogether.months}m ` : ''}
                {timeTogether.days}d de amor
              </Text>
            </View>

            <Text
              style={{
                fontSize: 13.5,
                color: colors.textSecondary,
                textAlign: 'center',
                paddingHorizontal: 8,
                lineHeight: 20,
                marginBottom: 16,
              }}
            >
              {celebrationInfo.subtitle}
            </Text>

            {/* Próximas Metas y Mesarios */}
            <View
              style={{
                width: '100%',
                backgroundColor: colors.surfaceAlt,
                borderRadius: 16,
                padding: 14,
                gap: 10,
                borderWidth: 1,
                borderColor: colors.border,
                marginBottom: 16,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18 }}>🥂</Text>
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                      Mesario #{celebrationInfo.nextMesarioNumber}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      Cada mes en su día especial
                    </Text>
                  </View>
                </View>
                <View
                  style={{
                    backgroundColor: `${primaryColor}18`,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: primaryColor }}>
                    En {celebrationInfo.nextMesarioDaysLeft}{' '}
                    {celebrationInfo.nextMesarioDaysLeft === 1 ? 'día' : 'días'}
                  </Text>
                </View>
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 18 }}>✨</Text>
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                      Meta de {celebrationInfo.nextMilestoneDays} Días
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>
                      Celebración de días redondos (100, 200, 365, 500...)
                    </Text>
                  </View>
                </View>
                <View
                  style={{
                    backgroundColor: '#fef3c7',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: 999,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#b45309' }}>
                    En {celebrationInfo.nextMilestoneDaysLeft}d
                  </Text>
                </View>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              <TouchableOpacity
                onPress={onEditAnniversary}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: colors.border,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textSecondary }}>
                  Editar fecha
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={{
                  flex: 1.4,
                  paddingVertical: 12,
                  borderRadius: 14,
                  backgroundColor: primaryColor,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#ffffff' }}>
                  {celebrationInfo.isSpecialToday ? '¡Celebrar Juntos! 💜' : 'Cerrar'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  },
);
