import { OrderStatus } from './enums';

export const palette = {
  light: {
    background: '#F4F5F7',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF0F3',
    border: '#E2E4E9',
    text: '#111318',
    textSecondary: '#5B6270',
    textMuted: '#8A909C',
    primary: '#2050C9',
    primaryText: '#FFFFFF',
    danger: '#D8342A',
    dangerBg: '#FCEAE9',
    success: '#177D45',
    successBg: '#E7F6EC',
    warning: '#B5760A',
    warningBg: '#FBF0DC',
    tabBar: '#FFFFFF',
    tabInactive: '#9AA0AC',
  },
  dark: {
    background: '#0B0D12',
    surface: '#161923',
    surfaceAlt: '#1F2330',
    border: '#2A2E3B',
    text: '#F1F2F5',
    textSecondary: '#AEB3C0',
    textMuted: '#787E8C',
    primary: '#5A8CFF',
    primaryText: '#0B0D12',
    danger: '#FF6B61',
    dangerBg: '#3A1917',
    success: '#4ADE80',
    successBg: '#123322',
    warning: '#F5B84E',
    warningBg: '#3A2A0E',
    tabBar: '#12141C',
    tabInactive: '#6B7180',
  },
};

export type ThemeColors = typeof palette.light;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
};

export const STATUS_COLOR_KEY: Record<
  OrderStatus,
  'primary' | 'success' | 'warning' | 'danger' | 'muted'
> = {
  [OrderStatus.PENDING_APPROVAL]: 'warning',
  [OrderStatus.APPROVED]: 'primary',
  [OrderStatus.PACKING]: 'primary',
  [OrderStatus.READY_FOR_DISPATCH]: 'primary',
  [OrderStatus.DISPATCHED]: 'success',
  [OrderStatus.DELIVERED]: 'success',
  [OrderStatus.CANCELLED]: 'danger',
  [OrderStatus.DELAYED]: 'danger',
};
