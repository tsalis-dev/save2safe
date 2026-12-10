import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { AppIcon, IconBadge, type AppIconName } from '@/components/app-icon';
import { PressableScale } from '@/components/motion';
import { radius, shadows, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';

export function WhiteCard({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        styles.whiteCard,
        { backgroundColor: colors.surfaceWhite },
        padded && styles.whiteCardPadded,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  title,
  onBack,
  rightIcon,
  rightText,
  rightLabel,
  onRightPress,
}: {
  title: string;
  onBack?: () => void;
  rightIcon?: AppIconName;
  rightText?: string;
  rightLabel?: string;
  onRightPress?: () => void;
}) {
  const { colors, typography } = useAppTheme();

  return (
    <View style={styles.headerRow}>
      {onBack ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          scaleTo={0.92}
          hitSlop={8}
          onPress={onBack}
          contentStyle={[styles.circleBtn, { backgroundColor: colors.surfaceWhite }]}
        >
          <AppIcon name="arrow_left" size={20} color={colors.textPrimary} />
        </PressableScale>
      ) : (
        <View style={styles.headerSpacer} />
      )}

      <Text style={[typography.title, styles.headerTitle]} numberOfLines={1}>
        {title}
      </Text>

      {onRightPress && (rightIcon || rightText) ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={rightLabel ?? rightText ?? 'Aksi'}
          scaleTo={0.92}
          hitSlop={8}
          onPress={onRightPress}
          contentStyle={[styles.circleBtn, { backgroundColor: colors.surfaceWhite }]}
        >
          {rightIcon ? (
            <AppIcon name={rightIcon} size={20} color={colors.textPrimary} />
          ) : (
            <Text style={[styles.rightBtnText, { color: colors.textPrimary }]}>
              {rightText}
            </Text>
          )}
        </PressableScale>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );
}

type SolidButtonVariant = 'primary' | 'secondary' | 'danger' | 'indigo' | 'emerald';

export function SolidButton({
  title,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  onPress,
  style,
}: {
  title: string;
  variant?: SolidButtonVariant;
  icon?: AppIconName;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const variants: Record<SolidButtonVariant, { bg: string; text: string }> = {
    primary: { bg: colors.ctaBg, text: colors.ctaText },
    secondary: { bg: colors.surfaceWhite, text: colors.textPrimary },
    danger: { bg: colors.coralRose, text: colors.textOnSolid },
    indigo: { bg: colors.indigoAccent, text: colors.textOnSolid },
    emerald: { bg: colors.forestEmerald, text: colors.textOnSolid },
  };
  const palette = variants[variant];
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      scaleTo={0.968}
      haptic={variant === 'danger' ? 'medium' : 'light'}
      onPress={onPress}
      style={style}
      contentStyle={[
        styles.solidButton,
        { backgroundColor: palette.bg },
        variant === 'secondary' && { boxShadow: shadows.card },
        isDisabled && { opacity: 0.45 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <View style={styles.buttonInner}>
          {icon ? <AppIcon name={icon} size={18} color={palette.text} /> : null}
          <Text style={[styles.buttonText, { color: palette.text }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

export function EmptyState({
  icon = 'wallet',
  iconColor,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: AppIconName;
  iconColor?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, typography } = useAppTheme();

  return (
    <WhiteCard style={styles.emptyCard}>
      <IconBadge icon={icon} backgroundColor={iconColor ?? colors.indigoAccent} size={52} />
      <Text style={[typography.sectionTitle, styles.emptyTitle]}>{title}</Text>
      <Text style={[typography.body, styles.emptyDesc, { color: colors.textMuted }]}>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <SolidButton
          title={actionLabel}
          onPress={onAction}
          style={{ marginTop: spacing.sm, paddingHorizontal: spacing.xl }}
        />
      ) : null}
    </WhiteCard>
  );
}

const styles = StyleSheet.create({
  whiteCard: {
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    boxShadow: shadows.card,
  },
  whiteCardPadded: {
    padding: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  headerSpacer: {
    width: 42,
    height: 42,
  },
  headerTitle: {
    fontSize: 18,
    flex: 1,
    textAlign: 'center',
  },
  rightBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  solidButton: {
    minHeight: 52,
    borderRadius: radius.full,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  emptyDesc: {
    textAlign: 'center',
    lineHeight: 20,
  },
});
