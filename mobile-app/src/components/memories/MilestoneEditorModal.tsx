import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { DatePickerModal } from '../DatePickerModal';
import { formatDisplayDate } from '../../services/StorageService';
import type { ThemePalette } from '../../theme/designSystem';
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
    const milestoneScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

    return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent={true}
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {editingMilestone ? 'Editar Recuerdo' : 'Nuevo Recuerdo'}
                </Text>
                <Text style={styles.modalSubtitle}>Se sincronizará en ambos teléfonos</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.modalCloseBtn, { backgroundColor: colors.surfaceAlt }]}
              >
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={milestoneScrollRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              <TouchableOpacity
                onPress={onPickImage}
                style={[
                  styles.imagePickerBox,
                  selectedImageUri ? styles.imagePickerBoxFilled : null,
                ]}
                activeOpacity={0.8}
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
                      style={[styles.pickerIconCircle, { backgroundColor: `${primaryColor}18` }]}
                    >
                      <Ionicons name="image-outline" size={28} color={primaryColor} />
                    </View>
                    <Text style={styles.pickerTitle}>Toca para elegir una foto</Text>
                    <Text style={styles.pickerSubtitle}>De tu galería de fotos</Text>
                  </View>
                )}
              </TouchableOpacity>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Título del momento</Text>
                <TextInput
                  value={newTitle}
                  onChangeText={setNewTitle}
                  onFocus={() =>
                    setTimeout(
                      () => milestoneScrollRef.current?.scrollToEnd({ animated: true }),
                      180,
                    )
                  }
                  placeholder="Ej. Nuestro primer aniversario juntos"
                  placeholderTextColor={colors.textMuted}
                  style={styles.textInput}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Fecha del recuerdo</Text>
                <TouchableOpacity
                  onPress={() => setShowDatePicker(true)}
                  style={styles.datePickerInputButton}
                  activeOpacity={0.8}
                >
                  <View style={styles.datePickerInputLeft}>
                    <View
                      style={[
                        styles.datePickerIconCircle,
                        { backgroundColor: `${primaryColor}18` },
                      ]}
                    >
                      <Ionicons name="calendar" size={18} color={primaryColor} />
                    </View>
                    <View>
                      <Text style={styles.datePickerSelectedText}>
                        {formatDisplayDate(newDate, {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </Text>
                      <Text style={styles.datePickerHint}>Toca para cambiar de fecha</Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <DatePickerModal
                visible={showDatePicker}
                value={newDate}
                onSelect={(selected) => setNewDate(selected)}
                onClose={() => setShowDatePicker(false)}
                title="Fecha del recuerdo"
              />

              <View style={styles.modalActions}>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.modalCancelBtn}
                  disabled={isSaving}
                >
                  <Text style={styles.modalCancelText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onSave}
                  style={[
                    styles.modalSubmitBtn,
                    { backgroundColor: primaryColor },
                    isSaving && { opacity: 0.7 },
                  ]}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <>
                      <Ionicons name="heart" size={16} color="#ffffff" />
                      <Text style={styles.modalSubmitText}>
                        {editingMilestone ? 'Guardar cambios' : 'Guardar recuerdo'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
