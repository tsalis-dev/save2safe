import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, radius } from '@/theme';

/**
 * All 16 custom FigCraft V3.3 vector asset icons + UI navigation vectors.
 * Exported SVGs live in assets/icons/*.svg; rendered natively via react-native-svg.
 * Zero plain colored dots and zero emojis.
 */
export type AppIconName =
  // 16 Core FigCraft Asset Kit Icons
  | 'grocery'
  | 'food'
  | 'electricity'
  | 'transport'
  | 'wifi'
  | 'snacks'
  | 'health'
  | 'income'
  | 'wallet'
  | 'bank'
  | 'safe_shield'
  | 'camera'
  | 'receipt'
  | 'debt'
  | 'backup'
  | 'transfer'
  // UI & Navigation Icons
  | 'home'
  | 'chart'
  | 'calendar'
  | 'plus'
  | 'arrow_left'
  | 'search'
  | 'filter'
  | 'edit'
  | 'trash'
  | 'check'
  | 'eye'
  | 'eye_off'
  | 'bell'
  | 'settings'
  | 'swap_vertical'
  | 'backspace'
  | 'chevron_right'
  | 'info'
  | 'close'
  | 'ewallet';

export const SELECTABLE_CATEGORY_ICONS: readonly { key: AppIconName; label: string }[] = [
  { key: 'grocery', label: 'Belanja' },
  { key: 'food', label: 'Makan' },
  { key: 'electricity', label: 'Listrik' },
  { key: 'transport', label: 'Transport' },
  { key: 'wifi', label: 'Internet' },
  { key: 'snacks', label: 'Jajan' },
  { key: 'health', label: 'Kesehatan' },
  { key: 'income', label: 'Pemasukan' },
  { key: 'wallet', label: 'Dompet' },
  { key: 'bank', label: 'Bank' },
  { key: 'safe_shield', label: 'Brankas' },
  { key: 'receipt', label: 'Tagihan' },
  { key: 'debt', label: 'Cicilan' },
  { key: 'transfer', label: 'Transfer' },
];

export function resolveIconName(raw?: string | null): AppIconName {
  const known: Record<string, AppIconName> = {
    grocery: 'grocery',
    food: 'food',
    electricity: 'electricity',
    transport: 'transport',
    wifi: 'wifi',
    snacks: 'snacks',
    health: 'health',
    income: 'income',
    wallet: 'wallet',
    cash: 'wallet',
    bank: 'bank',
    ewallet: 'ewallet',
    savings: 'safe_shield',
    safe_shield: 'safe_shield',
    shield: 'safe_shield',
    camera: 'camera',
    receipt: 'receipt',
    debt: 'debt',
    backup: 'backup',
    transfer: 'transfer',
    home: 'home',
    chart: 'chart',
    calendar: 'calendar',
    plus: 'plus',
    arrow_left: 'arrow_left',
    search: 'search',
    filter: 'filter',
    edit: 'edit',
    trash: 'trash',
    check: 'check',
    eye: 'eye',
    eye_off: 'eye_off',
    bell: 'bell',
    settings: 'settings',
    swap_vertical: 'swap_vertical',
    backspace: 'backspace',
    chevron_right: 'chevron_right',
    info: 'info',
    close: 'close',
  };
  if (!raw) return 'wallet';
  return known[raw] ?? 'wallet';
}

interface AppIconProps {
  name: AppIconName | string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function AppIcon({
  name,
  size = 20,
  color = colors.textOnSolid,
  strokeWidth = 2,
}: AppIconProps) {
  const icon = resolveIconName(name);
  const strokeProps = {
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  switch (icon) {
    // 1. Grocery basket (from assets/icons/grocery.svg)
    case 'grocery':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 10H20L18.4 20H5.6L4 10Z" {...strokeProps} />
          <Path d="M8 10L10.4 4.5M16 10L13.6 4.5M8.5 14V17M12 14V17M15.5 14V17" {...strokeProps} />
        </Svg>
      );

    // 2. Hot food bowl (from assets/icons/food.svg)
    case 'food':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 12H20.5C20.5 17 16.9 20 12 20C7.1 20 3.5 17 3.5 12Z" {...strokeProps} />
          <Path d="M8 8C8 6.2 9.2 6.2 9.2 4.5M12 8C12 6.2 13.2 6.2 13.2 4.5M16 8C16 6.2 17.2 6.2 17.2 4.5" {...strokeProps} />
        </Svg>
      );

    // 3. Lightning bolt (from assets/icons/electricity.svg)
    case 'electricity':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M13 3L5.5 13H12L10.8 21L18.5 11H12L13 3Z" {...strokeProps} />
        </Svg>
      );

