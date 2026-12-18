/**
 * Shikvya design tokens (Lumina palette).
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Lumina = {
  primary: '#5146e5',
  onPrimary: '#ffffff',
  primaryContainer: '#e0e0ff',
  primaryContainerAlt: '#ede9fe',
  onPrimaryContainer: '#3730a3',
  onPrimaryContainerStrong: '#1e1b4b',

  secondary: '#6366f1',
  secondaryContainer: '#f5f3ff',
  onSecondaryContainer: '#312e81',

  tertiary: '#0d9488',
  tertiaryAlt: '#14b8a6',
  tertiaryContainer: '#ccfbf1',
  onTertiaryContainer: '#115e59',

  background: '#faf8ff',
  surfaceLowest: '#ffffff',
  surfaceLow: '#f2f3ff',
  surface: '#ebeefe',
  surfaceHigh: '#e2e6fa',
  surfaceDim: '#d3d9f2',

  text: '#111827',
  textStrong: '#1e1b4b',
  textSecondary: '#4b5563',
  textMuted: '#6b7280',

  outline: '#e5e7eb',
  outlineStrong: '#d1d5db',

  success: '#16a34a',
  successContainer: '#dcfce7',
  warning: '#f59e0b',
  warningContainer: '#fef3c7',
  danger: '#ef4444',
  dangerContainer: '#fee2e2',

  aiStart: '#8b5cf6',
  aiEnd: '#6366f1',
} as const;

export const Colors = {
  light: {
    text: Lumina.text,
    textSecondary: Lumina.textSecondary,
    background: Lumina.background,
    backgroundElement: Lumina.surfaceLow,
    backgroundSelected: Lumina.primaryContainer,
    primary: Lumina.primary,
    onPrimary: Lumina.onPrimary,
    card: Lumina.surfaceLowest,
    border: Lumina.outline,
    tertiary: Lumina.tertiary,
    danger: Lumina.danger,
  },
  dark: {
    text: '#ffffff',
    textSecondary: '#B0B4BA',
    background: '#0f1020',
    backgroundElement: '#1a1b2e',
    backgroundSelected: '#2a2b45',
    primary: Lumina.secondary,
    onPrimary: '#ffffff',
    card: '#161728',
    border: '#2e3148',
    tertiary: Lumina.tertiaryAlt,
    danger: Lumina.danger,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
