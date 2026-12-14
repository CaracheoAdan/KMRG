import React from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Chip } from '../ui/Chip';
import { PressableScale, PrimaryButton } from '../ui/Kit';
import { formatDisplayDate } from '../../services/StorageService';
import {
  QUICK_TIME_PRESETS,
  formatTime24,
  getQuickEventDateOptions,
} from './todayHelpers';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import { triggerSelection, triggerSoftSuccess } from '../../utils/haptics';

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
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title="Próxima Cita Especial"
        subtitle="Planeen su siguiente momento juntos"
        icon="calendar-outline"
        maxHeightRatio={0.9}
      >
        <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
          Nombre del plan o cita
        </Text>
        <TextInput
          value={tempEventTitle}
          onChangeText={setTempEventTitle}
          placeholder="Ej. Cena de aniversario, Ida al cine..."
          placeholderTextColor={colors.textMuted}
          maxLength={50}
          style={[
            localStyles.textInput,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.hairline,
              color: colors.text,
            },
          ]}
        />

        <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>Fecha</Text>
        <PressableScale
          onPress={onOpenDatePicker}
          haptic
          style={[
            localStyles.dateSelectorBtn,
            {
              backgroundColor: colors.surfaceAlt,
              borderColor: colors.hairline,
            },
          ]}
        >
          <Ionicons name="calendar" size={18} color={primaryColor} />
          <Text style={[TYPE_SCALE.callout, { color: colors.text }]}>
            {formatDisplayDate(tempEventDate)}
          </Text>
        </PressableScale>

        <View style={localStyles.quickDateRow}>
          {getQuickEventDateOptions().map((opt) => {
            const isSelected = tempEventDate === opt.date;
            return (
              <Chip
                key={opt.label}
                label={opt.label}
                tone={isSelected ? 'accent' : 'neutral'}
                selected={isSelected}
                onPress={() => setTempEventDate(opt.date)}
                style={{ flex: 1 }}
              />
            );
          })}
        </View>

        {/* Hora Opcional */}
        <View style={styles.timeSectionHeaderRow}>
          <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
            Hora de la cita
          </Text>
          <View
            style={[
              styles.timeToggleGroup,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.hairline },
            ]}
          >
            <PressableScale
              onPress={() => {
                triggerSelection();
                setHasEventTime(false);
                setTempEventTime('');
              }}
              style={[
                styles.timeToggleBtn,
                !hasEventTime && {
                  backgroundColor: colors.accentSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.timeToggleBtnText,
                  {
                    color: !hasEventTime ? primaryColor : colors.textSecondary,
                    fontFamily: !hasEventTime
                      ? FONT_FAMILY.sansSemi
                      : FONT_FAMILY.sansMedium,
                  },
                ]}
              >
                Todo el día
              </Text>
            </PressableScale>
            <PressableScale
              onPress={() => {
                triggerSelection();
                setHasEventTime(true);
                if (!tempEventTime) setTempEventTime('20:00');
              }}
              style={[
                styles.timeToggleBtn,
                hasEventTime && {
                  backgroundColor: colors.accentSoft,
                },
              ]}
            >
              <Text
                style={[
                  styles.timeToggleBtnText,
                  {
                    color: hasEventTime ? primaryColor : colors.textSecondary,
                    fontFamily: hasEventTime
                      ? FONT_FAMILY.sansSemi
                      : FONT_FAMILY.sansMedium,
                  },
                ]}
              >
                Elegir hora
              </Text>
            </PressableScale>
          </View>
        </View>

        {hasEventTime ? (
          <View
            style={[
              styles.clockPickerCard,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.hairline },
            ]}
          >
            <View style={styles.clockDisplayRow}>
              <View style={styles.clockColumn}>
                <PressableScale
                  onPress={() => adjustHour(1)}
                  haptic
                  style={[styles.clockStepBtn, { backgroundColor: colors.accentSoft }]}
                  accessibilityLabel="Aumentar hora"
                >
                  <Ionicons name="chevron-up" size={20} color={primaryColor} />
                </PressableScale>
                <View style={styles.clockDigitBox}>
                  <Text
                    style={[
                      styles.clockDigitText,
                      TYPE_SCALE.numeric,
                      { color: colors.text },
                    ]}
                  >
                    {String(time12.hour12).padStart(2, '0')}
                  </Text>
                </View>
                <PressableScale
                  onPress={() => adjustHour(-1)}
                  haptic
                  style={[styles.clockStepBtn, { backgroundColor: colors.accentSoft }]}
                  accessibilityLabel="Disminuir hora"
                >
                  <Ionicons name="chevron-down" size={20} color={primaryColor} />
                </PressableScale>
                <Text style={[styles.clockSubLabel, { color: colors.textMuted }]}>
                  HORA
                </Text>
              </View>

              <Text style={[styles.clockColon, { color: primaryColor }]}>:</Text>

              <View style={styles.clockColumn}>
                <PressableScale
                  onPress={() => adjustMinute(5)}
                  haptic
                  style={[styles.clockStepBtn, { backgroundColor: colors.accentSoft }]}
                  accessibilityLabel="Aumentar minutos"
                >
                  <Ionicons name="chevron-up" size={20} color={primaryColor} />
                </PressableScale>
                <View style={styles.clockDigitBox}>
                  <Text
                    style={[
                      styles.clockDigitText,
                      TYPE_SCALE.numeric,
                      { color: colors.text },
                    ]}
                  >
                    {String(time12.minute).padStart(2, '0')}
                  </Text>
                </View>
                <PressableScale
                  onPress={() => adjustMinute(-5)}
                  haptic
                  style={[styles.clockStepBtn, { backgroundColor: colors.accentSoft }]}
                  accessibilityLabel="Disminuir minutos"
                >
                  <Ionicons name="chevron-down" size={20} color={primaryColor} />
                </PressableScale>
                <Text style={[styles.clockSubLabel, { color: colors.textMuted }]}>
                  MINUTO
                </Text>
              </View>

              <View style={styles.clockAmPmColumn}>
                <PressableScale
                  onPress={() => toggleAMPM(false)}
                  haptic
                  style={[
                    styles.clockAmPmBtn,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                    !time12.isPM && {
                      backgroundColor: primaryColor,
                      borderColor: primaryColor,
                    },
                  ]}
                >
                  <Ionicons
                    name="sunny"
                    size={12}
                    color={!time12.isPM ? colors.primaryOn : colors.textMuted}
                    style={{ marginRight: 3 }}
                  />
                  <Text
                    style={[
                      styles.clockAmPmText,
                      { color: !time12.isPM ? colors.primaryOn : colors.textSecondary },
                    ]}
                  >
                    AM
                  </Text>
                </PressableScale>

                <PressableScale
                  onPress={() => toggleAMPM(true)}
                  haptic
                  style={[
                    styles.clockAmPmBtn,
                    { backgroundColor: colors.surface, borderColor: colors.hairline },
                    time12.isPM && {
                      backgroundColor: primaryColor,
                      borderColor: primaryColor,
                    },
                  ]}
                >
                  <Ionicons
                    name="moon"
                    size={12}
                    color={time12.isPM ? colors.primaryOn : colors.textMuted}
                    style={{ marginRight: 3 }}
                  />
                  <Text
                    style={[
                      styles.clockAmPmText,
                      { color: time12.isPM ? colors.primaryOn : colors.textSecondary },
                    ]}
                  >
                    PM
                  </Text>
                </PressableScale>
              </View>
            </View>

            <View style={styles.clockSelectedSummaryRow}>
              <Ionicons name="time" size={14} color={primaryColor} />
              <Text
                style={[
                  styles.clockSelectedSummaryText,
                  TYPE_SCALE.numeric,
                  { color: primaryColor },
                ]}
              >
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
                  <Chip
                    key={p.time}
                    icon={p.icon}
                    label={`${p.desc} (${p.label})`}
                    tone={isSelected ? 'accent' : 'neutral'}
                    selected={isSelected}
                    onPress={() => setTempEventTime(p.time)}
                  />
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={localStyles.actionsRow}>
          {hasValidNextEvent ? (
            <PrimaryButton
              variant="danger"
              icon="trash-outline"
              label="Quitar"
              onPress={() => void onClearNextEvent()}
              style={{ flex: 1 }}
            />
          ) : null}
          <PrimaryButton
            variant="primary"
            icon="checkmark-circle"
            label="Guardar Cita"
            onPress={() => {
              triggerSoftSuccess();
              void onSaveNextEvent();
            }}
            style={{ flex: hasValidNextEvent ? 2 : 1 }}
          />
        </View>

        <PrimaryButton
          variant="secondary"
          icon="calendar-outline"
          label={
            upcomingAgendaCount > 0
              ? `Abrir Agenda de Citas (${upcomingAgendaCount})`
              : 'Abrir Agenda de Citas'
          }
          onPress={onOpenAgenda}
        />
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  textInput: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: FONT_FAMILY.sans,
    minHeight: 46,
  },
  dateSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 12,
    minHeight: 46,
  },
  quickDateRow: {
    flexDirection: 'row',
    gap: SPACE[2],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: SPACE[2],
    marginTop: SPACE[1],
  },
});
