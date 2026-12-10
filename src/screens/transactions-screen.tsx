import React, { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { TransactionRow } from '@/components/transaction-row';
import { EmptyState, ScreenHeader, WhiteCard } from '@/components/ui-primitives';
import type { Wallet } from '@/db/types';
import { listActiveWallets } from '@/services/ledger-service';
import {
  queryTransactions,
  type TransactionListItem,
} from '@/services/wallet-category-service';
import {
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';
import { formatDateGroupHeaderId, toLocalDateKey } from '@/utils/date-format';

type QuickFilter = 'all' | 'expense' | 'income' | 'transfer' | 'receipt';

interface DateGroup {
  dateKey: string;
  headerLabel: string;
  dailyNet: number;
  items: TransactionListItem[];
}

export function TransactionsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [search, setSearch] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [items, setItems] = useState<TransactionListItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [walletFilterOpen, setWalletFilterOpen] = useState(false);

  const loadData = useCallback(async () => {
    const [activeWallets, rows] = await Promise.all([
      listActiveWallets(db),
      queryTransactions(db, {
        search,
        type:
          quickFilter === 'expense' ||
          quickFilter === 'income' ||
          quickFilter === 'transfer'
            ? quickFilter
            : 'all',
        hasReceiptOnly: quickFilter === 'receipt',
        walletId: selectedWalletId || undefined,
        limit: 250,
      }),
    ]);
    setWallets(activeWallets);
    setItems(rows);
  }, [db, search, quickFilter, selectedWalletId]);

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

  const groups = useMemo<DateGroup[]>(() => {
    const map = new Map<string, TransactionListItem[]>();
    for (const tx of items) {
      const key = toLocalDateKey(tx.transaction_date);
      const list = map.get(key) ?? [];
      list.push(tx);
      map.set(key, list);
    }

    const result: DateGroup[] = [];
    for (const [dateKey, list] of map.entries()) {
      let dailyNet = 0;
      for (const tx of list) {
        if (tx.type === 'income') dailyNet += tx.amount;
        else if (tx.type === 'expense') dailyNet -= tx.amount;
        else if (tx.type === 'transfer') dailyNet -= tx.transfer_fee;
        else if (tx.type === 'adjustment') dailyNet += tx.amount * tx.adjustment_sign;
      }
      result.push({
        dateKey,
        headerLabel: formatDateGroupHeaderId(dateKey),
        dailyNet,
        items: list,
      });
    }
    return result;
  }, [items]);

  const activeWalletName = wallets.find((w) => w.id === selectedWalletId)?.name;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Riwayat Transaksi"
        onBack={() => router.back()}
        rightIcon="filter"
        rightLabel="Filter berdasarkan dompet"
        onRightPress={() => setWalletFilterOpen(true)}
      />

      {/* Search Bar */}
      <View style={styles.controlsWrap}>
        <View style={styles.searchPill}>
          <AppIcon name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari catatan, kategori, dompet..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <AppIcon name="close" size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Quick Filter Chips Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'expense', label: 'Pengeluaran' },
              { key: 'income', label: 'Pemasukan' },
              { key: 'transfer', label: 'Transfer' },
              { key: 'receipt', label: 'Ada Struk' },
            ] as const
          ).map((chip) => {
            const active = quickFilter === chip.key;
            return (
              <Pressable
                key={chip.key}
                onPress={() => setQuickFilter(chip.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}

          {activeWalletName ? (
            <Pressable
              onPress={() => setSelectedWalletId('')}
              style={[styles.filterChip, { backgroundColor: colors.indigoAccent }]}
            >
              <Text style={[styles.filterChipText, { color: colors.textOnSolid }]}>
                {activeWalletName} ×
              </Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textPrimary} />
        }
      >
        {groups.length === 0 ? (
          <EmptyState
            icon="receipt"
            iconColor={colors.indigoAccent}
            title="Tidak ada transaksi"
            description={
              search || quickFilter !== 'all' || selectedWalletId
                ? 'Coba ubah kata kunci pencarian atau filter yang aktif.'
                : 'Catat transaksi pertama Anda melalui tombol + untuk melihat riwayat keuangan.'
            }
            actionLabel={
              search || quickFilter !== 'all' || selectedWalletId
                ? 'Reset Filter'
                : '+ Catat Transaksi'
            }
            onAction={() => {
              if (search || quickFilter !== 'all' || selectedWalletId) {
                setSearch('');
                setQuickFilter('all');
                setSelectedWalletId('');
              } else {
                router.push('/transaction/new');
              }
            }}
          />
        ) : (
          groups.map((group) => (
            <View key={group.dateKey} style={styles.groupBlock}>
              <View style={styles.groupHeader}>
                <Text style={styles.groupDate}>{group.headerLabel}</Text>
                <Text
                  style={[
                    styles.groupNet,
                    {
                      color:
                        group.dailyNet > 0
                          ? colors.forestEmerald
                          : group.dailyNet < 0
                            ? colors.warmTerracotta
                            : colors.textMuted,
                    },
                  ]}
                >
                  {group.dailyNet === 0
                    ? 'Transfer'
                    : formatRupiah(group.dailyNet, { signed: true })}
                </Text>
              </View>

              <WhiteCard padded={false} style={{ overflow: 'hidden' }}>
                {group.items.map((tx, idx) => (
                  <View key={tx.id}>
                    <TransactionRow
                      item={tx}
                      showTime
                      onPress={() =>
                        router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })
                      }
                    />
                    {idx < group.items.length - 1 ? <View style={styles.divider} /> : null}
                  </View>
                ))}
              </WhiteCard>
            </View>
          ))
        )}
      </ScrollView>

      {/* Wallet Filter Modal */}
      <Modal
        visible={walletFilterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setWalletFilterOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setWalletFilterOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={typography.title}>Filter Dompet</Text>

            <Pressable
              onPress={() => {
                setSelectedWalletId('');
                setWalletFilterOpen(false);
              }}
              style={[
                styles.walletOption,
                selectedWalletId === '' && styles.walletOptionActive,
              ]}
            >
              <IconBadge icon="wallet" backgroundColor={colors.charcoalSoft} size={36} />
              <Text
                style={[
                  typography.cardTitle,
                  { flex: 1 },
                  selectedWalletId === '' && { color: colors.ctaText },
                ]}
              >
                Semua Dompet
              </Text>
              {selectedWalletId === '' ? (
                <AppIcon name="check" size={18} color={colors.ctaText} />
              ) : null}
            </Pressable>

            {wallets.map((w) => {
              const active = selectedWalletId === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => {
                    setSelectedWalletId(w.id);
                    setWalletFilterOpen(false);
                  }}
                  style={[styles.walletOption, active && styles.walletOptionActive]}
                >
                  <IconBadge icon={w.icon} backgroundColor={w.color} size={36} />
                  <Text
                    style={[
                      typography.cardTitle,
                      { flex: 1 },
                      active && { color: colors.ctaText },
                    ]}
                  >
                    {w.name}
                  </Text>
                  {active ? <AppIcon name="check" size={18} color={colors.ctaText} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  controlsWrap: {
    gap: spacing.sm + 2,
    paddingBottom: spacing.sm,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    marginHorizontal: spacing.lg,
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
  chipsScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.lg - 2,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceWhite,
    boxShadow: shadows.card,
  },
  filterChipActive: {
    backgroundColor: colors.ctaBg,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.ctaText,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  groupBlock: {
    gap: spacing.sm,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  groupDate: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: colors.textMuted,
  },
  groupNet: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginHorizontal: spacing.lg,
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
    gap: spacing.sm + 2,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.divider,
    alignSelf: 'center',
    marginBottom: spacing.xs,
  },
  walletOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    padding: spacing.md,
    boxShadow: shadows.card,
  },
  walletOptionActive: {
    backgroundColor: colors.ctaBg,
  },
});
}
