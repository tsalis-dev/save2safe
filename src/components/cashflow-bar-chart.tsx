import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MonthlyTrendPoint } from '@/services/analytics-service';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';

interface CashflowBarChartProps {
  data: MonthlyTrendPoint[];
}

const MAX_BAR_HEIGHT = 112;
const MIN_BAR_HEIGHT = 8;

/**
 * 6-Month Cashflow Paired Rounded Bar Chart (Screen 09 V3.3)
 * - Forest Emerald (#12A569) = Pemasukan
 * - Warm Terracotta (#EE731E) = Pengeluaran
 * - Tap any month column to inspect exact Rupiah figures
 */
export function CashflowBarChart({ data }: CashflowBarChartProps) {
  const { colors, typography } = useAppTheme();
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, data.length - 1));

  const safeIndex = Math.min(selectedIndex, Math.max(0, data.length - 1));
  const selected = data[safeIndex];

  const maxVal = data.reduce(
    (acc, item) => Math.max(acc, item.income, item.expense),
    0
  );

  const scaleHeight = (value: number) => {
    if (maxVal <= 0 || value <= 0) return MIN_BAR_HEIGHT;
    return Math.max(MIN_BAR_HEIGHT, Math.round((value / maxVal) * MAX_BAR_HEIGHT));
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={typography.sectionTitle}>Arus Kas 6 Bulan Terakhir</Text>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendBar, { backgroundColor: colors.forestEmerald }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>Masuk</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendBar, { backgroundColor: colors.warmTerracotta }]} />
            <Text style={[styles.legendText, { color: colors.textMuted }]}>Keluar</Text>
          </View>
        </View>
      </View>

      {/* Selected month compact dark tooltip */}
      {selected ? (
        <View style={[styles.tooltipBar, { backgroundColor: colors.charcoalPrimary }]}>
          <Text style={[styles.tooltipMonth, { color: colors.textOnSolid }]} numberOfLines={1}>
            {selected.fullLabel}
          </Text>
          <View style={styles.tooltipValues}>
            <Text style={[styles.tooltipNum, { color: '#6EE7B7' }]}>
              +{formatRupiah(selected.income, { compact: true }).replace('Rp ', '')}
            </Text>
            <Text style={[styles.tooltipSep, { color: colors.textOnSolidMuted }]}>•</Text>
            <Text style={[styles.tooltipNum, { color: '#FDBA74' }]}>
              -{formatRupiah(selected.expense, { compact: true }).replace('Rp ', '')}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Bars Area */}
      <View style={styles.barsRow}>
        {data.map((item, idx) => {
          const isSelected = idx === safeIndex;
          const incH = scaleHeight(item.income);
          const expH = scaleHeight(item.expense);

          return (
            <Pressable
              key={`${item.cycleStart}-${idx}`}
              accessibilityRole="button"
              accessibilityLabel={`Arus kas ${item.fullLabel}`}
              onPress={() => setSelectedIndex(idx)}
              style={[
                styles.monthCol,
                isSelected && { backgroundColor: colors.warmAlabaster },
              ]}
            >
              <View style={styles.barPair}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: incH,
                      backgroundColor:
                        item.income > 0 ? colors.forestEmerald : colors.surfaceMuted,
                      opacity: isSelected ? 1 : 0.78,
                    },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    {
                      height: expH,
                      backgroundColor:
                        item.expense > 0 ? colors.warmTerracotta : colors.surfaceMuted,
                      opacity: isSelected ? 1 : 0.78,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.monthLabel,
                  { color: isSelected ? colors.textPrimary : colors.textMuted },
                  isSelected && styles.monthLabelActive,
                ]}
              >
                {item.shortLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 2,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendBar: {
    width: 10,
    height: 6,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  tooltipBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  tooltipMonth: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  tooltipValues: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  tooltipNum: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tooltipSep: {
    fontSize: 11,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  monthCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
  },
  barPair: {
    height: MAX_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  bar: {
    width: 11,
    borderRadius: 6,
  },
  monthLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  monthLabelActive: {
    fontWeight: '800',
  },
});
