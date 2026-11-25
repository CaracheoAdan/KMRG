import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from './ui/Icon';
import { useTheme } from '../contexts/ThemeContext';
import { UserProfile } from '../types';
import {
  getCachedMilestones,
  getPastMessages,
} from '../services/StorageService';
import { getGratitudeEntries } from '../services/feature/gratitudeService';
import { getAllFirstTimes } from '../services/feature/firstTimesService';
import {
  buildOnThisDayMemories,
  OnThisDayMemory,
} from '../services/feature/onThisDayService';
import { triggerLightTap } from '../utils/haptics';

interface OnThisDayCardProps {
  currentProfile: UserProfile;
  onPressMemory?: (memory: OnThisDayMemory) => void;
}

const KIND_ICON: Record<OnThisDayMemory['kind'], string> = {
  letter: 'mail-open-outline',
  milestone: 'images-outline',
  first_time: 'ribbon-outline',
  gratitude: 'heart-outline',
};

/**
 * Píldora compacta de 1 línea (~42dp) que protege el layout Zero-Scroll de TodayScreen
 * y despliega un bottom-sheet completo al tocarse.
 */
export const OnThisDayCard: React.FC<OnThisDayCardProps> = ({
  currentProfile,
  onPressMemory,
}) => {
  const { colors, primaryColor } = useTheme();
  const [memories, setMemories] = useState<OnThisDayMemory[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [messages, milestones, gratitude, firstTimes] = await Promise.all([
          getPastMessages(currentProfile),
          getCachedMilestones(),
          getGratitudeEntries().catch(() => []),
          getAllFirstTimes().catch(() => []),
        ]);
        if (!active) return;
        const found = buildOnThisDayMemories({
          currentProfile,
          messages,
          milestones,
          gratitudeEntries: gratitude,
          firstTimes,
        });
        setMemories(found);
      } catch {
        // Ignorar errores silenciosamente
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [currentProfile]);

  if (memories.length === 0) return null;

  const first = memories[0];

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={() => {
          triggerLightTap();
          if (onPressMemory && memories.length === 1) {
            onPressMemory(first);
          } else {
            setSheetOpen(true);
          }
        }}
        accessibilityRole="button"
        accessibilityLabel={`Un día como hoy: ${first.label}, ${first.title}. Toca para ver recuerdos`}
        style={[
          styles.compactBanner,
          {
            backgroundColor: colors.surface,
            borderColor: `${primaryColor}38`,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <View style={[styles.iconBadge, { backgroundColor: `${primaryColor}18` }]}>
          <Ionicons name="time-outline" size={15} color={primaryColor} />
        </View>

        <View style={styles.bannerTextCol}>
          <Text
            style={[styles.bannerTitle, { color: colors.text }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            <Text style={{ color: primaryColor, fontWeight: '800' }}>{first.label}: </Text>
            {first.title}
          </Text>
        </View>

        <View style={[styles.countChip, { backgroundColor: `${primaryColor}16` }]}>
          <Text
            style={[styles.countChipText, { color: primaryColor }]}
            maxFontSizeMultiplier={1.2}
          >
            {memories.length === 1 ? 'Ver' : `+${memories.length}`}
          </Text>
          <Ionicons name="chevron-forward" size={12} color={primaryColor} />
        </View>
      </TouchableOpacity>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSheetOpen(false)}>
          <Pressable
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={() => undefined}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleRow}>
                <Ionicons name="time-outline" size={18} color={primaryColor} />
                <Text style={[styles.sheetTitle, { color: colors.text }]}>
                  Un día como hoy
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSheetOpen(false)}
                hitSlop={10}
                style={[styles.closeCircle, { backgroundColor: colors.surfaceAlt }]}
                accessibilityRole="button"
                accessibilityLabel="Cerrar recuerdos"
              >
                <Ionicons name="close" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.sheetScroll}
              contentContainerStyle={styles.sheetScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {memories.map((mem) => (
                <View
                  key={mem.id}
                  style={[
                    styles.memoryCard,
                    { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View style={[styles.labelPill, { backgroundColor: `${primaryColor}20` }]}>
                      <Ionicons
                        name={KIND_ICON[mem.kind] as any}
                        size={13}
                        color={primaryColor}
                      />
                      <Text style={[styles.labelText, { color: primaryColor }]}>
                        {mem.label}
                      </Text>
                    </View>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {mem.originalDate}
                    </Text>
                  </View>

                  {mem.imageUrl ? (
                    <Image
                      source={{ uri: mem.imageUrl }}
                      style={styles.modalImage}
                      resizeMode="cover"
                    />
                  ) : null}

                  <Text style={[styles.memTitle, { color: colors.text }]}>{mem.title}</Text>
                  <Text style={[styles.memSnippet, { color: colors.textSecondary }]}>
                    {mem.snippet}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  compactBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  countChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '80%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 28,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetScrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  memoryCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  labelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  labelText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
  },
  modalImage: {
    width: '100%',
    height: 170,
    borderRadius: 12,
  },
  memTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  memSnippet: {
    fontSize: 13.5,
    lineHeight: 20,
  },
});
