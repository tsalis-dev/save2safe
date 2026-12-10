import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Category, RecurringFrequency, Wallet } from '@/db/types';
import { listActiveWallets } from '@/services/ledger-service';
import {
  cancelRecurringNotification,
  scheduleRecurringNotification,
} from '@/services/notification-service';
import {
  createRecurringTemplate,
  deleteRecurringTemplate,
  FREQUENCY_LABELS,
  getRecurringTemplateById,
  updateRecurringTemplate,
  type RecurringType,
} from '@/services/recurring-service';
import { listCategories } from '@/services/wallet-category-service';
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

const FREQUENCIES: readonly RecurringFrequency[] = ['weekly', 'monthly', 'yearly', 'daily'];
const DAYS_1_TO_31 = Array.from({ length: 31 }, (_, i) => i + 1);

function buildNextDateForDay(dayOfMonth: number): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const maxThisMonth = new Date(y, m + 1, 0).getDate();
  const clamped = Math.min(dayOfMonth, maxThisMonth);
  const candidate = new Date(y, m, clamped);
  if (candidate.getTime() < new Date(y, m, now.getDate()).getTime()) {
    const maxNext = new Date(y, m + 2, 0).getDate();
    return toLocalDateKey(new Date(y, m + 1, Math.min(dayOfMonth, maxNext)).toISOString());
  }
  return toLocalDateKey(candidate.toISOString());
}

