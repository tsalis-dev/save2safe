import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { FadeSlideIn } from '@/components/motion';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import {
  getAppSetting,
  listWalletsWithSummary,
  WALLET_TYPE_LABELS,
  type WalletsOverviewSummary,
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

export function WalletsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);

  const [summary, setSummary] = useState<WalletsOverviewSummary>({
    wallets: [],
    totalActiveBalance: 0,
    totalSeparateBalance: 0,
    activeCount: 0,
    separateCount: 0,
  });
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const startDayStr = await getAppSetting(db, 'cycle_start_day');
    const startDay = Math.min(31, Math.max(1, Number(startDayStr) || 1));
    const range = getCycleRange(new Date(), startDay);
    const data = await listWalletsWithSummary(db, range.start, range.end);
    setSummary(data);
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

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Semua Dompet"
        rightIcon="plus"
        rightLabel="Tambah dompet baru"
        onRightPress={() => router.push('/wallet/form')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.textPrimary} />
        }
      >
        {/* Solid Summary Row (Charcoal Active + Terracotta Separate Vault) */}
        <FadeSlideIn index={0}>
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: colors.charcoalPrimary }]}>
            <Text style={styles.summaryLabel}>Total Saldo Aktif</Text>
            <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(summary.totalActiveBalance)}
            </Text>
            <Text style={styles.summarySub}>
              {summary.activeCount} dompet harian
            </Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: colors.warmTerracotta }]}>
            <Text style={styles.summaryLabel}>Brankas Terpisah</Text>
            <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(summary.totalSeparateBalance)}
            </Text>
            <Text style={styles.summarySub}>
              {summary.separateCount} tabungan terpisah
            </Text>
          </View>
        </View>
        </FadeSlideIn>

        {/* Section Header + Category Shortcut */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Daftar Dompet ({summary.wallets.length})
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/categories')}
            style={({ pressed }) => [styles.categoryLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.categoryLinkText}>Kelola Kategori</Text>
            <AppIcon name="chevron_right" size={16} color={colors.indigoAccent} />
          </Pressable>
        </View>

        {/* Wallets List */}
        {summary.wallets.length === 0 ? (
          <EmptyState
            icon="wallet"
            iconColor={colors.indigoAccent}
            title="Belum ada dompet"
            description="Tambahkan dompet tunai, rekening bank, atau e-wallet pertama Anda untuk mulai mencatat keuangan."
            actionLabel="+ Tambah Dompet Pertama"
            onAction={() => router.push('/wallet/form')}
          />
        ) : (
          <View style={styles.listGap}>
            {summary.wallets.map((wallet) => {
              const typeLabel = WALLET_TYPE_LABELS[wallet.type];
              const scopeLabel =
                wallet.include_in_total === 1 ? 'Masuk Saldo Aktif' : 'Terpisah';
              return (
                <Pressable
                  key={wallet.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Buka detail dompet ${wallet.name}`}
                  onPress={() =>
                    router.push({ pathname: '/wallet/[id]', params: { id: wallet.id } })
                  }
                  style={({ pressed }) => [
                    styles.walletRow,
                    pressed && { opacity: 0.88, transform: [{ scale: 0.99 }] },
                  ]}
                >
                  <IconBadge icon={wallet.icon} backgroundColor={wallet.color} size={44} />
                  <View style={styles.walletInfo}>
                    <Text style={styles.walletName} numberOfLines={1}>
                      {wallet.name}
                    </Text>
                    <Text
                      style={[
                        styles.walletMeta,
                        wallet.include_in_total === 0 && { color: colors.warmTerracotta },
                      ]}
                      numberOfLines={1}
                    >
                      {typeLabel} • {scopeLabel}
                    </Text>
                  </View>
                  <View style={styles.walletRight}>
                    <Text style={styles.walletBalance} numberOfLines={1}>
                      {formatRupiah(wallet.balance)}
                    </Text>
                    {wallet.cycleDelta !== 0 ? (
                      <Text
                        style={[
                          styles.walletDelta,
                          {
                            color:
                              wallet.cycleDelta > 0
                                ? colors.forestEmerald
                                : colors.textMuted,
                          },
                        ]}
                      >
                        {formatRupiah(wallet.cycleDelta, { signed: true, compact: true })}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Solid Charcoal CTA */}
        <SolidButton
          title="+ Tambah Dompet Baru"
          variant="primary"
          onPress={() => router.push('/wallet/form')}
          style={{ marginTop: spacing.sm }}
        />

        {/* Quick Category Management Card */}
        <WhiteCard style={styles.categoryCard} padded={false}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/categories')}
            style={({ pressed }) => [styles.categoryCardRow, pressed && { opacity: 0.8 }]}
          >
            <IconBadge icon="grocery" backgroundColor={colors.indigoAccent} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={typography.cardTitle}>Kelola Kategori Transaksi</Text>
              <Text style={typography.subtext}>
                Atur kategori pengeluaran & pemasukan pribadi dan rumah tangga
              </Text>
            </View>
            <AppIcon name="chevron_right" size={18} color={colors.textMuted} />
          </Pressable>
        </WhiteCard>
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
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  summaryCard: {
    flex: 1,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.xs,
    boxShadow: shadows.raised,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  summaryAmount: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  summarySub: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.sectionTitle,
  },
  categoryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  categoryLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  listGap: {
    gap: spacing.md - 2,
  },
  walletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    boxShadow: shadows.card,
  },
  walletInfo: {
    flex: 1,
    gap: 2,
  },
  walletName: {
    ...typography.cardTitle,
  },
  walletMeta: {
    ...typography.subtext,
  },
  walletRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  walletBalance: {
    ...typography.amount,
    fontSize: 15,
  },
  walletDelta: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  categoryCard: {
    overflow: 'hidden',
  },
  categoryCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
}
