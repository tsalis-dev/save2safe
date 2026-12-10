import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { IconBadge } from '@/components/app-icon';
import { AnimatedProgressBar } from '@/components/motion';
import { EmptyState, SolidButton } from '@/components/ui-primitives';
import type { DebtKind, Wallet } from '@/db/types';
import { createDebt, type DebtsOverview } from '@/services/debt-service';
import { scheduleDebtDueNotification } from '@/services/notification-service';
import {
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { formatShortDateId, toLocalDateKey } from '@/utils/date-format';
import { createId } from '@/utils/id';

function buildDuePreset(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return toLocalDateKey(d.toISOString());
}

interface DebtsTabSectionProps {
  overview: DebtsOverview;
  wallets: Wallet[];
  onRefresh: () => Promise<void>;
}

export function DebtsTabSection({
  overview,
  wallets,
  onRefresh,
}: DebtsTabSectionProps) {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  // Create Debt / Receivable modal
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<DebtKind>('payable');
  const [personName, setPersonName] = useState('');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [dueDate, setDueDate] = useState<string>('');
  const [note, setNote] = useState('');
  const [linkInitialWallet, setLinkInitialWallet] = useState(false);
  const [initialWalletId, setInitialWalletId] = useState<string>(wallets[0]?.id ?? '');
  const [saving, setSaving] = useState(false);

  const openCreateModal = () => {
    setKind('payable');
    setPersonName('');
    setTitle('');
    setAmountInput('');
    setDueDate(buildDuePreset(30));
    setNote('');
    setLinkInitialWallet(false);
    setInitialWalletId(wallets[0]?.id ?? '');
    setModalOpen(true);
  };

  const parsedAmount = (() => {
    try {
      return parseRupiahInput(amountInput);
    } catch {
      return 0;
    }
  })();

  const handleCreate = async () => {
    if (!personName.trim() || !title.trim()) {
      Alert.alert('Lengkapi Data', 'Masukkan nama pihak/orang dan judul catatan.');
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Nominal Wajib Diisi', 'Masukkan nominal total lebih dari Rp 0.');
      return;
    }

    setSaving(true);
    try {
      const created = await createDebt(db, {
        id: createId('debt'),
        kind,
        personName: personName.trim(),
        title: title.trim(),
        totalAmount: parsedAmount,
        dueDate: dueDate || null,
        note: note.trim() || null,
        initialWalletId: linkInitialWallet && initialWalletId ? initialWalletId : null,
        initialTransactionId: linkInitialWallet ? createId('tx') : undefined,
      });

      await scheduleDebtDueNotification(created);
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      {/* Solid Summary Row (Warm Terracotta Payable + Forest Emerald Receivable — Screen 14) */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: colors.warmTerracotta }]}>
          <Text style={styles.summaryLabel}>Hutang & Cicilan Saya</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiah(overview.totalPayableRemaining)}
          </Text>
          <Text style={styles.summarySub}>{overview.payableCount} kewajiban aktif</Text>
        </View>

        <View style={[styles.summaryCard, { backgroundColor: colors.forestEmerald }]}>
          <Text style={styles.summaryLabel}>Piutang (Orang Pinjam)</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiah(overview.totalReceivableRemaining)}
          </Text>
          <Text style={styles.summarySub}>{overview.receivableCount} catatan berjalan</Text>
        </View>
      </View>

      {/* Ongoing Debts & Receivables */}
      <Text style={typography.sectionTitle}>
        Catatan Berjalan ({overview.ongoingDebts.length})
      </Text>

      {overview.ongoingDebts.length === 0 ? (
        <EmptyState
          icon="debt"
          iconColor={colors.warmTerracotta}
          title="Tidak ada hutang/piutang berjalan"
          description="Catat cicilan, pinjaman keluarga, atau piutang agar jatuh tempo dan sisa pelunasan selalu terpantau."
          actionLabel="+ Catat Hutang / Piutang"
          onAction={openCreateModal}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {overview.ongoingDebts.map((item) => {
            const isPayable = item.kind === 'payable';
            const accent = isPayable ? colors.warmTerracotta : colors.forestEmerald;

            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/debt/[id]', params: { id: item.id } })
                }
                style={({ pressed }) => [styles.debtCard, pressed && { opacity: 0.9 }]}
              >
                <View style={styles.debtTopRow}>
                  <IconBadge
                    icon={isPayable ? 'debt' : 'income'}
                    backgroundColor={accent}
                    size={42}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={typography.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={typography.subtext} numberOfLines={1}>
                      {item.person_name} • Sisa {formatRupiah(item.remaining_amount)}
                      {item.due_date ? ` • ${formatShortDateId(item.due_date)}` : ''}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.actionPill,
                      {
                        backgroundColor: isPayable
                          ? colors.ctaBg
                          : colors.forestEmerald,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionPillText,
                        { color: isPayable ? colors.ctaText : colors.textOnSolid },
                      ]}
                    >
                      {isPayable ? 'Bayar' : 'Terima'}
                    </Text>
                  </View>
                </View>

                <AnimatedProgressBar
                  percent={Math.min(100, Math.max(item.progressPercent > 0 ? 4 : 0, item.progressPercent))}
                  fillColor={accent}
                  height={7}
                />

                <Text style={typography.subtext}>
                  {item.progressPercent}% terbayar ({formatRupiah(item.paidAmount, { compact: true })} dari{' '}
                  {formatRupiah(item.total_amount, { compact: true })})
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Paid / Completed Debts */}
      {overview.paidDebts.length > 0 ? (
        <View style={{ gap: spacing.sm + 2 }}>
          <Text style={typography.sectionTitle}>
            Sudah Lunas ({overview.paidDebts.length})
          </Text>
          {overview.paidDebts.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({ pathname: '/debt/[id]', params: { id: item.id } })
              }
              style={styles.paidRow}
            >
              <IconBadge icon="check" backgroundColor={colors.forestEmerald} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={typography.cardTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={typography.subtext} numberOfLines={1}>
                  {item.person_name} • {item.kind === 'payable' ? 'Hutang Lunas' : 'Piutang Lunas'}
                </Text>
              </View>
              <Text style={[typography.amount, { color: colors.forestEmerald }]}>
                {formatRupiah(item.total_amount)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <SolidButton
        title="+ Catat Hutang / Piutang Baru"
        variant="primary"
        onPress={openCreateModal}
      />

      {/* Create Debt / Receivable Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={typography.title}>Catat Hutang / Piutang</Text>

            <View style={styles.kindSwitcher}>
              {(
                [
                  { key: 'payable', label: 'Hutang / Cicilan Saya' },
                  { key: 'receivable', label: 'Piutang (Orang Pinjam)' },
                ] as const
              ).map((tab) => {
                const active = kind === tab.key;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setKind(tab.key)}
                    style={[styles.kindPill, active && styles.kindPillActive]}
                  >
                    <Text style={[styles.kindText, active && styles.kindTextActive]}>
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={personName}
              onChangeText={setPersonName}
              placeholder={
                kind === 'payable'
                  ? 'Nama pihak/pemberi (mis. Leasing, Kakak)'
                  : 'Nama peminjam (mis. Mas Andi)'
              }
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
            />

            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                kind === 'payable'
                  ? 'Judul (mis. Cicilan Motor, Renovasi)'
                  : 'Judul (mis. Pinjaman Modal Usaha)'
              }
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
            />

            <View style={styles.amountInputRow}>
              <Text style={styles.rpPrefix}>Rp</Text>
              <TextInput
                value={parsedAmount > 0 ? formatRupiah(parsedAmount).replace('Rp ', '') : ''}
                onChangeText={(raw) => setAmountInput(raw.replace(/[^\d]/g, ''))}
                keyboardType="number-pad"
                placeholder="Total nominal"
                placeholderTextColor={colors.textMuted}
                style={styles.amountInput}
              />
            </View>

            {/* Quick Due Date Presets */}
            <View style={{ gap: spacing.xs }}>
              <Text style={styles.sheetLabel}>Jatuh Tempo (Pengingat Lokal Otomatis)</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.sm }}
              >
                {[
                  { label: '7 hari lagi', val: buildDuePreset(7) },
                  { label: '14 hari lagi', val: buildDuePreset(14) },
                  { label: '30 hari lagi', val: buildDuePreset(30) },
                  { label: '90 hari lagi', val: buildDuePreset(90) },
                  { label: 'Tanpa tenggat', val: '' },
                ].map((opt) => {
                  const active = dueDate === opt.val;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setDueDate(opt.val)}
                      style={[styles.chipOption, active && styles.chipOptionActive]}
                    >
                      <Text style={[styles.chipOptionText, active && { color: colors.ctaText }]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {wallets.length > 0 ? (
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={typography.cardTitle}>Catat dana awal ke dompet</Text>
                  <Text style={typography.subtext}>
                    {kind === 'payable'
                      ? 'Aktifkan jika uang pinjaman baru masuk ke dompet sekarang'
                      : 'Aktifkan jika uang baru dipinjamkan dari dompet sekarang'}
                  </Text>
                </View>
                <Switch
                  value={linkInitialWallet}
                  onValueChange={setLinkInitialWallet}
                  trackColor={{ false: colors.surfaceMuted, true: colors.forestEmerald }}
                  thumbColor={colors.surfaceWhite}
                />
              </View>
            ) : null}

            {linkInitialWallet && wallets.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.sm }}
              >
                {wallets.map((w) => {
                  const active = initialWalletId === w.id;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => setInitialWalletId(w.id)}
                      style={[styles.chipOption, active && styles.chipOptionActive]}
                    >
                      <Text style={[styles.chipOptionText, active && { color: colors.ctaText }]}>
                        {w.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={styles.modalActions}>
              <SolidButton
                title="Batal"
                variant="secondary"
                onPress={() => setModalOpen(false)}
                style={{ flex: 0.9 }}
              />
              <SolidButton
                title="Simpan Catatan"
                variant="primary"
                loading={saving}
                onPress={handleCreate}
                style={{ flex: 1.4 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  summaryCard: {
    flex: 1,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: 4,
    boxShadow: shadows.raised,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  summaryAmount: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  summarySub: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
    marginTop: 2,
  },
  debtCard: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md - 2,
    boxShadow: shadows.card,
  },
  debtTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionPill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  progressTrack: {
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  paidRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    padding: spacing.md + 2,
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
    gap: spacing.sm + 4,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.divider,
    alignSelf: 'center',
  },
  kindSwitcher: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    padding: spacing.xs,
    boxShadow: shadows.card,
  },
  kindPill: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    alignItems: 'center',
  },
  kindPillActive: {
    backgroundColor: colors.ctaBg,
  },
  kindText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  kindTextActive: {
    color: colors.ctaText,
  },
  textInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md - 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 1,
    boxShadow: shadows.card,
  },
  rpPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textMuted,
  },
  amountInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sheetLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  chipOption: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    boxShadow: shadows.card,
  },
  chipOptionActive: {
    backgroundColor: colors.ctaBg,
  },
  chipOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    padding: spacing.md,
    boxShadow: shadows.card,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
}
