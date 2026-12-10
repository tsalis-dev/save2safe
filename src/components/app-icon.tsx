import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, radius } from '@/theme';

/**
 * Custom save2safe V3.3 vector asset icon library (38 selectable category icons + UI vectors).
 * Rendered natively via react-native-svg — zero plain colored dots and zero emojis.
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
  // 22 Extended Daily Personal & Household Category Icons
  | 'water'
  | 'phone'
  | 'home_house'
  | 'fuel'
  | 'car'
  | 'shopping'
  | 'baby'
  | 'education'
  | 'book'
  | 'gift'
  | 'charity'
  | 'entertainment'
  | 'music'
  | 'sport'
  | 'travel'
  | 'pet'
  | 'beauty'
  | 'tools'
  | 'laundry'
  | 'briefcase'
  | 'bonus'
  | 'investment'
  | 'tag'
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
  | 'ewallet'
  | 'keyboard'
  | 'calculator';

export const SELECTABLE_CATEGORY_ICONS: readonly { key: AppIconName; label: string }[] = [
  { key: 'grocery', label: 'Belanja' },
  { key: 'food', label: 'Makan' },
  { key: 'snacks', label: 'Kopi/Jajan' },
  { key: 'electricity', label: 'Listrik' },
  { key: 'water', label: 'Air PDAM' },
  { key: 'wifi', label: 'Internet' },
  { key: 'phone', label: 'Pulsa/HP' },
  { key: 'home_house', label: 'Rumah' },
  { key: 'transport', label: 'Transport' },
  { key: 'fuel', label: 'Bensin' },
  { key: 'car', label: 'Kendaraan' },
  { key: 'health', label: 'Kesehatan' },
  { key: 'shopping', label: 'Pakaian' },
  { key: 'baby', label: 'Anak' },
  { key: 'education', label: 'Pendidikan' },
  { key: 'book', label: 'Buku/Hobi' },
  { key: 'gift', label: 'Hadiah' },
  { key: 'charity', label: 'Sedekah' },
  { key: 'entertainment', label: 'Hiburan' },
  { key: 'music', label: 'Langganan' },
  { key: 'sport', label: 'Olahraga' },
  { key: 'travel', label: 'Liburan' },
  { key: 'pet', label: 'Hewan' },
  { key: 'beauty', label: 'Perawatan' },
  { key: 'tools', label: 'Servis' },
  { key: 'laundry', label: 'Kebersihan' },
  { key: 'income', label: 'Gaji/Uang' },
  { key: 'briefcase', label: 'Kerja' },
  { key: 'bonus', label: 'Bonus/THR' },
  { key: 'investment', label: 'Investasi' },
  { key: 'wallet', label: 'Dompet' },
  { key: 'bank', label: 'Bank' },
  { key: 'ewallet', label: 'E-Wallet' },
  { key: 'safe_shield', label: 'Brankas' },
  { key: 'receipt', label: 'Tagihan' },
  { key: 'debt', label: 'Cicilan' },
  { key: 'transfer', label: 'Transfer' },
  { key: 'tag', label: 'Lainnya' },
];

export const SELECTABLE_GOAL_ICONS: readonly AppIconName[] = [
  'safe_shield',
  'home_house',
  'car',
  'education',
  'travel',
  'baby',
  'health',
  'investment',
  'gift',
  'charity',
  'shopping',
  'bank',
  'wallet',
  'briefcase',
  'bonus',
  'tag',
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
    water: 'water',
    phone: 'phone',
    home_house: 'home_house',
    fuel: 'fuel',
    car: 'car',
    shopping: 'shopping',
    baby: 'baby',
    education: 'education',
    book: 'book',
    gift: 'gift',
    charity: 'charity',
    entertainment: 'entertainment',
    music: 'music',
    sport: 'sport',
    travel: 'travel',
    pet: 'pet',
    beauty: 'beauty',
    tools: 'tools',
    laundry: 'laundry',
    briefcase: 'briefcase',
    bonus: 'bonus',
    investment: 'investment',
    tag: 'tag',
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
    keyboard: 'keyboard',
    calculator: 'calculator',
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
    // 1. Grocery basket
    case 'grocery':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 10H20L18.4 20H5.6L4 10Z" {...strokeProps} />
          <Path d="M8 10L10.4 4.5M16 10L13.6 4.5M8.5 14V17M12 14V17M15.5 14V17" {...strokeProps} />
        </Svg>
      );

    // 2. Hot food bowl
    case 'food':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 12H20.5C20.5 17 16.9 20 12 20C7.1 20 3.5 17 3.5 12Z" {...strokeProps} />
          <Path d="M8 8C8 6.2 9.2 6.2 9.2 4.5M12 8C12 6.2 13.2 6.2 13.2 4.5M16 8C16 6.2 17.2 6.2 17.2 4.5" {...strokeProps} />
        </Svg>
      );

    // 3. Lightning bolt
    case 'electricity':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M13 3L5.5 13H12L10.8 21L18.5 11H12L13 3Z" {...strokeProps} />
        </Svg>
      );

    // 4. Car / transport
    case 'transport':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 12.5H20V16.8H4V12.5Z" {...strokeProps} />
          <Path d="M5 12.5L7 6.5H17L19 12.5M7.5 16.8V19M16.5 16.8V19" {...strokeProps} />
        </Svg>
      );

    // 5. WiFi / internet
    case 'wifi':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 9.5C8.3 5 15.7 5 20.5 9.5" {...strokeProps} />
          <Path d="M6.8 13.3C9.7 10.6 14.3 10.6 17.2 13.3" {...strokeProps} />
          <Path d="M10.1 17.2C11.2 16.2 12.8 16.2 13.9 17.2" {...strokeProps} />
        </Svg>
      );

    // 6. Coffee cup / snacks
    case 'snacks':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 6.5H15.5V14C15.5 16.6 13.5 18.5 11 18.5H9C6.5 18.5 4.5 16.6 4.5 14V6.5Z" {...strokeProps} />
          <Path d="M15.5 8.5H18C19.4 8.5 20.2 9.5 20.2 11C20.2 12.5 19.4 13.5 18 13.5H15.5" {...strokeProps} />
        </Svg>
      );

    // 7. Health cross box
    case 'health':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={4} y={5} width={16} height={14} rx={2.5} {...strokeProps} />
          <Path d="M12 8.5V15.5M8.5 12H15.5" {...strokeProps} />
        </Svg>
      );

    // 8. Banknote / income
    case 'income':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={3.5} y={6.5} width={17} height={11} rx={2} {...strokeProps} />
          <Circle cx={12} cy={12} r={2.5} {...strokeProps} />
        </Svg>
      );

    // 9. Wallet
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

    // 10. Bank building
    case 'bank':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 9.5L12 4.5L20.5 9.5H3.5Z" {...strokeProps} />
          <Path d="M6.5 9.5V18.5M12 9.5V18.5M17.5 9.5V18.5M3.5 18.5H20.5" {...strokeProps} />
        </Svg>
      );

    // 11. Safe Shield with check
    case 'safe_shield':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 3.5L19 6.5V12C19 16.4 16 19.4 12 20.8C8 19.4 5 16.4 5 12V6.5L12 3.5Z" {...strokeProps} />
          <Path d="M9 12.2L11.2 14.3L15.4 9.8" {...strokeProps} />
        </Svg>
      );

    // 12. Camera
    case 'camera':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 8H7.3L9 5.5H15L16.7 8H20.5V18.5H3.5V8Z" {...strokeProps} />
          <Circle cx={12} cy={13} r={3} {...strokeProps} />
        </Svg>
      );

    // 13. Receipt
    case 'receipt':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M5.5 3.5H18.5V20.5L16 18.7L13.5 20.5L11 18.7L8.5 20.5L5.5 18.7V3.5Z" {...strokeProps} />
          <Path d="M8.8 8.2H15.2M8.8 11.8H15.2M8.8 15.2H12.5" {...strokeProps} />
        </Svg>
      );

    // 14. Debt / Clock
    case 'debt':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={8.5} {...strokeProps} />
          <Path d="M12 7.5V12.2L15.4 14.2" {...strokeProps} />
        </Svg>
      );

    // 15. Backup Archive Box
    case 'backup':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 5H20V9H4V5ZM5.5 9H18.5V19H5.5V9Z" {...strokeProps} />
          <Path d="M12 11.5V16.5M9.5 14.3L12 16.8L14.5 14.3" {...strokeProps} />
        </Svg>
      );

    // 16. Transfer horizontal arrows
    case 'transfer':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 8.5H19.5M19.5 8.5L15.5 4.8M19.5 8.5L15.5 12.2" {...strokeProps} />
          <Path d="M19.5 15.5H4.5M4.5 15.5L8.5 11.8M4.5 15.5L8.5 19.2" {...strokeProps} />
        </Svg>
      );

    // === EXTENDED 22 DAILY LIFE CATEGORY ICONS ===

    // 17. Water drop (Air PDAM)
    case 'water':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 3.5C12 3.5 6 10.2 6 14.3C6 17.7 8.7 20.5 12 20.5C15.3 20.5 18 17.7 18 14.3C18 10.2 12 3.5 12 3.5Z" {...strokeProps} />
          <Path d="M9.5 14.8C9.8 16.3 10.9 17.3 12.3 17.5" {...strokeProps} />
        </Svg>
      );

    // 18. Phone / Pulsa & Paket Data
    case 'phone':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6.5 4.5H9.8L11.2 8.8L8.8 10.4C9.8 12.4 11.6 14.2 13.6 15.2L15.2 12.8L19.5 14.2V17.5C19.5 18.6 18.6 19.5 17.5 19.5C10.5 19 5 13.5 4.5 6.5C4.5 5.4 5.4 4.5 6.5 4.5Z" {...strokeProps} />
        </Svg>
      );

    // 19. House / Sewa & Rumah Tangga
    case 'home_house':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 11L12 4L20.5 11" {...strokeProps} />
          <Path d="M5.5 9.8V19.5H18.5V9.8" {...strokeProps} />
          <Path d="M9.8 19.5V14H14.2V19.5" {...strokeProps} />
        </Svg>
      );

    // 20. Fuel Pump (Bensin / BBM)
    case 'fuel':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M5 19.5V5.5C5 4.4 5.9 3.5 7 3.5H13C14.1 3.5 15 4.4 15 5.5V19.5M4 19.5H16" {...strokeProps} />
          <Rect x={7.5} y={6.5} width={5} height={4} rx={0.8} {...strokeProps} />
          <Path d="M15 8.5H17C18.1 8.5 19 9.4 19 10.5V15.5C19 16.3 19.7 17 20.5 17" {...strokeProps} />
        </Svg>
      );

    // 21. Motorcycle / Vehicle (Kendaraan)
    case 'car':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={6.5} cy={16.5} r={2.8} {...strokeProps} />
          <Circle cx={17.5} cy={16.5} r={2.8} {...strokeProps} />
          <Path d="M9.3 16.5H14.7M7.5 13.8L10.5 8.5H15L17.2 13.8M13.5 6.5H16.8" {...strokeProps} />
        </Svg>
      );

    // 22. Shopping Bag (Belanja / Pakaian)
    case 'shopping':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M5.5 8.5H18.5L19.5 19.5H4.5L5.5 8.5Z" {...strokeProps} />
          <Path d="M8.5 8.5V7C8.5 5.1 10.1 3.5 12 3.5C13.9 3.5 15.5 5.1 15.5 7V8.5" {...strokeProps} />
        </Svg>
      );

    // 23. Baby / Kids (Anak & Keluarga)
    case 'baby':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={8} {...strokeProps} />
          <Path d="M9.5 10.5H9.6M14.4 10.5H14.5M9.2 14.5C10 15.6 11 16 12 16C13 16 14 15.6 14.8 14.5" {...strokeProps} />
          <Path d="M12 4C11.2 5.2 11.8 6.5 13 6.8" {...strokeProps} />
        </Svg>
      );

    // 24. Education / Graduation Cap (Pendidikan)
    case 'education':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3 9.5L12 5L21 9.5L12 14L3 9.5Z" {...strokeProps} />
          <Path d="M6.5 11.5V16.2C6.5 17.8 9 19 12 19C15 19 17.5 17.8 17.5 16.2V11.5M20 10.5V16" {...strokeProps} />
        </Svg>
      );

    // 25. Book / Hobi
    case 'book':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 5.5C4.5 4.7 5.2 4 6 4H12V19H6C5.2 19 4.5 18.3 4.5 17.5V5.5Z" {...strokeProps} />
          <Path d="M19.5 5.5C19.5 4.7 18.8 4 18 4H12V19H18C18.8 19 19.5 18.3 19.5 17.5V5.5Z" {...strokeProps} />
        </Svg>
      );

    // 26. Gift Box (Hadiah / Kado)
    case 'gift':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={4} y={9} width={16} height={4} rx={1} {...strokeProps} />
          <Path d="M5.5 13V19.5H18.5V13M12 9V19.5" {...strokeProps} />
          <Path d="M12 9C12 6.5 10.4 4.5 8.5 4.5C7.1 4.5 6.5 5.5 6.5 6.5C6.5 7.9 7.8 9 12 9ZM12 9C12 6.5 13.6 4.5 15.5 4.5C16.9 4.5 17.5 5.5 17.5 6.5C17.5 7.9 16.2 9 12 9Z" {...strokeProps} />
        </Svg>
      );

    // 27. Charity / Heart (Sedekah / Zakat / Sosial)
    case 'charity':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 19.5C12 19.5 4.5 14.8 4.5 9.3C4.5 6.8 6.4 5 8.8 5C10.3 5 11.4 5.8 12 7C12.6 5.8 13.7 5 15.2 5C17.6 5 19.5 6.8 19.5 9.3C19.5 14.8 12 19.5 12 19.5Z" {...strokeProps} />
        </Svg>
      );

    // 28. Entertainment / Ticket (Hiburan / Nonton)
    case 'entertainment':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 7.5H20V10.2C18.9 10.2 18 11 18 12C18 13 18.9 13.8 20 13.8V16.5H4V13.8C5.1 13.8 6 13 6 12C6 11 5.1 10.2 4 10.2V7.5Z" {...strokeProps} />
          <Path d="M10 7.5V16.5" {...strokeProps} />
        </Svg>
      );

    // 29. Music / Subscription (Langganan / Musik)
    case 'music':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M9 17V6.5L19 4.5V15" {...strokeProps} />
          <Circle cx={6.8} cy={17.2} r={2.2} {...strokeProps} />
          <Circle cx={16.8} cy={15.2} r={2.2} {...strokeProps} />
        </Svg>
      );

    // 30. Sport / Dumbbell (Olahraga / Gym)
    case 'sport':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M7.5 12H16.5M5.5 8.5V15.5M18.5 8.5V15.5M3.5 10V14M20.5 10V14" {...strokeProps} />
        </Svg>
      );

    // 31. Travel / Plane (Liburan / Jalan-jalan)
    case 'travel':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M3.5 11.5L20.5 4.5L16.5 19.5L11.8 14.5L3.5 11.5Z" {...strokeProps} />
          <Path d="M20.5 4.5L11.8 14.5" {...strokeProps} />
        </Svg>
      );

    // 32. Pet / Paw (Hewan Peliharaan)
    case 'pet':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 13C9.5 13 7.5 15 7.5 17.2C7.5 18.6 8.7 19.5 10.2 19.5H13.8C15.3 19.5 16.5 18.6 16.5 17.2C16.5 15 14.5 13 12 13Z" {...strokeProps} />
          <Circle cx={7.2} cy={10} r={1.6} {...strokeProps} />
          <Circle cx={10.5} cy={7.4} r={1.6} {...strokeProps} />
          <Circle cx={14.5} cy={7.4} r={1.6} {...strokeProps} />
          <Circle cx={17.2} cy={10} r={1.6} {...strokeProps} />
        </Svg>
      );

    // 33. Beauty / Sparkle Star (Perawatan / Skincare)
    case 'beauty':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 3.5L14.2 9.8L20.5 12L14.2 14.2L12 20.5L9.8 14.2L3.5 12L9.8 9.8L12 3.5Z" {...strokeProps} />
        </Svg>
      );

    // 34. Tools / Wrench (Servis & Perbaikan)
    case 'tools':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M14.7 6.3C15.9 5.1 17.8 4.8 19.3 5.5L16.5 8.3L18.7 10.5L21.5 7.7C22.2 9.2 21.9 11.1 20.7 12.3C19.3 13.7 17.2 13.9 15.6 13L8.2 20.4C7.4 21.2 6.1 21.2 5.3 20.4L4.6 19.7C3.8 18.9 3.8 17.6 4.6 16.8L12 9.4C11.1 7.8 11.3 5.7 12.7 4.3" {...strokeProps} />
        </Svg>
      );

    // 35. Laundry / T-Shirt (Laundry & Kebersihan)
    case 'laundry':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M8.5 4.5H15.5L20 7.8L17.8 11.2L15.8 9.8V19.5H8.2V9.8L6.2 11.2L4 7.8L8.5 4.5Z" {...strokeProps} />
        </Svg>
      );

    // 36. Briefcase (Kerja / Bisnis / Usaha)
    case 'briefcase':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={3.5} y={7.5} width={17} height={12} rx={2.2} {...strokeProps} />
          <Path d="M8.5 7.5V5.8C8.5 4.8 9.3 4 10.3 4H13.7C14.7 4 15.5 4.8 15.5 5.8V7.5M3.5 12.5H20.5" {...strokeProps} />
        </Svg>
      );

    // 37. Bonus / Trophy Star (Bonus / THR)
    case 'bonus':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M12 4L14.3 8.8L19.5 9.5L15.7 13.2L16.6 18.4L12 15.9L7.4 18.4L8.3 13.2L4.5 9.5L9.7 8.8L12 4Z" {...strokeProps} />
        </Svg>
      );

    // 38. Investment / Trending Up (Investasi / Emas / Reksadana)
    case 'investment':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 17L9.5 11.5L13.5 15L20 7.5" {...strokeProps} />
          <Path d="M15 7.5H20V12.5" {...strokeProps} />
        </Svg>
      );

    // 39. Tag (Lainnya / Umum)
    case 'tag':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4.5 11.5V5.5C4.5 4.9 4.9 4.5 5.5 4.5H11.5L19.5 12.5L12.5 19.5L4.5 11.5Z" {...strokeProps} />
          <Circle cx={8.8} cy={8.8} r={1.2} {...strokeProps} />
        </Svg>
      );

    // === NAVIGATION & UI VECTORS ===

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

    case 'keyboard':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={3} y={6} width={18} height={12} rx={2.5} {...strokeProps} />
          <Path d="M7 10H7.5M10.5 10H11M13.5 10H14M17 10H17.5M8 14.5H16" {...strokeProps} />
        </Svg>
      );

    case 'calculator':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Rect x={5} y={3.5} width={14} height={17} rx={2.5} {...strokeProps} />
          <Path d="M8.5 7.5H15.5M8.5 11.5H9.5M12 11.5H13M15.5 11.5H16M8.5 15H9.5M12 15H13M15.5 15V17.5" {...strokeProps} />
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
