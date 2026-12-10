import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { EASE_IN_OUT, PressableScale, triggerHaptic } from '@/components/motion';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { radius, shadows, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';

export type DockTabKey = 'index' | 'wallets' | 'analytics' | 'plan';

interface DockTabItem {
  key: DockTabKey;
  label: string;
  icon: AppIconName;
}

const DOCK_TABS: readonly DockTabItem[] = [
  { key: 'index', label: 'Beranda', icon: 'home' },
  { key: 'wallets', label: 'Dompet', icon: 'wallet' },
  { key: 'analytics', label: 'Analisis', icon: 'chart' },
  { key: 'plan', label: 'Rencana', icon: 'calendar' },
];

interface SplitFloatingDockProps {
  activeTab: DockTabKey;
  onSelectTab: (tab: DockTabKey) => void;
  onPressQuickAdd: () => void;
}

/**
 * Signature V3.3 Split Floating Dock with UI-thread gliding white active pill:
 * - Left: 4-tab Charcoal (#111315) capsule + smooth sliding white squircle pill
 * - Right: Detached circular Charcoal (#111315) '+' button with tactile scale + haptic
 */
export function SplitFloatingDock({
  activeTab,
  onSelectTab,
  onPressQuickAdd,
}: SplitFloatingDockProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { isKeyboardVisible } = useKeyboardHeight();
  const bottomOffset = Math.max(insets.bottom, spacing.md) + spacing.xs;

  const [tabLayouts, setTabLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const pillX = useSharedValue(0);
  const pillW = useSharedValue(0);
  const initialized = useSharedValue(false);

  useEffect(() => {
    const target = tabLayouts[activeTab];
    if (!target) return;
    if (!initialized.get()) {
      pillX.set(target.x);
      pillW.set(target.width);
      initialized.set(true);
      return;
    }
    pillX.set(
      withTiming(target.x, {
        duration: 220,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
    pillW.set(
      withTiming(target.width, {
        duration: 220,
        easing: EASE_IN_OUT,
        reduceMotion: ReduceMotion.System,
      })
    );
  }, [activeTab, tabLayouts, pillX, pillW, initialized]);

  const activePillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.get() }],
    width: pillW.get(),
    opacity: pillW.get() > 0 ? 1 : 0,
  }));

  if (isKeyboardVisible) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View style={styles.row}>
        {/* Left 4-tab capsule with gliding active pill */}
        <View style={[styles.capsule, { backgroundColor: colors.dockBg }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glidingPill,
              { backgroundColor: colors.dockActivePill },
              activePillStyle,
            ]}
          />
          {DOCK_TABS.map((tab) => {
            const isActive = tab.key === activeTab;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  setTabLayouts((prev) => {
                    const cur = prev[tab.key];
                    if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
                      return prev;
                    }
                    return { ...prev, [tab.key]: { x, width } };
                  });
                }}
                onPress={() => {
                  if (!isActive) {
                    triggerHaptic('selection');
                    onSelectTab(tab.key);
                  }
                }}
                style={styles.tabButton}
              >
                <AppIcon
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.dockActiveIcon : colors.dockInactiveIcon}
                  strokeWidth={isActive ? 2.2 : 1.9}
                />
              </Pressable>
            );
          })}
        </View>

        {/* Right detached circular '+' button with tactile press scale */}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi baru"
          scaleTo={0.92}
          haptic="light"
          onPress={onPressQuickAdd}
          contentStyle={[styles.addCircle, { backgroundColor: colors.dockAddBg }]}
        >
          <AppIcon name="plus" size={26} color={colors.dockAddIcon} strokeWidth={2.5} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  row: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  capsule: {
    flex: 1,
    height: 62,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    boxShadow: shadows.dock,
  },
  glidingPill: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    left: 0,
    borderRadius: radius.full,
  },
  tabButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  addCircle: {
    width: 62,
    height: 62,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.dock,
  },
});
