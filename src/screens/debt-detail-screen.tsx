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
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { BottomSheetModal } from '@/components/bottom-sheet-modal';
import { DatePickerModal } from '@/components/date-picker-modal';
import { AnimatedProgressBar, FadeSlideIn } from '@/components/motion';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Wallet } from '@/db/types';
import {
  deleteDebt,
  deleteDebtPayment,
  getDebtDetail,
  recordDebtPayment,
  type DebtPaymentView,
  type DebtView,
} from '@/services/debt-service';
import { listActiveWallets } from '@/services/ledger-service';
import {
  cancelDebtDueNotification,
  scheduleDebtDueNotification,
} from '@/services/notification-service';
import {
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import {
  buildLocalIsoForYmd,
  formatDateChipLabel,
  formatShortDateId,
  toLocalIsoTimestamp,
} from '@/utils/date-format';
import { createId } from '@/utils/id';

export function DebtDetailScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id: string }>();

  const [debt, setDebt] = useState<DebtView | null>(null);
  const [payments, setPayments] = useState<DebtPaymentView[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('');
  const [walletId, setWalletId] = useState('');
  const [paymentDate, setPaymentDate] = useState<string>(() => toLocalIsoTimestamp());
  const [payDatePickerOpen, setPayDatePickerOpen] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    const [detail, activeWallets] = await Promise.all([
      getDebtDetail(db, id),
      listActiveWallets(db),
    ]);
    setDebt(detail?.debt ?? null);
    setPayments(detail?.payments ?? []);
    setWallets(activeWallets);
    setWalletId((prev) => prev || activeWallets[0]?.id || '');
  }, [db, id]);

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

  const openPayModal = () => {
    if (!debt) return;
    if (wallets.length === 0) {
      Alert.alert('Belum Ada Dompet', 'Tambahkan dompet terlebih dahulu untuk mencatat pembayaran.');
      return;
    }
    setAmountInput(String(debt.remaining_amount));
    setPaymentDate(toLocalIsoTimestamp());
    setNote('');
    setPayOpen(true);
  };

  const parsedAmount = (() => {
    try {
      return parseRupiahInput(amountInput);
    } catch {
      return 0;
    }
  })();

  const handleRecordPayment = async () => {
    if (!debt) return;
    if (parsedAmount <= 0) {
      Alert.alert('Nominal Belum Valid', 'Masukkan nominal pembayaran lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      Alert.alert('Pilih Dompet', 'Pilih dompet yang digunakan.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordDebtPayment(db, {
        paymentId: createId('dp'),
        transactionId: createId('tx'),
        debtId: debt.id,
        walletId,
        amount: parsedAmount,
        note: note.trim() || null,
        paymentDate,
      });

      await scheduleDebtDueNotification(res.debt);

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setPayOpen(false);
      await loadData();
    } catch (err) {
      Alert.alert('Gagal Mencatat', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUndoPayment = (p: DebtPaymentView) => {
    Alert.alert(
      'Batalkan Pembayaran Ini?',
      `Pembayaran ${formatRupiah(p.amount)} akan dihapus dan saldo dompet ${p.wallet_name} akan otomatis dikembalikan.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Batalkan Pembayaran',
          style: 'destructive',
          onPress: async () => {
            await deleteDebtPayment(db, p.id);
            await loadData();
          },
        },
      ]
    );
  };

  const handleDeleteDebt = () => {
    if (!debt) return;
    Alert.alert(
      'Hapus Catatan Ini?',
      'Catatan hutang/piutang akan dihapus dari daftar. Transaksi dompet yang sudah tercatat sebelumnya tetap aman.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await cancelDebtDueNotification(debt.id);
            await deleteDebt(db, debt.id);
            router.back();
          },
        },
      ]
    );
  };

  if (!debt) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Detail Cicilan & Hutang" onBack={() => router.back()} />
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            icon="debt"
            iconColor={colors.slateMuted}
            title="Catatan tidak ditemukan"
            description="Catatan hutang/piutang ini mungkin sudah dihapus."
          />
        </View>
      </SafeAreaView>
    );
  }

  const isPayable = debt.kind === 'payable';
  const isPaid = debt.status === 'paid';
  const heroBg = isPaid
    ? colors.forestEmerald
    : isPayable
      ? colors.warmTerracotta
      : colors.forestEmerald;

  const badgeLabel = `${isPayable ? 'HUTANG / CICILAN' : 'PIUTANG'} • ${isPaid ? 'LUNAS' : 'BERJALAN'}`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Detail Cicilan & Hutang"
        onBack={() => router.back()}
        rightIcon="trash"
        rightLabel="Hapus catatan"
        onRightPress={handleDeleteDebt}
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
        {/* Solid Hero Card (Screen 15) */}
        <FadeSlideIn index={0}>
        <View style={[styles.heroCard, { backgroundColor: heroBg }]}>
          <View pointerEvents="none" style={styles.heroRing} />
          <View style={styles.statusPill}>
            <Text style={styles.statusPillText}>{badgeLabel}</Text>
          </View>

          <Text style={styles.heroTitle}>{debt.title}</Text>
          <Text style={styles.heroPerson}>{debt.person_name}</Text>

          <Text style={styles.heroSubLabel}>
            {isPaid ? 'Status Pelunasan' : 'Sisa Belum Lunas'}
          </Text>
          <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
            {isPaid ? 'LUNAS' : formatRupiah(debt.remaining_amount)}
          </Text>

          <AnimatedProgressBar
            percent={Math.min(100, Math.max(debt.progressPercent > 0 ? 4 : 0, debt.progressPercent))}
            fillColor="#FFFFFF"
            trackColor="rgba(255, 255, 255, 0.25)"
            height={8}
            style={{ marginTop: spacing.sm }}
          />

          <Text style={styles.heroProgressText}>
            Sudah {isPayable ? 'bayar' : 'diterima'} {formatRupiah(debt.paidAmount)} dari{' '}
            {formatRupiah(debt.total_amount)} ({debt.progressPercent}%)
          </Text>
        </View>
        </FadeSlideIn>

        {/* Due Date Solid Charcoal Strip (Screen 15) */}
        {debt.due_date ? (
          <View style={styles.dueStrip}>
            <IconBadge icon="calendar" backgroundColor={colors.glassWhite} size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.dueStripTitle}>
                Jatuh Tempo: {formatShortDateId(debt.due_date)} ({debt.due_date})
              </Text>
              <Text style={styles.dueStripSub}>
                {isPaid
                  ? 'Catatan sudah lunas — pengingat otomatis nonaktif'
                  : 'Pengingat notifikasi lokal aktif (H-2 jam 08:00)'}
              </Text>
            </View>
          </View>
        ) : null}

        {debt.note ? (
          <WhiteCard>
            <Text style={typography.caption}>CATATAN</Text>
            <Text style={[typography.body, { marginTop: 4 }]}>{debt.note}</Text>
          </WhiteCard>
        ) : null}

        {/* Payment History */}
        <Text style={typography.sectionTitle}>
          Riwayat Pembayaran ({payments.length})
        </Text>

        {payments.length === 0 ? (
          <EmptyState
            icon="receipt"
            iconColor={heroBg}
            title="Belum ada pembayaran"
            description={
              isPayable
                ? 'Catat pembayaran cicilan bertahap atau pelunasan langsung lewat tombol di bawah.'
                : 'Catat penerimaan pelunasan piutang bertahap lewat tombol di bawah.'
            }
          />
        ) : (
          <View style={{ gap: spacing.sm + 2 }}>
            {payments.map((p, idx) => (
              <View key={p.id} style={styles.paymentCard}>
                <IconBadge icon="check" backgroundColor={colors.forestEmerald} size={38} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {p.note?.trim() ||
                      `${isPayable ? 'Pembayaran' : 'Penerimaan'} ke-${payments.length - idx}`}
                  </Text>
                  <Text style={typography.subtext} numberOfLines={1}>
                    {formatShortDateId(p.payment_date)} • {isPayable ? 'Potong' : 'Masuk'} {p.wallet_name}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={typography.amount}>{formatRupiah(p.amount)}</Text>
                  <Pressable onPress={() => handleUndoPayment(p)} hitSlop={6}>
                    <Text style={styles.undoText}>Batalkan</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Bottom CTA */}
      {!isPaid ? (
        <View style={styles.bottomWrap}>
          <SolidButton
            title={isPayable ? 'Catat Pembayaran Cicilan' : 'Catat Penerimaan Piutang'}
            variant="primary"
            onPress={openPayModal}
          />
        </View>
      ) : null}

      {/* Payment Keyboard-Safe Modal */}
      <BottomSheetModal
        visible={payOpen && !payDatePickerOpen}
        onClose={() => setPayOpen(false)}
      >
        <Text style={typography.title}>
          {isPayable ? 'Bayar Cicilan / Hutang' : 'Terima Pelunasan Piutang'}
        </Text>
        <Text style={typography.subtext}>
          Sisa belum lunas: {formatRupiah(debt.remaining_amount)}
        </Text>

        <View style={styles.amountInputRow}>
          <Text style={styles.rpPrefix}>Rp</Text>
          <TextInput
            value={parsedAmount > 0 ? formatRupiah(parsedAmount).replace('Rp ', '') : ''}
            onChangeText={(raw) => setAmountInput(raw.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            placeholder="Nominal pembayaran"
            placeholderTextColor={colors.textMuted}
            style={styles.amountInput}
          />
          <Pressable
            onPress={() => setAmountInput(String(debt.remaining_amount))}
            style={styles.fullPayPill}
          >
            <Text style={styles.fullPayText}>Lunasi</Text>
          </Pressable>
        </View>

        <View style={{ gap: spacing.xs }}>
          <Text style={styles.sheetLabel}>
            {isPayable ? 'Potong dari Dompet' : 'Masukkan ke Dompet'}
          </Text>
          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
          >
            {wallets.map((w) => {
              const active = walletId === w.id;
              return (
                <Pressable
                  key={w.id}
                  onPress={() => setWalletId(w.id)}
                  style={[styles.walletChip, active && styles.walletChipActive]}
                >
                  <AppIcon
                    name={w.icon}
                    size={15}
                    color={active ? colors.ctaText : w.color}
                  />
                  <Text
                    style={[
                      styles.walletChipText,
                      active && { color: colors.ctaText },
                    ]}
                  >
                    {w.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <Pressable
          onPress={() => setPayDatePickerOpen(true)}
          style={styles.dateRow}
        >
          <AppIcon name="calendar" size={17} color={colors.textPrimary} />
          <Text style={styles.dateRowText}>
            Tanggal: {formatDateChipLabel(paymentDate)}
          </Text>
          <AppIcon name="chevron_right" size={16} color={colors.textMuted} />
        </Pressable>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Catatan opsional (mis. Cicilan bulan ke-7)"
          placeholderTextColor={colors.textMuted}
          style={styles.noteInput}
        />

        <View style={styles.modalActions}>
          <SolidButton
            title="Batal"
            variant="secondary"
            onPress={() => setPayOpen(false)}
            style={{ flex: 0.9 }}
          />
          <SolidButton
            title="Simpan Pembayaran"
            variant="primary"
            loading={submitting}
            onPress={handleRecordPayment}
            style={{ flex: 1.4 }}
          />
        </View>
      </BottomSheetModal>

      <DatePickerModal
        visible={payDatePickerOpen}
        title="Pilih Tanggal Pembayaran"
        value={paymentDate}
        presetMode="past"
        onClose={() => setPayDatePickerOpen(false)}
        onSelect={(ymd) => {
          if (ymd) setPaymentDate(buildLocalIsoForYmd(ymd, paymentDate));
        }}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  heroCard: {
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: spacing.xs + 2,
    overflow: 'hidden',
    boxShadow: shadows.raised,
  },
  heroRing: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: radius.full,
    backgroundColor: colors.vaultRingOuter,
    top: -48,
    right: -34,
  },
  statusPill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: colors.textOnSolid,
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textOnSolid,
    marginTop: spacing.xs,
  },
  heroPerson: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  heroSubLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
    marginTop: spacing.sm,
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  barFill: {
    height: '100%',
    borderRadius: radius.full,
    backgroundColor: colors.surfaceWhite,
  },
  heroProgressText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
    marginTop: 2,
  },
  dueStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.charcoalPrimary,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
  },
  dueStripTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  dueStripSub: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
  paymentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    boxShadow: shadows.card,
  },
  undoText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.coralRose,
  },
  bottomWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.warmAlabaster,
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
  sheetLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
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
  fullPayPill: {
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  fullPayText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 1,
    boxShadow: shadows.card,
  },
  walletChipActive: {
    backgroundColor: colors.ctaBg,
  },
  walletChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    boxShadow: shadows.card,
  },
  dateRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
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
