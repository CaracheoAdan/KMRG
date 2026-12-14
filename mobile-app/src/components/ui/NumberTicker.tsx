import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { useReducedMotion } from './Kit';
import { TYPE_SCALE } from '../../theme/designSystem';

export interface NumberTickerProps {
  value: number;
  style?: StyleProp<TextStyle>;
  duration?: number;
  prefix?: string;
  suffix?: string;
  maxFontSizeMultiplier?: number;
}

/**
 * Contador numérico animado con cifras tabulares (tabular-nums) y respeto a Reduce Motion.
 */
export const NumberTicker: React.FC<NumberTickerProps> = ({
  value,
  style,
  duration = 700,
  prefix = '',
  suffix = '',
  maxFontSizeMultiplier = 1.25,
}) => {
  const reducedMotion = useReducedMotion();
  const target = Number.isFinite(value) ? Math.round(value) : 0;
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    if (reducedMotion || duration <= 0) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }

    const from = prevRef.current;
    if (from === target) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = Date.now();

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (target - from) * eased);
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, duration, reducedMotion]);

  return (
    <Text
      style={[TYPE_SCALE.numeric, style]}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
    >
      {prefix}
      {display}
      {suffix}
    </Text>
  );
};
