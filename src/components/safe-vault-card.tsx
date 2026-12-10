import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { AppIcon, type AppIconName } from '@/components/app-icon';
import { PressableScale } from '@/components/motion';
import { colors, radius, shadows, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';

interface SafeVaultCardProps {
  name: string;
  subtitle?: string;
  balance: number;
  color: string;
  icon: AppIconName | string;
  badgeText?: string;
  footerText?: string;
  hideBalance?: boolean;
  variant?: 'grid' | 'hero';
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Signature V3.3 Safe Vault Card:
 * - Solid bold color container (borderless, zero neon, zero colored outline)
 * - Concentric translucent vault rings top-right
 * - Translucent white SVG icon badge top-left
 * - Optional compact monthly delta pill top-right
 */
export function SafeVaultCard({
  name,
  subtitle,
  balance,
  color,
  icon,
  badgeText,
  footerText,
  hideBalance = false,
  variant = 'grid',
  onPress,
  style,
}: SafeVaultCardProps) {
  const { isDark } = useAppTheme();
  const isHero = variant === 'hero';
  const balanceText = hideBalance ? 'Rp •••••••' : formatRupiah(balance);
  // Elevate charcoal wallet cards slightly in Dark Mode so they stand out cleanly on #0B0D10
  const resolvedBg =
    isDark && color.toLowerCase() === '#111315' ? '#1E242E' : color;

  const content = (
    <View
      style={[
        styles.base,
        isHero ? styles.hero : styles.grid,
        { backgroundColor: resolvedBg },
        style,
      ]}
    >
      {/* Concentric translucent vault rings top-right */}
      <View
        pointerEvents="none"
        style={[
          styles.ringOuter,
          isHero ? styles.ringOuterHero : styles.ringOuterGrid,
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.ringInner,
          isHero ? styles.ringInnerHero : styles.ringInnerGrid,
        ]}
      />

      {/* Top row: SVG Icon Badge + Optional Delta Pill */}
      <View style={styles.topRow}>
        <View style={[styles.iconContainer, isHero && styles.iconContainerHero]}>
          <AppIcon name={icon} size={isHero ? 20 : 18} color={colors.textOnSolid} />
        </View>
        {badgeText ? (
          <View style={styles.badgePill}>
            <Text style={styles.badgeText} numberOfLines={1}>
              {badgeText}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Bottom info */}
      <View style={styles.bottomBlock}>
        <Text
          style={[styles.name, isHero && styles.nameHero]}
          numberOfLines={1}
        >
          {subtitle ? `${name} • ${subtitle}` : name}
        </Text>
        <Text
          style={[styles.balance, isHero && styles.balanceHero]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {balanceText}
        </Text>
        {footerText ? (
          <Text style={styles.footerText} numberOfLines={1}>
            {footerText}
          </Text>
        ) : null}
      </View>
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Dompet ${name}, saldo ${balanceText}`}
      scaleTo={0.968}
      haptic="light"
      onPress={onPress}
    >
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    justifyContent: 'space-between',
    boxShadow: shadows.raised,
  },
  grid: {
    minHeight: 132,
    padding: spacing.lg - 2,
  },
  hero: {
    minHeight: 148,
    padding: spacing.xl,
  },
  ringOuter: {
    position: 'absolute',
    borderRadius: radius.full,
    backgroundColor: colors.vaultRingOuter,
  },
  ringOuterGrid: {
    width: 112,
    height: 112,
    top: -34,
    right: -28,
  },
  ringOuterHero: {
    width: 164,
    height: 164,
    top: -48,
    right: -36,
  },
  ringInner: {
    position: 'absolute',
    borderRadius: radius.full,
    backgroundColor: colors.vaultRingInner,
  },
  ringInnerGrid: {
    width: 72,
    height: 72,
    top: -14,
    right: -8,
  },
  ringInnerHero: {
    width: 108,
    height: 108,
    top: -20,
    right: -8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: radius.md - 2,
    borderCurve: 'continuous',
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainerHero: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
  },
  badgePill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.glassWhite,
    maxWidth: 110,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  bottomBlock: {
    gap: 2,
    marginTop: spacing.md,
  },
  name: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  nameHero: {
    fontSize: 13,
    fontWeight: '600',
  },
  balance: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  balanceHero: {
    fontSize: 28,
    letterSpacing: -0.6,
    marginTop: 2,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
    marginTop: spacing.xs,
  },
});
