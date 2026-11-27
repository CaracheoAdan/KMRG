import React from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { PochitoBear } from '../PochitoBear';
import { HeartbeatHeatmap } from '../HeartbeatHeatmap';
import type { ThemePalette } from '../../theme/designSystem';
import type { HomeState, PetAccessoryType, UserProfile } from '../../types';

export interface PetInfoView {
  name: string;
  mood: 'feliz' | 'seria' | 'triste';
  accessory?: PetAccessoryType;
  level: number;
  xp: number;
  happiness: number;
  effectiveHappiness: number;
  heartsFedTotal: number;
  heartsFedKarla: number;
  heartsFedJavier: number;
  karlaPercent: number;
  javierPercent: number;
  leader: 'Karla' | 'Javier' | 'Empate';
  diffHearts: number;
  lastFedBy?: UserProfile;
  unlockedAccessories?: string[];
}

export interface PochitoPetModalProps {
  visible: boolean;
  onClose: () => void;
  colors: ThemePalette;
  primaryColor: string;
  styles: Record<string, any>;
  petInfo: PetInfoView;
  homeState: HomeState;
  currentProfile: UserProfile;
  partnerDisplayName: string;
  isEditingPetName: boolean;
  setIsEditingPetName: (v: boolean) => void;
  petNameDraft: string;
  setPetNameDraft: (v: string) => void;
  onSavePetName: () => Promise<void>;
  petBounce: Animated.Value;
  heartScale: Animated.Value;
  isPetTickled: boolean;
  onTriggerPetTickle: () => void;
  petCustomSpeech: string | null;
  onFeedPetTreat: (treat: { id: string; emoji: string; label: string }) => Promise<void>;
  onSelectAccessory: (accessoryId: PetAccessoryType) => void;
  onHeartPress: () => Promise<void>;
}

const PET_TREATS = [
  { id: 'honey', emoji: '🍯', label: 'Miel' },
  { id: 'strawberry', emoji: '🍓', label: 'Fresita' },
  { id: 'cookie', emoji: '🍪', label: 'Galletita' },
];

const PET_WARDROBE: Array<{
  id: PetAccessoryType;
  label: string;
  minLvl: number;
  minHearts: number;
}> = [
  { id: 'none', label: 'Natural', minLvl: 1, minHearts: 0 },
  { id: 'loincloth', label: 'Taparrabos', minLvl: 1, minHearts: 0 },
  { id: 'bow', label: 'Moñito', minLvl: 1, minHearts: 1 },
  { id: 'crown', label: 'Corona Real', minLvl: 2, minHearts: 3 },
  { id: 'flower', label: 'Florecita', minLvl: 3, minHearts: 8 },
  { id: 'sunglasses', label: 'Gafas Cool', minLvl: 4, minHearts: 15 },
  { id: 'party_hat', label: 'Fiesta', minLvl: 5, minHearts: 25 },
  { id: 'beret', label: 'Boina', minLvl: 6, minHearts: 35 },
  { id: 'headphones', label: 'Audífonos', minLvl: 7, minHearts: 50 },
  { id: 'scarf', label: 'Bufandita', minLvl: 8, minHearts: 70 },
  { id: 'halo', label: 'Auréola', minLvl: 9, minHearts: 90 },
  { id: 'wizard', label: 'Maguito', minLvl: 10, minHearts: 120 },
];

function getAccessoryDisplayLabel(accessory?: PetAccessoryType): string {
  switch (accessory) {
    case 'crown':
      return '👑 Corona';
    case 'bow':
      return '🎀 Moñito';
    case 'flower':
      return '🌸 Florecita';
    case 'sunglasses':
      return '🕶️ Gafas';
    case 'party_hat':
      return '🎉 Fiesta';
    case 'beret':
      return '👒 Boina';
    case 'headphones':
      return '🎧 Audífonos';
    case 'scarf':
      return '🧣 Bufandita';
    case 'halo':
      return '✨ Auréola';
    case 'wizard':
      return '🪄 Maguito';
    case 'loincloth':
      return '🌿 Taparrabos';
    default:
      return '✨ Sin gorro';
  }
}

