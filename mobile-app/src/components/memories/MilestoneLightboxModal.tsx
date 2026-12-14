import React, { useRef } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { PressableScale, PrimaryButton } from '../ui/Kit';
import { useTheme } from '../../contexts/ThemeContext';
import { formatDisplayDate } from '../../services/StorageService';
import {
  FONT_FAMILY,
  RADII,
  SPACE,
  TYPE_SCALE,
  elevation,
} from '../../theme/designSystem';
import { triggerLightTap } from '../../utils/haptics';
import type { Milestone } from '../../types';

export interface MilestoneLightboxModalProps {
  selectedMilestone: Milestone | null;
  onClose: () => void;
  onSelectMilestone: (m: Milestone) => void;
  filteredAlbumMilestones: Milestone[];
  sortedAlbumMilestones: Milestone[];
  photoZoomScale: number;
  setPhotoZoomScale: (scale: number) => void;
  primaryColor: string;
  styles: Record<string, any>;
  resolveLetterPersonName: (raw?: string | null) => string;
  onShareMilestone: (m: Milestone) => Promise<void>;
  onEditMilestone: (m: Milestone) => void;
  onDeleteMilestone: (m: Milestone) => void;
}

export const MilestoneLightboxModal: React.FC<MilestoneLightboxModalProps> = React.memo(
  ({
    selectedMilestone,
    onClose,
    onSelectMilestone,
    filteredAlbumMilestones,
    sortedAlbumMilestones,
    photoZoomScale,
    setPhotoZoomScale,
    primaryColor,
    styles,
    resolveLetterPersonName,
    onShareMilestone,
    onEditMilestone,
    onDeleteMilestone,
  }) => {
    const { colors } = useTheme();
    const photoPinchStartDistRef = useRef<number | null>(null);
    const photoPinchBaseScaleRef = useRef<number>(1);
    const swipeStartXRef = useRef<number | null>(null);
    const swipeStartYRef = useRef<number | null>(null);

    return (
      <Modal
        visible={Boolean(selectedMilestone)}
        animationType="fade"
        transparent={true}
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={[styles.detailModalOverlay, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.detailCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.hairline,
                borderWidth: 1,
              },
              elevation(3, colors),
            ]}
          >
            {selectedMilestone &&
              (() => {
                const navList = filteredAlbumMilestones.some((m) => m.id === selectedMilestone.id)
                  ? filteredAlbumMilestones
                  : sortedAlbumMilestones;
                const currentIdx = navList.findIndex((m) => m.id === selectedMilestone.id);
                const hasPrev = currentIdx > 0;
                const hasNext = currentIdx >= 0 && currentIdx < navList.length - 1;
                const authorLabel = resolveLetterPersonName(selectedMilestone.author);

                return (
                  <>
                    <View
                      style={styles.detailImageWrapper}
                      onTouchStart={(e: any) => {
                        const touches = e?.nativeEvent?.touches;
                        if (touches && touches.length === 2) {
                          swipeStartXRef.current = null;
                          swipeStartYRef.current = null;
                          const dx = touches[0].pageX - touches[1].pageX;
                          const dy = touches[0].pageY - touches[1].pageY;
                          photoPinchStartDistRef.current = Math.hypot(dx, dy);
                          photoPinchBaseScaleRef.current = photoZoomScale;
                        } else if (touches && touches.length === 1 && photoZoomScale <= 1) {
                          swipeStartXRef.current = touches[0].pageX;
                          swipeStartYRef.current = touches[0].pageY;
                        }
                      }}
                      onTouchMove={(e: any) => {
                        const touches = e?.nativeEvent?.touches;
                        if (
                          touches &&
                          touches.length === 2 &&
                          photoPinchStartDistRef.current &&
                          photoPinchStartDistRef.current > 0
                        ) {
                          const dx = touches[0].pageX - touches[1].pageX;
                          const dy = touches[0].pageY - touches[1].pageY;
                          const dist = Math.hypot(dx, dy);
                          const ratio = dist / photoPinchStartDistRef.current;
                          const nextScale = Math.min(
                            3,
                            Math.max(1, photoPinchBaseScaleRef.current * ratio),
                          );
                          setPhotoZoomScale(Number(nextScale.toFixed(2)));
                        }
                      }}
                      onTouchEnd={(e: any) => {
                        photoPinchStartDistRef.current = null;
                        if (
                          swipeStartXRef.current !== null &&
                          swipeStartYRef.current !== null &&
                          photoZoomScale <= 1
                        ) {
                          const changed = e?.nativeEvent?.changedTouches?.[0];
                          if (changed) {
                            const dx = changed.pageX - swipeStartXRef.current;
                            const dy = changed.pageY - swipeStartYRef.current;
                            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                              if (dx < 0 && hasNext) {
                                triggerLightTap();
                                setPhotoZoomScale(1);
                                onSelectMilestone(navList[currentIdx + 1]);
                              } else if (dx > 0 && hasPrev) {
                                triggerLightTap();
                                setPhotoZoomScale(1);
                                onSelectMilestone(navList[currentIdx - 1]);
                              }
                            }
                          }
                        }
                        swipeStartXRef.current = null;
                        swipeStartYRef.current = null;
                      }}
                    >
                      <Image
                        source={{ uri: selectedMilestone.image_url }}
                        style={[
                          styles.detailImage,
                          { transform: [{ scale: photoZoomScale }] },
                        ]}
                        resizeMode={photoZoomScale > 1 ? 'contain' : 'cover'}
                      />

                      <View style={styles.detailTopOverlayRow}>
                        {currentIdx >= 0 ? (
                          <View style={styles.detailCounterPill}>
                            <Text style={[styles.detailCounterText, TYPE_SCALE.numeric]}>
                              {currentIdx + 1} / {navList.length}
                            </Text>
                          </View>
                        ) : (
                          <View />
                        )}

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <IconButton
                            icon="share-outline"
                            variant="plain"
                            size={44}
                            iconSize={18}
                            iconColor="#ffffff"
                            style={localStyles.overlayIconBtn}
                            onPress={() => void onShareMilestone(selectedMilestone)}
                            accessibilityLabel="Compartir recuerdo"
                          />
                          <IconButton
                            icon="close"
                            variant="plain"
                            size={44}
                            iconSize={20}
                            iconColor="#ffffff"
                            style={localStyles.overlayIconBtn}
                            onPress={onClose}
                            accessibilityLabel="Cerrar visor"
                          />
                        </View>
                      </View>

                      <View style={styles.photoZoomBadgeRow}>
                        {[1, 2, 3].map((scaleVal) => {
                          const active = Math.round(photoZoomScale) === scaleVal;
                          return (
                            <PressableScale
                              key={scaleVal}
                              onPress={() => {
                                triggerLightTap();
                                setPhotoZoomScale(scaleVal);
                              }}
                              style={[
                                styles.photoZoomChip,
                                active && { backgroundColor: primaryColor },
                              ]}
                            >
                              <Text style={[styles.photoZoomChipText, TYPE_SCALE.numeric]}>
                                {scaleVal}x
                              </Text>
                            </PressableScale>
                          );
                        })}
                      </View>

                      {hasPrev && (
                        <IconButton
                          icon="chevron-back"
                          variant="plain"
                          size={44}
                          iconSize={20}
                          iconColor="#ffffff"
                          style={[localStyles.navArrow, { left: 10 }]}
                          onPress={() => onSelectMilestone(navList[currentIdx - 1])}
                          accessibilityLabel="Foto anterior"
                        />
                      )}
                      {hasNext && (
                        <IconButton
                          icon="chevron-forward"
                          variant="plain"
                          size={44}
                          iconSize={20}
                          iconColor="#ffffff"
                          style={[localStyles.navArrow, { right: 10 }]}
                          onPress={() => onSelectMilestone(navList[currentIdx + 1])}
                          accessibilityLabel="Foto siguiente"
                        />
                      )}
                    </View>

                    <View style={styles.detailBody}>
                      <View style={styles.detailMetaRow}>
                        <View style={styles.detailDateRow}>
                          <Ionicons name="calendar-outline" size={15} color={primaryColor} />
                          <Text style={[styles.detailDate, TYPE_SCALE.numeric, { color: primaryColor }]}>
                            {formatDisplayDate(selectedMilestone.date, {
                              weekday: 'long',
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </Text>
                        </View>

                        {authorLabel ? (
                          <View
                            style={[
                              styles.detailAuthorPill,
                              { backgroundColor: colors.accentSoft },
                            ]}
                          >
                            <Ionicons name="person" size={11} color={primaryColor} />
                            <Text style={[styles.detailAuthorText, { color: primaryColor }]}>
                              {authorLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Text
                        style={[
                          styles.detailTitle,
                          { color: colors.text, fontFamily: FONT_FAMILY.display },
                        ]}
                      >
                        {selectedMilestone.title}
                      </Text>

                      <View
                        style={[
                          styles.detailActionsRow,
                          { borderTopColor: colors.hairline },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACE[2] }}>
                          <PrimaryButton
                            variant="secondary"
                            size="sm"
                            icon="pencil"
                            label="Editar"
                            onPress={() => onEditMilestone(selectedMilestone)}
                          />
                          <PrimaryButton
                            variant="danger"
                            size="sm"
                            icon="trash-outline"
                            label="Eliminar"
                            onPress={() => onDeleteMilestone(selectedMilestone)}
                          />
                        </View>

                        <PrimaryButton
                          variant="ghost"
                          size="sm"
                          label="Cerrar"
                          onPress={onClose}
                        />
                      </View>
                    </View>
                  </>
                );
              })()}
          </View>
        </View>
      </Modal>
    );
  },
);

const localStyles = StyleSheet.create({
  overlayIconBtn: {
    backgroundColor: 'rgba(15, 13, 12, 0.56)',
    borderRadius: RADII.pill,
  },
  navArrow: {
    position: 'absolute',
    top: '42%',
    backgroundColor: 'rgba(15, 13, 12, 0.56)',
    borderRadius: RADII.pill,
  },
});
