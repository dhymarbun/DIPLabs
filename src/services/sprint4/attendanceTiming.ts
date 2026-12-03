import type { AttendanceTiming } from '../../types/sprint4';

// NOTE: this is a client-side preview only. The authoritative timing and fee
// are computed server-side by Cloud Functions (see functions/src/lib/time.ts).
export type TimingPreview = {
  timing: AttendanceTiming;
  lateMinutes: number;
  deadlineIso: string;
};

const JAKARTA_OFFSET = '+07:00';

function buildJakartaTimestamp(date: string, time: string): Date | null {
  if (!date || !time) return null;
  const baseDate = date.includes('T') ? date.slice(0, 10) : date;
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const parsed = new Date(`${baseDate}T${normalizedTime}${JAKARTA_OFFSET}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function previewTiming(
  checkedInAt: string,
  session: { date: string; startTime: string; openedAt?: string },
  lateGraceMinutes: number
): TimingPreview | null {
  const scheduledStart = buildJakartaTimestamp(session.date, session.startTime);
  const openedDate = session.openedAt ? new Date(session.openedAt) : null;
  let start: Date | null = null;
  if (openedDate && !Number.isNaN(openedDate.getTime())) {
    start =
      scheduledStart && scheduledStart > openedDate
        ? scheduledStart
        : openedDate;
  } else if (scheduledStart) {
    start = scheduledStart;
  }

  const checkedIn = new Date(checkedInAt);
  if (!start || Number.isNaN(checkedIn.getTime())) return null;

  const graceMinutes = Math.max(0, Math.floor(lateGraceMinutes || 0));
  const deadline = new Date(start.getTime() + graceMinutes * 60_000);
  const lateMinutes = Math.max(
    0,
    Math.ceil((checkedIn.getTime() - deadline.getTime()) / 60_000)
  );

  return {
    timing: checkedIn > deadline ? 'late' : 'on-time',
    lateMinutes: checkedIn > deadline ? Math.max(1, lateMinutes) : 0,
    deadlineIso: deadline.toISOString(),
  };
}
