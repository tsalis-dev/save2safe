import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal } from '@/components/bottom-sheet-modal';
import { SolidButton } from '@/components/ui-primitives';
import { radius, shadows, spacing, type AppThemeColors } from '@/theme';
import { useAppTheme } from '@/theme-context';
import {
  formatLongDateId,
  FULL_MONTHS_ID,
  parseSafeDate,
  toLocalDateKey,
  toLocalIsoTimestamp,
} from '@/utils/date-format';

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'] as const;

export interface DateShortcut {
  label: string;
  ymd: string;
}

interface DatePickerModalProps {
  visible: boolean;
  title?: string;
  /** Currently selected date in YYYY-MM-DD or ISO format (empty/null if unset) */
  value: string | null;
  onClose: () => void;
  /** Returns chosen YYYY-MM-DD string (or null when cleared) */
  onSelect: (ymd: string | null) => void;
  allowClear?: boolean;
  clearLabel?: string;
  /** 'past' shows Hari Ini / Kemarin / -7 Hari; 'future' shows Hari Ini / +7 / +30 / +90 Hari */
  presetMode?: 'past' | 'future';
}

function makeYmd(year: number, monthIdx0: number, day: number): string {
  return `${year}-${String(monthIdx0 + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function shiftDaysYmd(deltaDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + deltaDays);
  return makeYmd(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * Full interactive Indonesian calendar DatePickerModal in V3.3 style.
 * Supports picking any exact day, jumping months with arrows, or jumping directly
 * to any month/year in 2 taps.
 */
export function DatePickerModal({
  visible,
  title = 'Pilih Tanggal',
  value,
  onClose,
  onSelect,
  allowClear = false,
  clearLabel = 'Tanpa Tanggal',
  presetMode = 'past',
}: DatePickerModalProps) {
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const todayYmd = toLocalDateKey(toLocalIsoTimestamp(new Date()));

  const initialDate = useMemo(() => {
    if (value) {
      const parsed = parseSafeDate(value);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }, [value]);

  const [selectedYmd, setSelectedYmd] = useState<string>(() =>
    value ? toLocalDateKey(value) : todayYmd
  );
  const [viewYear, setViewYear] = useState<number>(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => initialDate.getMonth());
  const [pickingMonthYear, setPickingMonthYear] = useState(false);

  // Sync draft state whenever modal opens
  useEffect(() => {
    if (!visible) return;
    const base = value ? parseSafeDate(value) : new Date();
    const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
    setSelectedYmd(makeYmd(validBase.getFullYear(), validBase.getMonth(), validBase.getDate()));
    setViewYear(validBase.getFullYear());
    setViewMonth(validBase.getMonth());
    setPickingMonthYear(false);
  }, [visible, value]);

  const shortcuts = useMemo<DateShortcut[]>(() => {
    if (presetMode === 'future') {
      return [
        { label: 'Hari Ini', ymd: shiftDaysYmd(0) },
        { label: '+7 Hari', ymd: shiftDaysYmd(7) },
        { label: '+14 Hari', ymd: shiftDaysYmd(14) },
        { label: '+30 Hari', ymd: shiftDaysYmd(30) },
        { label: '+90 Hari', ymd: shiftDaysYmd(90) },
      ];
    }
    return [
      { label: 'Hari Ini', ymd: shiftDaysYmd(0) },
      { label: 'Kemarin', ymd: shiftDaysYmd(-1) },
      { label: '2 Hari Lalu', ymd: shiftDaysYmd(-2) },
      { label: '1 Minggu Lalu', ymd: shiftDaysYmd(-7) },
    ];
  }, [presetMode]);

  const calendarCells = useMemo(() => {
    // Monday-first calendar grid (Sen=0 .. Min=6)
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const jsDay = firstOfMonth.getDay(); // 0=Sun..6=Sat
    const leadingBlanks = (jsDay + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: ({ day: number; ymd: string } | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, ymd: makeYmd(viewYear, viewMonth, day) });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const years = useMemo(() => {
    const curYear = new Date().getFullYear();
    const list: number[] = [];
    for (let y = curYear - 6; y <= curYear + 10; y++) {
      list.push(y);
    }
    return list;
  }, []);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleShortcutPress = (ymd: string) => {
    const d = parseSafeDate(ymd);
    setSelectedYmd(ymd);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setPickingMonthYear(false);
  };

  return (
    <BottomSheetModal visible={visible} onClose={onClose}>
      <Text style={typography.title}>{title}</Text>

      {/* Quick Preset Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2 }}
      >
        {shortcuts.map((s) => {
          const active = selectedYmd === s.ymd;
          return (
            <Pressable
              key={s.label}
              onPress={() => handleShortcutPress(s.ymd)}
              style={[styles.shortcutPill, active && styles.shortcutPillActive]}
            >
              <Text style={[styles.shortcutText, active && { color: colors.ctaText }]}>
                {s.label}
              </Text>
            </Pressable>
          );
        })}
        {allowClear ? (
          <Pressable
            onPress={() => {
              onSelect(null);
              onClose();
            }}
            style={styles.shortcutPill}
          >
            <Text style={[styles.shortcutText, { color: colors.coralRose }]}>
              {clearLabel}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Month & Year Navigator */}
      <View style={styles.monthBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bulan sebelumnya"
          onPress={() => shiftMonth(-1)}
          style={styles.arrowBtn}
        >
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pilih bulan dan tahun"
          onPress={() => setPickingMonthYear((v) => !v)}
          style={styles.monthTitleBtn}
        >
          <Text style={styles.monthTitleText}>
            {FULL_MONTHS_ID[viewMonth]} {viewYear}
          </Text>
          <Text style={styles.monthToggleHint}>
            {pickingMonthYear ? 'Tutup kalender tahun ▴' : 'Ketuk ganti bulan/tahun ▾'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bulan berikutnya"
          onPress={() => shiftMonth(1)}
          style={styles.arrowBtn}
        >
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
      </View>

      {pickingMonthYear ? (
        /* Fast Year & Month Jump Grid */
        <View style={styles.jumpBox}>
          <Text style={styles.jumpLabel}>Pilih Tahun</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.xs + 2, paddingVertical: 2 }}
          >
            {years.map((y) => {
              const active = y === viewYear;
              return (
                <Pressable
                  key={y}
                  onPress={() => setViewYear(y)}
                  style={[styles.yearPill, active && styles.yearPillActive]}
                >
                  <Text style={[styles.yearPillText, active && { color: colors.textOnSolid }]}>
                    {y}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.jumpLabel, { marginTop: spacing.xs }]}>Pilih Bulan</Text>
          <View style={styles.monthGrid}>
            {SHORT_MONTHS.map((mLabel, mIdx) => {
              const active = mIdx === viewMonth;
              return (
                <Pressable
                  key={mLabel}
                  onPress={() => {
                    setViewMonth(mIdx);
                    setPickingMonthYear(false);
                  }}
                  style={[styles.monthCell, active && styles.monthCellActive]}
                >
                  <Text style={[styles.monthCellText, active && { color: colors.textOnSolid }]}>
                    {mLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        /* 7-Column Calendar Grid */
        <View style={styles.calendarCard}>
          <View style={styles.weekRow}>
            {WEEKDAY_HEADERS.map((w) => (
              <Text key={w} style={styles.weekHeaderText}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <View key={`blank-${idx}`} style={styles.dayCellSlot} />;
              }
              const isSelected = cell.ymd === selectedYmd;
              const isToday = cell.ymd === todayYmd;

              return (
                <View key={cell.ymd} style={styles.dayCellSlot}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Tanggal ${cell.day} ${FULL_MONTHS_ID[viewMonth]} ${viewYear}`}
                    onPress={() => setSelectedYmd(cell.ymd)}
                    style={[
                      styles.dayCircle,
                      isToday && !isSelected && styles.dayCircleToday,
                      isSelected && styles.dayCircleSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumText,
                        isToday && !isSelected && { color: colors.indigoAccent, fontWeight: '800' },
                        isSelected && { color: colors.textOnSolid, fontWeight: '800' },
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Selected Date Live Preview Strip */}
      <View style={styles.selectedPreview}>
        <Text style={styles.selectedPreviewLabel}>Tanggal dipilih</Text>
        <Text style={styles.selectedPreviewValue}>{formatLongDateId(selectedYmd)}</Text>
      </View>

      <View style={styles.actions}>
        <SolidButton
          title="Batal"
          variant="secondary"
          onPress={onClose}
          style={{ flex: 0.9 }}
        />
        <SolidButton
          title="Pilih Tanggal"
          variant="primary"
          onPress={() => {
            onSelect(selectedYmd);
            onClose();
          }}
          style={{ flex: 1.5 }}
        />
      </View>
    </BottomSheetModal>
  );
}

