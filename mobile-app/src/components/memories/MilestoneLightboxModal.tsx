import React, { useRef } from 'react';
import {
  Image,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '../ui/Icon';
import { formatDisplayDate } from '../../services/StorageService';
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
    const photoPinchStartDistRef = useRef<number | null>(null);
    const photoPinchBaseScaleRef = useRef<number>(1);
    const swipeStartXRef = useRef<number | null>(null);
    const swipeStartYRef = useRef<number | null>(null);

    return (
      <Modal
        visible={Boolean(selectedMilestone)}
        animationType="fade"
        transparent={true}
        onRequestClose={onClose}
      >
        <View style={styles.detailModalOverlay}>
          <View style={styles.detailCard}>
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
                                setPhotoZoomScale(1);
                                onSelectMilestone(navList[currentIdx + 1]);
                              } else if (dx > 0 && hasPrev) {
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
                            <Text style={styles.detailCounterText}>
                              {currentIdx + 1} / {navList.length}
                            </Text>
                          </View>
                        ) : (
                          <View />
                        )}

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => void onShareMilestone(selectedMilestone)}
                            style={styles.detailOverlayCircleBtn}
                            accessibilityLabel="Compartir recuerdo"
                          >
                            <Ionicons name="share-outline" size={18} color="#ffffff" />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={onClose}
                            style={styles.detailOverlayCircleBtn}
                            accessibilityLabel="Cerrar visor"
                          >
                            <Ionicons name="close" size={20} color="#ffffff" />
                          </TouchableOpacity>
                        </View>
                      </View>

                      <View style={styles.photoZoomBadgeRow}>
                        {[1, 2, 3].map((scaleVal) => {
                          const active = Math.round(photoZoomScale) === scaleVal;
                          return (
                            <TouchableOpacity
                              key={scaleVal}
                              onPress={() => setPhotoZoomScale(scaleVal)}
                              style={[
                                styles.photoZoomChip,
                                active && { backgroundColor: primaryColor },
                              ]}
                            >
                              <Text style={styles.photoZoomChipText}>{scaleVal}x</Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      {hasPrev && (
                        <TouchableOpacity
                          onPress={() => onSelectMilestone(navList[currentIdx - 1])}
                          style={[styles.detailNavArrow, { left: 10 }]}
                          accessibilityLabel="Foto anterior"
                        >
                          <Ionicons name="chevron-back" size={20} color="#ffffff" />
                        </TouchableOpacity>
                      )}
                      {hasNext && (
                        <TouchableOpacity
                          onPress={() => onSelectMilestone(navList[currentIdx + 1])}
                          style={[styles.detailNavArrow, { right: 10 }]}
                          accessibilityLabel="Foto siguiente"
                        >
                          <Ionicons name="chevron-forward" size={20} color="#ffffff" />
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.detailBody}>
                      <View style={styles.detailMetaRow}>
                        <View style={styles.detailDateRow}>
                          <Ionicons name="calendar-outline" size={15} color={primaryColor} />
                          <Text style={styles.detailDate}>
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
                              { backgroundColor: `${primaryColor}15` },
                            ]}
                          >
                            <Ionicons name="person" size={11} color={primaryColor} />
                            <Text style={[styles.detailAuthorText, { color: primaryColor }]}>
                              {authorLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <Text style={styles.detailTitle}>{selectedMilestone.title}</Text>

                      <View style={styles.detailActionsRow}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <TouchableOpacity
                            onPress={() => onEditMilestone(selectedMilestone)}
                            style={[
                              styles.deleteMilestoneBtn,
                              {
                                backgroundColor: `${primaryColor}15`,
                                borderColor: `${primaryColor}35`,
                                borderWidth: 1,
                              },
                            ]}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="pencil" size={15} color={primaryColor} />
                            <Text style={[styles.deleteMilestoneText, { color: primaryColor }]}>
                              Editar
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => onDeleteMilestone(selectedMilestone)}
                            style={[
                              styles.deleteMilestoneBtn,
                              { borderColor: `${primaryColor}30` },
                            ]}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="trash-outline" size={16} color={primaryColor} />
                            <Text style={[styles.deleteMilestoneText, { color: primaryColor }]}>
                              Eliminar
                            </Text>
                          </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                          onPress={onClose}
                          style={styles.closeMilestoneBtn}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.closeMilestoneText}>Cerrar</Text>
                        </TouchableOpacity>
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
