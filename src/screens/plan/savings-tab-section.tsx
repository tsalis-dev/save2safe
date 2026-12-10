import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import {
  AppIcon,
  IconBadge,
  SELECTABLE_GOAL_ICONS,
  type AppIconName,
} from '@/components/app-icon';
import { BottomSheetModal } from '@/components/bottom-sheet-modal';
import { DatePickerModal } from '@/components/date-picker-modal';
import { AnimatedProgressBar, PressableScale } from '@/components/motion';
import { EmptyState, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Wallet } from '@/db/types';
import {
  contributeToSavingsGoal,
  createSavingsGoal,
  deleteSavingsGoal,
  updateSavingsGoal,
  withdrawFromSavingsGoal,
  type SavingsGoalView,
} from '@/services/savings-service';
import {
  getTypography,
  radius,
  shadows,
  spacing,
  WALLET_SOLID_COLORS,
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

interface SavingsTabSectionProps {
  totalSaved: number;
  goals: SavingsGoalView[];
  wallets: Wallet[];
  onRefresh: () => Promise<void>;
  externalCreateTrigger?: number;
}

export function SavingsTabSection({
  totalSaved,
  goals,
  wallets,
  onRefresh,
  externalCreateTrigger = 0,
}: SavingsTabSectionProps) {
  const db = useSQLiteContext();
  const { colors, typography, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);

  // Create / Edit Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoalView | null>(null);
  const [goalName, setGoalName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [targetDate, setTargetDate] = useState<string | null>(null);
  const [targetDatePickerOpen, setTargetDatePickerOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>(colors.forestEmerald);
  const [selectedIcon, setSelectedIcon] = useState<AppIconName>('safe_shield');
  const [linkedWalletId, setLinkedWalletId] = useState<string>('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Deposit / Withdraw Modal
  const [actionGoal, setActionGoal] = useState<SavingsGoalView | null>(null);
  const [actionMode, setActionMode] = useState<'deposit' | 'withdraw'>('deposit');
  const [actionAmountInput, setActionAmountInput] = useState('');
  const [actionWalletId, setActionWalletId] = useState<string>('');
  const [actionDate, setActionDate] = useState<string>(() => toLocalIsoTimestamp());
  const [actionDatePickerOpen, setActionDatePickerOpen] = useState(false);
  const [actionNote, setActionNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const openCreateModal = () => {
    setEditingGoal(null);
    setGoalName('');
    setTargetInput('');
    setTargetDate(null);
    setSelectedColor(colors.forestEmerald);
    setSelectedIcon('safe_shield');
    setLinkedWalletId('');
    setGoalModalOpen(true);
  };

  const prevTrigger = useRef(externalCreateTrigger);
  useEffect(() => {
    if (externalCreateTrigger !== prevTrigger.current) {
      prevTrigger.current = externalCreateTrigger;
      openCreateModal();
    }
  });

  const openEditModal = (goal: SavingsGoalView) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setTargetInput(String(goal.target_amount));
    setTargetDate(goal.target_date);
    setSelectedColor(goal.color);
    setSelectedIcon((goal.icon as AppIconName) || 'safe_shield');
    setLinkedWalletId(goal.linked_wallet_id ?? '');
    setGoalModalOpen(true);
  };

  const openActionModal = (goal: SavingsGoalView, mode: 'deposit' | 'withdraw') => {
    setActionGoal(goal);
    setActionMode(mode);
    setActionAmountInput('');
    setActionNote('');
    setActionDate(toLocalIsoTimestamp());
    const defaultWal =
      wallets.find((w) => w.id !== goal.linked_wallet_id) ?? wallets[0];
    setActionWalletId(defaultWal?.id ?? '');
  };

  const parsedTarget = (() => {
    try {
      return parseRupiahInput(targetInput);
    } catch {
      return 0;
    }
  })();

  const parsedActionAmount = (() => {
    try {
      return parseRupiahInput(actionAmountInput);
    } catch {
      return 0;
    }
  })();

  const handleSaveGoal = async () => {
    if (!goalName.trim()) {
      Alert.alert('Nama Target Wajib Diisi', 'Contoh: Dana Darurat Keluarga, Tabungan Kurban.');
      return;
    }
    if (parsedTarget <= 0) {
      Alert.alert('Nominal Target Wajib Diisi', 'Masukkan nominal target lebih dari Rp 0.');
      return;
    }

    setSavingGoal(true);
    try {
      if (editingGoal) {
        await updateSavingsGoal(db, editingGoal.id, {
          name: goalName.trim(),
          targetAmount: parsedTarget,
          targetDate,
          color: selectedColor,
          icon: selectedIcon,
          linkedWalletId: linkedWalletId || null,
        });
      } else {
        await createSavingsGoal(db, {
          id: createId('goal'),
          name: goalName.trim(),
          targetAmount: parsedTarget,
          targetDate,
          color: selectedColor,
          icon: selectedIcon,
          linkedWalletId: linkedWalletId || null,
        });
      }
      setGoalModalOpen(false);
      await onRefresh();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = (goal: SavingsGoalView) => {
    Alert.alert(
      'Hapus Target Tabungan?',
      `Hapus target "${goal.name}"? Riwayat transaksi dompet yang sudah tercatat tidak akan terhapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteSavingsGoal(db, goal.id);
            setGoalModalOpen(false);
            await onRefresh();
          },
        },
      ]
    );
  };

  const handleConfirmAction = async () => {
    if (!actionGoal) return;
    if (parsedActionAmount <= 0) {
      Alert.alert('Nominal Belum Valid', 'Masukkan nominal lebih dari Rp 0.');
      return;
    }

    setSubmittingAction(true);
    try {
      if (actionMode === 'deposit') {
        await contributeToSavingsGoal(db, {
          entryId: createId('se'),
          transactionId: createId('tx'),
          goalId: actionGoal.id,
          amount: parsedActionAmount,
          sourceWalletId: actionWalletId || null,
          note: actionNote.trim() || null,
          entryDate: actionDate,
        });
      } else {
        await withdrawFromSavingsGoal(db, {
          entryId: createId('se'),
          transactionId: createId('tx'),
          goalId: actionGoal.id,
          amount: parsedActionAmount,
          destinationWalletId: actionWalletId || null,
          note: actionNote.trim() || null,
          entryDate: actionDate,
        });
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      setActionGoal(null);
      await onRefresh();
    } catch (err) {
      Alert.alert('Gagal Memproses', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Build crystal-clear live preview of wallet movement for Deposit / Withdraw
  const actionFlowHint = useMemo(() => {
    if (!actionGoal) return '';
    const chosenWallet = wallets.find((w) => w.id === actionWalletId);
    const linkedWallet = wallets.find((w) => w.id === actionGoal.linked_wallet_id);

    if (!chosenWallet) {
      return 'Hanya memperbarui progres target tabungan tanpa mengubah saldo dompet mana pun.';
    }
    if (linkedWallet) {
      if (linkedWallet.id === chosenWallet.id) {
        return actionMode === 'deposit'
          ? `Dana sudah berada di ${linkedWallet.name}. Progres target bertambah tanpa memotong ulang saldo dompet.`
          : `Progres target berkurang; dana tetap tersedia di dompet ${linkedWallet.name}.`;
      }
      return actionMode === 'deposit'
        ? `Transfer otomatis: ${chosenWallet.name} → ${linkedWallet.name} (+ progres target).`
        : `Transfer otomatis: ${linkedWallet.name} → ${chosenWallet.name} (- progres target).`;
    }
    return actionMode === 'deposit'
      ? `Saldo dompet ${chosenWallet.name} akan dipotong dan dicatat ke target tabungan.`
      : `Dana tabungan akan dikembalikan ke saldo dompet ${chosenWallet.name}.`;
  }, [actionGoal, actionWalletId, actionMode, wallets]);

  return (
    <View style={{ gap: spacing.lg }}>
      {/* Total Savings Summary White Card */}
      <WhiteCard style={styles.totalCard}>
        <Text style={typography.subtext}>
          Total Brankas Tabungan ({goals.length} Target)
        </Text>
        <Text style={styles.totalAmount}>{formatRupiah(totalSaved)}</Text>
      </WhiteCard>

      {/* Vault Goal Cards */}
      {goals.length === 0 ? (
        <EmptyState
          icon="safe_shield"
          iconColor={colors.forestEmerald}
          title="Belum ada target tabungan"
          description="Buat target Dana Darurat Keluarga, Kurban, atau Pendidikan Anak untuk memantau progres tabungan Anda."
          actionLabel="+ Buat Target Pertama"
          onAction={openCreateModal}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {goals.map((goal) => (
            <Pressable
              key={goal.id}
              accessibilityRole="button"
              onPress={() => openEditModal(goal)}
              style={({ pressed }) => [
                styles.goalCard,
                {
                  backgroundColor:
                    isDark && goal.color.toLowerCase() === '#111315'
                      ? '#1E242E'
                      : goal.color,
                },
                pressed && { opacity: 0.93 },
              ]}
            >
              <View pointerEvents="none" style={styles.goalRing} />

              <View style={styles.goalTopRow}>
                <IconBadge icon={goal.icon} backgroundColor={colors.glassWhite} size={42} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.goalName} numberOfLines={1}>
                    {goal.name}
                  </Text>
                  <Text style={styles.goalSub} numberOfLines={1}>
                    {goal.is_completed === 1
                      ? '100% Tercapai! Target Selesai'
                      : `${goal.percent}% tercapai • Kurang ${formatRupiah(goal.remainingAmount, { compact: true })}`}
                  </Text>
                </View>
              </View>

              <View style={styles.goalMidRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalAmount} numberOfLines={1} adjustsFontSizeToFit>
                    {formatRupiah(goal.current_amount)}
                  </Text>
                  <Text style={styles.goalTargetMeta} numberOfLines={1}>
                    Target {formatRupiah(goal.target_amount)}
                    {goal.linked_wallet_name ? ` • ${goal.linked_wallet_name}` : ''}
                    {goal.target_date ? ` • s.d. ${formatShortDateId(goal.target_date)}` : ''}
                  </Text>
                </View>

                <View style={styles.goalBtnRow}>
                  {goal.current_amount > 0 ? (
                    <PressableScale
                      accessibilityRole="button"
                      scaleTo={0.94}
                      onPress={() => openActionModal(goal, 'withdraw')}
                      contentStyle={styles.withdrawPill}
                    >
                      <Text style={styles.withdrawText}>Tarik</Text>
                    </PressableScale>
                  ) : null}
                  <PressableScale
                    accessibilityRole="button"
                    scaleTo={0.94}
                    onPress={() => openActionModal(goal, 'deposit')}
                    contentStyle={styles.depositPill}
                  >
                    <Text style={styles.depositText}>+ Setor</Text>
                  </PressableScale>
                </View>
              </View>

              <AnimatedProgressBar
                percent={Math.min(100, Math.max(goal.percent > 0 ? 4 : 0, goal.percent))}
                fillColor="#FFFFFF"
                trackColor="rgba(255, 255, 255, 0.25)"
                height={8}
              />
            </Pressable>
          ))}
        </View>
      )}

      <SolidButton
        title="+ Tambah Target Tabungan"
        variant="primary"
        onPress={openCreateModal}
      />

      {/* Create / Edit Savings Goal Keyboard-Safe Modal */}
      <BottomSheetModal
        visible={goalModalOpen && !targetDatePickerOpen}
        onClose={() => setGoalModalOpen(false)}
      >
        <Text style={typography.title}>
          {editingGoal ? 'Edit Target Tabungan' : 'Target Tabungan Baru'}
        </Text>

        <TextInput
          value={goalName}
          onChangeText={setGoalName}
          placeholder="Nama target (mis. Dana Darurat Keluarga)"
          placeholderTextColor={colors.textMuted}
          style={styles.textInput}
          maxLength={44}
        />

        <View style={styles.amountInputRow}>
          <Text style={styles.rpPrefix}>Rp</Text>
          <TextInput
            value={parsedTarget > 0 ? formatRupiah(parsedTarget).replace('Rp ', '') : ''}
            onChangeText={(raw) => setTargetInput(raw.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            placeholder="Nominal target (mis. 10.000.000)"
            placeholderTextColor={colors.textMuted}
            style={styles.amountInput}
          />
        </View>

        {/* Optional Specific Target Date */}
        <Pressable
          onPress={() => setTargetDatePickerOpen(true)}
          style={styles.dateSelectorRow}
        >
          <AppIcon name="calendar" size={17} color={colors.indigoAccent} />
          <Text style={styles.dateSelectorText}>
            {targetDate
              ? `Target tanggal: ${formatShortDateId(targetDate)} (${targetDate})`
              : 'Atur target tanggal (opsional)'}
          </Text>
          <AppIcon name="chevron_right" size={16} color={colors.textMuted} />
        </Pressable>

        <Text style={styles.sheetLabel}>Pilih Warna Brankas</Text>
        <View style={styles.swatchGrid}>
          {WALLET_SOLID_COLORS.map((c) => {
            const active = selectedColor.toLowerCase() === c.hex.toLowerCase();
            return (
              <Pressable
                key={c.id}
                onPress={() => setSelectedColor(c.hex)}
                style={[styles.swatch, { backgroundColor: c.hex }]}
              >
                {active ? <AppIcon name="check" size={16} color={colors.textOnSolid} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.sheetLabel}>Pilih Ikon Vektor</Text>
        <View style={styles.iconGrid}>
          {SELECTABLE_GOAL_ICONS.map((ico) => {
            const active = selectedIcon === ico;
            return (
              <Pressable
                key={ico}
                onPress={() => setSelectedIcon(ico)}
                style={[styles.iconChoice, active && { backgroundColor: selectedColor }]}
              >
                <AppIcon
                  name={ico}
                  size={18}
                  color={active ? colors.textOnSolid : colors.textPrimary}
                />
              </Pressable>
            );
          })}
        </View>

        {wallets.length > 0 ? (
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.sheetLabel}>Dompet Tujuan Penyimpanan (Opsional)</Text>
            <Text style={typography.subtext}>
              Jika dihubungkan, setoran dari dompet lain otomatis tercatat sebagai transfer ke dompet tabungan ini.
            </Text>
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
            >
              <Pressable
                onPress={() => setLinkedWalletId('')}
                style={[styles.chipOption, linkedWalletId === '' && styles.chipOptionActive]}
              >
                <Text
                  style={[
                    styles.chipOptionText,
                    linkedWalletId === '' && { color: colors.ctaText },
                  ]}
                >
                  Tanpa Dompet Khusus
                </Text>
              </Pressable>
              {wallets.map((w) => {
                const active = linkedWalletId === w.id;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setLinkedWalletId(w.id)}
                    style={[styles.chipOption, active && styles.chipOptionActive]}
                  >
                    <Text style={[styles.chipOptionText, active && { color: colors.ctaText }]}>
                      {w.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.modalActions}>
          {editingGoal ? (
            <SolidButton
              title="Hapus"
              variant="danger"
              onPress={() => handleDeleteGoal(editingGoal)}
              style={{ flex: 0.85 }}
            />
          ) : (
            <SolidButton
              title="Batal"
              variant="secondary"
              onPress={() => setGoalModalOpen(false)}
              style={{ flex: 0.85 }}
            />
          )}
          <SolidButton
            title="Simpan Target"
            variant="primary"
            loading={savingGoal}
            onPress={handleSaveGoal}
            style={{ flex: 1.4 }}
          />
        </View>
      </BottomSheetModal>

      {/* Deposit / Withdraw Keyboard-Safe Modal */}
      <BottomSheetModal
        visible={actionGoal !== null && !actionDatePickerOpen}
        onClose={() => setActionGoal(null)}
      >
        <Text style={typography.title}>
          {actionMode === 'deposit' ? 'Setor ke Tabungan' : 'Tarik dari Tabungan'}
        </Text>
        <Text style={typography.subtext}>
          {actionGoal?.name} • Terkumpul {formatRupiah(actionGoal?.current_amount ?? 0)}
        </Text>

        <View style={styles.amountInputRow}>
          <Text style={styles.rpPrefix}>Rp</Text>
          <TextInput
            value={
              parsedActionAmount > 0
                ? formatRupiah(parsedActionAmount).replace('Rp ', '')
                : ''
            }
            onChangeText={(raw) => setActionAmountInput(raw.replace(/[^\d]/g, ''))}
            keyboardType="number-pad"
            placeholder="Masukkan nominal"
            placeholderTextColor={colors.textMuted}
            style={styles.amountInput}
          />
        </View>

        {wallets.length > 0 ? (
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.sheetLabel}>
              {actionMode === 'deposit' ? 'Ambil Dana dari Dompet' : 'Kembalikan Dana ke Dompet'}
            </Text>
            <ScrollView
              horizontal
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
            >
              {wallets.map((w) => {
                const active = actionWalletId === w.id;
                const isLinked = w.id === actionGoal?.linked_wallet_id;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setActionWalletId(w.id)}
                    style={[styles.chipOption, active && styles.chipOptionActive]}
                  >
                    <Text style={[styles.chipOptionText, active && { color: colors.ctaText }]}>
                      {w.name}
                      {isLinked ? ' (Terhubung)' : ''}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => setActionWalletId('')}
                style={[styles.chipOption, actionWalletId === '' && styles.chipOptionActive]}
              >
                <Text
                  style={[
                    styles.chipOptionText,
                    actionWalletId === '' && { color: colors.ctaText },
                  ]}
                >
                  Catat Saja (Tanpa Potong Dompet)
                </Text>
              </Pressable>
            </ScrollView>

            {actionFlowHint ? (
              <View style={styles.flowHintBox}>
                <AppIcon name="info" size={15} color={colors.oceanBlue} />
                <Text style={styles.flowHintText}>{actionFlowHint}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={() => setActionDatePickerOpen(true)}
          style={styles.dateSelectorRow}
        >
          <AppIcon name="calendar" size={17} color={colors.textPrimary} />
          <Text style={styles.dateSelectorText}>
            Tanggal: {formatDateChipLabel(actionDate)}
          </Text>
          <AppIcon name="chevron_right" size={16} color={colors.textMuted} />
        </Pressable>

        <TextInput
          value={actionNote}
          onChangeText={setActionNote}
          placeholder="Catatan opsional"
          placeholderTextColor={colors.textMuted}
          style={styles.textInput}
        />

        <View style={styles.modalActions}>
          <SolidButton
            title="Batal"
            variant="secondary"
            onPress={() => setActionGoal(null)}
            style={{ flex: 0.9 }}
          />
          <SolidButton
            title={actionMode === 'deposit' ? 'Simpan Setoran' : 'Konfirmasi Tarik'}
            variant={actionMode === 'deposit' ? 'emerald' : 'primary'}
            loading={submittingAction}
            onPress={handleConfirmAction}
            style={{ flex: 1.4 }}
          />
        </View>
      </BottomSheetModal>

      {/* Date Picker for Goal Target Date */}
      <DatePickerModal
        visible={targetDatePickerOpen}
        title="Pilih Target Tanggal Tabungan"
        value={targetDate}
        presetMode="future"
        allowClear
        clearLabel="Tanpa Target Tanggal"
        onClose={() => setTargetDatePickerOpen(false)}
        onSelect={(ymd) => setTargetDate(ymd)}
      />

      {/* Date Picker for Deposit/Withdraw Entry Date */}
      <DatePickerModal
        visible={actionDatePickerOpen}
        title={actionMode === 'deposit' ? 'Tanggal Setor Tabungan' : 'Tanggal Tarik Tabungan'}
        value={actionDate}
        presetMode="past"
        onClose={() => setActionDatePickerOpen(false)}
        onSelect={(ymd) => {
          if (ymd) setActionDate(buildLocalIsoForYmd(ymd, actionDate));
        }}
      />
    </View>
  );
}

function createStyles(
  colors: AppThemeColors,
  typography: ReturnType<typeof getTypography>
) {
  return StyleSheet.create({
    totalCard: {
      gap: 4,
    },
    totalAmount: {
      ...typography.heroAmount,
      fontSize: 28,
    },
    goalCard: {
      borderRadius: radius.xxl,
      borderCurve: 'continuous',
      padding: spacing.lg + 2,
      gap: spacing.md,
      overflow: 'hidden',
      boxShadow: shadows.raised,
    },
    goalRing: {
      position: 'absolute',
      width: 150,
      height: 150,
      borderRadius: radius.full,
      backgroundColor: colors.vaultRingOuter,
      top: -42,
      right: -32,
    },
    goalTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    goalName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.textOnSolid,
    },
    goalSub: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textOnSolidMuted,
    },
    goalMidRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    goalAmount: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.textOnSolid,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.4,
    },
    goalTargetMeta: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textOnSolidMuted,
      marginTop: 2,
    },
    goalBtnRow: {
      flexDirection: 'row',
      gap: spacing.xs + 2,
    },
    depositPill: {
      backgroundColor: '#FFFFFF',
      borderRadius: radius.full,
      paddingHorizontal: spacing.md + 2,
      paddingVertical: spacing.sm + 1,
    },
    depositText: {
      fontSize: 12,
      fontWeight: '800',
      color: '#111315',
    },
    withdrawPill: {
      backgroundColor: colors.glassWhite,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 1,
    },
    withdrawText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textOnSolid,
    },
    sheetLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    textInput: {
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      fontSize: 15,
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
      fontSize: 19,
      fontWeight: '800',
      color: colors.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    dateSelectorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      boxShadow: shadows.card,
    },
    dateSelectorText: {
      flex: 1,
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    swatchGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    swatch: {
      width: '14.6%',
      height: 36,
      borderRadius: radius.sm + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    iconChoice: {
      width: 42,
      height: 42,
      borderRadius: radius.md,
      backgroundColor: colors.surfaceWhite,
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: shadows.card,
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
    flowHintBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.xs + 2,
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 1,
      marginTop: 2,
    },
    flowHintText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '600',
      lineHeight: 17,
      color: colors.textSecondary,
    },
    modalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
  });
}
