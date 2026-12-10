import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { FadeSlideIn, PressableScale, SegmentedControl } from '@/components/motion';
import { ScreenHeader, SolidButton } from '@/components/ui-primitives';
import { evaluateBackupReminder } from '@/services/backup-archive';
import {
  createAndShareBackup,
  pickAndRestoreBackup,
} from '@/services/backup-service';
import {
  getAppSetting,
  setAppSetting,
} from '@/services/wallet-category-service';
import {
  radius,
  shadows,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { getCycleRange } from '@/utils/cycle-date';

const DAYS_1_TO_31 = Array.from({ length: 31 }, (_, i) => i + 1);
const REMINDER_OPTIONS = [7, 14, 30] as const;

interface LocalStats {
  walletCount: number;
  categoryCount: number;
  txCount: number;
  receiptCount: number;
}

export function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography, mode, setMode } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [cycleStartDay, setCycleStartDay] = useState(1);
  const [draftDay, setDraftDay] = useState(1);
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [reminderDays, setReminderDays] = useState(7);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [stats, setStats] = useState<LocalStats>({
    walletCount: 0,
    categoryCount: 0,
    txCount: 0,
    receiptCount: 0,
  });

  const loadData = useCallback(async () => {
    const [dayStr, lastBackup, remDaysStr, walRow, catRow, txRow, rcpRow] = await Promise.all([
      getAppSetting(db, 'cycle_start_day'),
      getAppSetting(db, 'last_backup_at'),
      getAppSetting(db, 'backup_reminder_days'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM wallets WHERE is_archived = 0'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM categories WHERE is_archived = 0'),
      db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM transactions'),
      db.getFirstAsync<{ c: number }>(
        "SELECT COUNT(*) AS c FROM transactions WHERE receipt_uri IS NOT NULL AND receipt_uri != ''"
      ),
    ]);

    const parsed = Math.min(31, Math.max(1, Number(dayStr) || 1));
    setCycleStartDay(parsed);
    setDraftDay(parsed);
    setLastBackupAt(lastBackup);
    setReminderDays(remDaysStr !== null ? Math.max(0, Number(remDaysStr) || 0) : 7);
    setStats({
      walletCount: walRow?.c ?? 0,
      categoryCount: catRow?.c ?? 0,
      txCount: txRow?.c ?? 0,
      receiptCount: rcpRow?.c ?? 0,
    });
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData])
  );

  const currentRange = getCycleRange(new Date(), cycleStartDay);
  const previewRange = getCycleRange(new Date(), draftDay);
  const reminderInfo = evaluateBackupReminder(lastBackupAt, reminderDays, stats.txCount);

  const handleSaveCycleDay = async () => {
    await setAppSetting(db, 'cycle_start_day', String(draftDay));
    setCycleStartDay(draftDay);
    setCycleModalOpen(false);
  };

  const handleToggleBackupReminder = async (enabled: boolean) => {
    const nextDays = enabled ? (reminderDays > 0 ? reminderDays : 7) : 0;
    setReminderDays(nextDays);
    await setAppSetting(db, 'backup_reminder_days', String(nextDays));
  };

  const handleCycleReminderInterval = async () => {
    const currentIdx = REMINDER_OPTIONS.indexOf(
      reminderDays as (typeof REMINDER_OPTIONS)[number]
    );
    const nextDays = REMINDER_OPTIONS[(currentIdx + 1) % REMINDER_OPTIONS.length];
    setReminderDays(nextDays);
    await setAppSetting(db, 'backup_reminder_days', String(nextDays));
  };

  const handleCreateBackup = async () => {
    setBackingUp(true);
    try {
      const res = await createAndShareBackup(db);
      await loadData();
      const kb = Math.max(1, Math.round(res.sizeBytes / 1024));
      if (!res.shared) {
        Alert.alert(
          'Backup Berhasil Dibuat',
          `File ${res.fileName} (${kb} KB, ${res.receiptCount} foto struk) siap disimpan.`
        );
      }
    } catch (err) {
      Alert.alert(
        'Gagal Membuat Backup',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat file .zip.'
      );
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreBackup = () => {
    Alert.alert(
      'Restore Data dari Backup (.zip)?',
      'Data dompet, transaksi, budget, tagihan, tabungan, hutang, dan foto struk saat ini akan diganti dengan isi file backup. Aplikasi akan memvalidasi keutuhan file terlebih dahulu sebelum menimpa data.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Pilih File .zip',
          onPress: async () => {
            setRestoring(true);
            try {
              const res = await pickAndRestoreBackup(db);
              if (!res) return;
              await loadData();
              Alert.alert(
                'Restore Berhasil!',
                `Berhasil memulihkan ${res.walletCount} dompet, ${res.transactionCount} transaksi, dan ${res.receiptCount} foto struk.`
              );
            } catch (err) {
              Alert.alert(
                'Restore Dibatalkan',
                err instanceof Error
                  ? err.message
                  : 'File backup tidak valid atau rusak. Data Anda tetap aman.'
              );
            } finally {
              setRestoring(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Pengaturan & Backup" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Solid Indigo Backup Hero Card (Screen 16 — 100% Live .zip Backup & Restore) */}
        <FadeSlideIn index={0}>
        <View style={styles.backupHero}>
          <View style={styles.backupTop}>
            <IconBadge icon="backup" backgroundColor={colors.glassWhite} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.backupTitle}>Backup & Restore Lokal (.zip)</Text>
              <Text style={styles.backupSub}>
                {reminderInfo.statusLabel} • {stats.txCount} transaksi & {stats.receiptCount} struk
              </Text>
            </View>
          </View>

          <View style={styles.backupActions}>
            <PressableScale
              disabled={backingUp || restoring}
              scaleTo={0.96}
              onPress={handleCreateBackup}
              style={{ flex: 1 }}
              contentStyle={[
                styles.backupBtnWhite,
                (backingUp || restoring) && { opacity: 0.6 },
              ]}
            >
              {backingUp ? (
                <ActivityIndicator size="small" color="#111315" />
              ) : (
                <Text style={styles.backupBtnWhiteText}>Buat Backup (.zip)</Text>
              )}
            </PressableScale>
            <PressableScale
              disabled={backingUp || restoring}
              scaleTo={0.96}
              onPress={handleRestoreBackup}
              style={{ flex: 1 }}
              contentStyle={[
                styles.backupBtnGlass,
                (backingUp || restoring) && { opacity: 0.6 },
              ]}
            >
              {restoring ? (
                <ActivityIndicator size="small" color={colors.textOnSolid} />
              ) : (
                <Text style={styles.backupBtnGlassText}>Restore .zip</Text>
              )}
            </PressableScale>
          </View>

          <View style={styles.backupReminderRow}>
            <Pressable
              disabled={reminderDays === 0}
              onPress={handleCycleReminderInterval}
              style={{ flex: 1 }}
            >
              <Text style={styles.backupReminderText}>
                {reminderDays > 0
                  ? `Pengingat backup berkala (Tiap ${reminderDays} hari) • Ketuk ubah`
                  : 'Pengingat backup berkala nonaktif'}
              </Text>
            </Pressable>
            <Switch
              value={reminderDays > 0}
              onValueChange={handleToggleBackupReminder}
              trackColor={{ false: 'rgba(255,255,255,0.25)', true: colors.forestEmerald }}
              thumbColor={colors.surfaceWhite}
            />
          </View>
        </View>
        </FadeSlideIn>

        <Text style={typography.sectionTitle}>Tampilan Aplikasi</Text>

        {/* Light / Dark / System Theme Selector */}
        <View style={styles.themeCard}>
          <View style={styles.themeTopRow}>
            <IconBadge icon="eye" backgroundColor={colors.charcoalPrimary} size={38} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={typography.cardTitle}>Mode Tema (Terang / Gelap)</Text>
              <Text style={typography.subtext}>
                {mode === 'system'
                  ? 'Mengikuti tampilan sistem HP Anda'
                  : mode === 'dark'
                    ? 'Mode Gelap Obsidian aktif'
                    : 'Mode Terang Warm Alabaster aktif'}
              </Text>
            </View>
          </View>
          <SegmentedControl
            value={mode}
            onChange={(next) => {
              setMode(next).catch(() => {});
            }}
            options={[
              { key: 'system', label: 'Otomatis' },
              { key: 'light', label: 'Terang' },
              { key: 'dark', label: 'Gelap' },
            ]}
          />
        </View>

        <Text style={typography.sectionTitle}>Preferensi Keuangan</Text>

        {/* Flexible Payday Cycle Setting Row */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setDraftDay(cycleStartDay);
            setCycleModalOpen(true);
          }}
          style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.85 }]}
        >
          <IconBadge icon="calendar" backgroundColor={colors.indigoAccent} size={42} />
          <View style={styles.settingCenter}>
            <Text style={typography.cardTitle}>Tanggal Awal Siklus Bulanan</Text>
            <Text style={typography.subtext} numberOfLines={1}>
              Aktif: {currentRange.label}
            </Text>
          </View>
          <View style={styles.settingRight}>
            <Text style={styles.cycleTag}>Tgl {cycleStartDay}</Text>
            <AppIcon name="chevron_right" size={18} color={colors.indigoAccent} />
          </View>
        </Pressable>

        {/* Manage Categories */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/categories')}
          style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.85 }]}
        >
          <IconBadge icon="grocery" backgroundColor={colors.forestEmerald} size={42} />
          <View style={styles.settingCenter}>
            <Text style={typography.cardTitle}>
              Kelola Kategori ({stats.categoryCount} Aktif)
            </Text>
            <Text style={typography.subtext}>
              Ubah nama, warna solid & ikon SVG kategori
            </Text>
          </View>
          <AppIcon name="chevron_right" size={18} color={colors.textMuted} />
        </Pressable>

        {/* Manage Wallets */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/(tabs)/wallets')}
          style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.85 }]}
        >
          <IconBadge icon="wallet" backgroundColor={colors.oceanBlue} size={42} />
          <View style={styles.settingCenter}>
            <Text style={typography.cardTitle}>
              Kelola Dompet ({stats.walletCount} Aktif)
            </Text>
            <Text style={typography.subtext}>
              Tambah dompet, penyesuaian saldo & arsip
            </Text>
          </View>
          <AppIcon name="chevron_right" size={18} color={colors.textMuted} />
        </Pressable>

        {/* Local Receipt Storage Info */}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/transactions')}
          style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.85 }]}
        >
          <IconBadge icon="camera" backgroundColor={colors.warmTerracotta} size={42} />
          <View style={styles.settingCenter}>
            <Text style={typography.cardTitle}>Penyimpanan Foto Struk Lokal</Text>
            <Text style={typography.subtext}>
              {stats.receiptCount} foto terkompresi (otomatis terhapus saat transaksi dihapus)
            </Text>
          </View>
          <AppIcon name="chevron_right" size={18} color={colors.textMuted} />
        </Pressable>

        {/* Offline Privacy Guarantee Card */}
        <View style={styles.offlineBanner}>
          <View style={styles.offlineIcon}>
            <AppIcon name="safe_shield" size={20} color={colors.textOnSolid} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.offlineTitle}>save2safe v1.0 • 100% Lokal / Offline</Text>
            <Text style={styles.offlineSub}>
              Seluruh data keuangan & foto struk tersimpan aman di memori HP tanpa server.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Payday Cycle Start Day (1..31) Selector Modal */}
      <Modal
        visible={cycleModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCycleModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCycleModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={typography.title}>Tanggal Awal Siklus Bulanan</Text>
            <Text style={typography.subtext}>
              Sesuaikan dengan tanggal gajian (misal tgl 1, 25, atau 28). Semua laporan arus kas & budget akan mengikuti siklus ini.
            </Text>

            {/* Live Preview Pill */}
            <View style={styles.previewBanner}>
              <Text style={styles.previewLabel}>Pratinjau Siklus Berjalan:</Text>
              <Text style={styles.previewValue}>{previewRange.label}</Text>
            </View>

            {/* 1..31 Grid */}
            <View style={styles.dayGrid}>
              {DAYS_1_TO_31.map((day) => {
                const active = draftDay === day;
                return (
                  <Pressable
                    key={day}
                    accessibilityRole="button"
                    accessibilityLabel={`Tanggal ${day}`}
                    onPress={() => setDraftDay(day)}
                    style={[styles.dayCell, active && styles.dayCellActive]}
                  >
                    <Text style={[styles.dayText, active && styles.dayTextActive]}>
                      {day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <SolidButton
                title="Batal"
                variant="secondary"
                onPress={() => setCycleModalOpen(false)}
                style={{ flex: 1 }}
              />
              <SolidButton
                title={`Simpan (Tgl ${draftDay})`}
                variant="primary"
                onPress={handleSaveCycleDay}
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.md + 2,
  },
  backupHero: {
    backgroundColor: colors.indigoAccent,
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: spacing.lg,
    boxShadow: shadows.raised,
  },
  backupTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  backupTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  backupSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
  },
  backupActions: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  backupBtnWhite: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.full,
    paddingVertical: spacing.md - 1,
    alignItems: 'center',
  },
  backupBtnWhiteText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111315',
  },
  themeCard: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    gap: spacing.md,
    boxShadow: shadows.card,
  },
  themeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  backupBtnGlass: {
    flex: 1,
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingVertical: spacing.md - 1,
    alignItems: 'center',
  },
  backupBtnGlassText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textOnSolid,
  },
  backupReminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.18)',
  },
  backupReminderText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolid,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg - 2,
    boxShadow: shadows.card,
  },
  settingCenter: {
    flex: 1,
    gap: 2,
  },
  settingRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  cycleTag: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.indigoAccent,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.charcoalPrimary,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    marginTop: spacing.xs,
  },
  offlineIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  offlineSub: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textOnSolidMuted,
    lineHeight: 16,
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
  previewBanner: {
    backgroundColor: colors.charcoalPrimary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  previewValue: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textOnSolid,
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
    fontVariant: ['tabular-nums'],
  },
  dayTextActive: {
    color: colors.textOnSolid,
    fontWeight: '800',
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
}
