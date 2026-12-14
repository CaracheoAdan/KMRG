import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Switch,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from './ui/Icon';
import { AvatarCircle, PrimaryButton } from './ui/Kit';
import { IconButton } from './ui/IconButton';
import { BottomSheet } from './ui/BottomSheet';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
} from '../theme/designSystem';

export interface ProfileSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenWrapped: () => void;
  streak: number;
  daysTogether: number;
}

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  visible,
  onClose,
  onOpenWrapped,
  streak,
  daysTogether,
}) => {
  const { profile, logout, getDisplayName, getAvatarUri, saveProfileSettings } = useProfile();
  const { colors, isDark, toggleDark, openThemeModal } = useTheme();

  const currentProfile = profile || 'Karla';
  const partnerRole = currentProfile === 'Karla' ? 'Javier' : 'Karla';

  const [myNameInput, setMyNameInput] = useState(getDisplayName(currentProfile));
  const [partnerNameInput, setPartnerNameInput] = useState(getDisplayName(partnerRole));
  const [myAvatarDraft, setMyAvatarDraft] = useState<string | null>(getAvatarUri(currentProfile));
  const [isSaving, setIsSaving] = useState(false);
  const [isPhotoSheetOpen, setIsPhotoSheetOpen] = useState(false);
  const [isEditingMyName, setIsEditingMyName] = useState(false);
  const [isEditingPartnerName, setIsEditingPartnerName] = useState(false);

  useEffect(() => {
    if (visible) {
      setMyNameInput(getDisplayName(currentProfile));
      setPartnerNameInput(getDisplayName(partnerRole));
      setMyAvatarDraft(getAvatarUri(currentProfile));
      setIsEditingMyName(false);
      setIsEditingPartnerName(false);
    }
  }, [visible, currentProfile, partnerRole, getDisplayName, getAvatarUri]);

  const handlePickAvatar = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted && permission.status !== 'granted') {
        Alert.alert(
          'Permiso necesario',
          'Necesitamos acceso a tu galería para elegir tu foto de perfil.',
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setMyAvatarDraft(uri);
      }
    } catch (err) {
      console.warn('Error al seleccionar avatar:', err);
      Alert.alert('Error', 'No se pudo abrir la galería de fotos.');
    }
  };

  const handleSaveProfileChanges = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveProfileSettings({
        myRole: currentProfile,
        myDisplayName: myNameInput,
        myAvatarUri: myAvatarDraft,
        partnerRole,
        partnerDisplayName: partnerNameInput,
      });
      onClose();
      Alert.alert(
        '¡Perfil Guardado! ❤️',
        'Tu foto y datos se actualizaron y sincronizaron con éxito.',
      );
    } catch (err) {
      console.warn('Error guardando perfil:', err);
      Alert.alert('Aviso', 'Se guardó tu perfil localmente.');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const partnerAvatarUri = getAvatarUri(partnerRole);
  const karlaName = getDisplayName('Karla');
  const javierName = getDisplayName('Javier');

  const partnerFallbackBg =
    partnerRole === 'Karla'
      ? isDark
        ? 'rgba(236, 72, 153, 0.22)'
        : '#fdf2f8'
      : isDark
        ? 'rgba(56, 189, 248, 0.22)'
        : '#f0f9ff';
  const partnerFallbackBorder = partnerRole === 'Karla' ? '#f472b6' : '#38bdf8';
  const partnerFallbackText =
    partnerRole === 'Karla'
      ? isDark
        ? '#f9a8d4'
        : '#be185d'
      : isDark
        ? '#7dd3fc'
        : '#0369a1';

  const karlaDraftName =
    currentProfile === 'Karla'
      ? myNameInput.trim() || karlaName
      : partnerNameInput.trim() || karlaName;
  const javierDraftName =
    currentProfile === 'Javier'
      ? myNameInput.trim() || javierName
      : partnerNameInput.trim() || javierName;
  const karlaHeroAvatar = currentProfile === 'Karla' ? myAvatarDraft : partnerAvatarUri;
  const javierHeroAvatar = currentProfile === 'Javier' ? myAvatarDraft : partnerAvatarUri;

  return (
    <>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
        >
          <View
            style={[
              styles.modalCard,
              elevation(3, colors),
              {
                backgroundColor: isDark ? colors.surface : colors.background,
                borderColor: colors.hairline,
              },
            ]}
          >
            {/* Hero Banner Editorial a Color Completo */}
            <LinearGradient
              colors={
                isDark
                  ? [colors.surfaceElevated, colors.surfaceAlt]
                  : [colors.primary, colors.primaryDark]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.coupleHeroTopBanner}
            >
              <View style={styles.modalHeaderRow}>
                <View>
                  <Text style={styles.modalEyebrowLight}>NUESTRO ESPACIO</Text>
                  <Text
                    style={[
                      TYPE_SCALE.title,
                      { color: '#ffffff', fontFamily: FONT_FAMILY.display },
                    ]}
                  >
                    Perfil y Ajustes
                  </Text>
                </View>
                <IconButton
                  icon="close"
                  onPress={onClose}
                  variant="glass"
                  size={44}
                  iconSize={18}
                  iconColor="#ffffff"
                  accessibilityLabel="Cerrar modal"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    borderColor: 'rgba(255,255,255,0.28)',
                  }}
                />
              </View>

              <View style={styles.coupleHeroCenter}>
                <View style={styles.coupleHeroAvatars}>
                  <AvatarCircle
                    size={54}
                    uri={karlaHeroAvatar}
                    name={karlaDraftName}
                    bgColor="rgba(255,255,255,0.22)"
                    textColor="#ffffff"
                    borderColor="#ffffff"
                    borderWidth={2.2}
                  />
                  <View
                    style={[
                      styles.coupleHeartConnector,
                      { backgroundColor: '#ffffff', borderColor: colors.primary },
                    ]}
                  >
                    <Ionicons name="heart" size={12} color={colors.primary} />
                  </View>
                  <AvatarCircle
                    size={54}
                    uri={javierHeroAvatar}
                    name={javierDraftName}
                    bgColor="rgba(255,255,255,0.22)"
                    textColor="#ffffff"
                    borderColor="#ffffff"
                    borderWidth={2.2}
                  />
                </View>

                <Text style={[styles.coupleHeroNames, { color: '#ffffff' }]} numberOfLines={1}>
                  {karlaDraftName} & {javierDraftName}
                </Text>

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    setTimeout(onOpenWrapped, 220);
                  }}
                  activeOpacity={0.8}
                  style={[
                    styles.coupleHeroStatsRow,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                >
                  <View style={styles.coupleHeroStatChipLight}>
                    <Ionicons name="flame" size={12} color="#fde047" />
                    <Text style={styles.coupleHeroStatTextLight}>
                      {streak} días de racha
                    </Text>
                  </View>
                  <View style={styles.coupleHeroStatChipLight}>
                    <Ionicons name="heart" size={11} color="#ffffff" />
                    <Text style={styles.coupleHeroStatTextLight}>
                      {daysTogether} días juntos
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </LinearGradient>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 }}
            >

              {/* TARJETA 1: TÚ */}
              <View
                style={[
                  styles.profileCard,
                  elevation(1, colors),
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setIsPhotoSheetOpen(true)}
                  activeOpacity={0.85}
                  style={[
                    styles.avatarTapWrapper,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                  accessibilityLabel="Opciones de foto de perfil"
                >
                  <AvatarCircle
                    size={76}
                    uri={myAvatarDraft}
                    name={myNameInput || currentProfile}
                    bgColor={colors.primaryLight}
                    textColor={colors.primary}
                    borderColor={colors.primary}
                    borderWidth={2.5}
                    fontSize={28}
                  />
                  <View
                    style={[
                      styles.cameraBadge,
                      { backgroundColor: colors.primary, borderColor: colors.surface },
                    ]}
                  >
                    <Ionicons name="camera" size={13} color={colors.primaryOn} />
                  </View>
                </TouchableOpacity>

                {isEditingMyName ? (
                  <View style={styles.inlineEditRow}>
                    <TextInput
                      value={myNameInput}
                      onChangeText={setMyNameInput}
                      placeholder={currentProfile === 'Karla' ? 'Karlita' : 'Javier'}
                      placeholderTextColor={colors.textMuted}
                      maxLength={22}
                      autoFocus
                      style={[
                        styles.inlineInput,
                        {
                          backgroundColor: colors.surfaceAlt,
                          borderColor: colors.primary,
                          color: colors.text,
                        },
                      ]}
                    />
                    <TouchableOpacity
                      onPress={() => setIsEditingMyName(false)}
                      style={[styles.inlineConfirmBtn, { backgroundColor: colors.primary }]}
                    >
                      <Ionicons name="checkmark" size={16} color={colors.primaryOn} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.nameDisplayRow}>
                    <Text style={[styles.centeredProfileName, { color: colors.text }]}>
                      {myNameInput || getDisplayName(currentProfile)}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setIsEditingMyName(true)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      style={[
                        styles.inlinePencilBtn,
                        { backgroundColor: colors.surfaceAlt },
                        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                      ]}
                      accessibilityLabel="Editar nombre"
                    >
                      <Ionicons name="pencil" size={13} color={colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={[styles.roleBadge, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="person" size={11} color={colors.primary} />
                  <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                    {currentProfile === 'Karla'
                      ? 'Karlita • Tu perfil activo'
                      : 'Javier • Tu perfil activo'}
                  </Text>
                </View>
              </View>

              {/* TARJETA 2: TU PAREJA */}
              <View
                style={[
                  styles.partnerCard,
                  elevation(1, colors),
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <View style={styles.partnerCardLeft}>
                  <AvatarCircle
                    size={42}
                    uri={partnerAvatarUri}
                    name={partnerNameInput || partnerRole}
                    bgColor={partnerFallbackBg}
                    textColor={partnerFallbackText}
                    borderColor={partnerFallbackBorder}
                    borderWidth={1.5}
                    fontSize={16}
                  />

                  <View style={{ flex: 1 }}>
                    <View style={styles.partnerHeaderRow}>
                      <Text style={[styles.partnerSubtitle, { color: colors.textSecondary }]}>
                        Tu pareja conectada
                      </Text>
                      <View style={styles.connectedDot} />
                    </View>

                    {isEditingPartnerName ? (
                      <View style={styles.inlineEditRowSmall}>
                        <TextInput
                          value={partnerNameInput}
                          onChangeText={setPartnerNameInput}
                          placeholder={partnerRole === 'Karla' ? 'Karlita' : 'Javier'}
                          placeholderTextColor={colors.textMuted}
                          maxLength={22}
                          autoFocus
                          style={[
                            styles.inlineInputSmall,
                            {
                              backgroundColor: colors.surfaceAlt,
                              borderColor: colors.primary,
                              color: colors.text,
                            },
                          ]}
                        />
                        <TouchableOpacity
                          onPress={() => setIsEditingPartnerName(false)}
                          style={[styles.inlineConfirmBtnSmall, { backgroundColor: colors.primary }]}
                        >
                          <Ionicons name="checkmark" size={14} color={colors.primaryOn} />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text
                        style={[styles.partnerNameText, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {partnerNameInput || getDisplayName(partnerRole)}
                      </Text>
                    )}
                  </View>
                </View>

                {!isEditingPartnerName && (
                  <TouchableOpacity
                    onPress={() => setIsEditingPartnerName(true)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    style={[
                      styles.inlinePencilBtn,
                      { backgroundColor: colors.surfaceAlt },
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                    ]}
                    accessibilityLabel="Editar apodo de tu pareja"
                  >
                    <Ionicons name="pencil" size={13} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>

              {/* TARJETA 3: AJUSTES */}
              <View
                style={[
                  styles.settingsCard,
                  elevation(1, colors),
                  { backgroundColor: colors.surface, borderColor: colors.hairline },
                ]}
              >
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    setTimeout(openThemeModal, 220);
                  }}
                  style={[
                    styles.settingItemRow,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                  activeOpacity={0.7}
                >
                  <View style={[styles.settingIconBox, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name="color-palette" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.settingTextGroup}>
                    <Text style={[styles.settingTitle, { color: colors.text }]}>
                      Paleta de colores
                    </Text>
                    <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                      Temas de color y acentos de pareja
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>

                <View style={[styles.settingDivider, { backgroundColor: colors.hairline }]} />

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    setTimeout(onOpenWrapped, 220);
                  }}
                  style={[
                    styles.settingItemRow,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.settingIconBox,
                      { backgroundColor: isDark ? 'rgba(139, 92, 246, 0.2)' : '#ede9fe' },
                    ]}
                  >
                    <Ionicons
                      name="stats-chart"
                      size={18}
                      color={isDark ? '#c4b5fd' : '#7c3aed'}
                    />
                  </View>
                  <View style={styles.settingTextGroup}>
                    <Text style={[styles.settingTitle, { color: colors.text }]}>
                      Nuestro Resumen KMRG
                    </Text>
                    <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                      Métricas, racha activa y días juntos
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>

                <View style={[styles.settingDivider, { backgroundColor: colors.hairline }]} />

                <View style={styles.settingItemRow}>
                  <View
                    style={[
                      styles.settingIconBox,
                      { backgroundColor: isDark ? 'rgba(56, 189, 248, 0.18)' : '#fef3c7' },
                    ]}
                  >
                    <Ionicons
                      name={isDark ? 'moon' : 'sunny'}
                      size={18}
                      color={isDark ? '#38bdf8' : '#d97706'}
                    />
                  </View>
                  <View style={styles.settingTextGroup}>
                    <Text style={[styles.settingTitle, { color: colors.text }]}>Modo oscuro</Text>
                    <Text style={[styles.settingSubtitle, { color: colors.textSecondary }]}>
                      {isDark ? 'Tema oscuro activo' : 'Tema claro activo'}
                    </Text>
                  </View>
                  <Switch
                    value={isDark}
                    onValueChange={toggleDark}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor="#ffffff"
                  />
                </View>
              </View>

              <PrimaryButton
                label="Guardar cambios"
                icon="checkmark-circle"
                onPress={() => void handleSaveProfileChanges()}
                loading={isSaving}
                style={{ marginTop: 14 }}
              />

              <TouchableOpacity
                onPress={() => {
                  onClose();
                  void logout();
                }}
                style={[
                  styles.logoutTextBtn,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                activeOpacity={0.7}
              >
                <Ionicons name="log-out-outline" size={16} color={colors.danger} />
                <Text style={[styles.logoutTextPlain, { color: colors.danger }]}>
                  Cerrar sesión / Bloquear
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MINI BOTTOM SHEET: FOTO DE PERFIL */}
      <BottomSheet
        visible={isPhotoSheetOpen}
        onClose={() => setIsPhotoSheetOpen(false)}
        title="Foto de perfil"
        icon="camera-outline"
        scroll={false}
      >
        <TouchableOpacity
          style={[
            styles.sheetOptionBtn,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          ]}
          onPress={() => {
            setIsPhotoSheetOpen(false);
            void handlePickAvatar();
          }}
          activeOpacity={0.7}
        >
          <View style={[styles.sheetIconCircle, { backgroundColor: colors.accentSoft }]}>
            <Ionicons name="camera" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.sheetOptionText, { color: colors.text }]}>Cambiar foto</Text>
            <Text style={[styles.sheetOptionSub, { color: colors.textSecondary }]}>
              Elegir desde tu galería de fotos
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        {myAvatarDraft && (
          <TouchableOpacity
            style={[
              styles.sheetOptionBtn,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}
            onPress={() => {
              setIsPhotoSheetOpen(false);
              setMyAvatarDraft(null);
            }}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.sheetIconCircle,
                { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#fee2e2' },
              ]}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sheetOptionText, { color: colors.danger }]}>
                Eliminar foto actual
              </Text>
              <Text style={[styles.sheetOptionSub, { color: colors.textSecondary }]}>
                Volver a la inicial de tu nombre
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        <PrimaryButton
          label="Cancelar"
          variant="ghost"
          onPress={() => setIsPhotoSheetOpen(false)}
          style={{ marginTop: SPACE[3] }}
        />
      </BottomSheet>
    </>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE[3],
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '92%',
    borderRadius: RADII.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  coupleHeroTopBanner: {
    width: '100%' as const,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 18,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalEyebrowLight: {
    fontSize: 10,
    fontFamily: FONT_FAMILY.sansBold,
    letterSpacing: 1.5,
    color: 'rgba(255,255,255,0.82)',
    marginBottom: 1,
  },
  coupleHeroCenter: {
    alignItems: 'center',
  },
  coupleHeroStatChipLight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: RADII.pill,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.34)',
  },
  coupleHeroStatTextLight: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansBold,
    fontVariant: ['tabular-nums'],
    color: '#ffffff',
  },
  coupleHeroAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  coupleHeartConnector: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -7,
    zIndex: 2,
  },
  coupleHeroNames: {
    fontSize: 17,
    fontFamily: FONT_FAMILY.display,
    marginBottom: 8,
  },
  coupleHeroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  coupleHeroStatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  coupleHeroStatText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansBold,
    fontVariant: ['tabular-nums'],
  },
  profileCard: {
    borderRadius: RADII.md,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  avatarTapWrapper: {
    marginBottom: 8,
    position: 'relative',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  nameDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  centeredProfileName: {
    fontSize: 18,
    fontFamily: FONT_FAMILY.sansBold,
    textAlign: 'center',
  },
  inlinePencilBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    width: '100%',
    maxWidth: 220,
  },
  inlineInput: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: RADII.xs,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 15,
    fontFamily: FONT_FAMILY.sansSemi,
    textAlign: 'center',
  },
  inlineConfirmBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: RADII.pill,
    marginTop: 6,
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  partnerCard: {
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  partnerCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  partnerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  partnerSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  connectedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  partnerNameText: {
    fontSize: 15,
    fontFamily: FONT_FAMILY.sansBold,
    marginTop: 1,
  },
  inlineEditRowSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    maxWidth: 180,
  },
  inlineInputSmall: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: RADII.xs,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 13,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  inlineConfirmBtnSmall: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsCard: {
    borderRadius: RADII.md,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
    overflow: 'hidden',
  },
  settingItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  settingIconBox: {
    width: 34,
    height: 34,
    borderRadius: RADII.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingTextGroup: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 13.5,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  settingSubtitle: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sans,
    marginTop: 1,
  },
  settingDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
  },
  logoutTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 6,
    paddingVertical: 10,
    marginTop: 4,
  },
  logoutTextPlain: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 12,
    paddingVertical: 10,
  },
  sheetIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  sheetOptionSub: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY.sans,
    marginTop: 1,
  },
});
