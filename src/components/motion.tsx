import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { radius, shadows, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';

export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

export type HapticKind = 'none' | 'selection' | 'light' | 'medium';

export function triggerHaptic(kind: HapticKind): void {
  if (Platform.OS === 'web' || kind === 'none') return;
  if (kind === 'selection') {
    Haptics.selectionAsync().catch(() => {});
  } else if (kind === 'medium') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } else {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

interface PressableScaleProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  haptic?: HapticKind;
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'tab' | 'link';
  accessibilityState?: { disabled?: boolean; busy?: boolean; selected?: boolean };
}

/**
 * UI-thread tactile pressable following expo-animation guidelines:
 * - Immediate press-in feedback (120ms CSS ease-out transform on UI thread)
 * - Same-frame optional haptic
 * - pressRetentionOffset so minor finger drift doesn't cancel the tap
 * - Honors OS Reduce Motion setting
 */
export function PressableScale({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.965,
  haptic = 'light',
  hitSlop = 4,
  style,
  contentStyle,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: PressableScaleProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    opacity: opacity.get(),
  }));

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        if (disabled) return;
        triggerHaptic(haptic);
        if (!reducedMotion) {
          scale.set(
            withTiming(scaleTo, {
              duration: 110,
              easing: EASE_OUT,
              reduceMotion: ReduceMotion.System,
            })
          );
        }
        opacity.set(
          withTiming(0.9, {
            duration: 110,
            easing: EASE_OUT,
            reduceMotion: ReduceMotion.System,
          })
        );
      }}
      onPressOut={() => {
        scale.set(
          withTiming(1, {
            duration: 140,
            easing: EASE_OUT,
            reduceMotion: ReduceMotion.System,
          })
        );
        opacity.set(
          withTiming(1, {
            duration: 140,
            easing: EASE_OUT,
            reduceMotion: ReduceMotion.System,
          })
        );
      }}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      style={style}
    >
      <Animated.View style={[contentStyle, animatedStyle]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Gentle staggered section entrance (FadeInDown 240ms ease-out, never scale(0)).
 * Automatically degrades to quick opacity fade under OS Reduce Motion.
 */
export function FadeSlideIn({
  children,
  index = 0,
  delayStep = 45,
  style,
}: {
  children: React.ReactNode;
  index?: number;
  delayStep?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reducedMotion = useReducedMotion();
  const cappedDelay = Math.min(index, 6) * delayStep;

  const entering = useMemo(() => {
    if (reducedMotion) {
      return FadeIn.duration(160).delay(cappedDelay);
    }
    return FadeInDown.duration(260)
      .delay(cappedDelay)
      .easing(EASE_OUT)
      .withInitialValues({ transform: [{ translateY: 12 }], opacity: 0 });
  }, [reducedMotion, cappedDelay]);

  return (
    <Animated.View entering={entering} style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * Smooth UI-thread animated horizontal progress bar fill.
 * Uses width on a childless absolute fill (explicitly sanctioned by expo-animation
 * so rounded caps stay crisp without scaleX smearing).
 */
export function AnimatedProgressBar({
  percent,
  fillColor,
  trackColor,
  height = 8,
  style,
}: {
  percent: number;
  fillColor: string;
  trackColor?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const resolvedTrack = trackColor ?? colors.surfaceMuted;
  const clamped = Math.min(100, Math.max(0, percent));
  const widthPct = useSharedValue(clamped);

  useEffect(() => {
    widthPct.set(
      withTiming(clamped, {
        duration: 360,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [clamped, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.get()}%`,
  }));

  return (
    <View
      style={[
        {
          height,
          borderRadius: radius.full,
          backgroundColor: resolvedTrack,
          overflow: 'hidden',
          position: 'relative',
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            borderRadius: radius.full,
            backgroundColor: fillColor,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

/**
 * V3.3 Segmented Pill Switcher with a gliding Charcoal (#111315) indicator on UI thread.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const initialized = useSharedValue(false);

  useEffect(() => {
    const target = layouts[value];
    if (!target) return;
    if (!initialized.get()) {
      indicatorX.set(target.x);
      indicatorW.set(target.width);
      initialized.set(true);
      return;
    }
    indicatorX.set(
      withTiming(target.x, {
        duration: 240,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
    indicatorW.set(
      withTiming(target.width, {
        duration: 240,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [value, layouts, indicatorX, indicatorW, initialized]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.get() }],
    width: indicatorW.get(),
    opacity: indicatorW.get() > 0 ? 1 : 0,
  }));

  return (
    <View
      style={[
        styles.segmentContainer,
        { backgroundColor: colors.surfaceWhite },
        style,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.segmentIndicator,
          { backgroundColor: colors.ctaBg },
          pillStyle,
        ]}
      />
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setLayouts((prev) => {
                const cur = prev[opt.key];
                if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
                  return prev;
                }
                return { ...prev, [opt.key]: { x, width } };
              });
            }}
            onPress={() => {
              if (!active) {
                triggerHaptic('selection');
                onChange(opt.key);
              }
            }}
            style={styles.segmentItem}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? colors.ctaText : colors.textSecondary },
              ]}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmentContainer: {
    flexDirection: 'row',
    borderRadius: radius.full,
    padding: spacing.xs,
    position: 'relative',
    boxShadow: shadows.card,
  },
  segmentIndicator: {
    position: 'absolute',
    top: spacing.xs,
    bottom: spacing.xs,
    left: 0,
    borderRadius: radius.full,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
