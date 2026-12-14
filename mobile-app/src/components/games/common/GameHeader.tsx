import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Animated,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '../../ui/Icon';
import { GameIconId, GameVectorIcon } from './GameCustomIcons';
import { GAMES_THEME, triggerGameHaptic } from '../../../theme/gamesTheme';
import { FONT_FAMILY } from '../../../theme/designSystem';
import {
  isGameSoundsEnabled,
  subscribeGameSoundsEnabled,
  toggleGameSoundsEnabled,
} from '../../../services/gameSoundService';
import { UserProfile } from '../../../types';
import { useProfile } from '../../../contexts/ProfileContext';
import { useTheme } from '../../../contexts/ThemeContext';

const SERIF_FONT = FONT_FAMILY.displaySemi;

interface GameHeaderProps {
  gameId?: GameIconId;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  turnLabel: string;
  isMyTurn?: boolean;
  currentTurnPlayer?: UserProfile | 'w' | 'b' | 'Empate' | null;
  onBack: () => void;
  onReset: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onPressScore?: (player?: 'all' | 'Karla' | 'Javier') => void;
  primaryColor?: string;
  simplifiedHeader?: boolean;
  partnerOnline?: boolean;
  partnerInSameGame?: boolean;
}

const resolveGameId = (gameId: GameIconId | undefined, title: string): GameIconId => {
  if (gameId) return gameId;
  const normalized = title.toLowerCase();
  if (normalized.includes('raya')) return 'tictactoe';
  if (normalized.includes('sudoku')) return 'sudoku';
  if (normalized.includes('ajedrez')) return 'chess';
  if (normalized.includes('battle')) return 'battleship';
  if (normalized.includes('ahorcado')) return 'hangman';
  if (normalized.includes('dibuja')) return 'drawguess';
  if (normalized.includes('domin')) return 'domino';
  if (normalized.includes('uno')) return 'uno';
  return 'tictactoe';
};

