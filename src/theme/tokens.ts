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
  yellow: '#F2B632',
  yellowInk: '#141413',
  yellowSoft: '#2E2616',
  yellowSoftInk: '#F5CE6E',
  sage: '#1C2620',
  sageInk: '#8CCCA5',
  rose: '#2C1D1B',
  roseInk: '#EFA08E',
  lavender: '#1A2429',
  lavenderInk: '#8BBCD4',
  success: '#17291E',
  successInk: '#5CD68D',
  danger: '#E05A47',
  dangerBg: '#301B19',
  dangerInk: '#F5A396',
  warningBg: '#302514',
  warningInk: '#F5CE6E',
  navBg: '#191917',
  navBorder: '#2B2B27',
  navActiveBg: '#2E2616',
  navActiveInk: '#F2B632',
  navInactiveInk: '#93928A',
  brandSurface: '#1F1F1D',
};

export const lightColors: ThemeColors = {
  canvas: '#F2F1ED',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  cardAlt: '#F7F6F2',
  ink: '#22221E',
  muted: '#616058',
  border: '#DCDAD2',
  yellow: '#F5BD33',
  yellowInk: '#22221E',
  yellowSoft: '#FCE8B2',
  yellowSoftInk: '#22221E',
  sage: '#E2E8DA',
  sageInk: '#223320',
  rose: '#F2DBD4',
  roseInk: '#5E2419',
  lavender: '#DCE6EC',
  lavenderInk: '#1E3847',
  success: '#E4ECD9',
  successInk: '#355424',
  danger: '#B84A39',
  dangerBg: '#FCEBE7',
  dangerInk: '#7D2518',
  warningBg: '#FDF2D4',
  warningInk: '#784E0A',
  navBg: '#F2F1ED',
  navBorder: '#E0DED6',
  navActiveBg: '#FCE8B2',
  navActiveInk: '#22221E',
  navInactiveInk: '#616058',
  brandSurface: '#22221E',
};

// Default static palette points to darkColors so non-hook references stay dark-first.
export const colors: ThemeColors = darkColors;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

export function getGroupedCardRadius(index: number, total: number) {
  const outer = radius.xl;
  const inner = 5;
  const isFirst = index === 0;
  const isLast = index === total - 1;
  return {
    borderWidth: 0,
    borderTopLeftRadius: isFirst ? outer : inner,
    borderTopRightRadius: isFirst ? outer : inner,
    borderBottomLeftRadius: isLast ? outer : inner,
    borderBottomRightRadius: isLast ? outer : inner,
  };
}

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
