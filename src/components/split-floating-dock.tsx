import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { colors, radius, shadows, spacing } from '@/theme';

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
 * Signature V3.3 Split Floating Dock:
 * - Left: 4-tab Charcoal (#111315) capsule with crisp white squircle pill for active tab
 * - Right: Detached circular Charcoal (#111315) button containing ONLY a plain white '+' icon
 */
export function SplitFloatingDock({
  activeTab,
  onSelectTab,
  onPressQuickAdd,
}: SplitFloatingDockProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, spacing.md) + spacing.xs;

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { bottom: bottomOffset }]}
    >
      <View style={styles.row}>
        {/* Left 4-tab Charcoal capsule */}
        <View style={styles.capsule}>
          {DOCK_TABS.map((tab) => {
            const isActive = tab.key === activeTab;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  triggerHaptic();
                  onSelectTab(tab.key);
                }}
                style={({ pressed }) => [
                  styles.tabButton,
                  isActive && styles.tabButtonActive,
                  pressed && !isActive && { opacity: 0.7 },
                ]}
              >
                <AppIcon
                  name={tab.icon}
                  size={21}
                  color={isActive ? colors.charcoalPrimary : colors.textOnSolidMuted}
                  strokeWidth={isActive ? 2.2 : 1.9}
                />
              </Pressable>
            );
          })}
        </View>

        {/* Right detached circular '+' button (no label text per V3.3 design) */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Catat transaksi baru"
          onPress={() => {
            triggerHaptic();
            onPressQuickAdd();
          }}
          style={({ pressed }) => [
            styles.addCircle,
            pressed && { transform: [{ scale: 0.94 }], opacity: 0.92 },
          ]}
        >
          <AppIcon name="plus" size={26} color={colors.textOnSolid} strokeWidth={2.5} />
        </Pressable>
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
    backgroundColor: colors.charcoalPrimary,
    paddingHorizontal: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    boxShadow: shadows.dock,
  },
  tabButton: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.surfaceWhite,
  },
  addCircle: {
    width: 62,
    height: 62,
    borderRadius: radius.full,
    backgroundColor: colors.charcoalPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.dock,
  },
});
