import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import type { WalletDailyExpenseTrend } from '@/services/analytics-service';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';

interface WalletTrendChartProps {
  cycleLabel: string;
  accentColor: string;
  trend: WalletDailyExpenseTrend;
  onPrevCycle: () => void;
  onNextCycle: () => void;
  canGoNext?: boolean;
}

const CHART_WIDTH = 310;
const CHART_HEIGHT = 104;
const PAD_X = 8;
const PAD_TOP = 14;
const PAD_BOTTOM = 8;

/**
 * Daily Expense Trend Polyline Chart for Detail Dompet (Screen 03 V3.3)
 */
export function WalletTrendChart({
  cycleLabel,
  accentColor,
  trend,
  onPrevCycle,
  onNextCycle,
  canGoNext = true,
}: WalletTrendChartProps) {
  const { colors, typography } = useAppTheme();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const activeIdx = useMemo(() => {
    if (selectedIdx !== null && selectedIdx >= 0 && selectedIdx < trend.points.length) {
      return selectedIdx;
    }
    if (trend.peakPoint) {
      const idx = trend.points.findIndex((p) => p.date === trend.peakPoint?.date);
      if (idx >= 0) return idx;
    }
    return Math.max(0, trend.points.length - 1);
  }, [selectedIdx, trend]);

  const coords = useMemo(() => {
    const count = trend.points.length;
    if (count === 0) return [];
    const usableW = CHART_WIDTH - PAD_X * 2;
    const usableH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;
    const maxVal = Math.max(trend.maxAmount, 1);

    return trend.points.map((pt, i) => {
      const x = count === 1 ? CHART_WIDTH / 2 : PAD_X + (i / (count - 1)) * usableW;
      const y =
        trend.maxAmount <= 0
          ? CHART_HEIGHT - PAD_BOTTOM
          : PAD_TOP + usableH - (pt.amount / maxVal) * usableH;
      return { x, y, pt };
    });
  }, [trend]);

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const activeCoord = coords[activeIdx];
  const firstPt = trend.points[0];
  const lastPt = trend.points[trend.points.length - 1];

  return (
    <View style={styles.container}>
      {/* Header + Prev/Next Cycle */}
      <View style={styles.headerRow}>
        <Text style={[typography.cardTitle, styles.title]} numberOfLines={1}>
          Tren Pengeluaran — {cycleLabel}
        </Text>
        <View style={styles.navRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Siklus sebelumnya"
            onPress={() => {
              setSelectedIdx(null);
              onPrevCycle();
            }}
            style={({ pressed }) => [
              styles.navBtn,
              { backgroundColor: colors.warmAlabaster },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={[styles.navArrow, { color: colors.textPrimary }]}>←</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Siklus berikutnya"
            disabled={!canGoNext}
            onPress={() => {
              setSelectedIdx(null);
              onNextCycle();
            }}
            style={({ pressed }) => [
              styles.navBtn,
              { backgroundColor: colors.warmAlabaster },
              !canGoNext && { opacity: 0.3 },
              pressed && canGoNext && { opacity: 0.6 },
            ]}
          >
            <Text style={[styles.navArrow, { color: colors.textPrimary }]}>→</Text>
          </Pressable>
        </View>
      </View>

      {/* Active Day Dark Tooltip */}
      {activeCoord ? (
        <View style={styles.tooltipRow}>
          <View style={[styles.tooltipDark, { backgroundColor: colors.charcoalPrimary }]}>
            <Text style={[styles.tooltipAmt, { color: colors.textOnSolid }]}>
              {formatRupiah(activeCoord.pt.amount)}
            </Text>
            <Text style={[styles.tooltipDate, { color: colors.textOnSolidMuted }]}>
              {activeCoord.pt.shortLabel}
            </Text>
          </View>
          <Text style={[styles.totalCycleText, { color: colors.textMuted }]}>
            Total: {formatRupiah(trend.totalExpense, { compact: true })}
          </Text>
        </View>
      ) : null}

      {/* SVG Polyline Chart */}
      <View style={styles.svgWrap}>
        <Svg
          width="100%"
          height={CHART_HEIGHT}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          preserveAspectRatio="none"
        >
          {/* Baseline */}
          <Line
            x1={PAD_X}
            y1={CHART_HEIGHT - PAD_BOTTOM}
            x2={CHART_WIDTH - PAD_X}
            y2={CHART_HEIGHT - PAD_BOTTOM}
            stroke={colors.divider}
            strokeWidth={1.2}
          />

          {/* Highlight band on active day */}
          {activeCoord ? (
            <>
              <Rect
                x={Math.max(PAD_X, activeCoord.x - 10)}
                y={PAD_TOP - 4}
                width={20}
                height={CHART_HEIGHT - PAD_TOP - PAD_BOTTOM + 4}
                rx={6}
                fill={accentColor}
                opacity={0.14}
              />
              <Line
                x1={activeCoord.x}
                y1={PAD_TOP - 4}
                x2={activeCoord.x}
                y2={CHART_HEIGHT - PAD_BOTTOM}
                stroke={accentColor}
                strokeWidth={1}
                strokeDasharray="3,3"
                opacity={0.5}
              />
            </>
          ) : null}

          {/* Main Trend Polyline */}
          {polylinePoints.length > 0 ? (
            <Polyline
              points={polylinePoints}
              fill="none"
              stroke={accentColor}
              strokeWidth={2.2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ) : null}

          {/* Active Point Marker */}
          {activeCoord ? (
            <Circle
              cx={activeCoord.x}
              cy={activeCoord.y}
              r={4.5}
              fill={accentColor}
              stroke={colors.surfaceWhite}
              strokeWidth={2}
            />
          ) : null}
        </Svg>

        {/* Invisible tap zones so user can inspect different segments of the month */}
        <View style={styles.tapOverlay}>
          {trend.points.length > 0
            ? [0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const targetIdx = Math.min(
                  trend.points.length - 1,
                  Math.round(ratio * (trend.points.length - 1))
                );
                return (
                  <Pressable
                    key={idx}
                    style={{ flex: 1, height: '100%' }}
                    onPress={() => setSelectedIdx(targetIdx)}
                  />
                );
              })
            : null}
        </View>
      </View>

      {/* Bottom Axis Ticks */}
      <View style={styles.axisRow}>
        <Text style={[styles.axisTick, { color: colors.textMuted }]}>{firstPt?.shortLabel ?? ''}</Text>
        <Text style={[styles.axisTick, styles.axisTickActive, { color: colors.textPrimary }]}>
          {activeCoord?.pt.shortLabel ?? ''}
        </Text>
        <Text style={[styles.axisTick, { color: colors.textMuted }]}>{lastPt?.shortLabel ?? ''}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    fontSize: 14,
    flex: 1,
  },
  navRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrow: {
    fontSize: 14,
    fontWeight: '700',
  },
  tooltipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  tooltipDark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  tooltipAmt: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tooltipDate: {
    fontSize: 11,
    fontWeight: '600',
  },
  totalCycleText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  svgWrap: {
    position: 'relative',
    height: CHART_HEIGHT,
  },
  tapOverlay: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  axisTick: {
    fontSize: 11,
    fontWeight: '600',
  },
  axisTickActive: {
    fontWeight: '800',
  },
});
