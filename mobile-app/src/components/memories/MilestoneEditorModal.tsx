import React from 'react';
import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { PressableScale, PrimaryButton } from '../ui/Kit';
import { DatePickerModal } from '../DatePickerModal';
import { formatDisplayDate } from '../../services/StorageService';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  type ThemePalette,
} from '../../theme/designSystem';
import type { Milestone } from '../../types';

export interface MilestoneEditorModalProps {
  visible: boolean;
  onClose: () => void;
  editingMilestone: Milestone | null;
  selectedImageUri: string | null;
  onPickImage: () => void;
  newTitle: string;
  setNewTitle: (v: string) => void;
  newDate: string;
  setNewDate: (v: string) => void;
  showDatePicker: boolean;
  setShowDatePicker: (v: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
}

export const MilestoneEditorModal: React.FC<MilestoneEditorModalProps> = React.memo(
  ({
    visible,
    onClose,
    editingMilestone,
    selectedImageUri,
    onPickImage,
    newTitle,
    setNewTitle,
    newDate,
    setNewDate,
    showDatePicker,
    setShowDatePicker,
    isSaving,
    onSave,
    colors,
    primaryColor,
    styles,
  }) => {
    return (
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={editingMilestone ? 'Editar Recuerdo' : 'Nuevo Recuerdo'}
        subtitle="Se sincronizará en ambos teléfonos"
        icon="camera-outline"
        maxHeightRatio={0.92}
      >
        <PressableScale
          onPress={onPickImage}
          haptic
          style={[
            styles.imagePickerBox,
            {
              backgroundColor: colors.accentSoft,
              borderColor: selectedImageUri ? colors.hairline : `${primaryColor}45`,
            },
            selectedImageUri ? styles.imagePickerBoxFilled : null,
          ]}
        >
          {selectedImageUri ? (
            <View style={styles.imagePreviewContainer}>
              <Image source={{ uri: selectedImageUri }} style={styles.pickedImage} />
              <View style={styles.changeImageBadge}>
                <Ionicons name="camera" size={14} color="#ffffff" />
                <Text style={styles.changeImageText}>Cambiar foto</Text>
              </View>
            </View>
          ) : (
            <View style={styles.emptyPickerContent}>
              <View
                style={[styles.pickerIconCircle, { backgroundColor: colors.surface }]}
              >
                <Ionicons name="image-outline" size={26} color={primaryColor} />
              </View>
              <Text style={[styles.pickerTitle, { color: primaryColor }]}>
                Toca para elegir una foto
              </Text>
              <Text style={[styles.pickerSubtitle, { color: colors.textMuted }]}>
                De tu galería de fotos
              </Text>
            </View>
          )}
        </PressableScale>

        <View style={localStyles.inputGroup}>
          <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
            Título del momento
          </Text>
          <TextInput
            value={newTitle}
            onChangeText={setNewTitle}
            placeholder="Ej. Nuestro primer aniversario juntos"
            placeholderTextColor={colors.textMuted}
            style={[
              localStyles.textInput,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.hairline,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={localStyles.inputGroup}>
          <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
            Fecha del recuerdo
          </Text>
          <PressableScale
            onPress={() => setShowDatePicker(true)}
            haptic
            style={[
              localStyles.datePickerBtn,
              {
                backgroundColor: colors.surfaceAlt,
                borderColor: colors.hairline,
              },
            ]}
          >
            <View style={styles.datePickerInputLeft}>
              <View
                style={[
                  styles.datePickerIconCircle,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <Ionicons name="calendar" size={18} color={primaryColor} />
              </View>
              <View>
                <Text style={[styles.datePickerSelectedText, { color: colors.text }]}>
                  {formatDisplayDate(newDate, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </Text>
                <Text style={[styles.datePickerHint, { color: colors.textMuted }]}>
                  Toca para cambiar de fecha
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </PressableScale>
        </View>

        <DatePickerModal
          visible={showDatePicker}
          value={newDate}
          onSelect={(selected) => setNewDate(selected)}
          onClose={() => setShowDatePicker(false)}
          title="Fecha del recuerdo"
        />

        <View style={localStyles.actionsRow}>
          <PrimaryButton
            variant="secondary"
            label="Cancelar"
            onPress={onClose}
            disabled={isSaving}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            variant="primary"
            icon="heart"
            label={editingMilestone ? 'Guardar cambios' : 'Guardar recuerdo'}
            onPress={onSave}
            loading={isSaving}
            style={{ flex: 2 }}
          />
        </View>
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  inputGroup: {
    gap: SPACE[1],
  },
  textInput: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: FONT_FAMILY.sans,
    minHeight: 46,
  },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 10,
    minHeight: 54,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
    marginTop: SPACE[2],
  },
});
