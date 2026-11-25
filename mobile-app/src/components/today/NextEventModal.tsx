import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import { formatDisplayDate } from '../../services/StorageService';
import {
  QUICK_TIME_PRESETS,
  formatTime24,
  getQuickEventDateOptions,
} from './todayHelpers';
import type { ThemePalette } from '../../theme/designSystem';

export interface NextEventModalProps {
  visible: boolean;
  onClose: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  tempEventTitle: string;
  setTempEventTitle: (v: string) => void;
  tempEventDate: string;
  setTempEventDate: (v: string) => void;
  tempEventTime: string;
  setTempEventTime: (v: string) => void;
  hasEventTime: boolean;
  setHasEventTime: (v: boolean) => void;
  time12: { hour12: number; minute: number; isPM: boolean };
  adjustHour: (delta: number) => void;
  adjustMinute: (delta: number) => void;
  toggleAMPM: (pm: boolean) => void;
  hasValidNextEvent: boolean;
  upcomingAgendaCount: number;
  onOpenDatePicker: () => void;
  onClearNextEvent: () => Promise<void>;
  onSaveNextEvent: () => Promise<void>;
  onOpenAgenda: () => void;
}

export const NextEventModal: React.FC<NextEventModalProps> = React.memo(
  ({
    visible,
    onClose,
    colors,
    primaryColor,
    styles,
    tempEventTitle,
    setTempEventTitle,
    tempEventDate,
    setTempEventDate,
    tempEventTime,
    setTempEventTime,
    hasEventTime,
    setHasEventTime,
    time12,
    adjustHour,
    adjustMinute,
    toggleAMPM,
    hasValidNextEvent,
    upcomingAgendaCount,
    onOpenDatePicker,
    onClearNextEvent,
    onSaveNextEvent,
    onOpenAgenda,
  }) => {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Próxima Cita Especial</Text>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              <Text style={styles.inputLabel}>Nombre del plan o cita</Text>
              <TextInput
                value={tempEventTitle}
                onChangeText={setTempEventTitle}
                placeholder="Ej. Cena de aniversario, Ida al cine..."
                placeholderTextColor="#94a3b8"
                maxLength={50}
                style={styles.textInput}
              />

              <Text style={styles.inputLabel}>Fecha</Text>
              <TouchableOpacity onPress={onOpenDatePicker} style={styles.dateSelectorBtn}>
                <Ionicons name="calendar" size={18} color={primaryColor} />
                <Text style={styles.dateSelectorText}>{formatDisplayDate(tempEventDate)}</Text>
              </TouchableOpacity>
              <View style={styles.quickDateRow}>
                {getQuickEventDateOptions().map((opt) => {
                  const isSelected = tempEventDate === opt.date;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      onPress={() => setTempEventDate(opt.date)}
                      style={[
                        styles.quickDateChip,
                        isSelected && {
                          backgroundColor: `${primaryColor}18`,
                          borderColor: primaryColor,
                        },
                      ]}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.quickDateChipText,
                          isSelected && { color: primaryColor, fontWeight: '800' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Hora Opcional */}
              <View style={styles.timeSectionHeaderRow}>
                <Text style={styles.inputLabel}>Hora de la cita</Text>
                <View style={styles.timeToggleGroup}>
                  <TouchableOpacity
                    onPress={() => {
                      setHasEventTime(false);
                      setTempEventTime('');
                    }}
                    style={[
                      styles.timeToggleBtn,
                      !hasEventTime && {
                        backgroundColor: `${primaryColor}18`,
                        borderColor: primaryColor,
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.timeToggleBtnText,
                        !hasEventTime && { color: primaryColor, fontWeight: '700' },
                      ]}
                    >
                      Todo el día
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setHasEventTime(true);
                      if (!tempEventTime) setTempEventTime('20:00');
                    }}
                    style={[
                      styles.timeToggleBtn,
                      hasEventTime && {
                        backgroundColor: `${primaryColor}18`,
                        borderColor: primaryColor,
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.timeToggleBtnText,
                        hasEventTime && { color: primaryColor, fontWeight: '700' },
                      ]}
                    >
                      Elegir hora
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {hasEventTime && (
                <View style={styles.clockPickerCard}>
                  <View style={styles.clockDisplayRow}>
                    <View style={styles.clockColumn}>
                      <TouchableOpacity
                        onPress={() => adjustHour(1)}
                        style={[styles.clockStepBtn, { backgroundColor: `${primaryColor}15` }]}
                        activeOpacity={0.7}
                        accessibilityLabel="Aumentar hora"
                      >
                        <Ionicons name="chevron-up" size={20} color={primaryColor} />
                      </TouchableOpacity>
                      <View style={styles.clockDigitBox}>
                        <Text style={[styles.clockDigitText, { color: colors.text }]}>
                          {String(time12.hour12).padStart(2, '0')}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => adjustHour(-1)}
                        style={[styles.clockStepBtn, { backgroundColor: `${primaryColor}15` }]}
                        activeOpacity={0.7}
                        accessibilityLabel="Disminuir hora"
                      >
                        <Ionicons name="chevron-down" size={20} color={primaryColor} />
                      </TouchableOpacity>
                      <Text style={styles.clockSubLabel}>HORA</Text>
                    </View>

                    <Text style={[styles.clockColon, { color: primaryColor }]}>:</Text>

                    <View style={styles.clockColumn}>
                      <TouchableOpacity
                        onPress={() => adjustMinute(5)}
                        style={[styles.clockStepBtn, { backgroundColor: `${primaryColor}15` }]}
                        activeOpacity={0.7}
                        accessibilityLabel="Aumentar minutos"
                      >
                        <Ionicons name="chevron-up" size={20} color={primaryColor} />
                      </TouchableOpacity>
                      <View style={styles.clockDigitBox}>
                        <Text style={[styles.clockDigitText, { color: colors.text }]}>
                          {String(time12.minute).padStart(2, '0')}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => adjustMinute(-5)}
                        style={[styles.clockStepBtn, { backgroundColor: `${primaryColor}15` }]}
                        activeOpacity={0.7}
                        accessibilityLabel="Disminuir minutos"
                      >
                        <Ionicons name="chevron-down" size={20} color={primaryColor} />
                      </TouchableOpacity>
                      <Text style={styles.clockSubLabel}>MINUTO</Text>
                    </View>

                    <View style={styles.clockAmPmColumn}>
                      <TouchableOpacity
                        onPress={() => toggleAMPM(false)}
                        style={[
                          styles.clockAmPmBtn,
                          !time12.isPM && {
                            backgroundColor: primaryColor,
                            borderColor: primaryColor,
                          },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name="sunny"
                          size={12}
                          color={!time12.isPM ? '#ffffff' : colors.textMuted}
                          style={{ marginRight: 3 }}
                        />
                        <Text
                          style={[
                            styles.clockAmPmText,
                            !time12.isPM && { color: '#ffffff', fontWeight: '800' },
                          ]}
                        >
                          AM
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => toggleAMPM(true)}
                        style={[
                          styles.clockAmPmBtn,
                          time12.isPM && {
                            backgroundColor: primaryColor,
                            borderColor: primaryColor,
                          },
                        ]}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name="moon"
                          size={12}
                          color={time12.isPM ? '#ffffff' : colors.textMuted}
                          style={{ marginRight: 3 }}
                        />
                        <Text
                          style={[
                            styles.clockAmPmText,
                            time12.isPM && { color: '#ffffff', fontWeight: '800' },
                          ]}
                        >
                          PM
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.clockSelectedSummaryRow}>
                    <Ionicons name="time" size={14} color={primaryColor} />
                    <Text style={[styles.clockSelectedSummaryText, { color: primaryColor }]}>
                      {String(time12.hour12).padStart(2, '0')}:
                      {String(time12.minute).padStart(2, '0')} {time12.isPM ? 'PM' : 'AM'} (
                      {formatTime24(time12.hour12, time12.minute, time12.isPM)} hrs)
                    </Text>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickPresetsScroll}
                  >
                    {QUICK_TIME_PRESETS.map((p) => {
                      const isSelected = tempEventTime === p.time;
                      return (
                        <TouchableOpacity
                          key={p.time}
                          onPress={() => setTempEventTime(p.time)}
                          style={[
                            styles.quickPresetChip,
                            isSelected && {
                              backgroundColor: primaryColor,
                              borderColor: primaryColor,
                            },
                          ]}
                          activeOpacity={0.75}
                        >
                          <Ionicons
                            name={p.icon as any}
                            size={13}
                            color={isSelected ? '#ffffff' : primaryColor}
                          />
                          <Text
                            style={[
                              styles.quickPresetChipText,
                              isSelected && { color: '#ffffff', fontWeight: '800' },
                            ]}
                          >
                            {p.desc} ({p.label})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                {hasValidNextEvent && (
                  <TouchableOpacity
                    onPress={() => void onClearNextEvent()}
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: '#fee2e2' }]}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                    <Text style={[styles.primaryBtnText, { color: '#ef4444' }]}>Quitar</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => void onSaveNextEvent()}
                  style={[
                    styles.primaryBtn,
                    { flex: hasValidNextEvent ? 2 : 1, backgroundColor: primaryColor },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#ffffff" />
                  <Text style={styles.primaryBtnText}>Guardar Cita</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={onOpenAgenda}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  marginTop: 10,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
                activeOpacity={0.75}
              >
                <Ionicons name="calendar-outline" size={15} color={colors.primary} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.primary }}>
                  {upcomingAgendaCount > 0
                    ? `Abrir Agenda de Citas (${upcomingAgendaCount})`
                    : 'Abrir Agenda de Citas'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
