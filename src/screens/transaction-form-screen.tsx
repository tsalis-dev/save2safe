import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Category, Wallet } from '@/db/types';
import {
  listActiveWallets,
  recordTransaction,
  updateTransaction,
} from '@/services/ledger-service';
import {
  deleteReceiptFile,
  pickReceiptFromCamera,
  pickReceiptFromGallery,
} from '@/services/receipt-service';
import {
  getTransactionDetailById,
  listCategories,
} from '@/services/wallet-category-service';
import { colors, radius, shadows, spacing, typography } from '@/theme';
import { evaluateCalculatorExpression } from '@/utils/calculator';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { formatDateChipLabel, formatShortDateId } from '@/utils/date-format';
import { createId } from '@/utils/id';

type EntryMode = 'expense' | 'income' | 'transfer';

const OPERATORS = new Set(['+', '-', '×', '÷']);

function formatExpressionDisplay(expr: string): string {
  if (!expr) return '';
  return expr
    .replace(/\*/g, '×')
    .replace(/\//g, '÷')
    .replace(/\d+/g, (digits) => {
      const n = Number(digits);
      if (!Number.isFinite(n)) return digits;
      return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    })
    .replace(/([+\-×÷])/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildQuickDates(): { label: string; iso: string }[] {
  const now = new Date();
  const makeShifted = (daysAgo: number) => {
    const d = new Date(now);
    d.setDate(now.getDate() - daysAgo);
    return d.toISOString();
  };
  return [
    { label: `Hari ini (${formatShortDateId(makeShifted(0))})`, iso: makeShifted(0) },
    { label: `Kemarin (${formatShortDateId(makeShifted(1))})`, iso: makeShifted(1) },
    { label: `2 hari lalu (${formatShortDateId(makeShifted(2))})`, iso: makeShifted(2) },
    { label: `3 hari lalu (${formatShortDateId(makeShifted(3))})`, iso: makeShifted(3) },
    { label: `1 minggu lalu (${formatShortDateId(makeShifted(7))})`, iso: makeShifted(7) },
  ];
}

export function TransactionFormScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    walletId?: string;
    editId?: string;
  }>();

  const isEditing = Boolean(params.editId);

  const [mode, setMode] = useState<EntryMode>(
    params.mode === 'income' || params.mode === 'transfer' ? params.mode : 'expense'
  );
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  // Expense / Income calculator state
  const [expression, setExpression] = useState('');

  // Transfer amount + admin fee state
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferFeeInput, setTransferFeeInput] = useState('');

  // Shared metadata
  const [walletId, setWalletId] = useState<string>(params.walletId ?? '');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(() => new Date().toISOString());
  const [note, setNote] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [initialReceiptUri, setInitialReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Picker modal states
  const [pickerSheet, setPickerSheet] = useState<
    null | 'wallet' | 'toWallet' | 'category' | 'date' | 'receipt'
  >(null);

  const loadReferenceData = useCallback(async () => {
    const [activeWallets, allCategories] = await Promise.all([
      listActiveWallets(db),
      listCategories(db, undefined, false),
    ]);
    setWallets(activeWallets);
    setCategories(allCategories);

    if (!isEditing) {
      setWalletId((prev) => {
        if (prev && activeWallets.some((w) => w.id === prev)) return prev;
        if (params.walletId && activeWallets.some((w) => w.id === params.walletId)) {
          return params.walletId;
        }
        return activeWallets[0]?.id ?? '';
      });
      setToWalletId((prev) => {
        if (prev && activeWallets.some((w) => w.id === prev)) return prev;
        return activeWallets[1]?.id ?? '';
      });
    }
  }, [db, isEditing, params.walletId]);

  useFocusEffect(
    useCallback(() => {
      loadReferenceData().catch(() => {});
    }, [loadReferenceData])
  );

  // Load existing transaction if editing
  useEffect(() => {
    if (!params.editId) return;
    let mounted = true;
    getTransactionDetailById(db, params.editId)
      .then((tx) => {
        if (!mounted || !tx) return;
        if (tx.type === 'expense' || tx.type === 'income' || tx.type === 'transfer') {
          setMode(tx.type);
        }
        setWalletId(tx.wallet_id);
        setToWalletId(tx.to_wallet_id ?? '');
        setCategoryId(tx.category_id ?? '');
        setTransactionDate(tx.transaction_date);
        setNote(tx.note ?? '');
        setReceiptUri(tx.receipt_uri);
        setInitialReceiptUri(tx.receipt_uri);
        if (tx.type === 'transfer') {
          setTransferAmountInput(String(tx.amount));
          setTransferFeeInput(tx.transfer_fee > 0 ? String(tx.transfer_fee) : '');
        } else {
          setExpression(String(tx.amount));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [db, params.editId]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.kind === (mode === 'income' ? 'income' : 'expense')),
    [categories, mode]
  );

  // Auto-select first category of matching kind when switching Expense <-> Income
  useEffect(() => {
    if (mode === 'transfer') return;
    if (filteredCategories.length === 0) return;
    if (!filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [mode, filteredCategories, categoryId]);

  // Ensure toWalletId != walletId in transfer mode
  useEffect(() => {
    if (mode !== 'transfer' || wallets.length < 2) return;
    if (!toWalletId || toWalletId === walletId) {
      const alt = wallets.find((w) => w.id !== walletId);
      if (alt) setToWalletId(alt.id);
    }
  }, [mode, walletId, toWalletId, wallets]);

  const evaluatedCalc = useMemo(() => {
    if (!expression) return 0;
    const res = evaluateCalculatorExpression(expression);
    return res !== null && res >= 0 ? res : 0;
  }, [expression]);

  const hasOperatorInExpr = useMemo(
    () => /[+\-×÷*/]/.test(expression),
    [expression]
  );

  const selectedWallet = wallets.find((w) => w.id === walletId) ?? null;
  const selectedToWallet = wallets.find((w) => w.id === toWalletId) ?? null;
  const selectedCategory = filteredCategories.find((c) => c.id === categoryId) ?? null;

  const parsedTransferAmount = (() => {
    try {
      return parseRupiahInput(transferAmountInput);
    } catch {
      return 0;
    }
  })();

  const parsedTransferFee = (() => {
    try {
      return parseRupiahInput(transferFeeInput);
    } catch {
      return 0;
    }
  })();

  const hapticTap = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleKeyPress = (key: string) => {
    hapticTap();
    if (key === 'DEL') {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    if (OPERATORS.has(key)) {
      setExpression((prev) => {
        if (!prev) return '';
        const last = prev[prev.length - 1];
        if (OPERATORS.has(last)) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      });
      return;
    }
    if (key === '000') {
      setExpression((prev) => {
        if (!prev) return '';
        const last = prev[prev.length - 1];
        if (OPERATORS.has(last)) return prev;
        if (prev.length >= 22) return prev;
        return prev + '000';
      });
      return;
    }
    // Digit 0-9
    setExpression((prev) => {
      if (prev.length >= 24) return prev;
      if (prev === '0') return key;
      return prev + key;
    });
  };

  const handlePickReceipt = async (source: 'camera' | 'gallery') => {
    setPickerSheet(null);
    try {
      const saved =
        source === 'camera'
          ? await pickReceiptFromCamera()
          : await pickReceiptFromGallery();
      if (!saved) return;

      // Clean up a previously newly-picked unsaved receipt before replacing
      if (receiptUri && receiptUri !== initialReceiptUri) {
        deleteReceiptFile(receiptUri);
      }
      setReceiptUri(saved.uri);
    } catch (err) {
      Alert.alert(
        'Gagal Melampirkan Struk',
        err instanceof Error ? err.message : 'Tidak dapat mengakses foto.'
      );
    }
  };

  const handleRemoveReceipt = () => {
    if (receiptUri && receiptUri !== initialReceiptUri) {
      deleteReceiptFile(receiptUri);
    }
    setReceiptUri(null);
    setPickerSheet(null);
  };

  const handleSwapWallets = () => {
    hapticTap();
    if (!walletId || !toWalletId) return;
    const prevFrom = walletId;
    setWalletId(toWalletId);
    setToWalletId(prevFrom);
  };

  const handleSave = async () => {
    if (!walletId) {
      Alert.alert('Pilih Dompet', 'Tambahkan atau pilih dompet terlebih dahulu.');
      return;
    }

    const amount = mode === 'transfer' ? parsedTransferAmount : evaluatedCalc;
    if (amount <= 0) {
      Alert.alert('Nominal Belum Diisi', 'Masukkan nominal lebih dari Rp 0 terlebih dahulu.');
      return;
    }

    if (mode === 'transfer') {
      if (!toWalletId) {
        Alert.alert('Pilih Dompet Tujuan', 'Buat minimal 2 dompet untuk melakukan transfer.');
        return;
      }
      if (toWalletId === walletId) {
        Alert.alert('Dompet Sama', 'Dompet asal dan tujuan transfer harus berbeda.');
        return;
      }
    }

    setSaving(true);
    try {
      if (isEditing && params.editId) {
        await updateTransaction(db, params.editId, {
          type: mode,
          amount,
          transferFee: mode === 'transfer' ? parsedTransferFee : 0,
          walletId,
          toWalletId: mode === 'transfer' ? toWalletId : null,
          categoryId: mode === 'transfer' ? null : (categoryId || null),
          note: note.trim() || null,
          receiptUri,
          transactionDate,
        });
        // If receipt was replaced or removed during edit, delete the old file cleanly
        if (initialReceiptUri && initialReceiptUri !== receiptUri) {
          deleteReceiptFile(initialReceiptUri);
        }
      } else {
        await recordTransaction(db, {
          id: createId('tx'),
          type: mode,
          amount,
          transferFee: mode === 'transfer' ? parsedTransferFee : 0,
          walletId,
          toWalletId: mode === 'transfer' ? toWalletId : null,
          categoryId: mode === 'transfer' ? null : (categoryId || null),
          note: note.trim() || null,
          receiptUri,
          transactionDate,
        });
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      router.back();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    // Prevent orphaned newly-picked receipt if user cancels before saving
    if (receiptUri && receiptUri !== initialReceiptUri) {
      deleteReceiptFile(receiptUri);
    }
    router.back();
  };

  const ctaTitle = isEditing
    ? 'Simpan Perubahan'
    : mode === 'expense'
      ? 'Simpan Pengeluaran'
      : mode === 'income'
        ? 'Simpan Pemasukan'
        : 'Konfirmasi Transfer';

  const quickDates = useMemo(() => buildQuickDates(), []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title={
          isEditing
            ? 'Edit Transaksi'
            : mode === 'transfer'
              ? 'Transfer Dompet'
              : 'Catat Transaksi'
        }
        onBack={handleClose}
        rightText={mode !== 'transfer' ? 'C' : undefined}
        rightLabel="Bersihkan kalkulator"
        onRightPress={mode !== 'transfer' ? () => setExpression('') : undefined}
      />

      {/* 3-Mode Type Switcher */}
      <View style={styles.switcherWrap}>
        <View style={styles.switcher}>
          {(
            [
              { key: 'expense', label: 'Pengeluaran' },
              { key: 'income', label: 'Pemasukan' },
              { key: 'transfer', label: 'Transfer' },
            ] as const
          ).map((item) => {
            const active = mode === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  hapticTap();
                  setMode(item.key);
                }}
                style={[styles.switchPill, active && styles.switchPillActive]}
              >
                <Text style={[styles.switchText, active && styles.switchTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {wallets.length === 0 ? (
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            icon="wallet"
            iconColor={colors.indigoAccent}
            title="Belum ada dompet"
            description="Buat dompet pertama Anda dulu (misalnya Tunai atau Rekening Bank) sebelum mencatat transaksi."
            actionLabel="+ Buat Dompet Sekarang"
            onAction={() => router.push('/wallet/form')}
          />
        </View>
      ) : mode === 'transfer' ? (
        /* ================= TRANSFER ANTAR-DOMPET MODE (SCREEN 07) ================= */
        <ScrollView
          contentContainerStyle={styles.transferScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {wallets.length < 2 ? (
            <EmptyState
              icon="transfer"
              iconColor={colors.oceanBlue}
              title="Butuh minimal 2 dompet"
              description="Tambahkan dompet kedua untuk memindahkan saldo antar-dompet."
              actionLabel="+ Tambah Dompet Kedua"
              onAction={() => router.push('/wallet/form')}
            />
          ) : (
            <>
              {/* Wallet Pair with Swap Button */}
              <View style={styles.walletPairWrap}>
                <Pressable
                  onPress={() => setPickerSheet('wallet')}
                  style={styles.transferWalletCard}
                >
                  <IconBadge
                    icon={selectedWallet?.icon ?? 'bank'}
                    backgroundColor={selectedWallet?.color ?? colors.oceanBlue}
                    size={42}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={typography.caption}>Dari Dompet</Text>
                    <Text style={typography.cardTitle} numberOfLines={1}>
                      {selectedWallet?.name ?? 'Pilih Dompet'}
                    </Text>
                  </View>
                  <Text style={styles.walletSmallBal}>
                    {formatRupiah(selectedWallet?.balance ?? 0)}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tukar dompet asal dan tujuan"
                  onPress={handleSwapWallets}
                  style={({ pressed }) => [
                    styles.swapCircle,
                    pressed && { transform: [{ scale: 0.92 }] },
                  ]}
                >
                  <AppIcon name="swap_vertical" size={18} color={colors.textOnSolid} />
                </Pressable>

                <Pressable
                  onPress={() => setPickerSheet('toWallet')}
                  style={styles.transferWalletCard}
                >
                  <IconBadge
                    icon={selectedToWallet?.icon ?? 'wallet'}
                    backgroundColor={selectedToWallet?.color ?? colors.indigoAccent}
                    size={42}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={typography.caption}>Ke Dompet Tujuan</Text>
                    <Text style={typography.cardTitle} numberOfLines={1}>
                      {selectedToWallet?.name ?? 'Pilih Dompet'}
                    </Text>
                  </View>
                  <Text style={styles.walletSmallBal}>
                    {formatRupiah(selectedToWallet?.balance ?? 0)}
                  </Text>
                </Pressable>
              </View>

              {/* Nominal Transfer & Optional Admin Fee Card */}
              <WhiteCard style={{ gap: spacing.md }}>
                <View style={{ gap: spacing.xs }}>
                  <Text style={typography.subtext}>Nominal Transfer</Text>
                  <View style={styles.inlineAmountRow}>
                    <Text style={styles.transferRp}>Rp</Text>
                    <TextInput
                      value={
                        parsedTransferAmount > 0
                          ? formatRupiah(parsedTransferAmount).replace('Rp ', '')
                          : ''
                      }
                      onChangeText={(raw) => setTransferAmountInput(raw.replace(/[^\d]/g, ''))}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      style={styles.transferAmountInput}
                    />
                  </View>
                </View>

                <View style={styles.dividerLine} />

                <View style={styles.feeRow}>
                  <Text style={typography.body}>Biaya Admin (Opsional)</Text>
                  <View style={styles.feePill}>
                    <Text style={styles.feeRp}>Rp</Text>
                    <TextInput
                      value={
                        parsedTransferFee > 0
                          ? formatRupiah(parsedTransferFee).replace('Rp ', '')
                          : ''
                      }
                      onChangeText={(raw) => setTransferFeeInput(raw.replace(/[^\d]/g, ''))}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={colors.textMuted}
                      style={styles.feeInput}
                    />
                  </View>
                </View>
              </WhiteCard>

              {/* Solid Cobalt Info Banner (No outline, pure solid V3.3) */}
              <View style={styles.transferInfoBanner}>
                <AppIcon name="info" size={18} color={colors.textOnSolid} />
                <Text style={styles.transferInfoText}>
                  Transfer tidak dihitung sebagai pengeluaran bulanan.
                  {parsedTransferFee > 0
                    ? ` Hanya biaya admin ${formatRupiah(parsedTransferFee)} yang masuk catatan biaya.`
                    : ' Jika ada biaya admin bank, nilainya akan dicatat sebagai biaya.'}
                </Text>
              </View>

              {/* Date + Receipt chips */}
              <View style={styles.chipsRow}>
                <Pressable
                  onPress={() => setPickerSheet('date')}
                  style={styles.chip}
                >
                  <AppIcon name="calendar" size={16} color={colors.charcoalPrimary} />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {formatDateChipLabel(transactionDate)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setPickerSheet('receipt')}
                  style={[styles.chip, receiptUri ? styles.chipReceiptActive : null]}
                >
                  <AppIcon
                    name="camera"
                    size={16}
                    color={receiptUri ? colors.textOnSolid : colors.charcoalPrimary}
                  />
                  <Text
                    style={[styles.chipText, receiptUri ? { color: colors.textOnSolid } : null]}
                    numberOfLines={1}
                  >
                    {receiptUri ? 'Foto Struk (1)' : 'Foto Struk'}
                  </Text>
                </Pressable>
              </View>

              {/* Note */}
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Catatan transfer (opsional)"
                placeholderTextColor={colors.textMuted}
                style={styles.noteInput}
              />

              <SolidButton
                title={ctaTitle}
                variant="primary"
                loading={saving}
                onPress={handleSave}
              />
            </>
          )}
        </ScrollView>
      ) : (
        /* ================= EXPENSE / INCOME + CALCULATOR MODE (SCREEN 06) ================= */
        <View style={styles.calcContainer}>
          <ScrollView
            contentContainerStyle={styles.calcTopScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Calculator Display Card */}
            <WhiteCard style={styles.calcDisplayCard}>
              {hasOperatorInExpr ? (
                <View style={styles.exprPill}>
                  <Text style={styles.exprPillText} numberOfLines={1}>
                    {formatExpressionDisplay(expression)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.amountDisplayRow}>
                <Text style={styles.displayRp}>Rp</Text>
                <Text
                  style={styles.displayValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatRupiah(evaluatedCalc).replace('Rp ', '')}
                </Text>
              </View>
            </WhiteCard>

            {/* 2x2 Quick Selector Chips */}
            <View style={styles.chipsGrid}>
              <View style={styles.chipsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPickerSheet('wallet')}
                  style={styles.chip}
                >
                  <AppIcon
                    name={selectedWallet?.icon ?? 'wallet'}
                    size={16}
                    color={selectedWallet?.color ?? colors.indigoAccent}
                  />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {selectedWallet?.name ?? 'Pilih Dompet'}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPickerSheet('category')}
                  style={styles.chip}
                >
                  <AppIcon
                    name={selectedCategory?.icon ?? 'grocery'}
                    size={16}
                    color={selectedCategory?.color ?? colors.indigoAccent}
                  />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {selectedCategory?.name ?? 'Pilih Kategori'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.chipsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPickerSheet('date')}
                  style={styles.chip}
                >
                  <AppIcon name="calendar" size={16} color={colors.charcoalPrimary} />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {formatDateChipLabel(transactionDate)}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPickerSheet('receipt')}
                  style={[styles.chip, receiptUri ? styles.chipReceiptActive : null]}
                >
                  <AppIcon
                    name="camera"
                    size={16}
                    color={receiptUri ? colors.textOnSolid : colors.charcoalPrimary}
                  />
                  <Text
                    style={[styles.chipText, receiptUri ? { color: colors.textOnSolid } : null]}
                    numberOfLines={1}
                  >
                    {receiptUri ? 'Foto Struk (1)' : 'Foto Struk'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Note Input */}
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Tambah catatan (mis. Beli beras, sayur, bensin)"
              placeholderTextColor={colors.textMuted}
              style={styles.noteInput}
            />
          </ScrollView>

          {/* Built-in 4x4 Calculator Keypad + Solid CTA */}
          <View style={styles.keypadArea}>
            {[
              ['7', '8', '9', '÷'],
              ['4', '5', '6', '×'],
              ['1', '2', '3', '-'],
              ['000', '0', 'DEL', '+'],
            ].map((row, rowIdx) => (
              <View key={rowIdx} style={styles.keypadRow}>
                {row.map((key) => {
                  const isAdd = key === '+';
                  const isOp = OPERATORS.has(key);
                  const isDel = key === 'DEL';
                  const displayLabel = key === '-' ? '−' : key;

                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      accessibilityLabel={isDel ? 'Hapus satu karakter' : `Tombol ${displayLabel}`}
                      onPress={() => handleKeyPress(key)}
                      style={({ pressed }) => [
                        styles.keyBtn,
                        isOp && styles.keyBtnOperator,
                        isAdd && styles.keyBtnAdd,
                        pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] },
                      ]}
                    >
                      {isDel ? (
                        <AppIcon name="backspace" size={20} color={colors.charcoalPrimary} />
                      ) : (
                        <Text
                          style={[
                            styles.keyText,
                            isOp && styles.keyTextOnSolid,
                            key === '000' && { fontSize: 16 },
                          ]}
                        >
                          {displayLabel}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <SolidButton
              title={ctaTitle}
              variant="primary"
              loading={saving}
              onPress={handleSave}
              style={{ marginTop: spacing.xs }}
            />
          </View>
        </View>
      )}

      {/* ================= PICKER MODAL SHEETS ================= */}
      <Modal
        visible={pickerSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerSheet(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerSheet(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />

            {/* Wallet Picker */}
            {pickerSheet === 'wallet' || pickerSheet === 'toWallet' ? (
              <>
                <Text style={typography.title}>
                  {pickerSheet === 'wallet' ? 'Pilih Dompet' : 'Pilih Dompet Tujuan'}
                </Text>
                <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: spacing.sm }}>
                  {wallets.map((w) => {
                    const active =
                      pickerSheet === 'wallet' ? w.id === walletId : w.id === toWalletId;
                    return (
                      <Pressable
                        key={w.id}
                        onPress={() => {
                          if (pickerSheet === 'wallet') setWalletId(w.id);
                          else setToWalletId(w.id);
                          setPickerSheet(null);
                        }}
                        style={[styles.pickerRow, active && styles.pickerRowActive]}
                      >
                        <IconBadge icon={w.icon} backgroundColor={w.color} size={38} />
                        <View style={{ flex: 1 }}>
                          <Text style={[typography.cardTitle, active && { color: colors.textOnSolid }]}>
                            {w.name}
                          </Text>
                          <Text style={[typography.subtext, active && { color: colors.textOnSolidMuted }]}>
                            {formatRupiah(w.balance)}
                          </Text>
                        </View>
                        {active ? <AppIcon name="check" size={18} color={colors.textOnSolid} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            {/* Category Picker */}
            {pickerSheet === 'category' ? (
              <>
                <View style={styles.sheetTitleRow}>
                  <Text style={typography.title}>Pilih Kategori</Text>
                  <Pressable
                    onPress={() => {
                      setPickerSheet(null);
                      router.push('/categories');
                    }}
                  >
                    <Text style={styles.manageLink}>Kelola ›</Text>
                  </Pressable>
                </View>
                <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={styles.catGrid}>
                  {filteredCategories.map((cat) => {
                    const active = cat.id === categoryId;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setCategoryId(cat.id);
                          setPickerSheet(null);
                        }}
                        style={[
                          styles.catTile,
                          active && { backgroundColor: cat.color },
                        ]}
                      >
                        <IconBadge
                          icon={cat.icon}
                          backgroundColor={active ? colors.glassWhite : cat.color}
                          size={38}
                        />
                        <Text
                          style={[styles.catTileText, active && { color: colors.textOnSolid }]}
                          numberOfLines={2}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            {/* Date Picker */}
            {pickerSheet === 'date' ? (
              <>
                <Text style={typography.title}>Pilih Tanggal Transaksi</Text>
                <View style={{ gap: spacing.sm }}>
                  {quickDates.map((d) => (
                    <Pressable
                      key={d.label}
                      onPress={() => {
                        setTransactionDate(d.iso);
                        setPickerSheet(null);
                      }}
                      style={styles.pickerRow}
                    >
                      <AppIcon name="calendar" size={18} color={colors.charcoalPrimary} />
                      <Text style={[typography.cardTitle, { flex: 1 }]}>{d.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {/* Receipt Attachment Sheet */}
            {pickerSheet === 'receipt' ? (
              <>
                <Text style={typography.title}>Lampiran Foto Struk</Text>
                <Text style={typography.subtext}>
                  Foto otomatis dikompresi (maks. 1080px) dan disimpan lokal di HP.
                </Text>

                {receiptUri ? (
                  <View style={styles.receiptPreviewWrap}>
                    <Image
                      source={{ uri: receiptUri }}
                      style={styles.receiptThumb}
                      contentFit="cover"
                    />
                  </View>
                ) : null}

                <View style={{ gap: spacing.sm }}>
                  <SolidButton
                    title="Ambil Foto dari Kamera"
                    icon="camera"
                    variant="primary"
                    onPress={() => handlePickReceipt('camera')}
                  />
                  <SolidButton
                    title="Pilih dari Galeri HP"
                    icon="receipt"
                    variant="indigo"
                    onPress={() => handlePickReceipt('gallery')}
                  />
                  {receiptUri ? (
                    <SolidButton
                      title="Hapus Lampiran Struk"
                      icon="trash"
                      variant="danger"
                      onPress={handleRemoveReceipt}
                    />
                  ) : null}
                </View>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  switchTextActive: {
    color: colors.textOnSolid,
  },
  calcContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  calcTopScroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  calcDisplayCard: {
    alignItems: 'center',
    paddingVertical: spacing.lg + 2,
    gap: spacing.sm,
  },
  exprPill: {
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.xs + 1,
  },
  exprPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  amountDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs + 2,
  },
  displayRp: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textMuted,
  },
  displayValue: {
    fontSize: 38,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  chipsGrid: {
    gap: spacing.sm,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    boxShadow: shadows.card,
  },
  chipReceiptActive: {
    backgroundColor: colors.forestEmerald,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  noteInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  keypadArea: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  keyBtn: {
    flex: 1,
    height: 54,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  keyBtnOperator: {
    backgroundColor: colors.charcoalPrimary,
  },
  keyBtnAdd: {
    backgroundColor: colors.indigoAccent,
  },
  keyText: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  keyTextOnSolid: {
    fontSize: 22,
    color: colors.textOnSolid,
  },
  transferScroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  walletPairWrap: {
    gap: spacing.sm,
    position: 'relative',
  },
  transferWalletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    boxShadow: shadows.card,
  },
  walletSmallBal: {
    ...typography.amount,
    fontSize: 13,
    color: colors.textSecondary,
  },
  swapCircle: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.charcoalPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    boxShadow: shadows.raised,
  },
  inlineAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  transferRp: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textMuted,
  },
  transferAmountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: 2,
  },
  dividerLine: {
    height: 1,
    backgroundColor: colors.divider,
  },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  feePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.warmAlabaster,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    minWidth: 112,
  },
  feeRp: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
  },
  feeInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  transferInfoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    backgroundColor: colors.oceanBlue,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
  },
  transferInfoText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    color: colors.textOnSolid,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 21, 0.45)',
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
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manageLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.indigoAccent,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    padding: spacing.md,
    boxShadow: shadows.card,
  },
  pickerRowActive: {
    backgroundColor: colors.charcoalPrimary,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  catTile: {
    width: '31%',
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: spacing.xs + 2,
    boxShadow: shadows.card,
  },
  catTileText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  receiptPreviewWrap: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceWhite,
  },
  receiptThumb: {
    width: '100%',
    height: 180,
  },
});