    // 4. Car / transport (from assets/icons/transport.svg)
    case 'transport':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 12.5H20V16.8H4V12.5Z" {...strokeProps} />
          <Path d="M5 12.5L7 6.5H17L19 12.5M7.5 16.8V19M16.5 16.8V19" {...strokeProps} />
        </Svg>
      );

    // 5. WiFi / internet (from assets/icons/wifi.svg)
    case 'wifi':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 9.5C8.3 5 15.7 5 20.5 9.5" {...strokeProps} />
          <Path d="M6.8 13.3C9.7 10.6 14.3 10.6 17.2 13.3" {...strokeProps} />
          <Path d="M10.1 17.2C11.2 16.2 12.8 16.2 13.9 17.2" {...strokeProps} />
        </Svg>
      );

    // 6. Coffee cup / snacks (from assets/icons/snacks.svg)
    case 'snacks':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 6.5H15.5V14C15.5 16.6 13.5 18.5 11 18.5H9C6.5 18.5 4.5 16.6 4.5 14V6.5Z" {...strokeProps} />
          <Path d="M15.5 8.5H18C19.4 8.5 20.2 9.5 20.2 11C20.2 12.5 19.4 13.5 18 13.5H15.5" {...strokeProps} />
        </Svg>
      );

    // 7. Health cross box (from assets/icons/health.svg)
    case 'health':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={4} y={5} width={16} height={14} rx={2.5} {...strokeProps} />
          <Path d="M12 8.5V15.5M8.5 12H15.5" {...strokeProps} />
        </Svg>
      );

    // 8. Banknote / income (from assets/icons/income.svg)
    case 'income':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={3.5} y={6.5} width={17} height={11} rx={2} {...strokeProps} />
          <Circle cx={12} cy={12} r={2.5} {...strokeProps} />
        </Svg>
      );

    // 9. Wallet (from assets/icons/wallet.svg)
    case 'wallet':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={3.5} y={5.5} width={17} height={13} rx={2.5} {...strokeProps} />
          <Path d="M15 10H20.5V14H15C13.9 14 13 13.1 13 12C13 10.9 13.9 10 15 10Z" {...strokeProps} />
        </Svg>
      );

    // 9b. E-Wallet / Mobile Phone
    case 'ewallet':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={6.5} y={3.5} width={11} height={17} rx={2.5} {...strokeProps} />
          <Path d="M10.5 17H13.5" {...strokeProps} />
        </Svg>
      );

    // 10. Bank building (from assets/icons/bank.svg)
    case 'bank':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 9.5L12 4.5L20.5 9.5H3.5Z" {...strokeProps} />
          <Path d="M6.5 9.5V18.5M12 9.5V18.5M17.5 9.5V18.5M3.5 18.5H20.5" {...strokeProps} />
        </Svg>
      );

    // 11. Safe Shield with check (from assets/icons/shield.svg)
    case 'safe_shield':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 3.5L19 6.5V12C19 16.4 16 19.4 12 20.8C8 19.4 5 16.4 5 12V6.5L12 3.5Z" {...strokeProps} />
          <Path d="M9 12.2L11.2 14.3L15.4 9.8" {...strokeProps} />
        </Svg>
      );

    // 12. Camera (from assets/icons/camera.svg)
    case 'camera':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 8H7.3L9 5.5H15L16.7 8H20.5V18.5H3.5V8Z" {...strokeProps} />
          <Circle cx={12} cy={13} r={3} {...strokeProps} />
        </Svg>
      );

    // 13. Receipt (from assets/icons/receipt.svg)
    case 'receipt':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M5.5 3.5H18.5V20.5L16 18.7L13.5 20.5L11 18.7L8.5 20.5L5.5 18.7V3.5Z" {...strokeProps} />
          <Path d="M8.8 8.2H15.2M8.8 11.8H15.2M8.8 15.2H12.5" {...strokeProps} />
        </Svg>
      );

    // 14. Debt / Clock (from assets/icons/debt.svg)
    case 'debt':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={8.5} {...strokeProps} />
          <Path d="M12 7.5V12.2L15.4 14.2" {...strokeProps} />
        </Svg>
      );

    // 15. Backup Archive Box (from assets/icons/backup.svg)
    case 'backup':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 5H20V9H4V5ZM5.5 9H18.5V19H5.5V9Z" {...strokeProps} />
          <Path d="M12 11.5V16.5M9.5 14.3L12 16.8L14.5 14.3" {...strokeProps} />
        </Svg>
      );

    // 16. Transfer horizontal arrows (from assets/icons/transfer.svg)
    case 'transfer':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 8.5H19.5M19.5 8.5L15.5 4.8M19.5 8.5L15.5 12.2" {...strokeProps} />
          <Path d="M19.5 15.5H4.5M4.5 15.5L8.5 11.8M4.5 15.5L8.5 19.2" {...strokeProps} />
        </Svg>
      );

    // Navigation & UI vectors
    case 'home':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 10.5L12 4L20 10.5V19.5H14.5V14.5H9.5V19.5H4V10.5Z" {...strokeProps} />
        </Svg>
      );

    case 'chart':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6 19V13M12 19V6M18 19V10" {...strokeProps} strokeWidth={strokeWidth + 0.5} />
        </Svg>
      );

    case 'calendar':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={4} y={5.5} width={16} height={14.5} rx={2.5} {...strokeProps} />
          <Path d="M8 3.5V7M16 3.5V7M4 10H20" {...strokeProps} />
        </Svg>
      );

    case 'plus':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 5V19M5 12H19" {...strokeProps} strokeWidth={strokeWidth + 0.4} />
        </Svg>
      );

    case 'arrow_left':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M19 12H5M5 12L11 6M5 12L11 18" {...strokeProps} />
        </Svg>
      );

    case 'search':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={11} cy={11} r={6.5} {...strokeProps} />
          <Path d="M16 16L20 20" {...strokeProps} />
        </Svg>
      );

    case 'filter':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 7H20M7 12H17M10 17H14" {...strokeProps} />
        </Svg>
      );

    case 'edit':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M15.5 5.5L18.5 8.5L8.5 18.5H5.5V15.5L15.5 5.5Z" {...strokeProps} />
        </Svg>
      );

    case 'trash':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 7H19.5M9.5 4.5H14.5M7 7L8 19.5H16L17 7" {...strokeProps} />
        </Svg>
      );

    case 'check':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M5 12.5L9.8 17.2L19 7.5" {...strokeProps} strokeWidth={strokeWidth + 0.4} />
        </Svg>
      );

    case 'eye':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M2.5 12C4.8 7.8 8.2 6 12 6C15.8 6 19.2 7.8 21.5 12C19.2 16.2 15.8 18 12 18C8.2 18 4.8 16.2 2.5 12Z" {...strokeProps} />
          <Circle cx={12} cy={12} r={2.8} {...strokeProps} />
        </Svg>
      );

    case 'eye_off':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3 10.5C5.5 14.5 8.5 16 12 16C15.5 16 18.5 14.5 21 10.5M6 14L4 17M12 16V19M18 14L20 17" {...strokeProps} />
        </Svg>
      );

    case 'bell':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M18 15.5V10.5C18 7.2 15.3 4.5 12 4.5C8.7 4.5 6 7.2 6 10.5V15.5L4.5 17.5H19.5L18 15.5Z" {...strokeProps} />
          <Path d="M10 19.5C10.5 20.3 11.2 20.7 12 20.7C12.8 20.7 13.5 20.3 14 19.5" {...strokeProps} />
        </Svg>
      );

    case 'settings':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 7H10M14 7H20M4 17H14M18 17H20M12 5V9M16 15V19" {...strokeProps} />
        </Svg>
      );

    case 'swap_vertical':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M8.5 4.5V19.5M8.5 4.5L5.2 8M8.5 4.5L11.8 8" {...strokeProps} />
          <Path d="M15.5 19.5V4.5M15.5 19.5L12.2 16M15.5 19.5L18.8 16" {...strokeProps} />
        </Svg>
      );

    case 'backspace':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M9 6H20V18H9L4 12L9 6Z" {...strokeProps} />
          <Path d="M12.5 9.8L16.5 14.2M16.5 9.8L12.5 14.2" {...strokeProps} />
        </Svg>
      );

    case 'chevron_right':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M9.5 6.5L15 12L9.5 17.5" {...strokeProps} />
        </Svg>
      );

    case 'info':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={8.5} {...strokeProps} />
          <Path d="M12 11V16M12 8H12.01" {...strokeProps} />
        </Svg>
      );

    case 'close':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" {...strokeProps} />
        </Svg>
      );
  }
}

/**
 * Solid colored rounded-square badge with a crisp custom SVG icon inside.
 * Zero colored outlines and zero plain dots.
 */
export function IconBadge({
  icon,
  backgroundColor,
  iconColor = colors.textOnSolid,
  size = 42,
  iconSize,
  style,
}: {
  icon: AppIconName | string;
  backgroundColor: string;
  iconColor?: string;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const computedIconSize = iconSize ?? Math.round(size * 0.46);
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: Math.min(radius.md, Math.round(size * 0.34)),
          borderCurve: 'continuous',
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <AppIcon name={icon} size={computedIconSize} color={iconColor} />
    </View>
  );
}
