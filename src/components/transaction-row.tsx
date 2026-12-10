import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBadge } from '@/components/app-icon';
import type { TransactionListItem } from '@/services/wallet-category-service';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';
import { formatShortDateId, formatTimeId } from '@/utils/date-format';

interface TransactionRowProps {
  item: TransactionListItem;
  showTime?: boolean;
  onPress: () => void;
}

export const TransactionRow = React.memo(function TransactionRow({
  item,
  showTime = true,
  onPress,
}: TransactionRowProps) {
  const { colors, typography } = useAppTheme();
  const isTransfer = item.type === 'transfer';
  const isAdjustment = item.type === 'adjustment';
  const isPositive =
    item.type === 'income' || (isAdjustment && item.adjustment_sign > 0);

  const iconName = isTransfer
    ? 'transfer'
    : isAdjustment
      ? 'wallet'
      : (item.category_icon ?? 'wallet');

  const iconBg = isTransfer
    ? colors.oceanBlue
    : isAdjustment
      ? colors.slateMuted
      : (item.category_color ?? colors.indigoAccent);

  const title = isTransfer
    ? `${item.wallet_name} → ${item.to_wallet_name ?? 'Dompet'}`
    : isAdjustment
      ? item.note?.trim() || 'Penyesuaian Saldo'
      : item.note?.trim() || item.category_name || 'Transaksi';

  const metaParts: string[] = [];
  metaParts.push(showTime ? formatTimeId(item.transaction_date) : formatShortDateId(item.transaction_date));
  if (isTransfer) {
    if (item.transfer_fee > 0) {
      metaParts.push(`Admin ${formatRupiah(item.transfer_fee)}`);
    } else {
      metaParts.push('Transfer');
    }
  } else {
    metaParts.push(item.wallet_name);
    if (item.category_name && item.note?.trim()) {
      metaParts.push(item.category_name);
    }
  }
  if (item.receipt_uri) {
    metaParts.push('Struk');
  }

  const amountColor = isTransfer
    ? colors.oceanBlue
    : isPositive
      ? colors.forestEmerald
      : colors.textPrimary;

  const amountText = isTransfer
    ? formatRupiah(item.amount)
    : formatRupiah(isPositive ? item.amount : -item.amount, { signed: true });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amountText}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.warmAlabaster },
      ]}
    >
      <IconBadge icon={iconName} backgroundColor={iconBg} size={42} />

      <View style={styles.center}>
        <Text style={[typography.cardTitle, { fontSize: 14 }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.subtext, { fontSize: 12 }]} numberOfLines={1}>
          {metaParts.join(' • ')}
        </Text>
      </View>

      <Text style={[typography.amount, { fontSize: 14, color: amountColor }]} numberOfLines={1}>
        {amountText}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md - 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
  },
  center: {
    flex: 1,
    gap: 2,
  },
});
