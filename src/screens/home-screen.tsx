import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge, type AppIconName } from '@/components/app-icon';
import { BrandHeaderLockup } from '@/components/brand-logo';
import { FadeSlideIn, PressableScale } from '@/components/motion';
import { SafeVaultCard } from '@/components/safe-vault-card';
import { TransactionRow } from '@/components/transaction-row';
import { EmptyState, WhiteCard } from '@/components/ui-primitives';
import { getCycleCashflowSummary } from '@/services/ledger-service';
import {
  evaluateBackupReminder,
  type BackupReminderState,
} from '@/services/backup-archive';
import { createAndShareBackup } from '@/services/backup-service';
import { scheduleRecurringNotification } from '@/services/notification-service';
import {
  confirmRecurringTemplate,
  listRecurringTemplates,
  processAutoRecordRecurring,
  type RecurringTemplateView,
} from '@/services/recurring-service';
import {
  getAppSetting,
  listWalletsWithSummary,
  queryTransactions,
  setAppSetting,
  type TransactionListItem,
  type WalletWithSummary,
} from '@/services/wallet-category-service';
import {
  DOCK_CLEARANCE,
  getTypography,
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';
import { getCycleRange } from '@/utils/cycle-date';
import { toLocalDateKey, toLocalIsoTimestamp } from '@/utils/date-format';
import { createId } from '@/utils/id';

interface QuickActionItem {
  label: string;
  icon: AppIconName;
  onPress: () => void;
}

export function HomeScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);

  const [totalActiveBalance, setTotalActiveBalance] = useState(0);
  const [cycleIncome, setCycleIncome] = useState(0);
  const [cycleExpense, setCycleExpense] = useState(0);
  const [wallets, setWallets] = useState<WalletWithSummary[]>([]);
  const [recentTxs, setRecentTxs] = useState<TransactionListItem[]>([]);
  const [dueBills, setDueBills] = useState<RecurringTemplateView[]>([]);
  const [backupReminder, setBackupReminder] = useState<BackupReminderState | null>(null);
  const [backupBannerDismissed, setBackupBannerDismissed] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [cycleLabel, setCycleLabel] = useState(() => getCycleRange(new Date(), 1).label);
  const [hideBalance, setHideBalance] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const todayYmd = toLocalDateKey(new Date().toISOString());
    await processAutoRecordRecurring(db, todayYmd, () => createId('tx'));

    const [startDayStr, hideStr, lastBackupAt, remDaysStr, txCountRow] = await Promise.all([
      getAppSetting(db, 'cycle_start_day'),
      getAppSetting(db, 'hide_balance'),
      getAppSetting(db, 'last_backup_at'),
      getAppSetting(db, 'backup_reminder_days'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM transactions'),
    ]);

    setHideBalance(hideStr === '1');
    const startDay = Math.min(31, Math.max(1, Number(startDayStr) || 1));
    const range = getCycleRange(new Date(), startDay);
    setCycleLabel(range.label);

    const reminderDays = remDaysStr !== null ? Math.max(0, Number(remDaysStr) || 0) : 7;
    setBackupReminder(
      evaluateBackupReminder(lastBackupAt, reminderDays, txCountRow?.c ?? 0)
    );

    const [walletOverview, cashflow, latest, recurring] = await Promise.all([
      listWalletsWithSummary(db, range.start, range.end),
      getCycleCashflowSummary(db, range.start, range.end),
      queryTransactions(db, { limit: 5 }),
      listRecurringTemplates(db, todayYmd),
    ]);

    setTotalActiveBalance(walletOverview.totalActiveBalance);
    setWallets(walletOverview.wallets);
    setCycleIncome(cashflow.totalIncome);
    setCycleExpense(cashflow.totalExpense);
    setRecentTxs(latest);
    setDueBills(recurring.dueForConfirm);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const toggleHideBalance = async () => {
    const next = !hideBalance;
    setHideBalance(next);
    await setAppSetting(db, 'hide_balance', next ? '1' : '0');
  };

  const handleQuickConfirmBill = async (item: RecurringTemplateView) => {
    try {
      const res = await confirmRecurringTemplate(db, item.id, {
        transactionId: createId('tx'),
        transactionDate: toLocalIsoTimestamp(),
      });
      await scheduleRecurringNotification({ ...item, next_due_date: res.nextDueDate });
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      await loadData();
    } catch (err) {
      Alert.alert('Gagal Konfirmasi', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    }
  };

  const handleQuickBackup = async () => {
    setBackingUp(true);
    try {
      await createAndShareBackup(db);
      await loadData();
    } catch (err) {
      Alert.alert(
        'Gagal Membuat Backup',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setBackingUp(false);
    }
  };

  const quickActions: QuickActionItem[] = [
    {
      label: 'Transfer',
      icon: 'transfer',
      onPress: () => router.push({ pathname: '/transaction/new', params: { mode: 'transfer' } }),
    },
    {
      label: 'Budget',
      icon: 'grocery',
      onPress: () => router.push('/budgets'),
    },
    {
      label: 'Tagihan',
      icon: 'calendar',
      onPress: () => router.replace('/(tabs)/plan'),
    },
    {
      label: 'Pengaturan',
      icon: 'settings',
      onPress: () => router.push('/settings'),
    },
  ];

  const featuredWallets = wallets.slice(0, 4);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textPrimary} />
        }
      >
        {/* Brand Header (V3.3 Monochrome S Logo + SAVE 2 SAFE Wordmark) */}
        <View style={styles.topHeader}>
          <BrandHeaderLockup />
          <View style={styles.headerActions}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Riwayat transaksi"
              scaleTo={0.92}
              hitSlop={6}
              onPress={() => router.push('/transactions')}
              contentStyle={styles.iconCircle}
            >
              <AppIcon name="receipt" size={19} color={colors.textPrimary} />
            </PressableScale>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Pengaturan dan Backup"
              scaleTo={0.92}
              hitSlop={6}
              onPress={() => router.push('/settings')}
              contentStyle={styles.iconCircle}
            >
              <AppIcon name="settings" size={19} color={colors.textPrimary} />
            </PressableScale>
          </View>
        </View>

        {/* Hero Balance & Cashflow Card (Screen 01) */}
        <FadeSlideIn index={0}>
        <WhiteCard style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroLabel}>
              Total Saldo Aktif • Siklus {cycleLabel}
            </Text>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={hideBalance ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              scaleTo={0.9}
              haptic="selection"
              hitSlop={8}
              onPress={toggleHideBalance}
              contentStyle={styles.eyeBtn}
            >
              <AppIcon
                name={hideBalance ? 'eye_off' : 'eye'}
                size={18}
                color={colors.textPrimary}
              />
            </PressableScale>
          </View>

          <View style={styles.heroAmountRow}>
            <Text style={styles.heroRp}>Rp</Text>
            <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
              {hideBalance
                ? '••••••••'
                : formatRupiah(totalActiveBalance).replace('Rp ', '')}
            </Text>
          </View>

          {/* 2 Solid Cashflow Pills (Forest Emerald & Warm Terracotta) */}
          <View style={styles.cashflowRow}>
            <View style={[styles.cashflowPill, { backgroundColor: colors.forestEmerald }]}>
              <Text style={styles.cashflowText} numberOfLines={1}>
                ↗ Masuk {hideBalance ? '•••' : formatRupiah(cycleIncome, { compact: true })}
              </Text>
            </View>
            <View style={[styles.cashflowPill, { backgroundColor: colors.warmTerracotta }]}>
              <Text style={styles.cashflowText} numberOfLines={1}>
                ↘ Keluar {hideBalance ? '•••' : formatRupiah(cycleExpense, { compact: true })}
              </Text>
            </View>
          </View>
        </WhiteCard>
        </FadeSlideIn>

        {/* 4 Quick Action Capsules */}
        <FadeSlideIn index={1}>
        <View style={styles.quickActionsRow}>
          {quickActions.map((qa) => (
            <PressableScale
              key={qa.label}
              accessibilityRole="button"
              accessibilityLabel={qa.label}
              scaleTo={0.95}
              haptic="light"
              onPress={qa.onPress}
              style={{ flex: 1 }}
              contentStyle={styles.quickActionCard}
            >
              <AppIcon name={qa.icon} size={19} color={colors.textPrimary} />
              <Text style={styles.quickActionLabel} numberOfLines={1}>
                {qa.label}
              </Text>
            </PressableScale>
          ))}
        </View>
        </FadeSlideIn>

        {/* Due Recurring Bill 1-Click Confirmation Banner (Solid Warm Terracotta) */}
        {dueBills.length > 0 ? (
          <View style={styles.dueBanner}>
            <View style={styles.dueBannerTop}>
              <IconBadge
                icon={dueBills[0].category_icon}
                backgroundColor={colors.glassWhite}
                size={40}
              />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.dueBannerTag}>
                  TAGIHAN JATUH TEMPO{dueBills.length > 1 ? ` (${dueBills.length})` : ''}
                </Text>
                <Text style={styles.dueBannerTitle} numberOfLines={1}>
                  {dueBills[0].title}
                </Text>
                <Text style={styles.dueBannerSub} numberOfLines={1}>
                  {dueBills[0].wallet_name} • {formatRupiah(dueBills[0].amount)}
                </Text>
              </View>
            </View>
            <View style={styles.dueBannerActions}>
              <Pressable
                onPress={() => handleQuickConfirmBill(dueBills[0])}
                style={({ pressed }) => [styles.dueConfirmBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.dueConfirmText}>Konfirmasi 1-Klik</Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace('/(tabs)/plan')}
                style={({ pressed }) => [styles.dueDetailBtn, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.dueDetailText}>Ubah / Lihat</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Periodic Backup Reminder Banner (Solid Indigo — Friendly & Dismissible) */}
        {backupReminder?.shouldRemind && !backupBannerDismissed ? (
          <View style={styles.backupBanner}>
            <View style={styles.dueBannerTop}>
              <IconBadge icon="backup" backgroundColor={colors.glassWhite} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.dueBannerTitle}>Waktunya Backup Data (.zip)</Text>
                <Text style={styles.dueBannerSub} numberOfLines={2}>
                  {backupReminder.statusLabel}. Simpan cadangan database & foto struk ke Drive atau WhatsApp.
                </Text>
              </View>
            </View>
            <View style={styles.dueBannerActions}>
              <Pressable
                disabled={backingUp}
                onPress={handleQuickBackup}
                style={({ pressed }) => [styles.dueConfirmBtn, pressed && { opacity: 0.85 }]}
              >
                <Text style={styles.dueConfirmText}>
                  {backingUp ? 'Menyiapkan...' : 'Backup Sekarang'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setBackupBannerDismissed(true)}
                style={({ pressed }) => [styles.dueDetailBtn, pressed && { opacity: 0.8 }]}
              >
                <Text style={styles.dueDetailText}>Nanti</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Brankas & Dompet Saya (2x2 Safe Vault Cards) */}
        <View style={styles.sectionHeader}>
          <Text style={typography.sectionTitle}>Brankas & Dompet Saya</Text>
          <Pressable onPress={() => router.replace('/(tabs)/wallets')}>
            <Text style={styles.seeAllText}>Semua ›</Text>
          </Pressable>
        </View>

        {featuredWallets.length === 0 ? (
          <EmptyState
            icon="wallet"
            iconColor={colors.indigoAccent}
            title="Mulai dengan Dompet Pertama"
            description="Buat dompet Tunai, Rekening Bank, atau E-Wallet Anda untuk mulai memantau saldo keluarga."
            actionLabel="+ Tambah Dompet"
            onAction={() => router.push('/wallet/form')}
          />
        ) : (
          <View style={styles.vaultGrid}>
            {featuredWallets.map((w) => (
              <View key={w.id} style={styles.vaultGridCell}>
                <SafeVaultCard
                  name={w.name}
                  balance={w.balance}
                  color={w.color}
                  icon={w.icon}
                  hideBalance={hideBalance}
                  badgeText={
                    w.cycleDelta !== 0
                      ? formatRupiah(w.cycleDelta, { signed: true, compact: true }).replace('Rp ', '')
                      : w.include_in_total === 0
                        ? 'Terpisah'
                        : undefined
                  }
                  onPress={() =>
                    router.push({ pathname: '/wallet/[id]', params: { id: w.id } })
                  }
                />
              </View>
            ))}
          </View>
        )}

        {/* Transaksi Terbaru */}
        <View style={styles.sectionHeader}>
          <Text style={typography.sectionTitle}>Transaksi Terbaru</Text>
          <Pressable onPress={() => router.push('/transactions')}>
            <Text style={styles.seeAllText}>Lihat semua ›</Text>
          </Pressable>
        </View>

        {recentTxs.length === 0 ? (
          <EmptyState
            icon="receipt"
            iconColor={colors.forestEmerald}
            title="Belum ada transaksi"
            description="Tekan tombol + di kanan bawah untuk mencatat pengeluaran atau pemasukan dengan kalkulator bawaan."
          />
        ) : (
          <WhiteCard padded={false} style={{ overflow: 'hidden' }}>
            {recentTxs.map((tx, idx) => (
              <View key={tx.id}>
                <TransactionRow
                  item={tx}
                  showTime={false}
                  onPress={() =>
                    router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                  }
                />
                {idx < recentTxs.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))}
          </WhiteCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(
  colors: AppThemeColors,
  typography: ReturnType<typeof getTypography>
) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: DOCK_CLEARANCE,
    gap: spacing.lg,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.95 }],
  },
  heroCard: {
    gap: spacing.md,
    padding: spacing.xl - 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textMuted,
    flex: 1,
  },
  eyeBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.warmAlabaster,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs + 2,
  },
  heroRp: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textMuted,
  },
  heroValue: {
    ...typography.heroAmount,
    fontSize: 34,
    flexShrink: 1,
  },
  cashflowRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  cashflowPill: {
    flex: 1,
    borderRadius: radius.full,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashflowText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  quickActionCard: {
    flex: 1,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: spacing.xs + 2,
    boxShadow: shadows.card,
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  vaultGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  vaultGridCell: {
    width: '48%',
    flexGrow: 1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginHorizontal: spacing.lg,
  },
  dueBanner: {
    backgroundColor: colors.warmTerracotta,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
    boxShadow: shadows.raised,
  },
  backupBanner: {
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
    boxShadow: shadows.raised,
  },
  dueBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dueBannerTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: colors.textOnSolidMuted,
  },
  dueBannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  dueBannerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  dueBannerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dueConfirmBtn: {
    flex: 1.2,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.full,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  dueConfirmText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#111315',
  },
  dueDetailBtn: {
    flex: 1,
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingVertical: spacing.sm + 2,
    alignItems: 'center',
  },
  dueDetailText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnSolid,
  },
});
}
