import type { TextStyle } from 'react-native';

/**
 * save2safe Official Design System Tokens (V3.3 Final)
 * Single source of truth synced with docs/UI_DESIGN.md & docs/design/save2safe.figcraft
 *
 * Strict V3.3 visual rules:
 * - Zero plain colored dots as icons (use custom SVG vectors via <AppIcon />)
 * - Zero neon glow & zero colored container outlines (borderWidth: 0 on highlight containers)
 * - Solid bold highlight containers with crisp white text & icons
 * - Pure #FFFFFF regular cards floating on Warm Alabaster #F6F7F9 canvas
 */
export const colors = {
  // Brand & Surfaces
  charcoalPrimary: '#111315',
  charcoalSoft: '#1E2329',
  indigoAccent: '#7C5CFA',
  warmAlabaster: '#F6F7F9',
  surfaceWhite: '#FFFFFF',
  surfaceMuted: '#EEF1F5',

  // Semantic & Solid Highlight Containers
  oceanBlue: '#248AF0',
  forestEmerald: '#12A569',
  warmTerracotta: '#EE731E',
  coralRose: '#D64557',
  warmOchre: '#C98212',
  slateMuted: '#475569',

  // Typography & Dividers
  textPrimary: '#111315',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textOnSolid: '#FFFFFF',
  textOnSolidMuted: 'rgba(255, 255, 255, 0.80)',
  divider: '#ECEEF2',

  // Subtle translucent overlays inside solid highlight cards
  glassWhite: 'rgba(255, 255, 255, 0.20)',
  glassWhiteStrong: 'rgba(255, 255, 255, 0.28)',
  vaultRingOuter: 'rgba(255, 255, 255, 0.10)',
  vaultRingInner: 'rgba(255, 255, 255, 0.14)',

  // Brand Silver Accent (Monochrome S Logo & Wordmark '2')
  brandSilver: '#94A3B8',
} as const;

export const WALLET_SOLID_COLORS = [
  { id: 'indigo', label: 'Indigo', hex: colors.indigoAccent },
  { id: 'ocean', label: 'Biru', hex: colors.oceanBlue },
  { id: 'emerald', label: 'Hijau', hex: colors.forestEmerald },
  { id: 'terracotta', label: 'Oranye', hex: colors.warmTerracotta },
  { id: 'coral', label: 'Merah', hex: colors.coralRose },
  { id: 'charcoal', label: 'Charcoal', hex: colors.charcoalPrimary },
] as const;

export const CATEGORY_SOLID_COLORS = [
  colors.indigoAccent,
  colors.warmTerracotta,
  colors.warmOchre,
  colors.oceanBlue,
  colors.forestEmerald,
  colors.coralRose,
  colors.slateMuted,
  colors.charcoalPrimary,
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
  dock: '0 10px 24px rgba(17, 19, 21, 0.22)',
} as const;

export const typography = {
  heroAmount: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: colors.textPrimary,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  body: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  subtext: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
} as const satisfies Record<string, TextStyle>;

/** Bottom padding so scrollable content never gets obscured by the Split Floating Dock */
export const DOCK_CLEARANCE = 112;
