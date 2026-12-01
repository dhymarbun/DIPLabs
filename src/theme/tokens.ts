import { Platform, Vibration } from 'react-native';

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = 'light' | 'dark' | 'system';

export type ThemeColors = {
  canvas: string;
  surface: string;
  card: string;
  cardAlt: string;
  ink: string;
  muted: string;
  border: string;
  yellow: string;
  yellowInk: string;
  yellowSoft: string;
  yellowSoftInk: string;
  sage: string;
  sageInk: string;
  rose: string;
  roseInk: string;
  lavender: string;
  lavenderInk: string;
  success: string;
  successInk: string;
  danger: string;
  dangerBg: string;
  dangerInk: string;
  warningBg: string;
  warningInk: string;
  navBg: string;
  navBorder: string;
  navActiveBg: string;
  navActiveInk: string;
  navInactiveInk: string;
  brandSurface: string;
};

export const darkColors: ThemeColors = {
  canvas: '#141413',
  surface: '#1A1A18',
  card: '#1F1F1D',
  cardAlt: '#272724',
  ink: '#F4F3EE',
  muted: '#A3A29A',
  border: '#30302C',
  yellow: '#F5B82E',
  yellowInk: '#141413',
  yellowSoft: '#2E2614',
  yellowSoftInk: '#FBD36B',
  sage: '#1C2620',
  sageInk: '#8CE0B8',
  rose: '#2C1C1C',
  roseInk: '#F6A6B2',
  lavender: '#221E2E',
  lavenderInk: '#C4B5FD',
  success: '#17291E',
  successInk: '#4ADE80',
  danger: '#EF5350',
  dangerBg: '#301B1B',
  dangerInk: '#FCA5A5',
  warningBg: '#302512',
  warningInk: '#FCD34D',
  navBg: '#191917',
  navBorder: '#2B2B27',
  navActiveBg: '#2E2614',
  navActiveInk: '#F5B82E',
  navInactiveInk: '#93928A',
  brandSurface: '#1F1F1D',
};

export const lightColors: ThemeColors = {
  canvas: '#F2F1ED',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  cardAlt: '#F7F6F2',
  ink: '#232420',
  muted: '#5E5F58',
  border: '#D8D8D0',
  yellow: '#FFC332',
  yellowInk: '#232420',
  yellowSoft: '#FFE4A1',
  yellowSoftInk: '#232420',
  sage: '#E3E7D8',
  sageInk: '#232420',
  rose: '#F1D3CC',
  roseInk: '#232420',
  lavender: '#E1D9FA',
  lavenderInk: '#232420',
  success: '#E5EDDA',
  successInk: '#3E5B28',
  danger: '#C96D5D',
  dangerBg: '#FCEAE6',
  dangerInk: '#8A2B1D',
  warningBg: '#FFF3D1',
  warningInk: '#7A4F0B',
  navBg: '#F2F1ED',
  navBorder: '#E2E0D8',
  navActiveBg: '#FFE4A1',
  navActiveInk: '#232420',
  navInactiveInk: '#5E5F58',
  brandSurface: '#232420',
};

// Default static palette points to darkColors so non-hook references stay dark-first.
export const colors: ThemeColors = darkColors;

export const radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 28,
  pill: 999,
} as const;

export const pressedFeedback = {
  opacity: 0.76,
  transform: [{ scale: 0.968 }],
} as const;

export function triggerErrorVibrate(): void {
  if (Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      Vibration.vibrate([0, 45, 55, 45]);
    } else {
      Vibration.vibrate(50);
    }
  } catch {
    // Ignore if device has no vibrator
  }
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatTimestampWIB(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return (
      parsed.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    );
  } catch {
    return iso.slice(0, 16).replace('T', ' ') + ' WIB';
  }
}
