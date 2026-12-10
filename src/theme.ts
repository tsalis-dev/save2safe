import type { TextStyle } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppThemeColors {
  // Brand & Surfaces
  charcoalPrimary: string;
  charcoalSoft: string;
  indigoAccent: string;
  warmAlabaster: string;
  surfaceWhite: string;
  surfaceMuted: string;

  // Interactive Primary CTA & Gliding Controls (high-contrast in both Light & Dark)
  ctaBg: string;
  ctaText: string;
  dockBg: string;
  dockActivePill: string;
  dockActiveIcon: string;
  dockInactiveIcon: string;
  dockAddBg: string;
  dockAddIcon: string;
  brandMarkBg: string;
  brandWordmark: string;
  backdrop: string;

  // Semantic & Solid Highlight Containers (always solid borderless with white text)
  oceanBlue: string;
  forestEmerald: string;
  warmTerracotta: string;
  coralRose: string;
  warmOchre: string;
  slateMuted: string;

  // Typography & Dividers
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnSolid: string;
  textOnSolidMuted: string;
  divider: string;

  // Subtle translucent overlays inside solid highlight cards
  glassWhite: string;
  glassWhiteStrong: string;
  vaultRingOuter: string;
  vaultRingInner: string;

  // Brand Silver Accent
  brandSilver: string;
}

/**
 * save2safe Official Design System Tokens (V3.3 Light & Dark)
 * Strict V3.3 visual rules:
 * - Zero plain colored dots as icons (use custom SVG vectors via <AppIcon />)
 * - Zero neon glow & zero colored container outlines (borderWidth: 0 on highlight containers)
 * - Solid bold highlight containers with crisp white text & icons
 */
export const lightColors: AppThemeColors = {
  charcoalPrimary: '#111315',
  charcoalSoft: '#1E2329',
  indigoAccent: '#7C5CFA',
  warmAlabaster: '#F6F7F9',
  surfaceWhite: '#FFFFFF',
  surfaceMuted: '#EEF1F5',

  ctaBg: '#111315',
  ctaText: '#FFFFFF',
  dockBg: '#111315',
  dockActivePill: '#FFFFFF',
  dockActiveIcon: '#111315',
  dockInactiveIcon: 'rgba(255, 255, 255, 0.78)',
  dockAddBg: '#111315',
  dockAddIcon: '#FFFFFF',
  brandMarkBg: '#111315',
  brandWordmark: '#111315',
  backdrop: 'rgba(17, 19, 21, 0.45)',

  oceanBlue: '#248AF0',
  forestEmerald: '#12A569',
  warmTerracotta: '#EE731E',
  coralRose: '#D64557',
  warmOchre: '#C98212',
  slateMuted: '#475569',

  textPrimary: '#111315',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnSolid: '#FFFFFF',
  textOnSolidMuted: 'rgba(255, 255, 255, 0.80)',
  divider: '#ECEEF2',

  glassWhite: 'rgba(255, 255, 255, 0.20)',
  glassWhiteStrong: 'rgba(255, 255, 255, 0.28)',
  vaultRingOuter: 'rgba(255, 255, 255, 0.10)',
  vaultRingInner: 'rgba(255, 255, 255, 0.14)',

  brandSilver: '#94A3B8',
};

export const darkColors: AppThemeColors = {
  charcoalPrimary: '#1E242E',
  charcoalSoft: '#27303D',
  indigoAccent: '#7C5CFA',
  warmAlabaster: '#0B0D10',
  surfaceWhite: '#161A20',
  surfaceMuted: '#232933',

  ctaBg: '#F8FAFC',
  ctaText: '#111315',
  dockBg: '#1B2028',
  dockActivePill: '#F8FAFC',
  dockActiveIcon: '#111315',
  dockInactiveIcon: 'rgba(248, 250, 252, 0.65)',
  dockAddBg: '#F8FAFC',
  dockAddIcon: '#111315',
  brandMarkBg: '#1E242E',
  brandWordmark: '#F8FAFC',
  backdrop: 'rgba(0, 0, 0, 0.68)',

  oceanBlue: '#248AF0',
  forestEmerald: '#12A569',
  warmTerracotta: '#EE731E',
  coralRose: '#D64557',
  warmOchre: '#D4901A',
  slateMuted: '#64748B',

  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  textOnSolid: '#FFFFFF',
  textOnSolidMuted: 'rgba(255, 255, 255, 0.82)',
  divider: '#252C37',

  glassWhite: 'rgba(255, 255, 255, 0.18)',
  glassWhiteStrong: 'rgba(255, 255, 255, 0.26)',
  vaultRingOuter: 'rgba(255, 255, 255, 0.08)',
  vaultRingInner: 'rgba(255, 255, 255, 0.12)',

  brandSilver: '#94A3B8',
};

/** Default light palette export (static fallback) */
export const colors = lightColors;

export const WALLET_SOLID_COLORS = [
  { id: 'indigo', label: 'Indigo', hex: '#7C5CFA' },
  { id: 'ocean', label: 'Biru', hex: '#248AF0' },
  { id: 'emerald', label: 'Hijau', hex: '#12A569' },
  { id: 'terracotta', label: 'Oranye', hex: '#EE731E' },
  { id: 'coral', label: 'Merah', hex: '#D64557' },
  { id: 'charcoal', label: 'Charcoal', hex: '#111315' },
  { id: 'violet', label: 'Ungu Tua', hex: '#6342E8' },
  { id: 'teal', label: 'Teal', hex: '#0D9488' },
  { id: 'ochre', label: 'Emas', hex: '#C98212' },
  { id: 'berry', label: 'Berry', hex: '#C0267A' },
  { id: 'espresso', label: 'Cokelat', hex: '#78563E' },
  { id: 'slate', label: 'Slate', hex: '#475569' },
] as const;

export const CATEGORY_SOLID_COLORS = [
  '#7C5CFA',
  '#6342E8',
  '#9333EA',
  '#C0267A',
  '#D64557',
  '#B91C1C',
  '#EE731E',
  '#D97706',
  '#C98212',
  '#65A30D',
  '#12A569',
  '#0D9488',
  '#0891B2',
  '#248AF0',
  '#2563EB',
  '#78563E',
  '#475569',
  '#111315',
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 26,
  full: 9999,
} as const;

export const shadows = {
  card: '0 2px 10px rgba(15, 23, 42, 0.04)',
  raised: '0 6px 18px rgba(15, 23, 42, 0.08)',
  dock: '0 10px 24px rgba(0, 0, 0, 0.28)',
} as const;

export function getTypography(c: AppThemeColors) {
  return {
    heroAmount: {
      fontSize: 32,
      fontWeight: '800',
      letterSpacing: -0.8,
      color: c.textPrimary,
      fontVariant: ['tabular-nums'],
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: c.textPrimary,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: -0.2,
      color: c.textPrimary,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: c.textPrimary,
    },
    body: {
      fontSize: 14,
      fontWeight: '500',
      color: c.textPrimary,
    },
    subtext: {
      fontSize: 12,
      fontWeight: '500',
      color: c.textMuted,
    },
    caption: {
      fontSize: 11,
      fontWeight: '600',
      color: c.textMuted,
    },
    amount: {
      fontSize: 15,
      fontWeight: '700',
      color: c.textPrimary,
      fontVariant: ['tabular-nums'],
    },
  } as const satisfies Record<string, TextStyle>;
}

export const typography = getTypography(lightColors);

/** Bottom padding so scrollable content never gets obscured by the Split Floating Dock */
export const DOCK_CLEARANCE = 112;
