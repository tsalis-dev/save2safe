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
import { CashflowBarChart } from '@/components/cashflow-bar-chart';
import { AnimatedProgressBar, FadeSlideIn, PressableScale } from '@/components/motion';
import { EmptyState, ScreenHeader, WhiteCard } from '@/components/ui-primitives';
import {
  getAnalyticsReport,
  type AnalyticsReport,
} from '@/services/analytics-service';
import { getAppSetting } from '@/services/wallet-category-service';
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
import { shiftCycleReference } from '@/utils/cycle-date';

export function AnalyticsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);

  const [cycleStartDay, setCycleStartDay] = useState(1);
  const [cycleOffset, setCycleOffset] = useState(0);
  const [report, setReport] = useState<AnalyticsReport | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    const startDayStr = await getAppSetting(db, 'cycle_start_day');
    const parsedDay = Math.min(31, Math.max(1, Number(startDayStr) || 1));
    setCycleStartDay(parsedDay);

    const today = new Date();
    const refDate =
      cycleOffset === 0
        ? today
        : shiftCycleReference(today, parsedDay, cycleOffset);

    const data = await getAnalyticsReport(db, refDate, parsedDay);
    setReport(data);
  }, [db, cycleOffset]);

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

  const meter = report?.safeMeter;
  const meterBarColor =
    meter?.status === 'defisit'
      ? colors.coralRose
      : meter?.status === 'waspada'
        ? colors.warmOchre
        : colors.indigoAccent;

  const meterFillWidth =
    meter?.status === 'kosong'
      ? 0
      : meter?.status === 'defisit'
        ? 100
        : Math.max(6, meter?.savedPercent ?? 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Analisis & Safe Meter"
        rightIcon="calendar"
        rightLabel="Atur tanggal awal siklus gajian"
        onRightPress={() => router.push('/settings')}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textPrimary}
          />
        }
      >
        {/* Cycle Navigator Pill */}
        <View style={styles.cycleNavCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Siklus bulan sebelumnya"
            onPress={() => setCycleOffset((o) => o - 1)}
            style={({ pressed }) => [styles.cycleArrowBtn, pressed && styles.pressed]}
          >
            <Text style={styles.cycleArrow}>←</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/settings')}
            style={styles.cycleCenter}
          >
            <Text style={styles.cycleLabel} numberOfLines={1}>
              {report?.cycle.label ?? 'Memuat siklus...'}
            </Text>
            <Text style={styles.cycleSub}>
              Siklus mulai tgl {cycleStartDay} • Ketuk untuk ubah
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Siklus bulan berikutnya"
            disabled={cycleOffset >= 0}
            onPress={() => setCycleOffset((o) => Math.min(0, o + 1))}
            style={({ pressed }) => [
              styles.cycleArrowBtn,
              cycleOffset >= 0 && { opacity: 0.3 },
              pressed && cycleOffset < 0 && styles.pressed,
            ]}
          >
            <Text style={styles.cycleArrow}>→</Text>
          </Pressable>
        </View>

        {/* Safe Meter Hero Widget Solid Charcoal (Screen 09) */}
        <FadeSlideIn index={0}>
        <View style={styles.safeMeterCard}>
          <View pointerEvents="none" style={styles.smRingOuter} />
          <View pointerEvents="none" style={styles.smRingInner} />

          <View style={styles.smTopRow}>
            <View style={styles.smIconWrap}>
              <AppIcon name="safe_shield" size={18} color={colors.textOnSolid} />
            </View>
            <View style={styles.smBadgePill}>
              <Text style={styles.smBadgeText}>
                SAFE METER • SKOR {meter?.score ?? 0}/100
              </Text>
            </View>
          </View>

          <View style={{ gap: 4 }}>
            <Text style={styles.smTitle}>
              {meter?.headline ?? 'Memuat Analisis...'}
            </Text>
            <Text style={styles.smSub}>
              {meter?.status === 'kosong'
                ? 'Catat pemasukan dan pengeluaran pada siklus ini untuk menghitung skor.'
                : meter?.status === 'defisit'
                  ? `Pengeluaran melebihi pemasukan (${formatRupiah(meter.savedAmount, { signed: true })})`
                  : `${meter?.savedPercent ?? 0}% pemasukan tersimpan (${formatRupiah(meter?.savedAmount ?? 0, { signed: true })})`}
            </Text>
          </View>

          <AnimatedProgressBar
            percent={meterFillWidth}
            fillColor={meterBarColor}
            trackColor="rgba(255, 255, 255, 0.16)"
            height={10}
          />

          <View style={styles.smFooterRow}>
            <Text style={styles.smFooterLeft}>
              {meter?.savedPercent ?? 0}% Tersimpan
            </Text>
            <Text style={styles.smFooterRight}>
              {meter?.spentPercent ?? 0}% Terpakai (
              {formatRupiah(report?.cashflow.totalExpense ?? 0, { compact: true })})
            </Text>
          </View>
        </View>
        </FadeSlideIn>

        {/* Cashflow Trio Solid Cards (Forest Emerald, Warm Terracotta, Indigo/Coral) */}
        <FadeSlideIn index={1}>
        <View style={styles.trioRow}>
          <View style={[styles.trioCard, { backgroundColor: colors.forestEmerald }]}>
            <Text style={styles.trioLabel}>Pemasukan</Text>
            <Text style={styles.trioAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(report?.cashflow.totalIncome ?? 0, { compact: true })}
            </Text>
          </View>

          <View style={[styles.trioCard, { backgroundColor: colors.warmTerracotta }]}>
            <Text style={styles.trioLabel}>Pengeluaran</Text>
            <Text style={styles.trioAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(report?.cashflow.totalExpense ?? 0, { compact: true })}
            </Text>
          </View>

          <View
            style={[
              styles.trioCard,
              {
                backgroundColor:
                  (report?.cashflow.netCashflow ?? 0) < 0
                    ? colors.coralRose
                    : colors.indigoAccent,
              },
            ]}
          >
            <Text style={styles.trioLabel}>Selisih Bersih</Text>
            <Text style={styles.trioAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupiah(report?.cashflow.netCashflow ?? 0, {
                signed: true,
                compact: true,
              })}
            </Text>
          </View>
        </View>
        </FadeSlideIn>

        {/* 6-Month Cashflow Bar Chart */}
        {report ? (
          <FadeSlideIn index={2}>
          <WhiteCard>
            <CashflowBarChart data={report.sixMonthTrend} />
          </WhiteCard>
          </FadeSlideIn>
        ) : null}

        {/* Quick Link to Pos Budget Bulanan (Screen 10) */}
        <FadeSlideIn index={3}>
        <PressableScale
          accessibilityRole="button"
          scaleTo={0.97}
          onPress={() => router.push('/budgets')}
          contentStyle={styles.budgetShortcut}
        >
          <View style={styles.budgetShortcutIcon}>
            <AppIcon name="grocery" size={20} color={colors.textOnSolid} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.budgetShortcutTitle}>Pos Budget Bulanan</Text>
            <Text style={styles.budgetShortcutSub}>
              Pantau batas anggaran per kategori (Aman / Waspada / Overbudget)
            </Text>
          </View>
          <AppIcon name="chevron_right" size={18} color={colors.textOnSolid} />
        </PressableScale>
        </FadeSlideIn>

        {/* Pengeluaran per Kategori */}
        <View style={styles.sectionHeader}>
          <Text style={typography.sectionTitle}>Pengeluaran Terbesar</Text>
          <Pressable onPress={() => router.push('/transactions')}>
            <Text style={styles.seeAllLink}>Riwayat ›</Text>
          </Pressable>
        </View>

        {!report || report.expenseByCategory.length === 0 ? (
          <EmptyState
            icon="chart"
            iconColor={colors.indigoAccent}
            title="Belum ada pengeluaran di siklus ini"
            description="Proporsi pengeluaran per kategori akan muncul otomatis setelah ada transaksi keluar."
          />
        ) : (
          <>
            {/* Segmented Proportion Bar */}
            <WhiteCard style={{ gap: spacing.sm }}>
              <View style={styles.segmentedTrack}>
                {report.expenseByCategory.map((cat) => (
                  <View
                    key={cat.categoryId}
                    style={{
                      flex: Math.max(cat.totalAmount, 1),
                      backgroundColor: cat.color,
                      height: '100%',
                    }}
                  />
                ))}
              </View>
              <Text style={typography.subtext}>
                Total {report.expenseByCategory.length} kategori •{' '}
                {formatRupiah(report.cashflow.totalExpense)}
              </Text>
            </WhiteCard>

            {/* Category Breakdown List */}
            <View style={{ gap: spacing.sm + 2 }}>
              {report.expenseByCategory.map((cat) => (
                <Pressable
                  key={cat.categoryId}
                  accessibilityRole="button"
                  onPress={() => router.push('/transactions')}
                  style={({ pressed }) => [
                    styles.catCard,
                    pressed && { opacity: 0.88 },
                  ]}
                >
                  <IconBadge icon={cat.icon} backgroundColor={cat.color} size={42} />
                  <View style={styles.catCenter}>
                    <View style={styles.catTopLine}>
                      <Text style={styles.catName} numberOfLines={1}>
                        {cat.categoryName} ({cat.percent}%)
                      </Text>
                      <Text style={styles.catAmount}>
                        {formatRupiah(cat.totalAmount)}
                      </Text>
                    </View>
                    <AnimatedProgressBar
                      percent={Math.max(4, cat.percent)}
                      fillColor={cat.color}
                      height={6}
                    />
                    <Text style={typography.subtext}>
                      {cat.txCount} transaksi pada siklus ini
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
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
    paddingTop: spacing.xs,
    paddingBottom: DOCK_CLEARANCE,
    gap: spacing.lg,
  },
  cycleNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.sm + 2,
    boxShadow: shadows.card,
  },
  cycleArrowBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.warmAlabaster,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cycleArrow: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  cycleCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  cycleLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  cycleSub: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.indigoAccent,
  },
  pressed: {
    opacity: 0.7,
    transform: [{ scale: 0.95 }],
  },
  safeMeterCard: {
    backgroundColor: colors.charcoalPrimary,
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: spacing.md,
    overflow: 'hidden',
    boxShadow: shadows.raised,
  },
  smRingOuter: {
    position: 'absolute',
    width: 170,
    height: 170,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    top: -54,
    right: -40,
  },
  smRingInner: {
    position: 'absolute',
    width: 110,
    height: 110,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    top: -22,
    right: -10,
  },
  smTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  smIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.md - 2,
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smBadgePill: {
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  smBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: 0.4,
  },
  smTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: -0.3,
  },
  smSub: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
  smBarTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  smBarFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  smFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  smFooterLeft: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnSolid,
  },
  smFooterRight: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
    fontVariant: ['tabular-nums'],
  },
  trioRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  trioCard: {
    flex: 1,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md + 2,
    gap: 4,
    boxShadow: shadows.card,
  },
  trioLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  trioAmount: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seeAllLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  segmentedTrack: {
    height: 12,
    borderRadius: radius.full,
    overflow: 'hidden',
    flexDirection: 'row',
    gap: 2,
    backgroundColor: colors.surfaceMuted,
  },
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    boxShadow: shadows.card,
  },
  catCenter: {
    flex: 1,
    gap: spacing.xs + 1,
  },
  catTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  catName: {
    ...typography.cardTitle,
    fontSize: 14,
    flex: 1,
  },
  catAmount: {
    ...typography.amount,
    fontSize: 14,
  },
  catMiniTrack: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  catMiniFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  budgetShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    boxShadow: shadows.card,
  },
  budgetShortcutIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetShortcutTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  budgetShortcutSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
});
}
