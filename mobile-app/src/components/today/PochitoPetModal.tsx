import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated as RNAnimated,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../ui/Icon';
import { BottomSheet } from '../ui/BottomSheet';
import { Celebration } from '../ui/Celebration';
import { Chip } from '../ui/Chip';
import { IconButton } from '../ui/IconButton';
import { PressableScale, PrimaryButton, useReducedMotion } from '../ui/Kit';
import { NumberTicker } from '../ui/NumberTicker';
import { PochitoBear } from '../PochitoBear';
import { HeartbeatHeatmap } from '../HeartbeatHeatmap';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
  type ThemePalette,
} from '../../theme/designSystem';
import { SPRINGS } from '../../theme/motion';
import { triggerLightTap, triggerSelection, triggerSoftSuccess } from '../../utils/haptics';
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
  petBounce: RNAnimated.Value;
  heartScale: RNAnimated.Value;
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

const FLOATING_HEART_SPECS = [
  { dx: -38, dy: -66, size: 16, delay: 0 },
  { dx: -14, dy: -82, size: 19, delay: 50 },
  { dx: 18, dy: -74, size: 15, delay: 90 },
  { dx: 42, dy: -58, size: 14, delay: 130 },
  { dx: 0, dy: -94, size: 18, delay: 170 },
];

