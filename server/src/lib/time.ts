export const APP_TIMEZONE = 'Asia/Jakarta';

export function nowIso(): string {
  return new Date().toISOString();
}

export function computeTiming(checkedInAt: string, session: { date: string; startTime: string }, graceMinutes: number): { timing: 'on-time' | 'late'; lateMinutes: number } | null {
  try {
    const checkedInDate = new Date(checkedInAt);
    if (isNaN(checkedInDate.getTime())) return null;

    const [sessionDatePart, sessionTimePart] = [session.date, session.startTime];
    const sessionStart = new Date(`${sessionDatePart}T${sessionTimePart}:00`);
    if (isNaN(sessionStart.getTime())) return null;

    const graceMs = graceMinutes * 60 * 1000;
    const deadline = new Date(sessionStart.getTime() + graceMs);

    if (checkedInDate <= deadline) {
      return { timing: 'on-time', lateMinutes: 0 };
    }

    const lateMs = checkedInDate.getTime() - deadline.getTime();
    const lateMinutes = Math.ceil(lateMs / (60 * 1000));
    return { timing: 'late', lateMinutes: Math.max(1, lateMinutes) };
  } catch {
    return null;
  }
}

export function formatIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}