function createStyles(colors: AppThemeColors) {
  return StyleSheet.create({
    shortcutPill: {
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      boxShadow: shadows.card,
    },
    shortcutPillActive: {
      backgroundColor: colors.ctaBg,
    },
    shortcutText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    monthBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.xl,
      padding: spacing.sm,
      boxShadow: shadows.card,
    },
    arrowBtn: {
      width: 38,
      height: 38,
      borderRadius: radius.full,
      backgroundColor: colors.warmAlabaster,
      alignItems: 'center',
      justifyContent: 'center',
    },
    arrowText: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.textPrimary,
      lineHeight: 24,
    },
    monthTitleBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 2,
    },
    monthTitleText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.textPrimary,
    },
    monthToggleHint: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.indigoAccent,
    },
    calendarCard: {
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.xl,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.md,
      gap: spacing.sm,
      boxShadow: shadows.card,
    },
    weekRow: {
      flexDirection: 'row',
    },
    weekHeaderText: {
      width: '14.2857%',
      textAlign: 'center',
      fontSize: 11,
      fontWeight: '700',
      color: colors.textMuted,
    },
    daysGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCellSlot: {
      width: '14.2857%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 3,
    },
    dayCircle: {
      width: 38,
      height: 38,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dayCircleToday: {
      backgroundColor: colors.surfaceMuted,
    },
    dayCircleSelected: {
      backgroundColor: colors.indigoAccent,
    },
    dayNumText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    jumpBox: {
      backgroundColor: colors.surfaceWhite,
      borderRadius: radius.xl,
      padding: spacing.md,
      gap: spacing.sm,
      boxShadow: shadows.card,
    },
    jumpLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    yearPill: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.full,
      backgroundColor: colors.warmAlabaster,
    },
    yearPillActive: {
      backgroundColor: colors.indigoAccent,
    },
    yearPillText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    monthGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs + 2,
    },
    monthCell: {
      width: '23.2%',
      paddingVertical: spacing.md - 2,
      borderRadius: radius.md,
      backgroundColor: colors.warmAlabaster,
      alignItems: 'center',
    },
    monthCellActive: {
      backgroundColor: colors.indigoAccent,
    },
    monthCellText: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    selectedPreview: {
      backgroundColor: colors.charcoalPrimary,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md - 2,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    selectedPreviewLabel: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.textOnSolidMuted,
    },
    selectedPreviewValue: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.textOnSolid,
      flexShrink: 1,
      textAlign: 'right',
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
  });
}
