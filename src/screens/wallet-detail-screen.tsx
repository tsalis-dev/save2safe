import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/app-icon';
import { SafeVaultCard } from '@/components/safe-vault-card';
import { TransactionRow } from '@/components/transaction-row';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import { WalletTrendChart } from '@/components/wallet-trend-chart';
import {
  getWalletDailyExpenseTrend,
  type WalletDailyExpenseTrend,
} from '@/services/analytics-service';
import { adjustWalletBalance } from '@/services/ledger-service';
import {
  getAppSetting,
  listWalletsWithSummary,
  queryTransactions,
  WALLET_TYPE_LABELS,
  type TransactionListItem,
  type WalletWithSummary,
} from '@/services/wallet-category-service';
import {
  getTypography,
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { getCycleRange, shiftCycleReference } from '@/utils/cycle-date';
import { createId } from '@/utils/id';

export function WalletDetailScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { id } = useLocalSearchParams<{ id: string }>();

  const [wallet, setWallet] = useState<WalletWithSummary | null>(null);
  const [trend, setTrend] = useState<WalletDailyExpenseTrend | null>(null);
  const [cycleLabel, setCycleLabel] = useState('');
  const [cycleOffset, setCycleOffset] = useState(0);
  const [transactions, setTransactions] = useState<TransactionListItem[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Balance adjustment modal state
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [targetBalanceInput, setTargetBalanceInput] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    const startDayStr = await getAppSetting(db, 'cycle_start_day');
    const startDay = Math.min(31, Math.max(1, Number(startDayStr) || 1));
    const refDate =
      cycleOffset === 0
        ? new Date()
        : shiftCycleReference(new Date(), startDay, cycleOffset);
    const range = getCycleRange(refDate, startDay);
    setCycleLabel(range.label);

    const [overview, dailyTrend, txs] = await Promise.all([
      listWalletsWithSummary(db, range.start, range.end),
      getWalletDailyExpenseTrend(db, id, range.start, range.end),
      queryTransactions(db, {
        walletId: id,
        search,
        limit: 100,
      }),
    ]);

    const found = overview.wallets.find((w) => w.id === id) ?? null;
    setWallet(found);
    setTrend(dailyTrend);
    setTransactions(txs);
  }, [db, id, search, cycleOffset]);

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

  const openAdjustSheet = () => {
    if (!wallet) return;
    setTargetBalanceInput(String(wallet.balance));
    setAdjustNote('');
    setAdjustOpen(true);
  };

  const parsedTarget = (() => {
    try {
      return parseRupiahInput(targetBalanceInput);
    } catch {
      return 0;
    }
  })();

  const handleConfirmAdjustment = async () => {
    if (!wallet) return;
    setAdjusting(true);
    try {
      const created = await adjustWalletBalance(db, {
        id: createId('tx'),
        walletId: wallet.id,
        targetBalance: parsedTarget,
        note: adjustNote.trim() || 'Penyesuaian saldo dompet',
        transactionDate: new Date().toISOString(),
      });
      setAdjustOpen(false);
      if (created) {
        await loadData();
      }
    } catch (err) {
      Alert.alert('Gagal Menyesuaikan Saldo', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setAdjusting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Detail Dompet"
        onBack={() => router.back()}
        rightIcon="edit"
        rightLabel="Edit dompet"
        onRightPress={() =>
          id ? router.push({ pathname: '/wallet/form', params: { id } }) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textPrimary} />
        }
      >
        {wallet ? (
          <SafeVaultCard
            variant="hero"
            name={wallet.name}
            subtitle={WALLET_TYPE_LABELS[wallet.type]}
            balance={wallet.balance}
            color={wallet.color}
            icon={wallet.icon}
            badgeText={wallet.include_in_total === 1 ? 'Saldo Aktif' : 'Terpisah'}
            footerText={`Siklus ini: Masuk ${formatRupiah(wallet.cycleIncome, { compact: true })} • Keluar ${formatRupiah(wallet.cycleExpense, { compact: true })}`}
          />
        ) : null}

        {/* Daily Spending Trend Chart (Screen 03) */}
        {wallet && trend ? (
          <WhiteCard>
            <WalletTrendChart
              cycleLabel={cycleLabel}
              accentColor={wallet.color}
              trend={trend}
              onPrevCycle={() => setCycleOffset((o) => o - 1)}
              onNextCycle={() => setCycleOffset((o) => Math.min(0, o + 1))}
              canGoNext={cycleOffset < 0}
            />
          </WhiteCard>
        ) : null}

        {/* Search bar inside wallet */}
        <View style={styles.searchPill}>
          <AppIcon name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              wallet ? `Cari transaksi di ${wallet.name}...` : 'Cari transaksi...'
            }
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <AppIcon name="close" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.sectionTitle}>Mutasi Dompet ({transactions.length})</Text>

        {transactions.length === 0 ? (
          <EmptyState
            icon="receipt"
            iconColor={wallet?.color ?? colors.indigoAccent}
            title="Belum ada mutasi"
            description="Transaksi yang menggunakan dompet ini akan muncul otomatis di sini."
          />
        ) : (
          <WhiteCard padded={false} style={{ overflow: 'hidden' }}>
            {transactions.map((tx, idx) => (
              <View key={tx.id}>
                <TransactionRow
                  item={tx}
                  showTime={false}
                  onPress={() =>
                    router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                  }
                />
                {idx < transactions.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))}
          </WhiteCard>
        )}
      </ScrollView>

      {/* Bottom 3-pill Action Bar matching Screen 03 */}
      {wallet ? (
        <View style={styles.bottomBar}>
          <SolidButton
            title="+ Catat"
            variant="primary"
            onPress={() =>
              router.push({
                pathname: '/transaction/new',
                params: { mode: 'expense', walletId: wallet.id },
              })
            }
            style={styles.bottomBtn}
          />
          <SolidButton
            title="Transfer"
            variant="primary"
            icon="transfer"
            onPress={() =>
              router.push({
                pathname: '/transaction/new',
                params: { mode: 'transfer', walletId: wallet.id },
              })
            }
            style={styles.bottomBtn}
          />
          <SolidButton
            title="Sesuaikan"
            variant="secondary"
            onPress={openAdjustSheet}
            style={styles.bottomBtn}
          />
        </View>
      ) : null}

      {/* Balance Adjustment Sheet */}
      <Modal
        visible={adjustOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAdjustOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setAdjustOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Penyesuaian Saldo</Text>
            <Text style={styles.sheetSub}>
              Saldo tercatat saat ini: {formatRupiah(wallet?.balance ?? 0)}
            </Text>

            <View style={styles.amountInputRow}>
              <Text style={styles.rpPrefix}>Rp</Text>
              <TextInput
                value={parsedTarget > 0 ? formatRupiah(parsedTarget).replace('Rp ', '') : ''}
                onChangeText={(raw) => setTargetBalanceInput(raw.replace(/[^\d]/g, ''))}
                keyboardType="number-pad"
                placeholder="Saldo fisik sebenarnya"
                placeholderTextColor={colors.textMuted}
                style={styles.amountInput}
                autoFocus
              />
            </View>

            {wallet && parsedTarget !== wallet.balance ? (
              <Text style={styles.deltaPreview}>
                Selisih tercatat: {formatRupiah(parsedTarget - wallet.balance, { signed: true })}
              </Text>
            ) : null}

            <TextInput
              value={adjustNote}
              onChangeText={setAdjustNote}
              placeholder="Catatan opsional (mis. hitung ulang uang tunai)"
              placeholderTextColor={colors.textMuted}
              style={styles.noteInput}
            />

            <View style={styles.modalActions}>
              <SolidButton
                title="Batal"
                variant="secondary"
                onPress={() => setAdjustOpen(false)}
                style={{ flex: 1 }}
              />
              <SolidButton
                title="Simpan Saldo"
                variant="primary"
                loading={adjusting}
                onPress={handleConfirmAdjustment}
                style={{ flex: 1.4 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 2,
    boxShadow: shadows.card,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    paddingVertical: 2,
  },
  sectionTitle: {
    ...typography.sectionTitle,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginHorizontal: spacing.lg,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.warmAlabaster,
  },
  bottomBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.warmAlabaster,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.divider,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  sheetTitle: {
    ...typography.title,
  },
  sheetSub: {
    ...typography.subtext,
    fontSize: 13,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    boxShadow: shadows.card,
  },
  rpPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textMuted,
  },
  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  deltaPreview: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  noteInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 14,
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
}