export const PochitoPetModal: React.FC<PochitoPetModalProps> = React.memo(
  ({
    visible,
    onClose,
    colors,
    primaryColor,
    styles,
    petInfo,
    homeState,
    partnerDisplayName,
    isEditingPetName,
    setIsEditingPetName,
    petNameDraft,
    setPetNameDraft,
    onSavePetName,
    petBounce,
    heartScale,
    isPetTickled,
    onTriggerPetTickle,
    petCustomSpeech,
    onFeedPetTreat,
    onSelectAccessory,
    onHeartPress,
  }) => {
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { maxHeight: '90%' }]}>
            <View
              style={[
                styles.modalHeader,
                {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                  paddingBottom: 10,
                  marginBottom: 8,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View
                  style={{
                    width: 46,
                    height: 50,
                    borderRadius: 14,
                    backgroundColor: `${primaryColor}12`,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 1.2,
                    borderColor: `${primaryColor}35`,
                    overflow: 'visible',
                  }}
                >
                  <PochitoBear mood={petInfo.mood} size="sm" accessory={petInfo.accessory} />
                </View>

                {isEditingPetName ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <TextInput
                      value={petNameDraft}
                      onChangeText={setPetNameDraft}
                      maxLength={18}
                      style={[styles.textInput, { flex: 1, marginBottom: 0, paddingVertical: 6 }]}
                      autoFocus
                    />
                    <TouchableOpacity
                      onPress={() => void onSavePetName()}
                      style={[styles.closeBtn, { backgroundColor: primaryColor }]}
                    >
                      <Ionicons name="checkmark" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    onPress={() => setIsEditingPetName(true)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                  >
                    <Text style={styles.modalTitle}>{petInfo.name}</Text>
                    <Ionicons name="pencil" size={14} color="#64748b" />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 16 }}
            >
              <Text style={styles.modalSubtitle}>
                Nuestra mascota de pareja • Se alimenta cada vez que se mandan un corazón
              </Text>

              {/* Habitación Viva de Pochito Osito (cambia según la hora del día) */}
              {(() => {
                const hour = new Date().getHours();
                const isMorning = hour >= 6 && hour < 12;
                const isAfternoon = hour >= 12 && hour < 19;
                const isNight = !isMorning && !isAfternoon;
                const roomColors: readonly [string, string, string] = isNight
                  ? ['#1e1b4b', '#312e81', '#1e293b']
                  : isMorning
                  ? ['#fef3c7', '#fde68a', '#ffedd5']
                  : ['#ffedd5', '#fce7f3', '#ede9fe'];
                const timeBadgeLabel = isNight
                  ? 'Noche estrellada'
                  : isMorning
                  ? 'Mañana soleada'
                  : 'Atardecer bonito';
                const timeBadgeIcon = isNight
                  ? 'moon'
                  : isMorning
                  ? 'sunny'
                  : 'partly-sunny';

                return (
                  <LinearGradient
                    colors={roomColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                      styles.bearRoomCard,
                      {
                        borderColor: isNight ? 'rgba(165, 180, 252, 0.35)' : `${primaryColor}35`,
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <View style={styles.bearRoomWallDecor}>
                      <View
                        style={[
                          styles.wallPictureFrame,
                          { flexDirection: 'row', alignItems: 'center', gap: 5 },
                          isNight && {
                            backgroundColor: 'rgba(15, 23, 42, 0.65)',
                            borderColor: 'rgba(165, 180, 252, 0.35)',
                          },
                        ]}
                      >
                        <Ionicons
                          name={timeBadgeIcon as any}
                          size={12}
                          color={isNight ? '#c7d2fe' : primaryColor}
                        />
                        <Text
                          style={[
                            styles.wallPictureText,
                            isNight && { color: '#e0e7ff' },
                          ]}
                        >
                          {timeBadgeLabel}
                        </Text>
                      </View>
                    </View>

                <View style={styles.pouStatsTopRow}>
                  <View style={[styles.pouBadgePill, { backgroundColor: '#ffffff' }]}>
                    <Ionicons name="star" size={12} color="#f59e0b" />
                    <Text style={styles.pouBadgeText}>Nivel {petInfo.level}</Text>
                  </View>
                  <View
                    style={[
                      styles.pouBadgePill,
                      {
                        backgroundColor:
                          petInfo.mood === 'feliz'
                            ? '#ecfdf5'
                            : petInfo.mood === 'seria'
                              ? '#fffbeb'
                              : '#f8fafc',
                        borderColor:
                          petInfo.mood === 'feliz'
                            ? '#a7f3d0'
                            : petInfo.mood === 'seria'
                              ? '#fde68a'
                              : '#cbd5e1',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pouBadgeText,
                        {
                          color:
                            petInfo.mood === 'feliz'
                              ? '#059669'
                              : petInfo.mood === 'seria'
                                ? '#b45309'
                                : '#475569',
                        },
                      ]}
                    >
                      {petInfo.mood === 'feliz'
                        ? '😊 ¡Feliz!'
                        : petInfo.mood === 'seria'
                          ? '😐 Serio'
                          : '🥺 Triste'}
                    </Text>
                  </View>
                  <View style={[styles.pouBadgePill, { backgroundColor: '#ffffff' }]}>
                    <Ionicons name="heart" size={12} color={primaryColor} />
                    <Text style={styles.pouBadgeText}>{petInfo.heartsFedTotal} corazones</Text>
                  </View>
                </View>

                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => onTriggerPetTickle()}
                  style={styles.bearInteractiveArea}
                >
                  <Animated.View
                    style={{
                      transform: [{ translateY: petBounce }, { scale: heartScale }],
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <PochitoBear
                      mood={petInfo.mood}
                      size="hero"
                      accessory={petInfo.accessory}
                      isAnimated={true}
                      isTickled={isPetTickled}
                    />
                  </Animated.View>
                  <View
                    style={[
                      styles.rugOval,
                      {
                        backgroundColor: `${primaryColor}1f`,
                        borderColor: `${primaryColor}40`,
                        width: 140,
                        height: 26,
                        borderRadius: 70,
                      },
                    ]}
                  />
                </TouchableOpacity>

                <View style={styles.bearDialogueBubble}>
                  <Text style={styles.bearDialogueText}>
                    {typeof petCustomSpeech === 'string' && petCustomSpeech.trim().length > 0
                      ? petCustomSpeech
                      : petInfo.mood === 'feliz'
                        ? `“¡Hola! ¡Me encanta verlos tan unidos! Toca mi panza para hacerme cosquillas 🐾💕”`
                        : petInfo.mood === 'seria'
                          ? `“Extraño un poquito sus cariños... ¡Dame un postrecito o mándense un latido! 🐻”`
                          : `“Los extraño mucho... ¡Consiénteme con un mimo o postrecito para volver a sonreír! 🥺”`}
                  </Text>
                </View>

                <View style={styles.petTreatsRow}>
                  {PET_TREATS.map((treat) => (
                    <TouchableOpacity
                      key={treat.id}
                      onPress={() => void onFeedPetTreat(treat)}
                      activeOpacity={0.8}
                      style={[
                        styles.petTreatBtn,
                        { backgroundColor: '#ffffff', borderColor: `${primaryColor}35` },
                      ]}
                    >
                      <Text style={{ fontSize: 14 }}>{treat.emoji}</Text>
                      <Text style={[styles.petTreatBtnText, { color: colors.text }]}>
                        {treat.label}
                      </Text>
                      <Text style={[styles.petTreatXpText, { color: primaryColor }]}>+10%</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.pouBarContainer}>
                  <View style={styles.pouBarHeader}>
                    <Text style={[styles.pouBarLabel, isNight && { color: '#e0e7ff' }]}>
                      Amor y Bienestar
                    </Text>
                    <Text
                      style={[
                        styles.pouBarPercent,
                        {
                          color:
                            petInfo.mood === 'feliz'
                              ? '#10b981'
                              : petInfo.mood === 'seria'
                                ? '#f59e0b'
                                : '#94a3b8',
                        },
                      ]}
                    >
                      {petInfo.effectiveHappiness}%
                    </Text>
                  </View>
                  <View style={styles.pouBarTrack}>
                    <View
                      style={[
                        styles.pouBarFill,
                        {
                          width: `${petInfo.effectiveHappiness}%`,
                          backgroundColor:
                            petInfo.mood === 'feliz'
                              ? '#10b981'
                              : petInfo.mood === 'seria'
                                ? '#f59e0b'
                                : '#64748b',
                        },
                      ]}
                    />
                  </View>
                </View>

                <HeartbeatHeatmap
                  streakCount={homeState.streakCount || 1}
                  lastInteractionDate={homeState.lastInteractionDate}
                  primaryColor={primaryColor}
                />
                  </LinearGradient>
                );
              })()}

              {/* RANKING DE AMOR */}
              <View style={styles.petLoveLeaderCard}>
                <View style={styles.petLoveLeaderHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 16 }}>👑</Text>
                    <Text style={styles.petLoveLeaderTitle}>
                      ¿Quién da más amor a {petInfo.name}?
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.petLeaderBadge,
                      {
                        backgroundColor:
                          petInfo.leader === 'Karla'
                            ? '#ffe4e6'
                            : petInfo.leader === 'Javier'
                              ? '#e0f2fe'
                              : '#f3e8ff',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.petLeaderBadgeText,
                        {
                          color:
                            petInfo.leader === 'Karla'
                              ? '#e11d48'
                              : petInfo.leader === 'Javier'
                                ? '#0284c7'
                                : '#9333ea',
                        },
                      ]}
                    >
                      {petInfo.leader === 'Empate'
                        ? '🤝 ¡Amor sincronizado!'
                        : petInfo.leader === 'Karla'
                          ? `👑 Karlita va ganando (+${petInfo.diffHearts})`
                          : `👑 Javier va ganando (+${petInfo.diffHearts})`}
                    </Text>
                  </View>
                </View>

                <View style={styles.petLoveRow}>
                  <View
                    style={[
                      styles.petPartnerCard,
                      petInfo.leader === 'Karla' && styles.petPartnerCardLeader,
                      { borderColor: petInfo.leader === 'Karla' ? '#f43f5e' : '#fecdd3' },
                    ]}
                  >
                    <View
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}
                    >
                      <View style={[styles.petPartnerAvatarSmall, { backgroundColor: '#f43f5e' }]}>
                        <Text style={styles.petPartnerAvatarText}>K</Text>
                      </View>
                      <Text style={styles.petPartnerName} numberOfLines={1}>
                        Karlita
                      </Text>
                      {petInfo.leader === 'Karla' && <Text style={{ fontSize: 13 }}>👑</Text>}
                    </View>
                    <Text style={[styles.petPartnerHearts, { color: '#e11d48' }]}>
                      {petInfo.heartsFedKarla} 💕
                    </Text>
                    <Text style={styles.petPartnerPercent}>{petInfo.karlaPercent}% del amor</Text>
                  </View>

                  <View
                    style={[
                      styles.petPartnerCard,
                      petInfo.leader === 'Javier' && styles.petPartnerCardLeader,
                      { borderColor: petInfo.leader === 'Javier' ? '#0284c7' : '#bae6fd' },
                    ]}
                  >
                    <View
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}
                    >
                      <View style={[styles.petPartnerAvatarSmall, { backgroundColor: '#0284c7' }]}>
                        <Text style={styles.petPartnerAvatarText}>J</Text>
                      </View>
                      <Text style={styles.petPartnerName} numberOfLines={1}>
                        Javier
                      </Text>
                      {petInfo.leader === 'Javier' && <Text style={{ fontSize: 13 }}>👑</Text>}
                    </View>
                    <Text style={[styles.petPartnerHearts, { color: '#0369a1' }]}>
                      {petInfo.heartsFedJavier} 💕
                    </Text>
                    <Text style={styles.petPartnerPercent}>{petInfo.javierPercent}% del amor</Text>
                  </View>
                </View>

                <View style={styles.petRatioTrack}>
                  <View style={[styles.petRatioFillLeft, { width: `${petInfo.karlaPercent}%` }]} />
                  <View
                    style={[styles.petRatioFillRight, { width: `${petInfo.javierPercent}%` }]}
                  />
                </View>
              </View>

              {/* Armario de Pochito */}
              <View style={{ marginTop: 10, marginBottom: 12 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1e293b' }}>
                    Armario de {petInfo.name}
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      backgroundColor: '#f1f5f9',
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, color: '#64748b', fontWeight: '600' }}>
                      Puesto:
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: primaryColor }}>
                      {getAccessoryDisplayLabel(petInfo.accessory)}
                    </Text>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -20 }}
                  contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
                >
                  {PET_WARDROBE.map((item) => {
                    const isUnlocked =
                      petInfo.level >= item.minLvl || (petInfo.heartsFedTotal || 0) >= item.minHearts;
                    const isEquipped = (petInfo.accessory || 'none') === item.id;

                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => {
                          if (!isUnlocked) {
                            Alert.alert(
                              'Accesorio Bloqueado 🔒',
                              `Para desbloquear ${item.label}, ${petInfo.name} necesita alcanzar el Nivel ${item.minLvl} o recibir ${item.minHearts} corazones.`,
                            );
                            return;
                          }
                          onSelectAccessory(item.id);
                        }}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 8,
                          borderRadius: 14,
                          backgroundColor: isEquipped ? `${primaryColor}20` : '#f8fafc',
                          borderWidth: 1.5,
                          borderColor: isEquipped ? primaryColor : '#e2e8f0',
                          alignItems: 'center',
                          gap: 3,
                          minWidth: 76,
                          opacity: isUnlocked ? 1 : 0.6,
                        }}
                      >
                        <PochitoBear mood="feliz" size="sm" accessory={item.id} />
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '700',
                            color: isEquipped ? primaryColor : '#475569',
                          }}
                        >
                          {item.label}
                        </Text>
                        {!isUnlocked && (
                          <Text style={{ fontSize: 8.5, color: '#94a3b8', fontWeight: '600' }}>
                            🔒 Nv.{item.minLvl}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <TouchableOpacity
                onPress={() => void onHeartPress()}
                style={[styles.primaryBtn, { backgroundColor: primaryColor }]}
                activeOpacity={0.85}
              >
                <Ionicons name="heart" size={18} color="#ffffff" />
                <Text style={styles.primaryBtnText}>
                  Mandar Corazón a {partnerDisplayName} (+25% Amor)
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  },
);
