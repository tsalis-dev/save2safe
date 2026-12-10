import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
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
import { AnimatedProgressBar, FadeSlideIn } from '@/components/motion';
import { EmptyState, ScreenHeader, SolidButton } from '@/components/ui-primitives';
import type { Category } from '@/db/types';
import {
  deleteBudget,
  getMonthlyBudgetsSummary,
  upsertBudget,
  type BudgetHealthStatus,
  type BudgetItemSummary,
  type MonthlyBudgetsSummary,
} from '@/services/budget-service';
import { getAppSetting, listCategories } from '@/services/wallet-category-service';
import {
  getTypography,
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { createId } from '@/utils/id';

function buildStatusCaption(item: BudgetItemSummary): string {
  if (item.status === 'overbudget') {
    const over = Math.abs(item.remaining);
    return `${item.percent}% • Overbudget (+${formatRupiah(over, { compact: true }).replace('Rp ', '')})`;
  }
  if (item.status === 'waspada') {
    return `${item.percent}% • Waspada (Sisa ${formatRupiah(item.remaining, { compact: true }).replace('Rp ', '')})`;
  }
  return `${item.percent}% • Aman (Sisa ${formatRupiah(item.remaining, { compact: true }).replace('Rp ', '')})`;
}

export function BudgetsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const STATUS_COLOR: Record<BudgetHealthStatus, string> = {
    aman: colors.forestEmerald,
    waspada: colors.warmOchre,
    overbudget: colors.coralRose,
  };

  const [cycleStartDay, setCycleStartDay] = useState(1);
  const [summary, setSummary] = useState<MonthlyBudgetsSummary | null>(null);
  const [expenseCategories, setExpenseCategories] = useState<Category[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItemSummary | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    const [dayStr, expCats] = await Promise.all([
      getAppSetting(db, 'cycle_start_day'),
      listCategories(db, 'expense', false),
    ]);
    const startDay = Math.min(31, Math.max(1, Number(dayStr) || 1));
    setCycleStartDay(startDay);
    setExpenseCategories(expCats);

    const data = await getMonthlyBudgetsSummary(db, new Date(), startDay);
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

  const openAddModal = () => {
    const existingIds = new Set(summary?.items.map((i) => i.categoryId) ?? []);
    const firstUnused = expenseCategories.find((c) => !existingIds.has(c.id));
    setEditingItem(null);
    setSelectedCategoryId(firstUnused?.id ?? expenseCategories[0]?.id ?? '');
    setLimitInput('');
    setModalOpen(true);
  };

  const openEditModal = (item: BudgetItemSummary) => {
    setEditingItem(item);
    setSelectedCategoryId(item.categoryId);
    setLimitInput(String(item.monthlyLimit));
    setModalOpen(true);
  };

  const parsedLimit = (() => {
    try {
      return parseRupiahInput(limitInput);
    } catch {
      return 0;
    }
  })();

  const handleSave = async () => {
    if (!selectedCategoryId) {
      Alert.alert('Pilih Kategori', 'Pilih kategori pengeluaran terlebih dahulu.');
      return;
    }
    if (parsedLimit <= 0) {
      Alert.alert('Nominal Belum Valid', 'Masukkan batas anggaran bulanan lebih dari Rp 0.');
      return;
    }

    setSaving(true);
    try {
      await upsertBudget(db, {
        id: editingItem?.id ?? createId('bud'),
        categoryId: selectedCategoryId,
        monthlyLimit: parsedLimit,
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: BudgetItemSummary) => {
    Alert.alert(
      'Hapus Pos Budget?',
      `Hapus batas anggaran bulanan untuk kategori "${item.categoryName}"? Transaksi Anda tidak akan terhapus.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            await deleteBudget(db, item.id);
            setModalOpen(false);
            await loadData();
          },
        },
      ]
    );
  };

  const totalPct = summary?.totalPercent ?? 0;
  const heroBarColor =
    totalPct >= 100
      ? colors.coralRose
      : totalPct >= 75
        ? colors.warmOchre
        : colors.indigoAccent;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Pos Budget Bulanan"
        onBack={() => router.back()}
        rightIcon="plus"
        rightLabel="Atur pos budget baru"
        onRightPress={openAddModal}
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
        {/* Solid Charcoal Total Budget Hero (Screen 10) */}
        <FadeSlideIn index={0}>
        <View style={styles.heroCard}>
          <View pointerEvents="none" style={styles.heroRing} />
          <View style={styles.heroTopRow}>
            <Text style={styles.heroCycle} numberOfLines={1}>
              Siklus Bulanan • {summary?.cycle.label ?? ''}
            </Text>
            <Text style={styles.heroPct}>{totalPct}%</Text>
          </View>

          <Text style={styles.heroSpent} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupiah(summary?.totalSpent ?? 0)}
          </Text>
          <Text style={styles.heroLimit}>
            terpakai dari {formatRupiah(summary?.totalLimit ?? 0)}
          </Text>

          <AnimatedProgressBar
            percent={Math.min(100, Math.max(totalPct > 0 ? 4 : 0, totalPct))}
            fillColor={heroBarColor}
            trackColor="rgba(255, 255, 255, 0.16)"
            height={10}
            style={{ marginTop: spacing.sm }}
          />
        </View>
        </FadeSlideIn>

        {/* 2x2 Budget Cards Grid */}
        {!summary || summary.items.length === 0 ? (
          <EmptyState
            icon="grocery"
            iconColor={colors.indigoAccent}
            title="Belum ada pos budget bulanan"
            description="Tetapkan batas anggaran belanja dapur, listrik, atau jajan agar pengeluaran keluarga tetap terkontrol."
            actionLabel="+ Atur Pos Budget Pertama"
            onAction={openAddModal}
          />
        ) : (
          <View style={styles.grid}>
            {summary.items.map((item) => {
              const statusColor = STATUS_COLOR[item.status];
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => openEditModal(item)}
                  style={({ pressed }) => [
                    styles.budgetCard,
                    pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
                  ]}
                >
                  <IconBadge
                    icon={item.categoryIcon}
                    backgroundColor={item.categoryColor}
                    size={40}
                  />
                  <Text style={styles.cardCatName} numberOfLines={1}>
                    {item.categoryName}
                  </Text>
                  <Text style={styles.cardSpent} numberOfLines={1} adjustsFontSizeToFit>
                    {formatRupiah(item.spent)}
                  </Text>
                  <Text style={styles.cardLimit}>
                    dari {formatRupiah(item.monthlyLimit, { compact: true })}
                  </Text>

                  <AnimatedProgressBar
                    percent={Math.min(100, Math.max(item.percent > 0 ? 4 : 0, item.percent))}
                    fillColor={statusColor}
                    height={6}
                    style={{ marginTop: spacing.xs }}
                  />

                  <Text style={[styles.cardStatus, { color: statusColor }]} numberOfLines={1}>
                    {buildStatusCaption(item)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Solid Indigo Flexible Payday Tip Banner (Screen 10) */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.tipBanner, pressed && { opacity: 0.9 }]}
        >
          <View style={styles.tipIcon}>
            <AppIcon name="calendar" size={20} color={colors.textOnSolid} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.tipTitle}>Siklus Gajian Fleksibel</Text>
            <Text style={styles.tipDesc}>
              Budget otomatis reset tiap tanggal {cycleStartDay}. Ketuk untuk ubah ke tgl 25/28 di Pengaturan.
            </Text>
          </View>
        </Pressable>

        <SolidButton
          title="+ Atur Pos Budget Baru"
          variant="primary"
          onPress={openAddModal}
        />
      </ScrollView>

      {/* Add / Edit Budget Modal Sheet */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={typography.title}>
              {editingItem ? `Edit Budget ${editingItem.categoryName}` : 'Atur Pos Budget Baru'}
            </Text>

            {!editingItem ? (
              <View style={{ gap: spacing.xs }}>
                <Text style={styles.sheetLabel}>Pilih Kategori Pengeluaran</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: spacing.sm, paddingVertical: spacing.xs }}
                >
                  {expenseCategories.map((cat) => {
                    const active = cat.id === selectedCategoryId;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => setSelectedCategoryId(cat.id)}
                        style={[
                          styles.catPill,
                          active && { backgroundColor: cat.color },
                        ]}
                      >
                        <AppIcon
                          name={cat.icon}
                          size={15}
                          color={active ? colors.textOnSolid : cat.color}
                        />
                        <Text
                          style={[
                            styles.catPillText,
                            active && { color: colors.textOnSolid },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            <View style={{ gap: spacing.xs }}>
              <Text style={styles.sheetLabel}>Batas Anggaran per Siklus (Rp)</Text>
              <View style={styles.amountInputRow}>
                <Text style={styles.rpPrefix}>Rp</Text>
                <TextInput
                  value={parsedLimit > 0 ? formatRupiah(parsedLimit).replace('Rp ', '') : ''}
                  onChangeText={(raw) => setLimitInput(raw.replace(/[^\d]/g, ''))}
                  keyboardType="number-pad"
                  placeholder="Contoh: 2.500.000"
                  placeholderTextColor={colors.textMuted}
                  style={styles.amountInput}
                  autoFocus
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              {editingItem ? (
                <SolidButton
                  title="Hapus"
                  variant="danger"
                  onPress={() => handleDelete(editingItem)}
                  style={{ flex: 0.85 }}
                />
              ) : (
                <SolidButton
                  title="Batal"
                  variant="secondary"
                  onPress={() => setModalOpen(false)}
                  style={{ flex: 0.85 }}
                />
              )}
              <SolidButton
                title="Simpan Budget"
                variant="primary"
                loading={saving}
                onPress={handleSave}
                style={{ flex: 1.4 }}
              />
            </View>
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
  heroCard: {
    backgroundColor: colors.charcoalPrimary,
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: spacing.xs + 2,
    overflow: 'hidden',
    boxShadow: shadows.raised,
  },
  heroRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    top: -40,
    right: -34,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroCycle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
    flex: 1,
  },
  heroPct: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textOnSolid,
    fontVariant: ['tabular-nums'],
  },
  heroSpent: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
    marginTop: spacing.xs,
  },
  heroLimit: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
  heroBarTrack: {
    height: 10,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  heroBarFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  budgetCard: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    gap: spacing.xs + 1,
    boxShadow: shadows.card,
  },
  cardCatName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  cardSpent: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  cardLimit: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  miniBarTrack: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
    marginTop: spacing.xs,
  },
  miniBarFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  cardStatus: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    boxShadow: shadows.card,
  },
  tipIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  tipDesc: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    color: colors.textOnSolidMuted,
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
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 1,
    boxShadow: shadows.card,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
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