export const GameHeader: React.FC<GameHeaderProps> = ({
  gameId,
  title,
  turnLabel,
  isMyTurn = false,
  currentTurnPlayer,
  onBack,
  onReset,
  onRefresh,
  isRefreshing = false,
  onPressScore,
  primaryColor,
  simplifiedHeader = false,
  partnerOnline = false,
  partnerInSameGame = false,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [soundOn, setSoundOn] = useState<boolean>(() => isGameSoundsEnabled());
  const { getDisplayName, getAvatarUri } = useProfile();
  const { colors, isDark } = useTheme();

  useEffect(() => {
    return subscribeGameSoundsEnabled(setSoundOn);
  }, []);

  const resolvedGameId = resolveGameId(gameId, title);
  const accentColor = primaryColor || colors.primary || GAMES_THEME.colors.coral;
  const karlaAvatarUri = getAvatarUri('Karla');
  const javierAvatarUri = getAvatarUri('Javier');
  const karlaName = getDisplayName('Karla');
  const javierName = getDisplayName('Javier');

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 800,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const isKarlaTurn =
    currentTurnPlayer === 'Karla' || currentTurnPlayer === 'w';
  const isJavierTurn =
    currentTurnPlayer === 'Javier' || currentTurnPlayer === 'b';

  const headerGradientColors: readonly [string, string] = isDark
    ? [colors.surfaceElevated, colors.surface]
    : [accentColor, colors.primaryDark];

  if (simplifiedHeader) {
    return (
      <LinearGradient
        colors={headerGradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.headerContainer,
          {
            borderBottomColor: isDark ? `${accentColor}40` : 'rgba(255,255,255,0.2)',
            shadowColor: isDark ? '#000000' : accentColor,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => {
            void triggerGameHaptic('light');
            onBack();
          }}
          style={[
            styles.backBtn,
            {
              backgroundColor: 'rgba(255,255,255,0.2)',
              borderColor: 'rgba(255,255,255,0.32)',
            },
          ]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Volver al lobby de juegos"
        >
          <Ionicons name="chevron-back" size={17} color="#ffffff" />
          <Text style={[styles.backBtnText, { color: '#ffffff' }]}>Lobby</Text>
        </TouchableOpacity>

        <View style={styles.centerSectionSimple}>
          <View style={styles.titleRow}>
            <View style={[styles.iconHalo, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
              <GameVectorIcon gameId={resolvedGameId} size={16} color="#ffffff" />
            </View>
            <Text style={[styles.gameTitleTextSimple, { color: '#ffffff' }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <TouchableOpacity
            onPress={() => {
              void triggerGameHaptic('light');
              void toggleGameSoundsEnabled();
            }}
            style={[
              styles.circleBtn,
              {
                backgroundColor: soundOn ? 'rgba(255,255,255,0.2)' : 'rgba(239,68,68,0.36)',
                borderColor: soundOn ? 'rgba(255,255,255,0.34)' : 'rgba(254,202,202,0.75)',
              },
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={soundOn ? 'Silenciar sonidos de juegos' : 'Activar sonidos de juegos'}
          >
            <Ionicons
              name={soundOn ? 'volume-high-outline' : 'volume-mute-outline'}
              size={15}
              color={soundOn ? '#ffffff' : '#fecaca'}
            />
          </TouchableOpacity>

          {onRefresh && (
            <TouchableOpacity
              onPress={() => {
                void triggerGameHaptic('light');
                onRefresh();
              }}
              disabled={isRefreshing}
              style={[
                styles.circleBtn,
                {
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderColor: 'rgba(255,255,255,0.34)',
                },
              ]}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Recargar estado de la partida"
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="sync" size={14} color="#ffffff" />
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => {
              void triggerGameHaptic('medium');
              onReset();
            }}
            style={[
              styles.headerResetPill,
              {
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderColor: 'rgba(255,255,255,0.34)',
              },
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Reiniciar partida"
          >
            <Ionicons name="reload" size={14} color="#ffffff" />
            <Text style={[styles.headerResetPillText, { color: '#ffffff' }]}>Reiniciar</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient
      colors={headerGradientColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.headerContainer,
        {
          borderBottomColor: isDark ? `${accentColor}40` : 'rgba(255,255,255,0.2)',
          shadowColor: isDark ? '#000000' : accentColor,
        },
      ]}
    >
      {/* Botón Volver al Lobby */}
      <TouchableOpacity
        onPress={() => {
          void triggerGameHaptic('light');
          onBack();
        }}
        style={[
          styles.backBtn,
          {
            backgroundColor: 'rgba(255,255,255,0.2)',
            borderColor: 'rgba(255,255,255,0.32)',
          },
        ]}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel="Volver al lobby de juegos"
      >
        <Ionicons name="chevron-back" size={17} color="#ffffff" />
        <Text style={[styles.backBtnText, { color: '#ffffff' }]}>Lobby</Text>
      </TouchableOpacity>

      {/* Centro: Título Editorial del Juego + Pill de Turno */}
      <View style={styles.centerSection}>
        <View style={styles.titleRow}>
          <View style={[styles.iconHalo, { backgroundColor: 'rgba(255,255,255,0.22)' }]}>
            <GameVectorIcon gameId={resolvedGameId} size={15} color="#ffffff" />
          </View>
          <Text style={[styles.gameTitleText, { color: '#ffffff' }]} numberOfLines={1}>
            {title}
          </Text>
          {partnerOnline && (
            <View
              style={[
                styles.liveBadge,
                {
                  backgroundColor: partnerInSameGame ? 'rgba(16,185,129,0.28)' : 'rgba(255,255,255,0.2)',
                  borderColor: partnerInSameGame ? 'rgba(110,231,183,0.65)' : 'rgba(255,255,255,0.35)',
                },
              ]}
            >
              <View
                style={[
                  styles.liveDot,
                  { backgroundColor: partnerInSameGame ? '#6ee7b7' : '#bae6fd' },
                ]}
              />
              <Text style={[styles.liveBadgeText, { color: '#ffffff' }]}>
                {partnerInSameGame ? 'Aquí' : 'En juegos'}
              </Text>
            </View>
          )}
        </View>

        <View
          style={[
            styles.turnPill,
            {
              backgroundColor: isMyTurn ? 'rgba(255,255,255,0.24)' : 'rgba(15,23,42,0.24)',
              borderColor: isMyTurn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)',
            },
          ]}
        >
          <Animated.View
            style={[
              styles.turnDot,
              {
                backgroundColor: isMyTurn ? '#6ee7b7' : '#fde047',
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
          <Text
            style={[styles.turnLabelText, { color: '#ffffff' }]}
            numberOfLines={1}
          >
            {turnLabel}
          </Text>
        </View>
      </View>

      {/* Derecha: Avatares Reales K y J con Nombre + Botón Reiniciar */}
      <View style={styles.rightSection}>
        <View style={styles.avatarsRow}>
          {/* Avatar Karlita */}
          <TouchableOpacity
            onPress={() => {
              void triggerGameHaptic('light');
              onPressScore?.('Karla');
            }}
            activeOpacity={0.75}
            style={styles.avatarUnit}
            accessibilityLabel={`Ver desglose de ${karlaName}`}
          >
            <Animated.View
              style={[
                styles.avatarCircle40,
                {
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  borderColor: isKarlaTurn ? '#fde047' : 'rgba(255,255,255,0.65)',
                },
                isKarlaTurn && {
                  borderWidth: 2.5,
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              {karlaAvatarUri ? (
                <Image source={{ uri: karlaAvatarUri }} style={styles.avatarImg} />
              ) : (
                <Text style={[styles.avatarLetterKarla, { color: '#ffffff' }]}>
                  {karlaName.charAt(0).toUpperCase()}
                </Text>
              )}
            </Animated.View>
            <Text
              style={[
                styles.avatarSubName,
                { color: isKarlaTurn ? '#ffffff' : 'rgba(255,255,255,0.78)' },
                isKarlaTurn && styles.avatarSubNameActive,
              ]}
              numberOfLines={1}
            >
              {karlaName}
            </Text>
          </TouchableOpacity>

          {/* Avatar Javier */}
          <TouchableOpacity
            onPress={() => {
              void triggerGameHaptic('light');
              onPressScore?.('Javier');
            }}
            activeOpacity={0.75}
            style={styles.avatarUnit}
            accessibilityLabel={`Ver desglose de ${javierName}`}
          >
            <Animated.View
              style={[
                styles.avatarCircle40,
                {
                  backgroundColor: 'rgba(255,255,255,0.22)',
                  borderColor: isJavierTurn ? '#fde047' : 'rgba(255,255,255,0.65)',
                },
                isJavierTurn && {
                  borderWidth: 2.5,
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              {javierAvatarUri ? (
                <Image source={{ uri: javierAvatarUri }} style={styles.avatarImg} />
              ) : (
                <Text style={[styles.avatarLetterJavier, { color: '#ffffff' }]}>
                  {javierName.charAt(0).toUpperCase()}
                </Text>
              )}
            </Animated.View>
            <Text
              style={[
                styles.avatarSubName,
                { color: isJavierTurn ? '#ffffff' : 'rgba(255,255,255,0.78)' },
                isJavierTurn && styles.avatarSubNameActive,
              ]}
              numberOfLines={1}
            >
              {javierName}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Botón Activar / Silenciar Sonidos */}
        <TouchableOpacity
          onPress={() => {
            void triggerGameHaptic('light');
            void toggleGameSoundsEnabled();
          }}
          style={[
            styles.circleBtn,
            {
              backgroundColor: soundOn ? 'rgba(255,255,255,0.2)' : 'rgba(239,68,68,0.36)',
              borderColor: soundOn ? 'rgba(255,255,255,0.34)' : 'rgba(254,202,202,0.75)',
            },
          ]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={soundOn ? 'Silenciar sonidos de juegos' : 'Activar sonidos de juegos'}
        >
          <Ionicons
            name={soundOn ? 'volume-high-outline' : 'volume-mute-outline'}
            size={15}
            color={soundOn ? '#ffffff' : '#fecaca'}
          />
        </TouchableOpacity>

        {/* Botón Recargar / Sincronizar Partida */}
        {onRefresh && (
          <TouchableOpacity
            onPress={() => {
              void triggerGameHaptic('light');
              onRefresh();
            }}
            disabled={isRefreshing}
            style={[
              styles.circleBtn,
              {
                backgroundColor: 'rgba(255,255,255,0.2)',
                borderColor: 'rgba(255,255,255,0.34)',
              },
            ]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Recargar estado de la partida"
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons name="sync" size={15} color="#ffffff" />
            )}
          </TouchableOpacity>
        )}

        {/* Botón Reiniciar Partida */}
        <TouchableOpacity
          onPress={() => {
            void triggerGameHaptic('medium');
            onReset();
          }}
          style={[
            styles.circleBtn,
            {
              backgroundColor: 'rgba(255,255,255,0.2)',
              borderColor: 'rgba(255,255,255,0.34)',
            },
          ]}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Reiniciar partida"
        >
          <Ionicons name="reload" size={15} color="#ffffff" />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    borderBottomWidth: 1,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 10,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveBadgeSameGame: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  liveBadgeOnline: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  liveDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
  },
  liveBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 12,
    gap: 2,
    borderWidth: 1,
  },
  backBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  centerSection: {
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    paddingHorizontal: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconHalo: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameTitleText: {
    fontSize: 16,
    fontFamily: SERIF_FONT,
  },
  turnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
  },
  turnPillMyTurn: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  turnPillPartner: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  turnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  turnLabelText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  avatarsRow: {
    flexDirection: 'row',
    gap: 7,
    alignItems: 'flex-start',
  },
  avatarUnit: {
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 46,
  },
  avatarCircle40: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...GAMES_THEME.shadows.soft,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarLetterKarla: {
    fontSize: 14,
    fontWeight: '900',
    color: '#be185d',
  },
  avatarLetterJavier: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0369a1',
  },
  avatarSubName: {
    fontSize: 9,
    fontWeight: '700',
    marginTop: 2,
    textAlign: 'center',
  },
  avatarSubNameActive: {
    fontWeight: '900',
  },
  circleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSectionSimple: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameTitleTextSimple: {
    fontSize: 17,
    fontFamily: SERIF_FONT,
  },
  headerResetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  headerResetPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#e11d48',
  },
});
