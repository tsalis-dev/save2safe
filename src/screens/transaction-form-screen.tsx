import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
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
import { BottomSheetModal } from '@/components/bottom-sheet-modal';
import { DatePickerModal } from '@/components/date-picker-modal';
import { KeyboardSafeView } from '@/components/keyboard-safe-view';
import { PressableScale, SegmentedControl } from '@/components/motion';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Category, Wallet } from '@/db/types';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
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
import {
  getTypography,
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { evaluateCalculatorExpression } from '@/utils/calculator';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import {
  buildLocalIsoForYmd,
  formatDateChipLabel,
  toLocalIsoTimestamp,
} from '@/utils/date-format';
import { createId } from '@/utils/id';

type EntryMode = 'expense' | 'income' | 'transfer';
type AmountInputMethod = 'calculator' | 'keyboard';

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

export function TransactionFormScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { isKeyboardVisible } = useKeyboardHeight();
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

  // Expense / Income amount input state (supports BOTH built-in 4x4 calculator & system keyboard)
  const [expression, setExpression] = useState('');
  const [inputMethod, setInputMethod] = useState<AmountInputMethod>('calculator');
  const [noteFocused, setNoteFocused] = useState(false);
  const amountKeyboardInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const noteInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Transfer amount + admin fee state
  const [transferAmountInput, setTransferAmountInput] = useState('');
  const [transferFeeInput, setTransferFeeInput] = useState('');

  // Shared metadata
  const [walletId, setWalletId] = useState<string>(params.walletId ?? '');
  const [toWalletId, setToWalletId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [editInitialKind, setEditInitialKind] = useState<EntryMode | null>(null);
  const [transactionDate, setTransactionDate] = useState<string>(() => toLocalIsoTimestamp());
  const [note, setNote] = useState('');
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [initialReceiptUri, setInitialReceiptUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Picker modal states
  const [pickerSheet, setPickerSheet] = useState<
    null | 'wallet' | 'toWallet' | 'category' | 'receipt'
  >(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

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
          setEditInitialKind(tx.type);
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

  // Auto-select first matching category when creating or switching Expense <-> Income
  useEffect(() => {
    if (mode === 'transfer') return;
    if (filteredCategories.length === 0) return;
    // Preserve an existing archived category while editing unless the user changes mode
    if (isEditing && editInitialKind === mode && categoryId) return;
    if (!filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [mode, filteredCategories, categoryId, isEditing, editInitialKind]);

  // Ensure toWalletId != walletId in transfer mode
  useEffect(() => {
    if (mode !== 'transfer' || wallets.length < 2) return;
    if (!toWalletId || toWalletId === walletId) {
      const alt = wallets.find((w) => w.id !== walletId);
      if (alt) setToWalletId(alt.id);
    }
  }, [mode, walletId, toWalletId, wallets]);

  // Safe calculator evaluation (never throws inside render, e.g. on "÷ 0")
  const calcState = useMemo<{ value: number; error: string | null }>(() => {
    if (!expression) return { value: 0, error: null };
    try {
      const res = evaluateCalculatorExpression(expression);
      if (res < 0) {
        return { value: 0, error: 'Hasil kalkulator minus' };
      }
      return { value: res, error: null };
    } catch (err) {
      return {
        value: 0,
        error: err instanceof Error ? err.message : 'Ekspresi tidak valid',
      };
    }
  }, [expression]);

  const evaluatedCalc = calcState.value;

  const hasOperatorInExpr = useMemo(
    () => /[+\-×÷*/]/.test(expression),
    [expression]
  );

  const selectedWallet = wallets.find((w) => w.id === walletId) ?? null;
  const selectedToWallet = wallets.find((w) => w.id === toWalletId) ?? null;
  const selectedCategory =
    filteredCategories.find((c) => c.id === categoryId) ??
    categories.find((c) => c.id === categoryId) ??
    null;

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

  const switchToKeyboardMode = () => {
    hapticTap();
    // Collapse any arithmetic expression down to its integer result for clean numeric typing
    if (hasOperatorInExpr && evaluatedCalc > 0) {
      setExpression(String(evaluatedCalc));
    }
    setInputMethod('keyboard');
    setNoteFocused(false);
    setTimeout(() => {
      amountKeyboardInputRef.current?.focus();
    }, 80);
  };

  const switchToCalculatorMode = () => {
    hapticTap();
    Keyboard.dismiss();
    setNoteFocused(false);
    setInputMethod('calculator');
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
    Keyboard.dismiss();
    if (!walletId) {
      Alert.alert('Pilih Dompet', 'Tambahkan atau pilih dompet terlebih dahulu.');
      return;
    }

    if (mode !== 'transfer' && calcState.error) {
      Alert.alert('Periksa Nominal', calcState.error);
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
    Keyboard.dismiss();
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

  // Hide the built-in 4x4 keypad whenever the system keyboard is active or user is typing note/amount
  const showBuiltInKeypad =
    inputMethod === 'calculator' && !noteFocused && !isKeyboardVisible;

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
        rightLabel="Bersihkan nominal"
        onRightPress={mode !== 'transfer' ? () => setExpression('') : undefined}
      />

      {/* 3-Mode Gliding Type Switcher */}
      <View style={styles.switcherWrap}>
        <SegmentedControl
          value={mode}
          onChange={(next) => {
            Keyboard.dismiss();
            setNoteFocused(false);
            setMode(next);
          }}
          options={[
            { key: 'expense', label: 'Pengeluaran' },
            { key: 'income', label: 'Pemasukan' },
            { key: 'transfer', label: 'Transfer' },
          ]}
        />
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
        <KeyboardSafeView>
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
                    onPress={() => {
                      Keyboard.dismiss();
                      setPickerSheet('wallet');
                    }}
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
                    onPress={() => {
                      Keyboard.dismiss();
                      setPickerSheet('toWallet');
                    }}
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

                {/* Solid Cobalt Info Banner */}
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
                    onPress={() => {
                      Keyboard.dismiss();
                      setDatePickerOpen(true);
                    }}
                    style={styles.chip}
                  >
                    <AppIcon name="calendar" size={16} color={colors.textPrimary} />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {formatDateChipLabel(transactionDate)}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      setPickerSheet('receipt');
                    }}
                    style={[styles.chip, receiptUri ? styles.chipReceiptActive : null]}
                  >
                    <AppIcon
                      name="camera"
                      size={16}
                      color={receiptUri ? colors.textOnSolid : colors.textPrimary}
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
        </KeyboardSafeView>
      ) : (
        /* ================= EXPENSE / INCOME + CALCULATOR / KEYBOARD MODE (SCREEN 06) ================= */
        <KeyboardSafeView style={styles.calcContainer}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.calcTopScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Amount Card: supports BOTH built-in 4x4 calculator & native system keyboard */}
            <WhiteCard style={styles.calcDisplayCard}>
              <View style={styles.calcCardHeader}>
                <Text style={typography.caption}>
                  {inputMethod === 'keyboard' ? 'Mode Keyboard HP' : 'Mode Kalkulator'}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    inputMethod === 'keyboard'
                      ? 'Beralih ke kalkulator bawaan'
                      : 'Ketik nominal dengan keyboard HP'
                  }
                  onPress={
                    inputMethod === 'keyboard'
                      ? switchToCalculatorMode
                      : switchToKeyboardMode
                  }
                  style={styles.inputModePill}
                >
                  <AppIcon
                    name={inputMethod === 'keyboard' ? 'calculator' : 'keyboard'}
                    size={14}
                    color={colors.textPrimary}
                  />
                  <Text style={styles.inputModePillText}>
                    {inputMethod === 'keyboard' ? 'Kalkulator' : 'Keyboard HP'}
                  </Text>
                </Pressable>
              </View>

              {calcState.error ? (
                <View style={[styles.exprPill, { backgroundColor: colors.coralRose }]}>
                  <Text style={styles.exprPillText} numberOfLines={1}>
                    {calcState.error}
                  </Text>
                </View>
              ) : hasOperatorInExpr && inputMethod === 'calculator' ? (
                <View style={styles.exprPill}>
                  <Text style={styles.exprPillText} numberOfLines={1}>
                    {formatExpressionDisplay(expression)}
                  </Text>
                </View>
              ) : null}

              {inputMethod === 'keyboard' ? (
                <View style={styles.amountInputRow}>
                  <Text style={styles.displayRp}>Rp</Text>
                  <TextInput
                    ref={amountKeyboardInputRef}
                    value={
                      evaluatedCalc > 0
                        ? formatRupiah(evaluatedCalc).replace('Rp ', '')
                        : ''
                    }
                    onChangeText={(raw) => {
                      const digits = raw.replace(/[^\d]/g, '').slice(0, 14);
                      setExpression(digits);
                    }}
                    keyboardType="number-pad"
                    returnKeyType="next"
                    onSubmitEditing={() => noteInputRef.current?.focus()}
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.keyboardAmountInput}
                  />
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    if (noteFocused || isKeyboardVisible) {
                      Keyboard.dismiss();
                      setNoteFocused(false);
                    } else {
                      switchToKeyboardMode();
                    }
                  }}
                  style={styles.amountDisplayRow}
                >
                  <Text style={styles.displayRp}>Rp</Text>
                  <Text
                    style={styles.displayValue}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatRupiah(evaluatedCalc).replace('Rp ', '')}
                  </Text>
                </Pressable>
              )}
            </WhiteCard>

            {/* 2x2 Quick Selector Chips */}
            <View style={styles.chipsGrid}>
              <View style={styles.chipsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss();
                    setNoteFocused(false);
                    setPickerSheet('wallet');
                  }}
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
                  onPress={() => {
                    Keyboard.dismiss();
                    setNoteFocused(false);
                    setPickerSheet('category');
                  }}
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
                  onPress={() => {
                    Keyboard.dismiss();
                    setNoteFocused(false);
                    setDatePickerOpen(true);
                  }}
                  style={styles.chip}
                >
                  <AppIcon name="calendar" size={16} color={colors.textPrimary} />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {formatDateChipLabel(transactionDate)}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    Keyboard.dismiss();
                    setNoteFocused(false);
                    setPickerSheet('receipt');
                  }}
                  style={[styles.chip, receiptUri ? styles.chipReceiptActive : null]}
                >
                  <AppIcon
                    name="camera"
                    size={16}
                    color={receiptUri ? colors.textOnSolid : colors.textPrimary}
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

            {/* Note Input — automatically collapses built-in keypad so Android IME opens cleanly */}
            <TextInput
              ref={noteInputRef}
              value={note}
              onChangeText={setNote}
              onFocus={() => setNoteFocused(true)}
              onBlur={() => setNoteFocused(false)}
              returnKeyType="done"
              onSubmitEditing={() => {
                Keyboard.dismiss();
                setNoteFocused(false);
              }}
              placeholder="Tambah catatan (mis. Beli beras, sayur, bensin)"
              placeholderTextColor={colors.textMuted}
              style={styles.noteInput}
            />
          </ScrollView>

          {showBuiltInKeypad ? (
            /* Built-in 4x4 Calculator Keypad + Solid CTA */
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
                      <PressableScale
                        key={key}
                        accessibilityRole="button"
                        accessibilityLabel={isDel ? 'Hapus satu karakter' : `Tombol ${displayLabel}`}
                        scaleTo={0.93}
                        haptic="selection"
                        hitSlop={2}
                        onPress={() => handleKeyPress(key)}
                        style={{ flex: 1 }}
                        contentStyle={[
                          styles.keyBtn,
                          isOp && styles.keyBtnOperator,
                          isAdd && styles.keyBtnAdd,
                        ]}
                      >
                        {isDel ? (
                          <AppIcon name="backspace" size={20} color={colors.textPrimary} />
                        ) : (
                          <Text
                            style={[
                              styles.keyText,
                              isOp && styles.keyTextOnSolid,
                              isAdd && { color: colors.textOnSolid },
                              key === '000' && { fontSize: 16 },
                            ]}
                          >
                            {displayLabel}
                          </Text>
                        )}
                      </PressableScale>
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
          ) : (
            /* Slim Action Bar while system keyboard is open */
            <View style={styles.keyboardActionBar}>
              <SolidButton
                title={inputMethod === 'calculator' ? 'Selesai Ketik' : 'Kalkulator'}
                variant="secondary"
                onPress={switchToCalculatorMode}
                style={{ flex: 0.9 }}
              />
              <SolidButton
                title={ctaTitle}
                variant="primary"
                loading={saving}
                onPress={handleSave}
                style={{ flex: 1.5 }}
              />
            </View>
          )}
        </KeyboardSafeView>
      )}

      {/* ================= KEYBOARD-SAFE PICKER MODAL SHEETS ================= */}
      <BottomSheetModal
        visible={pickerSheet !== null}
        onClose={() => setPickerSheet(null)}
      >
        {/* Wallet Picker */}
        {pickerSheet === 'wallet' || pickerSheet === 'toWallet' ? (
          <>
            <Text style={typography.title}>
              {pickerSheet === 'wallet' ? 'Pilih Dompet' : 'Pilih Dompet Tujuan'}
            </Text>
            <View style={{ gap: spacing.sm }}>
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
                      <Text style={[typography.cardTitle, active && { color: colors.ctaText }]}>
                        {w.name}
                      </Text>
                      <Text
                        style={[
                          typography.subtext,
                          active && { color: colors.ctaText, opacity: 0.72 },
                        ]}
                      >
                        {formatRupiah(w.balance)}
                      </Text>
                    </View>
                    {active ? <AppIcon name="check" size={18} color={colors.ctaText} /> : null}
                  </Pressable>
                );
              })}
            </View>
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
            <View style={styles.catGrid}>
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
      </BottomSheetModal>

      {/* Full Interactive Specific Calendar Date Picker */}
      <DatePickerModal
        visible={datePickerOpen}
        title="Pilih Tanggal Transaksi"
        value={transactionDate}
        presetMode="past"
        onClose={() => setDatePickerOpen(false)}
        onSelect={(ymd) => {
          if (ymd) {
            setTransactionDate(buildLocalIsoForYmd(ymd, transactionDate));
          }
        }}
      />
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
    switcherWrap: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.sm,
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
      paddingTop: spacing.md,
      paddingBottom: spacing.lg,
      gap: spacing.sm,
    },
    calcCardHeader: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    inputModePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.warmAlabaster,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md - 2,
      paddingVertical: spacing.xs + 1,
    },
    inputModePillText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.textPrimary,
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
      justifyContent: 'center',
      gap: spacing.xs + 2,
      width: '100%',
      paddingVertical: 2,
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs + 2,
      width: '100%',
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
    keyboardAmountInput: {
      fontSize: 34,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: -0.8,
      fontVariant: ['tabular-nums'],
      minWidth: 120,
      textAlign: 'center',
      paddingVertical: 2,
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
    keyboardActionBar: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
      backgroundColor: colors.warmAlabaster,
    },
    keypadRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    keyBtn: {
      flex: 1,
      height: 52,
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
      backgroundColor: colors.ctaBg,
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
}
