import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from './ui/Icon';
import { AvatarCircle, PressableScale } from './ui/Kit';
import { IconButton } from './ui/IconButton';
import { Chip } from './ui/Chip';
import { NumberTicker } from './ui/NumberTicker';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import { calculateTimeTogether } from '../services/StorageService';
import { CoupleWrappedModal } from './CoupleWrappedModal';
import { ProfileSettingsModal } from './ProfileSettingsModal';
import { useCoupleFeatures } from '../contexts/CoupleFeaturesContext';
import { subscribeSyncOutbox } from '../services/SyncOutboxService';
import { flushCoupleSyncOutbox } from '../services/CoupleSyncService';
import { FONT_FAMILY, MIN_TOUCH, RADII, SPACE, TYPE_SCALE } from '../theme/designSystem';

interface AppHeaderProps {
  /** Se mantiene por compatibilidad; la racha ahora sale de una única fuente de datos. */
  streakCount?: number;
  rightAction?: React.ReactNode;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  rightAction,
  onRefresh,
  isRefreshing = false,
}) => {
  const { profile, getDisplayName, getAvatarUri } = useProfile();
  const { colors, isDark } = useTheme();
  const { openSidebar, openFeature, homeState: home, hasPendingSidebarNotice } =
    useCoupleFeatures();

  const streak = home.streakCount || 1;
  const timeTogether = calculateTimeTogether(home.anniversaryDate);
  const currentProfile = profile || 'Karla';
  const partnerRole = currentProfile === 'Karla' ? 'Javier' : 'Karla';

  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncingOutbox, setIsSyncingOutbox] = useState(false);
  const [isWrappedOpen, setIsWrappedOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    return subscribeSyncOutbox((count) => {
      setPendingSyncCount(count);
    });
  }, []);

  const handleManualSyncOutbox = async () => {
    if (isSyncingOutbox) return;
    setIsSyncingOutbox(true);
    try {
      const res = await flushCoupleSyncOutbox();
      if (res.remaining > 0) {
        Alert.alert(
          'Sin conexión',
          `Aún hay ${res.remaining} cambio(s) guardados en tu teléfono. Se subirán automáticamente al recuperar internet.`,
        );
      }
    } finally {
      setIsSyncingOutbox(false);
    }
  };

  const myDisplayName = getDisplayName(currentProfile);
  const myAvatarUri = getAvatarUri(currentProfile);
  const partnerDisplayName = getDisplayName(partnerRole);
  const partnerAvatarUri = getAvatarUri(partnerRole);
  const karlaName = getDisplayName('Karla');
  const javierName = getDisplayName('Javier');

  const partnerFallbackBg =
    partnerRole === 'Karla'
      ? isDark
        ? 'rgba(194, 65, 91, 0.22)'
        : '#FBEAEF'
      : isDark
        ? 'rgba(75, 123, 156, 0.22)'
        : '#EAF2F7';
  const partnerFallbackText =
    partnerRole === 'Karla'
      ? isDark
        ? '#F9A8B8'
        : '#9F2B44'
      : isDark
        ? '#93C5E6'
        : '#355E7A';

  return (
    <View
      style={[
        styles.headerContainer,
        {
          borderBottomColor: colors.hairline,
          paddingTop: SPACE[2],
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <IconButton
            icon="menu"
            variant="tinted"
            size={44}
            iconSize={19}
            iconColor={colors.primary}
            badge={hasPendingSidebarNotice}
            onPress={openSidebar}
            accessibilityLabel="Abrir barra lateral de Nuestro Rincón"
          />

          <View style={styles.brand}>
            <View style={styles.titleWithEmblem}>
              <Text style={[styles.brandTitle, { color: colors.text }]}>KMRG</Text>
              <View style={[styles.brandHeartBadge, { backgroundColor: colors.accentSoft }]}>
                <Ionicons name="heart" size={10} color={colors.primary} />
              </View>
            </View>
            <View style={styles.subtitleRow}>
              <Text
                style={[styles.brandSubtitle, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {karlaName} & {javierName} ·{' '}
              </Text>
              <NumberTicker
                value={timeTogether.totalDays}
                suffix="d"
                style={[styles.brandSubtitle, { color: colors.textSecondary }]}
              />
            </View>
          </View>
        </View>

        <View style={styles.rightActions}>
          {pendingSyncCount > 0 ? (
            isSyncingOutbox ? (
              <View style={[styles.syncSpinnerPill, { backgroundColor: colors.surfaceAlt, borderColor: colors.hairline }]}>
                <ActivityIndicator size="small" color={colors.warning} />
              </View>
            ) : (
              <Chip
                tone="warning"
                icon="cloud-upload-outline"
                label={`${pendingSyncCount}`}
                numeric
                onPress={() => void handleManualSyncOutbox()}
                accessibilityLabel={`${pendingSyncCount} cambios pendientes de sincronizar. Toca para reintentar`}
              />
            )
          ) : null}

          {onRefresh ? (
            isRefreshing ? (
              <View style={styles.refreshSpinnerWrap}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : (
              <IconButton
                icon="refresh"
                variant="plain"
                size={44}
                iconSize={17}
                iconColor={colors.textSecondary}
                onPress={onRefresh}
                accessibilityLabel="Recargar página"
              />
            )
          ) : null}

          <IconButton
            icon="search"
            variant="plain"
            size={44}
            iconSize={18}
            iconColor={colors.textSecondary}
            onPress={() => openFeature('global_search')}
            accessibilityLabel="Buscar en cartas, fotos, cine y recuerdos"
          />

          <Chip
            tone="warning"
            icon="flame"
            label={`${streak}d`}
            numeric
            onPress={() => setIsWrappedOpen(true)}
            accessibilityLabel={`Racha activa de ${streak} días. Toca para abrir Nuestro Resumen`}
            style={styles.streakChip}
          />

          {rightAction ? (
            rightAction
          ) : (
            <PressableScale
              onPress={() => setIsProfileModalOpen(true)}
              onLongPress={() => setIsProfileModalOpen(true)}
              accessibilityLabel={`Perfil activo: ${myDisplayName}. Toca para abrir perfil y ajustes`}
              style={[
                styles.profilePill,
                {
                  backgroundColor: isDark ? colors.surfaceAlt : colors.surface,
                  borderColor: colors.hairline,
                },
              ]}
              scaleTo={0.96}
            >
              <View style={styles.coupleAvatarStack}>
                <AvatarCircle
                  size={22}
                  uri={partnerAvatarUri}
                  name={partnerDisplayName}
                  bgColor={partnerFallbackBg}
                  textColor={partnerFallbackText}
                  borderColor={colors.surface}
                  borderWidth={1.5}
                  fontSize={9}
                />
                <AvatarCircle
                  size={28}
                  uri={myAvatarUri}
                  name={myDisplayName}
                  bgColor={colors.primary}
                  textColor={colors.primaryOn}
                  borderColor={colors.hairline}
                  borderWidth={1.5}
                  fontSize={11}
                  style={styles.activeStackedAvatar}
                />
              </View>
              <Ionicons name="chevron-down" size={12} color={colors.textMuted} />
            </PressableScale>
          )}
        </View>
      </View>

      <CoupleWrappedModal
        visible={isWrappedOpen}
        onClose={() => setIsWrappedOpen(false)}
        primaryColor={colors.primary}
        daysTogether={timeTogether.totalDays}
        streakCount={streak}
        anniversaryDate={home.anniversaryDate}
      />

      <ProfileSettingsModal
        visible={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onOpenWrapped={() => setIsWrappedOpen(true)}
        streak={streak}
        daysTogether={timeTogether.totalDays}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    paddingHorizontal: SPACE[3],
    paddingBottom: SPACE[2],
    borderBottomWidth: 1,
    backgroundColor: 'transparent',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE[2],
    flex: 1,
    minWidth: 0,
    paddingRight: 4,
  },
  brand: { flex: 1, minWidth: 0 },
  titleWithEmblem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  brandTitle: {
    fontSize: 18,
    fontFamily: FONT_FAMILY.display,
    letterSpacing: 1.6,
  },
  brandHeartBadge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -1,
  },
  brandSubtitle: {
    ...TYPE_SCALE.caption,
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansMedium,
    flexShrink: 1,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  refreshSpinnerWrap: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncSpinnerPill: {
    height: 32,
    paddingHorizontal: SPACE[3],
    borderRadius: RADII.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakChip: {
    minHeight: 34,
    paddingHorizontal: 9,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 4,
    paddingRight: 7,
    height: 36,
    minHeight: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  coupleAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeStackedAvatar: {
    marginLeft: -8,
  },
});
