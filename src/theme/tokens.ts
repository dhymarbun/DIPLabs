export type ThemeMode = 'dark' | 'light';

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
  canvas: '#0D0F14',
  surface: '#141821',
  card: '#1A1F2B',
  cardAlt: '#232938',
  ink: '#F3F4F6',
  muted: '#9AA3B2',
  border: '#2B3245',
  yellow: '#F5B82E',
  yellowInk: '#14161C',
  yellowSoft: '#2E2614',
  yellowSoftInk: '#FBD36B',
  sage: '#162821',
  sageInk: '#8CE0B8',
  rose: '#2E1A1E',
  roseInk: '#F6A6B2',
  lavender: '#201B33',
  lavenderInk: '#C4B5FD',
  success: '#142B1E',
  successInk: '#4ADE80',
  danger: '#EF5350',
  dangerBg: '#32191B',
  dangerInk: '#FCA5A5',
  warningBg: '#302512',
  warningInk: '#FCD34D',
  navBg: '#131720',
  navBorder: '#242B3B',
  navActiveBg: '#2E2614',
  navActiveInk: '#F5B82E',
  navInactiveInk: '#8A94A6',
  brandSurface: '#181D28',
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
