import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from './ui/Icon';
import { AvatarCircle, PressableScale } from './ui/Kit';
import { useProfile } from '../contexts/ProfileContext';
import { useTheme } from '../contexts/ThemeContext';
import { calculateTimeTogether } from '../services/StorageService';
import { CoupleWrappedModal } from './CoupleWrappedModal';
import { ProfileSettingsModal } from './ProfileSettingsModal';
import { useCoupleFeatures } from '../contexts/CoupleFeaturesContext';
import { subscribeSyncOutbox } from '../services/SyncOutboxService';
import { flushCoupleSyncOutbox } from '../services/CoupleSyncService';
import { FONTS, MIN_TOUCH, RADII, SPACING, TYPE_SCALE } from '../theme/designSystem';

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
        ? 'rgba(236, 72, 153, 0.22)'
        : '#fdf2f8'
      : isDark
        ? 'rgba(56, 189, 248, 0.22)'
        : '#f0f9ff';
  const partnerFallbackText =
    partnerRole === 'Karla'
      ? isDark
        ? '#f9a8d4'
        : '#be185d'
      : isDark
        ? '#7dd3fc'
        : '#0369a1';

  return (
    <LinearGradient
      colors={[
        colors.background,
        isDark ? `${colors.primary}12` : `${colors.primary}06`,
      ]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.headerContainer,
        {
          borderBottomColor: `${colors.border}80`,
          paddingTop: SPACING.xs,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.brandGroup}>
          <TouchableOpacity
            onPress={openSidebar}
            activeOpacity={0.7}
            style={[
              styles.sidebarBtn,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Abrir barra lateral de Nuestro Rincón"
          >
            <Ionicons name="menu" size={19} color={colors.primary} />
            {hasPendingSidebarNotice && (
              <View
                style={[styles.sidebarUnreadDot, { borderColor: colors.surface }]}
              />
            )}
          </TouchableOpacity>

          <View style={styles.brand}>
            <View style={styles.titleWithEmblem}>
              <Text style={[styles.brandTitle, { color: colors.primary }]}>KMRG</Text>
              <View style={[styles.brandHeartBadge, { backgroundColor: `${colors.primary}18` }]}>
                <Ionicons name="heart" size={10} color={colors.primary} />
              </View>
            </View>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              {karlaName} & {javierName} • {timeTogether.totalDays}d
            </Text>
          </View>
        </View>

        <View style={styles.rightActions}>
          {pendingSyncCount > 0 ? (
            <PressableScale
              onPress={() => void handleManualSyncOutbox()}
              accessibilityLabel={`${pendingSyncCount} cambios pendientes de sincronizar. Toca para reintentar`}
              style={[
                styles.streakBadge,
                {
                  backgroundColor: isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe',
                  borderColor: isDark ? 'rgba(14, 165, 233, 0.45)' : '#7dd3fc',
                },
              ]}
              scaleTo={0.94}
            >
              {isSyncingOutbox ? (
                <ActivityIndicator size="small" color="#0284c7" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={14} color="#0284c7" />
                  <Text style={[styles.streakText, { color: isDark ? '#7dd3fc' : '#0369a1' }]}>
                    {pendingSyncCount}
                  </Text>
                </>
              )}
            </PressableScale>
          ) : null}

          {onRefresh ? (
            <TouchableOpacity
              onPress={onRefresh}
              disabled={isRefreshing}
              activeOpacity={0.7}
              hitSlop={6}
              style={[
                styles.sidebarBtn,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Recargar página"
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="refresh" size={16} color={colors.textSecondary} />
              )}
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={() => openFeature('global_search')}
            activeOpacity={0.7}
            hitSlop={6}
            style={[
              styles.sidebarBtn,
              { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Buscar en cartas, fotos, cine y recuerdos"
          >
            <Ionicons name="search" size={17} color={colors.textSecondary} />
          </TouchableOpacity>

          <PressableScale
            onPress={() => setIsWrappedOpen(true)}
            accessibilityLabel={`Racha activa de ${streak} días. Toca para abrir Nuestro Resumen`}
            style={[
              styles.streakBadge,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#fffbeb',
                borderColor: isDark ? 'rgba(245, 158, 11, 0.36)' : '#fde68a',
              },
            ]}
            scaleTo={0.94}
          >
            <Ionicons name="flame" size={14} color={colors.warning} />
            <Text
              style={[
                styles.streakText,
                { color: isDark ? '#fbbf24' : '#b45309' },
              ]}
            >
              {streak}d
            </Text>
          </PressableScale>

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
                  borderColor: `${colors.primary}38`,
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
                  borderColor={colors.primary}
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
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    paddingHorizontal: SPACING.sm,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    gap: 8,
    flex: 1,
    minWidth: 0,
    paddingRight: 6,
  },
  sidebarBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  sidebarUnreadDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    backgroundColor: '#ec4899',
  },
  brand: { flex: 1, minWidth: 0 },
  titleWithEmblem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  brandTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: FONTS.serif,
    letterSpacing: 2,
  },
  brandHeartBadge: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandSubtitle: { ...TYPE_SCALE.caption, fontSize: 11, fontWeight: '600', marginTop: -1 },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 0 },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    height: 34,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  streakText: { fontSize: 12, fontWeight: '800' },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 4,
    paddingRight: 7,
    height: 34,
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
  profileText: { fontSize: 12.5, fontWeight: '700', flexShrink: 1 },
});
