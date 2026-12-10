import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { BottomSheetModal } from '@/components/bottom-sheet-modal';
import { FadeSlideIn, PressableScale, SegmentedControl } from '@/components/motion';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Wallet } from '@/db/types';
import { DebtsTabSection } from '@/screens/plan/debts-tab-section';
import { SavingsTabSection } from '@/screens/plan/savings-tab-section';
import { listDebtsOverview, type DebtsOverview } from '@/services/debt-service';
import { listActiveWallets } from '@/services/ledger-service';
import { scheduleRecurringNotification } from '@/services/notification-service';
import {
  confirmRecurringTemplate,
  FREQUENCY_LABELS,
  listRecurringTemplates,
  processAutoRecordRecurring,
  skipRecurringTemplate,
  type RecurringTemplateView,
} from '@/services/recurring-service';
import { listSavingsGoals, type SavingsGoalView } from '@/services/savings-service';
import {
  DOCK_CLEARANCE,
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { formatShortDateId, toLocalDateKey, toLocalIsoTimestamp } from '@/utils/date-format';
import { createId } from '@/utils/id';

type PlanSegment = 'recurring' | 'savings' | 'debts';

function buildDueBadgeText(item: RecurringTemplateView): string {
  if (item.daysUntilDue < 0) {
    return `Terlambat ${Math.abs(item.daysUntilDue)} hari • Konfirmasi 1-Klik`;
  }
  if (item.daysUntilDue === 0) {
    return 'Jatuh tempo hari ini • Konfirmasi 1-Klik';
  }
  if (item.daysUntilDue === 1) {
    return 'Jatuh tempo besok • Konfirmasi 1-Klik';
  }
  return `Jatuh tempo ${item.daysUntilDue} hari lagi • Konfirmasi 1-Klik`;
}

export function PlanScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [segment, setSegment] = useState<PlanSegment>('recurring');
  const [dueForConfirm, setDueForConfirm] = useState<RecurringTemplateView[]>([]);
  const [upcoming, setUpcoming] = useState<RecurringTemplateView[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [totalSaved, setTotalSaved] = useState(0);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoalView[]>([]);
  const [debtsOverview, setDebtsOverview] = useState<DebtsOverview>({
    totalPayableRemaining: 0,
    payableCount: 0,
    totalReceivableRemaining: 0,
    receivableCount: 0,
    ongoingDebts: [],
    paidDebts: [],
  });
  const [refreshing, setRefreshing] = useState(false);

  // Edit-amount-before-confirm modal state
  const [confirmTarget, setConfirmTarget] = useState<RecurringTemplateView | null>(null);
  const [overrideInput, setOverrideInput] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [savingsCreateTrigger, setSavingsCreateTrigger] = useState(0);
  const [debtsCreateTrigger, setDebtsCreateTrigger] = useState(0);

  const loadData = useCallback(async () => {
    const todayYmd = toLocalDateKey(new Date().toISOString());
    await processAutoRecordRecurring(db, todayYmd, () => createId('tx'));
    const [recData, activeWals, savData, debtData] = await Promise.all([
      listRecurringTemplates(db, todayYmd),
      listActiveWallets(db),
      listSavingsGoals(db),
      listDebtsOverview(db),
    ]);
    setDueForConfirm(recData.dueForConfirm);
    setUpcoming(recData.upcoming);
    setWallets(activeWals);
    setTotalSaved(savData.totalSaved);
    setSavingsGoals(savData.goals);
    setDebtsOverview(debtData);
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

  const handleConfirmDirect = async (item: RecurringTemplateView, customAmount?: number) => {
    setConfirming(true);
    try {
      const res = await confirmRecurringTemplate(db, item.id, {
        transactionId: createId('tx'),
        overrideAmount: customAmount,
        transactionDate: toLocalIsoTimestamp(),
      });

      await scheduleRecurringNotification({
        ...item,
        next_due_date: res.nextDueDate,
      });

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setConfirmTarget(null);
      await loadData();
    } catch (err) {
      Alert.alert(
        'Gagal Konfirmasi',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    } finally {
      setConfirming(false);
    }
  };

  const handleSkipCycle = (item: RecurringTemplateView) => {
    Alert.alert(
      'Lewati Jadwal Ini?',
      `"${item.title}" akan dilewati untuk periode ini tanpa memotong saldo dompet dan dijadwalkan ulang ke periode berikutnya.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Lewati',
          onPress: async () => {
            const nextDue = await skipRecurringTemplate(db, item.id);
            await scheduleRecurringNotification({ ...item, next_due_date: nextDue });
            await loadData();
          },
        },
      ]
    );
  };

  const parsedOverride = (() => {
    try {
      return parseRupiahInput(overrideInput);
    } catch {
      return 0;
    }
  })();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Rencana Keuangan"
        rightIcon="plus"
        rightLabel={
          segment === 'recurring'
            ? 'Tambah jadwal rutin'
            : segment === 'savings'
              ? 'Tambah target tabungan'
              : 'Catat hutang atau piutang'
        }
        onRightPress={() => {
          if (segment === 'recurring') {
            router.push('/recurring/form');
          } else if (segment === 'savings') {
            setSavingsCreateTrigger((n) => n + 1);
          } else {
            setDebtsCreateTrigger((n) => n + 1);
          }
        }}
      />

      {/* 3-Segment Gliding Plan Switcher (Screen 11) */}
      <View style={styles.switcherWrap}>
        <SegmentedControl
          value={segment}
          onChange={setSegment}
          options={[
            { key: 'recurring', label: 'Tagihan Rutin' },
            { key: 'savings', label: 'Tabungan' },
            { key: 'debts', label: 'Hutang/Cicilan' },
          ]}
        />
      </View>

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
        {segment === 'recurring' ? (
          <>
            {/* Menunggu Konfirmasi (Solid Warm Terracotta Due Bill Cards) */}
            {dueForConfirm.length > 0 ? (
              <View style={{ gap: spacing.md }}>
                <Text style={typography.sectionTitle}>
                  Menunggu Konfirmasi ({dueForConfirm.length})
                </Text>

                {dueForConfirm.map((item) => (
                  <View key={item.id} style={styles.dueCard}>
                    <View pointerEvents="none" style={styles.dueRing} />

                    <View style={styles.dueBadgePill}>
                      <Text style={styles.dueBadgeText}>{buildDueBadgeText(item)}</Text>
                    </View>

                    <View style={styles.dueMainRow}>
                      <IconBadge
                        icon={item.category_icon}
                        backgroundColor={colors.glassWhite}
                        size={42}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={styles.dueTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.dueSub} numberOfLines={1}>
                          {item.wallet_name} • {FREQUENCY_LABELS[item.frequency]} ({formatShortDateId(item.next_due_date)})
                        </Text>
                      </View>
                      <Text style={styles.dueAmount}>
                        {item.type === 'income' ? '+' : ''}
                        {formatRupiah(item.amount)}
                      </Text>
                    </View>

                    <View style={styles.dueActionsRow}>
                      <PressableScale
                        accessibilityRole="button"
                        disabled={confirming}
                        scaleTo={0.96}
                        onPress={() => handleConfirmDirect(item)}
                        style={{ flex: 1.2 }}
                        contentStyle={styles.btnWhite}
                      >
                        <Text style={styles.btnWhiteText}>
                          {item.type === 'income' ? 'Konfirmasi Terima' : 'Konfirmasi Bayar'}
                        </Text>
                      </PressableScale>

                      <PressableScale
                        accessibilityRole="button"
                        scaleTo={0.96}
                        onPress={() => {
                          setConfirmTarget(item);
                          setOverrideInput(String(item.amount));
                        }}
                        style={{ flex: 1 }}
                        contentStyle={styles.btnGlass}
                      >
                        <Text style={styles.btnGlassText}>Ubah Nominal</Text>
                      </PressableScale>
                    </View>

                    <Pressable
                      onPress={() => handleSkipCycle(item)}
                      style={styles.skipLinkWrap}
                    >
                      <Text style={styles.skipLinkText}>Lewati periode ini</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {/* Jadwal Rutin Berikutnya */}
            <View style={styles.sectionHeader}>
              <Text style={typography.sectionTitle}>
                Jadwal Rutin Berikutnya ({upcoming.length})
              </Text>
              <Pressable onPress={() => router.push('/budgets')}>
                <Text style={styles.budgetLink}>Pos Budget ›</Text>
              </Pressable>
            </View>

            {dueForConfirm.length === 0 && upcoming.length === 0 ? (
              <EmptyState
                icon="electricity"
                iconColor={colors.warmTerracotta}
                title="Belum ada jadwal tagihan rutin"
                description="Catat tagihan listrik, air, WiFi, iuran RT, atau gaji bulanan agar tidak pernah terlewat."
                actionLabel="+ Tambah Jadwal Rutin"
                onAction={() => router.push('/recurring/form')}
              />
            ) : upcoming.length === 0 ? (
              <WhiteCard>
                <Text style={typography.subtext}>
                  Semua jadwal rutin aktif saat ini sedang menunggu konfirmasi di atas.
                </Text>
              </WhiteCard>
            ) : (
              <View style={{ gap: spacing.sm + 2 }}>
                {upcoming.map((item) => {
                  const isIncome = item.type === 'income';
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/recurring/form',
                          params: { id: item.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.upcomingRow,
                        pressed && { opacity: 0.88 },
                      ]}
                    >
                      <IconBadge
                        icon={item.category_icon}
                        backgroundColor={item.category_color}
                        size={42}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={typography.cardTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={typography.subtext} numberOfLines={1}>
                          {item.auto_record === 1 ? 'Catat Otomatis' : 'Konfirmasi 1-Klik'} •{' '}
                          {formatShortDateId(item.next_due_date)} ({item.wallet_name})
                        </Text>
                      </View>
                      <Text
                        style={[
                          typography.amount,
                          isIncome && { color: colors.forestEmerald },
                        ]}
                      >
                        {isIncome ? '+' : ''}
                        {formatRupiah(item.amount)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <SolidButton
              title="+ Tambah Jadwal Rutin Baru"
              variant="primary"
              onPress={() => router.push('/recurring/form')}
            />
          </>
        ) : segment === 'savings' ? (
          <FadeSlideIn key="tab-savings" index={0}>
            <SavingsTabSection
              totalSaved={totalSaved}
              goals={savingsGoals}
              wallets={wallets}
              onRefresh={loadData}
              externalCreateTrigger={savingsCreateTrigger}
            />
          </FadeSlideIn>
        ) : (
          <FadeSlideIn key="tab-debts" index={0}>
            <DebtsTabSection
              overview={debtsOverview}
              wallets={wallets}
              onRefresh={loadData}
              externalCreateTrigger={debtsCreateTrigger}
            />
          </FadeSlideIn>
        )}
      </ScrollView>

      {/* Edit Actual Amount Before Confirming Keyboard-Safe Modal */}
      <BottomSheetModal
        visible={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
      >
        <Text style={typography.title}>Ubah Nominal & Konfirmasi</Text>
        <Text style={typography.subtext}>
          {confirmTarget?.title} • Dompet {confirmTarget?.wallet_name}
        </Text>

        <View style={styles.amountInputRow}>
          <Text style={styles.rpPrefix}>Rp</Text>
          <TextInput
            value={parsedOverride > 0 ? formatRupiah(parsedOverride).replace('Rp ', '') : ''}
            onChangeText={(raw) => setOverrideInput(raw.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            placeholder="Nominal tagihan sebenarnya"
            placeholderTextColor={colors.textMuted}
            style={styles.amountInput}
          />
        </View>

        <View style={styles.modalActions}>
          <SolidButton
            title="Batal"
            variant="secondary"
            onPress={() => setConfirmTarget(null)}
            style={{ flex: 0.9 }}
          />
          <SolidButton
            title="Konfirmasi Sekarang"
            variant="primary"
            loading={confirming}
            onPress={() => {
              if (!confirmTarget) return;
              if (parsedOverride <= 0) {
                Alert.alert('Nominal Tidak Valid', 'Masukkan nominal lebih dari Rp 0.');
                return;
              }
              handleConfirmDirect(confirmTarget, parsedOverride);
            }}
            style={{ flex: 1.4 }}
          />
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  switcherWrap: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  switcher: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    padding: spacing.xs,
    boxShadow: shadows.card,
  },
  switchPill: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    alignItems: 'center',
  },
  switchPillActive: {
    backgroundColor: colors.charcoalPrimary,
  },
  switchText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  switchTextActive: {
    color: colors.textOnSolid,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: DOCK_CLEARANCE,
    gap: spacing.lg,
  },
  dueCard: {
    backgroundColor: colors.warmTerracotta,
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    padding: spacing.lg + 2,
    gap: spacing.md,
    overflow: 'hidden',
    boxShadow: shadows.raised,
  },
  dueRing: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: radius.full,
    backgroundColor: colors.vaultRingOuter,
    top: -40,
    right: -30,
  },
  dueBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  dueBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  dueMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dueTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  dueSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
  dueAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  dueActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  btnWhite: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.full,
    paddingVertical: spacing.md - 1,
    alignItems: 'center',
  },
  btnWhiteText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111315',
  },
  btnGlass: {
    flex: 1,
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingVertical: spacing.md - 1,
    alignItems: 'center',
  },
  btnGlassText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textOnSolid,
  },
  skipLinkWrap: {
    alignSelf: 'center',
  },
  skipLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
    textDecorationLine: 'underline',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  budgetLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    boxShadow: shadows.card,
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
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
}