export function RecurringFormScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = Boolean(id);

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [type, setType] = useState<RecurringType>('expense');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [walletId, setWalletId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [dayOfMonth, setDayOfMonth] = useState<number>(() => new Date().getDate());
  const [nextDueDate, setNextDueDate] = useState<string>(() =>
    toLocalDateKey(new Date().toISOString())
  );
  const [autoRecord, setAutoRecord] = useState(false); // Default: Konfirmasi 1-Klik!
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const [picker, setPicker] = useState<null | 'wallet' | 'category' | 'day'>(null);

  const loadRefs = useCallback(async () => {
    const [wals, cats] = await Promise.all([
      listActiveWallets(db),
      listCategories(db, undefined, false),
    ]);
    setWallets(wals);
    setCategories(cats);
    if (!isEditing) {
      setWalletId((prev) => prev || wals[0]?.id || '');
    }
  }, [db, isEditing]);

  useFocusEffect(
    useCallback(() => {
      loadRefs().catch(() => {});
    }, [loadRefs])
  );

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    getRecurringTemplateById(db, id)
      .then((row) => {
        if (!mounted || !row) return;
        setTitle(row.title);
        setType(row.type);
        setAmountInput(String(row.amount));
        setWalletId(row.wallet_id);
        setCategoryId(row.category_id);
        setFrequency(row.frequency);
        setDayOfMonth(row.day_of_month ?? Number(row.next_due_date.slice(8, 10)));
        setNextDueDate(row.next_due_date);
        setAutoRecord(row.auto_record === 1);
        setReminderEnabled(row.reminder_days_before > 0);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [db, id]);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.kind === type),
    [categories, type]
  );

  useEffect(() => {
    if (matchingCategories.length === 0) return;
    if (!matchingCategories.some((c) => c.id === categoryId)) {
      setCategoryId(matchingCategories[0].id);
    }
  }, [matchingCategories, categoryId]);

  const parsedAmount = (() => {
    try {
      return parseRupiahInput(amountInput);
    } catch {
      return 0;
    }
  })();

  const selectedWallet = wallets.find((w) => w.id === walletId);
  const selectedCategory = matchingCategories.find((c) => c.id === categoryId);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Nama Wajib Diisi', 'Masukkan nama tagihan atau pemasukan rutin.');
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Nominal Wajib Diisi', 'Masukkan estimasi nominal lebih dari Rp 0.');
      return;
    }
    if (!walletId || !categoryId) {
      Alert.alert('Lengkapi Data', 'Pastikan dompet dan kategori telah dipilih.');
      return;
    }

    setSaving(true);
    try {
      const reminderDays = reminderEnabled ? 1 : 0;
      const saved =
        isEditing && id
          ? await updateRecurringTemplate(db, id, {
              title: title.trim(),
              type,
              amount: parsedAmount,
              walletId,
              categoryId,
              frequency,
              dayOfMonth: frequency === 'monthly' || frequency === 'yearly' ? dayOfMonth : null,
              autoRecord,
              nextDueDate,
              reminderDaysBefore: reminderDays,
            })
          : await createRecurringTemplate(db, {
              id: createId('rec'),
              title: title.trim(),
              type,
              amount: parsedAmount,
              walletId,
              categoryId,
              frequency,
              dayOfMonth: frequency === 'monthly' || frequency === 'yearly' ? dayOfMonth : null,
              autoRecord,
              nextDueDate,
              reminderDaysBefore: reminderDays,
            });

      if (reminderEnabled) {
        await scheduleRecurringNotification(saved);
      } else {
        await cancelRecurringNotification(saved.id);
      }

      router.back();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!id) return;
    Alert.alert(
      'Hapus Jadwal Rutin?',
      'Jadwal ini akan berhenti mengingatkan. Transaksi lama yang sudah tercatat tidak akan terhapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await cancelRecurringNotification(id);
            await deleteRecurringTemplate(db, id);
            router.back();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title={isEditing ? 'Edit Jadwal Rutin' : 'Tambah Jadwal Rutin'}
        onBack={() => router.back()}
      />

      {wallets.length === 0 ? (
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            icon="wallet"
            iconColor={colors.indigoAccent}
            title="Buat dompet dulu"
            description="Jadwal rutin membutuhkan dompet sumber/tujuan sebelum dapat disimpan."
            actionLabel="+ Tambah Dompet"
            onAction={() => router.push('/wallet/form')}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Type Switcher */}
            <View style={styles.switcher}>
              {(
                [
                  { key: 'expense', label: 'Tagihan / Pengeluaran' },
                  { key: 'income', label: 'Pemasukan Rutin' },
                ] as const
              ).map((item) => {
                const active = type === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setType(item.key)}
                    style={[styles.switchPill, active && styles.switchPillActive]}
                  >
                    <Text style={[styles.switchText, active && styles.switchTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Nama Tagihan */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nama Tagihan / Pemasukan Rutin</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Contoh: Tagihan Listrik PLN, WiFi IndiHome, Gaji"
                placeholderTextColor={colors.textMuted}
                style={styles.textInput}
                maxLength={50}
              />
            </View>

            {/* Estimasi Nominal & Dompet + Kategori */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Estimasi Nominal & Dompet</Text>
              <View style={styles.pairRow}>
                <View style={styles.amountPill}>
                  <Text style={styles.rpPrefix}>Rp</Text>
                  <TextInput
                    value={parsedAmount > 0 ? formatRupiah(parsedAmount).replace('Rp ', '') : ''}
                    onChangeText={(raw) => setAmountInput(raw.replace(/[^\d]/g, ''))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={colors.textMuted}
                    style={styles.amountInput}
                  />
                </View>

                <Pressable
                  onPress={() => setPicker('wallet')}
                  style={styles.selectorPill}
                >
                  <AppIcon
                    name={selectedWallet?.icon ?? 'bank'}
                    size={16}
                    color={selectedWallet?.color ?? colors.oceanBlue}
                  />
                  <Text style={styles.selectorText} numberOfLines={1}>
                    {selectedWallet?.name ?? 'Dompet'}
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => setPicker('category')}
                style={styles.fullSelector}
              >
                <IconBadge
                  icon={selectedCategory?.icon ?? 'receipt'}
                  backgroundColor={selectedCategory?.color ?? colors.indigoAccent}
                  size={34}
                />
                <Text style={[typography.cardTitle, { flex: 1 }]}>
                  {selectedCategory?.name ?? 'Pilih Kategori'}
                </Text>
                <AppIcon name="chevron_right" size={18} color={colors.textMuted} />
              </Pressable>
            </View>

            {/* Frekuensi Pengulangan */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Frekuensi Pengulangan & Tanggal</Text>
              <View style={styles.freqRow}>
                {FREQUENCIES.map((freq) => {
                  const active = frequency === freq;
                  return (
                    <Pressable
                      key={freq}
                      onPress={() => setFrequency(freq)}
                      style={[styles.freqChip, active && styles.freqChipActive]}
                    >
                      <Text style={[styles.freqText, active && styles.freqTextActive]}>
                        {FREQUENCY_LABELS[freq]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={() => setPicker('day')}
                style={styles.dateBadgeBanner}
              >
                <AppIcon name="calendar" size={17} color={colors.textOnSolid} />
                <Text style={styles.dateBadgeText}>
                  Jatuh tempo berikutnya: {formatShortDateId(nextDueDate)} (Tgl {dayOfMonth}) — Ketuk ubah tanggal
                </Text>
              </Pressable>
            </View>

            {/* Mode Pemrosesan Jatuh Tempo (Screen 12) */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Mode Pemrosesan Jatuh Tempo</Text>

              <Pressable
                onPress={() => setAutoRecord(false)}
                style={[styles.modeCard, !autoRecord && styles.modeCardActive]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.modeTitle, !autoRecord && { color: colors.textOnSolid }]}>
                    Notifikasi + Konfirmasi 1-Klik (Default)
                  </Text>
                  <Text style={[styles.modeSub, !autoRecord && { color: colors.textOnSolidMuted }]}>
                    Aman untuk tagihan listrik/air yang nominalnya bisa berubah tiap bulan.
                  </Text>
                </View>
                {!autoRecord ? (
                  <View style={styles.checkBadge}>
                    <AppIcon name="check" size={15} color="#111315" strokeWidth={2.6} />
                  </View>
                ) : null}
              </Pressable>

              <Pressable
                onPress={() => setAutoRecord(true)}
                style={[styles.modeCard, autoRecord && styles.modeCardActive]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.modeTitle, autoRecord && { color: colors.textOnSolid }]}>
                    Catat Otomatis ke Saldo Dompet
                  </Text>
                  <Text style={[styles.modeSub, autoRecord && { color: colors.textOnSolidMuted }]}>
                    Cocok untuk tagihan tetap (WiFi/Gaji). Otomatis memotong/menambah saldo.
                  </Text>
                </View>
                {autoRecord ? (
                  <View style={styles.checkBadge}>
                    <AppIcon name="check" size={15} color="#111315" strokeWidth={2.6} />
                  </View>
                ) : null}
              </Pressable>
            </View>

            {/* Pengingat Notifikasi Lokal (H-1) */}
            <WhiteCard style={styles.reminderCard}>
              <IconBadge icon="bell" backgroundColor={colors.indigoAccent} size={38} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={typography.cardTitle}>Pengingat Notifikasi Lokal (H-1)</Text>
                <Text style={typography.subtext}>
                  Notifikasi jam 08:00 tanpa butuh internet
                </Text>
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={setReminderEnabled}
                trackColor={{ false: colors.surfaceMuted, true: colors.forestEmerald }}
                thumbColor={colors.surfaceWhite}
              />
            </WhiteCard>

            <SolidButton
              title={isEditing ? 'Simpan Perubahan' : 'Simpan Jadwal Rutin'}
              variant="primary"
              loading={saving}
              onPress={handleSave}
            />

            {isEditing ? (
              <SolidButton
                title="Hapus Jadwal Rutin"
                variant="danger"
                icon="trash"
                onPress={handleDelete}
              />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Picker Modals */}
      <Modal
        visible={picker !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPicker(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setPicker(null)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />

            {picker === 'wallet' ? (
              <>
                <Text style={typography.title}>Pilih Dompet</Text>
                <View style={{ gap: spacing.sm }}>
                  {wallets.map((w) => {
                    const active = w.id === walletId;
                    return (
                      <Pressable
                        key={w.id}
                        onPress={() => {
                          setWalletId(w.id);
                          setPicker(null);
                        }}
                        style={[styles.pickerRow, active && styles.pickerRowActive]}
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
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {picker === 'category' ? (
              <>
                <Text style={typography.title}>Pilih Kategori</Text>
                <ScrollView style={{ maxHeight: 340 }} contentContainerStyle={{ gap: spacing.sm }}>
                  {matchingCategories.map((c) => {
                    const active = c.id === categoryId;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => {
                          setCategoryId(c.id);
                          setPicker(null);
                        }}
                        style={[styles.pickerRow, active && styles.pickerRowActive]}
                      >
                        <IconBadge icon={c.icon} backgroundColor={c.color} size={36} />
                        <Text
                          style={[
                            typography.cardTitle,
                            { flex: 1 },
                            active && { color: colors.ctaText },
                          ]}
                        >
                          {c.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}

            {picker === 'day' ? (
              <>
                <Text style={typography.title}>Pilih Tanggal Jatuh Tempo (1–31)</Text>
                <View style={styles.dayGrid}>
                  {DAYS_1_TO_31.map((d) => {
                    const active = dayOfMonth === d;
                    return (
                      <Pressable
                        key={d}
                        onPress={() => {
                          setDayOfMonth(d);
                          setNextDueDate(buildNextDateForDay(d));
                          setPicker(null);
                        }}
                        style={[styles.dayCell, active && styles.dayCellActive]}
                      >
                        <Text style={[styles.dayText, active && styles.dayTextActive]}>
                          {d}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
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
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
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
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    alignItems: 'center',
  },
  switchPillActive: {
    backgroundColor: colors.ctaBg,
  },
  switchText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  switchTextActive: {
    color: colors.ctaText,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  textInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  pairRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  amountPill: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    boxShadow: shadows.card,
  },
  rpPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  amountInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  selectorPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    boxShadow: shadows.card,
  },
  selectorText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  fullSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    boxShadow: shadows.card,
  },
  freqRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  freqChip: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    boxShadow: shadows.card,
  },
  freqChipActive: {
    backgroundColor: colors.ctaBg,
  },
  freqText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  freqTextActive: {
    color: colors.ctaText,
  },
  dateBadgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
  },
  dateBadgeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textOnSolid,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    boxShadow: shadows.card,
  },
  modeCardActive: {
    backgroundColor: colors.charcoalPrimary,
  },
  modeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  modeSub: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    color: colors.textMuted,
  },
  checkBadge: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  dayCell: {
    width: '12.6%',
    aspectRatio: 1,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  dayCellActive: {
    backgroundColor: colors.indigoAccent,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  dayTextActive: {
    color: colors.textOnSolid,
    fontWeight: '800',
  },
});
}