const FloatingPetHeart: React.FC<{
  spec: (typeof FLOATING_HEART_SPECS)[number];
  burstId: number;
  color: string;
}> = ({ spec, burstId, color }) => {
  const ty = useSharedValue(0);
  const tx = useSharedValue(0);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (burstId <= 0) return;
    ty.value = 0;
    tx.value = 0;
    scale.value = 0.4;
    opacity.value = 0;

    tx.value = withDelay(spec.delay, withSpring(spec.dx, SPRINGS.gentle));
    ty.value = withDelay(
      spec.delay,
      withTiming(spec.dy, { duration: 820, easing: Easing.out(Easing.cubic) }),
    );
    scale.value = withDelay(
      spec.delay,
      withSequence(
        withSpring(1.15, SPRINGS.bouncy),
        withTiming(0.7, { duration: 480 }),
      ),
    );
    opacity.value = withDelay(
      spec.delay,
      withSequence(
        withTiming(1, { duration: 140 }),
        withDelay(360, withTiming(0, { duration: 320 })),
      ),
    );
  }, [burstId, spec, ty, tx, scale, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Animated.View pointerEvents="none" style={[localStyles.floatingHeart, animStyle]}>
      <Ionicons name="heart" size={spec.size} color={color} />
    </Animated.View>
  );
};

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
    const reducedMotion = useReducedMotion();
    const [squashCount, setSquashCount] = useState(0);
    const [heartBurst, setHeartBurst] = useState(0);
    const [levelCelebration, setLevelCelebration] = useState(0);
    const prevLevelRef = useRef(petInfo.level);

    useEffect(() => {
      if (visible && petInfo.level > prevLevelRef.current) {
        setLevelCelebration((c) => c + 1);
      }
      prevLevelRef.current = petInfo.level;
    }, [visible, petInfo.level]);

    const triggerSquashAndHearts = () => {
      setSquashCount((c) => c + 1);
      if (!reducedMotion) {
        setHeartBurst((c) => c + 1);
      }
    };

    const headerContent = (
      <View style={localStyles.headerRow}>
        <View style={localStyles.headerLeft}>
          <View
            style={[
              localStyles.headerBearBox,
              {
                backgroundColor: colors.accentSoft,
                borderColor: `${primaryColor}35`,
              },
            ]}
          >
            <PochitoBear mood={petInfo.mood} size="sm" accessory={petInfo.accessory} />
          </View>

          {isEditingPetName ? (
            <View style={localStyles.editNameRow}>
              <TextInput
                value={petNameDraft}
                onChangeText={setPetNameDraft}
                maxLength={18}
                style={[
                  localStyles.nameInput,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor: colors.hairline,
                    color: colors.text,
                  },
                ]}
                autoFocus
              />
              <IconButton
                icon="checkmark"
                variant="solid"
                size={44}
                iconSize={18}
                accessibilityLabel="Guardar nombre de mascota"
                onPress={() => void onSavePetName()}
              />
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerLightTap();
                setIsEditingPetName(true);
              }}
              style={localStyles.nameTapArea}
              accessibilityRole="button"
              accessibilityLabel={`Editar nombre de ${petInfo.name}`}
            >
              <Text
                style={[TYPE_SCALE.subtitle, { color: colors.text }]}
                numberOfLines={1}
              >
                {petInfo.name}
              </Text>
              <Ionicons name="pencil" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <IconButton
          icon="close"
          variant="tinted"
          size={44}
          iconSize={18}
          accessibilityLabel="Cerrar ventana de mascota"
          onPress={onClose}
        />
      </View>
    );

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
    const timeBadgeIcon = isNight ? 'moon' : isMorning ? 'sunny' : 'partly-sunny';

    return (
      <BottomSheet
        visible={visible}
        onClose={onClose}
        headerContent={headerContent}
        maxHeightRatio={0.93}
      >
        <View style={localStyles.bodyWrap}>
          <Celebration trigger={levelCelebration} />

          <Text style={[TYPE_SCALE.caption, { color: colors.textSecondary }]}>
            Nuestra mascota de pareja · Se alimenta cada vez que se mandan un corazón
          </Text>

          {/* Habitación Viva de Pochito Osito */}
          <LinearGradient
            colors={roomColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.bearRoomCard,
              {
                borderColor: isNight ? 'rgba(165, 180, 252, 0.35)' : colors.hairline,
                borderWidth: 1,
                borderRadius: RADII.lg,
              },
              elevation(1, colors),
            ]}
          >
            <View style={styles.bearRoomWallDecor}>
              <View
                style={[
                  styles.wallPictureFrame,
                  {
                    backgroundColor: isNight ? 'rgba(15, 23, 42, 0.72)' : colors.surface,
                    borderColor: isNight ? 'rgba(165, 180, 252, 0.35)' : colors.hairline,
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
                    { color: isNight ? '#e0e7ff' : colors.textSecondary },
                  ]}
                >
                  {timeBadgeLabel}
                </Text>
              </View>
            </View>

            <View style={styles.pouStatsTopRow}>
              <View
                style={[
                  styles.pouBadgePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Ionicons name="star" size={12} color={colors.warning} />
                <Text style={[styles.pouBadgeText, { color: colors.text }]}>
                  Nivel <NumberTicker value={petInfo.level} style={{ color: colors.text }} />
                </Text>
              </View>

              <View
                style={[
                  styles.pouBadgePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pouBadgeText,
                    {
                      color:
                        petInfo.mood === 'feliz'
                          ? colors.success
                          : petInfo.mood === 'seria'
                            ? colors.warning
                            : colors.textSecondary,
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

              <View
                style={[
                  styles.pouBadgePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.hairline,
                  },
                ]}
              >
                <Ionicons name="heart" size={12} color={primaryColor} />
                <Text style={[styles.pouBadgeText, { color: colors.text }]}>
                  <NumberTicker
                    value={petInfo.heartsFedTotal}
                    style={{ color: colors.text }}
                  />{' '}
                  corazones
                </Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.92}
              onPress={() => {
                triggerLightTap();
                triggerSquashAndHearts();
                onTriggerPetTickle();
              }}
              style={styles.bearInteractiveArea}
              accessibilityRole="button"
              accessibilityLabel={`Acariciar a ${petInfo.name}`}
            >
              <RNAnimated.View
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
                  squashTrigger={squashCount}
                />
              </RNAnimated.View>

              {FLOATING_HEART_SPECS.map((spec, idx) => (
                <FloatingPetHeart
                  key={idx}
                  spec={spec}
                  burstId={heartBurst}
                  color={primaryColor}
                />
              ))}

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

            <View
              style={[
                styles.bearDialogueBubble,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
            >
              <Text style={[styles.bearDialogueText, { color: colors.text }]}>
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
                <PressableScale
                  key={treat.id}
                  onPress={() => {
                    triggerSoftSuccess();
                    triggerSquashAndHearts();
                    void onFeedPetTreat(treat);
                  }}
                  style={[
                    styles.petTreatBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.hairline,
                      minHeight: 44,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 15 }}>{treat.emoji}</Text>
                  <Text style={[styles.petTreatBtnText, { color: colors.text }]}>
                    {treat.label}
                  </Text>
                  <Text
                    style={[
                      styles.petTreatXpText,
                      TYPE_SCALE.numeric,
                      { color: primaryColor },
                    ]}
                  >
                    +10%
                  </Text>
                </PressableScale>
              ))}
            </View>

            <View style={styles.pouBarContainer}>
              <View style={styles.pouBarHeader}>
                <Text
                  style={[
                    styles.pouBarLabel,
                    { color: isNight ? '#e0e7ff' : colors.textSecondary },
                  ]}
                >
                  Amor y Bienestar
                </Text>
                <NumberTicker
                  value={petInfo.effectiveHappiness}
                  suffix="%"
                  style={[
                    styles.pouBarPercent,
                    {
                      color:
                        petInfo.mood === 'feliz'
                          ? colors.success
                          : petInfo.mood === 'seria'
                            ? colors.warning
                            : colors.textMuted,
                    },
                  ]}
                />
              </View>
              <View style={[styles.pouBarTrack, { backgroundColor: colors.surfaceAlt }]}>
                <View
                  style={[
                    styles.pouBarFill,
                    {
                      width: `${petInfo.effectiveHappiness}%`,
                      backgroundColor:
                        petInfo.mood === 'feliz'
                          ? colors.success
                          : petInfo.mood === 'seria'
                            ? colors.warning
                            : colors.textMuted,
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

          {/* RANKING DE AMOR */}
          <View
            style={[
              styles.petLoveLeaderCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
                borderRadius: 20,
              },
              elevation(1, colors),
            ]}
          >
            <View style={styles.petLoveLeaderHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 16 }}>👑</Text>
                <Text style={[styles.petLoveLeaderTitle, { color: colors.text }]}>
                  ¿Quién da más amor a {petInfo.name}?
                </Text>
              </View>
              <Chip
                tone={petInfo.leader === 'Empate' ? 'accent' : 'neutral'}
                label={
                  petInfo.leader === 'Empate'
                    ? '🤝 ¡Amor sincronizado!'
                    : petInfo.leader === 'Karla'
                      ? `👑 Karlita (+${petInfo.diffHearts})`
                      : `👑 Javier (+${petInfo.diffHearts})`
                }
                numeric
              />
            </View>

            <View style={styles.petLoveRow}>
              <View
                style={[
                  styles.petPartnerCard,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor:
                      petInfo.leader === 'Karla' ? primaryColor : colors.hairline,
                  },
                ]}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 4,
                  }}
                >
                  <View
                    style={[
                      styles.petPartnerAvatarSmall,
                      { backgroundColor: '#C2415B' },
                    ]}
                  >
                    <Text style={styles.petPartnerAvatarText}>K</Text>
                  </View>
                  <Text
                    style={[styles.petPartnerName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    Karlita
                  </Text>
                  {petInfo.leader === 'Karla' && <Text style={{ fontSize: 13 }}>👑</Text>}
                </View>
                <Text
                  style={[
                    styles.petPartnerHearts,
                    TYPE_SCALE.numeric,
                    { color: '#C2415B' },
                  ]}
                >
                  <NumberTicker value={petInfo.heartsFedKarla} suffix=" 💕" />
                </Text>
                <Text
                  style={[
                    styles.petPartnerPercent,
                    TYPE_SCALE.numeric,
                    { color: colors.textSecondary },
                  ]}
                >
                  {petInfo.karlaPercent}% del amor
                </Text>
              </View>

              <View
                style={[
                  styles.petPartnerCard,
                  {
                    backgroundColor: colors.surfaceAlt,
                    borderColor:
                      petInfo.leader === 'Javier' ? '#4B7B9C' : colors.hairline,
                  },
                ]}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    marginBottom: 4,
                  }}
                >
                  <View
                    style={[
                      styles.petPartnerAvatarSmall,
                      { backgroundColor: '#4B7B9C' },
                    ]}
                  >
                    <Text style={styles.petPartnerAvatarText}>J</Text>
                  </View>
                  <Text
                    style={[styles.petPartnerName, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    Javier
                  </Text>
                  {petInfo.leader === 'Javier' && <Text style={{ fontSize: 13 }}>👑</Text>}
                </View>
                <Text
                  style={[
                    styles.petPartnerHearts,
                    TYPE_SCALE.numeric,
                    { color: '#4B7B9C' },
                  ]}
                >
                  <NumberTicker value={petInfo.heartsFedJavier} suffix=" 💕" />
                </Text>
                <Text
                  style={[
                    styles.petPartnerPercent,
                    TYPE_SCALE.numeric,
                    { color: colors.textSecondary },
                  ]}
                >
                  {petInfo.javierPercent}% del amor
                </Text>
              </View>
            </View>

            <View style={[styles.petRatioTrack, { backgroundColor: colors.surfaceAlt }]}>
              <View
                style={[
                  styles.petRatioFillLeft,
                  { width: `${petInfo.karlaPercent}%`, backgroundColor: '#C2415B' },
                ]}
              />
              <View
                style={[
                  styles.petRatioFillRight,
                  { width: `${petInfo.javierPercent}%`, backgroundColor: '#4B7B9C' },
                ]}
              />
            </View>
          </View>

          {/* Armario de Pochito */}
          <View style={localStyles.wardrobeSection}>
            <View style={localStyles.wardrobeHeader}>
              <Text style={[TYPE_SCALE.headline, { color: colors.text }]}>
                Armario de {petInfo.name}
              </Text>
              <Chip
                tone="accent"
                label={getAccessoryDisplayLabel(petInfo.accessory)}
              />
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginHorizontal: -SPACE[4] }}
              contentContainerStyle={{ paddingHorizontal: SPACE[4], gap: SPACE[2] }}
            >
              {PET_WARDROBE.map((item) => {
                const isUnlocked =
                  petInfo.level >= item.minLvl ||
                  (petInfo.heartsFedTotal || 0) >= item.minHearts;
                const isEquipped = (petInfo.accessory || 'none') === item.id;

                return (
                  <PressableScale
                    key={item.id}
                    onPress={() => {
                      if (!isUnlocked) {
                        Alert.alert(
                          'Accesorio Bloqueado 🔒',
                          `Para desbloquear ${item.label}, ${petInfo.name} necesita alcanzar el Nivel ${item.minLvl} o recibir ${item.minHearts} corazones.`,
                        );
                        return;
                      }
                      triggerSelection();
                      onSelectAccessory(item.id);
                    }}
                    style={[
                      localStyles.wardrobeItem,
                      {
                        backgroundColor: isEquipped
                          ? colors.accentSoft
                          : colors.surfaceAlt,
                        borderColor: isEquipped ? primaryColor : colors.hairline,
                        opacity: isUnlocked ? 1 : 0.6,
                      },
                    ]}
                  >
                    <PochitoBear mood="feliz" size="sm" accessory={item.id} />
                    <Text
                      style={[
                        localStyles.wardrobeLabel,
                        {
                          color: isEquipped ? primaryColor : colors.textSecondary,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                    {!isUnlocked && (
                      <Text
                        style={[
                          localStyles.wardrobeLock,
                          TYPE_SCALE.numeric,
                          { color: colors.textMuted },
                        ]}
                      >
                        🔒 Nv.{item.minLvl}
                      </Text>
                    )}
                  </PressableScale>
                );
              })}
            </ScrollView>
          </View>

          <PrimaryButton
            icon="heart"
            label={`Mandar Corazón a ${partnerDisplayName} (+25% Amor)`}
            onPress={() => {
              triggerSoftSuccess();
              triggerSquashAndHearts();
              void onHeartPress();
            }}
          />
        </View>
      </BottomSheet>
    );
  },
);

const localStyles = StyleSheet.create({
  bodyWrap: {
    position: 'relative',
    gap: SPACE[3],
  },
  headerRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE[2],
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[3],
  },
  headerBearBox: {
    width: 48,
    height: 52,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  editNameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
  },
  nameInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE[3],
    paddingVertical: 8,
    fontSize: 15,
    fontFamily: FONT_FAMILY.sansMedium,
  },
  nameTapArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingRight: 8,
  },
  floatingHeart: {
    position: 'absolute',
    top: '35%',
  },
  wardrobeSection: {
    marginTop: SPACE[1],
    gap: SPACE[2],
  },
  wardrobeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  wardrobeItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 3,
    minWidth: 78,
  },
  wardrobeLabel: {
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansSemi,
  },
  wardrobeLock: {
    fontSize: 9.5,
  },
});
