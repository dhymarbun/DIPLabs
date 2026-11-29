// All session, grace-period, and payment timestamps use Asia/Jakarta (WIB).
export const APP_TIMEZONE = 'Asia/Jakarta';
const JAKARTA_OFFSET = '+07:00';

export type AttendanceTiming = 'on-time' | 'late';

export type TimingResult = {
  timing: AttendanceTiming;
  lateMinutes: number;
  deadlineIso: string;
};

export function buildJakartaTimestamp(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const baseDate = date.includes('T') ? date.slice(0, 10) : date;
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const parsed = new Date(`${baseDate}T${normalizedTime}${JAKARTA_OFFSET}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function computeTiming(
  checkedInAt: string,
  session: { date: string; startTime: string },
  lateGraceMinutes: number
): TimingResult | null {
  const start = buildJakartaTimestamp(session.date, session.startTime);
  const checkedIn = new Date(checkedInAt);
  if (!start || Number.isNaN(checkedIn.getTime())) return null;

  const graceMinutes = Math.max(0, Math.floor(lateGraceMinutes || 0));
  const deadline = new Date(start.getTime() + graceMinutes * 60_000);
  const lateMinutes = Math.max(
    0,
    Math.floor((checkedIn.getTime() - deadline.getTime()) / 60_000)
  );

  return {
    timing: lateMinutes > 0 ? 'late' : 'on-time',
    lateMinutes,
    deadlineIso: deadline.toISOString(),
  };
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function addDaysIso(days: number, from: Date = new Date()): string {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}
