import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from './Icon';
import { useReducedMotion } from './Kit';
import { useTheme } from '../../contexts/ThemeContext';
import { SPRINGS } from '../../theme/motion';
import { triggerCelebrationHaptic } from '../../utils/haptics';

interface ParticleSpec {
  id: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  isHeart: boolean;
  rotation: number;
  colorIndex: number;
}

const PARTICLE_COUNT = 24;

function buildParticles(): ParticleSpec[] {
  const list: ParticleSpec[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = (Math.PI * 2 * i) / PARTICLE_COUNT + ((i % 3) - 1) * 0.14;
    const distance = 68 + ((i * 29) % 92);
    list.push({
      id: i,
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance - 28,
      size: 7 + (i % 4) * 3,
      delay: (i % 6) * 25,
      isHeart: i % 3 === 0,
      rotation: ((i * 47) % 180) - 90,
      colorIndex: i,
    });
  }
  return list;
}

const ParticleItem: React.FC<{
  spec: ParticleSpec;
  trigger: number;
  color: string;
}> = ({ spec, trigger, color }) => {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const rot = useSharedValue(0);

  useEffect(() => {
    if (trigger <= 0) return;

    tx.value = 0;
    ty.value = 0;
    scale.value = 0;
    opacity.value = 0;
    rot.value = 0;

    tx.value = withDelay(spec.delay, withSpring(spec.dx, SPRINGS.gentle));
    ty.value = withDelay(
      spec.delay,
      withSequence(
        withSpring(spec.dy, SPRINGS.bouncy),
        withTiming(spec.dy + 42, { duration: 480, easing: Easing.in(Easing.quad) }),
      ),
    );
    scale.value = withDelay(
      spec.delay,
      withSequence(
        withSpring(1.15, SPRINGS.bouncy),
        withTiming(0.2, { duration: 520, easing: Easing.in(Easing.cubic) }),
      ),
    );
    opacity.value = withDelay(
      spec.delay,
      withSequence(
        withTiming(1, { duration: 110 }),
        withDelay(320, withTiming(0, { duration: 420 })),
      ),
    );
    rot.value = withDelay(spec.delay, withTiming(spec.rotation, { duration: 750 }));
  }, [trigger, spec, tx, ty, scale, opacity, rot]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { rotate: `${rot.value}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.particle, animStyle]}>
      {spec.isHeart ? (
        <Ionicons name="heart" size={spec.size + 4} color={color} />
      ) : (
        <View
          style={{
            width: spec.size,
            height: spec.size,
            borderRadius: spec.size / 2,
            backgroundColor: color,
          }}
        />
      )}
    </Animated.View>
  );
};

export interface CelebrationProps {
  trigger: number;
  colors?: string[];
}

/**
 * Ráfaga emocional sutil (24 partículas + háptico de celebración) al desbloquear hitos o subir de nivel.
 */
export const Celebration: React.FC<CelebrationProps> = ({ trigger, colors: customColors }) => {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const lastTriggerRef = useRef(0);
  const glowOpacity = useSharedValue(0);

  const palette = useMemo(
    () =>
      customColors && customColors.length > 0
        ? customColors
        : [colors.primary, '#D9895B', '#6E8B74', '#7A5A8C'],
    [customColors, colors.primary],
  );

  const particles = useMemo(() => buildParticles(), []);

  useEffect(() => {
    if (trigger <= 0 || trigger === lastTriggerRef.current) return;
    lastTriggerRef.current = trigger;
    triggerCelebrationHaptic();

    if (reducedMotion) {
      glowOpacity.value = withSequence(
        withTiming(0.28, { duration: 180 }),
        withTiming(0, { duration: 420 }),
      );
    }
  }, [trigger, reducedMotion, glowOpacity]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View pointerEvents="none" style={styles.overlay}>
      {reducedMotion ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: colors.accentSoft, borderRadius: 24 },
            glowStyle,
          ]}
        />
      ) : (
        particles.map((p) => (
          <ParticleItem
            key={p.id}
            spec={p}
            trigger={trigger}
            color={palette[p.colorIndex % palette.length]}
          />
        ))
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    zIndex: 40,
  },
  particle: {
    position: 'absolute',
  },
});
